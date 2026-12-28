/**
 * Novidades em Neuropediatria — núcleo puro do coletor (sem rede).
 *
 * Fonte única: PubMed (NCBI E-utilities, API pública gratuita, sem chave).
 * Este módulo só transforma dados: parse do XML do efetch, deduplicação por
 * PMID, mesclagem com o acervo já publicado e a cadeia de tradução com
 * fallback honesto. Quem faz rede é fetch-novidades.mjs.
 *
 * Regra editorial: nenhum texto clínico é gerado aqui. O conteúdo exibido é
 * título/resumo da fonte, traduzidos automaticamente ou, na falha de todos
 * os provedores gratuitos, o original — sempre marcado e com link da fonte.
 */

export const NOVIDADES_LIMIT = 30;

/** Temas do usuário, na forma de termos PubMed (título/resumo + MeSH quando útil). */
const TEMAS = [
  '"child neurology"',
  '"autism spectrum disorder" AND (child OR children OR pediatric)',
  '("attention deficit hyperactivity disorder" OR ADHD) AND (child OR children OR adolescent)',
  "epilepsy AND (child OR children OR pediatric OR infant)",
  '"neurodevelopmental disorders" AND (child OR children)',
  '"language development disorders" AND (child OR children)',
  '"learning disabilities" AND (child OR children)',
  '"intellectual disability" AND (child OR children)',
  "giftedness AND (child OR children)",
  '"cerebral palsy" AND (child OR children)',
];

/**
 * Termo de busca do PubMed cobrindo os temas, restrito a humanos, inglês
 * (a tradução é nossa etapa) e à janela de dias informada.
 */
export function buildSearchTerm(janelaDias = 14) {
  const temas = TEMAS.map((t) => `(${t})`).join(" OR ");
  return `(${temas}) AND english[la] AND humans[mesh] AND "last ${janelaDias} days"[dp]`;
}

function decodeXml(texto) {
  return String(texto ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, "&");
}

function stripTags(html) {
  return decodeXml(String(html ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function firstMatch(texto, regex) {
  const m = String(texto ?? "").match(regex);
  return m ? m[1] : "";
}

const MESES = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

function normalizaData(ano, mes, dia) {
  if (!/^\d{4}$/.test(ano ?? "")) return "";
  let mm = "01";
  if (/^\d{1,2}$/.test(mes ?? "")) mm = String(mes).padStart(2, "0");
  else if (mes) mm = MESES[String(mes).slice(0, 3).toLowerCase()] ?? "01";
  const dd = /^\d{1,2}$/.test(dia ?? "") ? String(dia).padStart(2, "0") : "01";
  return `${ano}-${mm}-${dd}`;
}

/**
 * Classificação etária para a área da família — SOMENTE a partir dos
 * descritores MeSH de idade do próprio registro no PubMed (marcação da
 * fonte). Nada de inferir idade de título ou resumo: registro sem
 * descritor de idade classificável fica SEM `faixasEtarias` e, pelo
 * filtro fail-closed da família (shared/family-access.ts), não aparece
 * na área da família — continua visível na Novidades pública.
 *
 * Faixas do filtro (FamilyAgeBand, em anos completos):
 *   "0-1" [0,2) · "2-3" [2,4) · "4-5" [4,6) · "6-9" [6,10) ·
 *   "10-13" [10,14) · "14-17" [14,18) · "18+" [18,∞)
 * Cada descritor MeSH entra com todas as faixas cuja amplitude INTERSECTA
 * a amplitude etária que a NLM define para o descritor:
 *   Infant, Newborn — nascimento a 1 mês   → 0-1
 *   Infant — 1 a 23 meses                  → 0-1
 *   Child, Preschool — 2 a 5 anos          → 2-3, 4-5
 *   Child — 6 a 12 anos                    → 6-9, 10-13
 *   Adolescent — 13 a 18 anos              → 10-13, 14-17, 18+
 *   Young Adult — 19 a 24 anos             → 18+
 *   Adult — 19 a 44 anos                   → 18+
 *   Middle Aged — 45 a 64 anos             → 18+
 *   Aged — 65 anos ou mais                 → 18+
 *   Aged, 80 and over — 80 anos ou mais    → 18+
 */
export const FAIXAS_ETARIAS_ORDEM = Object.freeze([
  "0-1",
  "2-3",
  "4-5",
  "6-9",
  "10-13",
  "14-17",
  "18+",
]);

export const MESH_AGE_TO_FAIXAS = Object.freeze({
  "Infant, Newborn": ["0-1"],
  Infant: ["0-1"],
  "Child, Preschool": ["2-3", "4-5"],
  Child: ["6-9", "10-13"],
  Adolescent: ["10-13", "14-17", "18+"],
  "Young Adult": ["18+"],
  Adult: ["18+"],
  "Middle Aged": ["18+"],
  Aged: ["18+"],
  "Aged, 80 and over": ["18+"],
});

/** Descritores MeSH de idade presentes no bloco do artigo (só da MeshHeadingList). */
export function extractAgeDescriptors(bloco) {
  const lista = firstMatch(
    String(bloco ?? ""),
    /<MeshHeadingList>([\s\S]*?)<\/MeshHeadingList>/,
  );
  if (!lista) return [];
  const encontrados = [];
  for (const m of lista.matchAll(/<DescriptorName[^>]*>([\s\S]*?)<\/DescriptorName>/g)) {
    const nome = stripTags(m[1]);
    if (Object.hasOwn(MESH_AGE_TO_FAIXAS, nome) && !encontrados.includes(nome)) {
      encontrados.push(nome);
    }
  }
  return encontrados;
}

/** União ordenada das faixas dos descritores; [] quando nada é classificável. */
export function classifyAgeBands(descritores) {
  const set = new Set();
  for (const d of descritores ?? []) {
    for (const faixa of MESH_AGE_TO_FAIXAS[d] ?? []) set.add(faixa);
  }
  return FAIXAS_ETARIAS_ORDEM.filter((f) => set.has(f));
}

/**
 * Extrai artigos do XML devolvido pelo efetch do PubMed.
 * Campos em inglês (originais da fonte); a tradução é etapa posterior.
 */
export function parsePubmedXml(xml) {
  if (!xml || typeof xml !== "string" || !xml.includes("<PubmedArticle")) return [];
  const blocos = xml.split("<PubmedArticle>").slice(1);
  const artigos = [];
  for (const bloco of blocos) {
    const pmid = firstMatch(bloco, /<PMID[^>]*>(\d+)<\/PMID>/);
    if (!pmid) continue;
    const tituloOriginal = stripTags(firstMatch(bloco, /<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/));
    if (!tituloOriginal) continue;

    const autores = [];
    for (const m of bloco.matchAll(/<Author[^>]*>([\s\S]*?)<\/Author>/g)) {
      const fore = stripTags(firstMatch(m[1], /<ForeName>([\s\S]*?)<\/ForeName>/));
      const last = stripTags(firstMatch(m[1], /<LastName>([\s\S]*?)<\/LastName>/));
      const collective = stripTags(firstMatch(m[1], /<CollectiveName>([\s\S]*?)<\/CollectiveName>/));
      const nome = collective || [fore, last].filter(Boolean).join(" ");
      if (nome) autores.push(nome);
    }

    const resumoPartes = [];
    for (const m of bloco.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g)) {
      const rotulo = firstMatch(m[0], /Label="([^"]+)"/);
      const texto = stripTags(m[1]);
      if (texto) resumoPartes.push(rotulo ? `${rotulo}: ${texto}` : texto);
    }

    const periodico = stripTags(
      firstMatch(bloco, /<Journal>[\s\S]*?<Title>([\s\S]*?)<\/Title>/) ||
        firstMatch(bloco, /<ISOAbbreviation>([\s\S]*?)<\/ISOAbbreviation>/),
    );

    const pubDate = firstMatch(bloco, /<PubDate>([\s\S]*?)<\/PubDate>/);
    const medlineDate = firstMatch(pubDate, /<MedlineDate>([\s\S]*?)<\/MedlineDate>/);
    let dataPublicacao = "";
    if (medlineDate) {
      const ano = firstMatch(medlineDate, /(\d{4})/);
      dataPublicacao = normalizaData(ano, "", "");
    } else {
      dataPublicacao = normalizaData(
        stripTags(firstMatch(pubDate, /<Year>([\s\S]*?)<\/Year>/)),
        stripTags(firstMatch(pubDate, /<Month>([\s\S]*?)<\/Month>/)),
        stripTags(firstMatch(pubDate, /<Day>([\s\S]*?)<\/Day>/)),
      );
    }

    const doi = stripTags(firstMatch(bloco, /<ELocationID EIdType="doi"[^>]*>([\s\S]*?)<\/ELocationID>/));

    // Marcação de idade da fonte (MeSH): só entra no item quando há
    // descritor classificável — sem campo, nunca campo vazio ou chute.
    const faixasEtarias = classifyAgeBands(extractAgeDescriptors(bloco));

    artigos.push({
      pmid,
      tituloOriginal,
      autores,
      periodico,
      dataPublicacao,
      resumoOriginal: resumoPartes.join(" "),
      doi,
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      ...(faixasEtarias.length ? { faixasEtarias } : {}),
    });
  }
  return artigos;
}

/** Remove repetidos por PMID (e itens sem PMID), mantendo a primeira ocorrência. */
export function dedupeArtigos(lista) {
  const vistos = new Set();
  const out = [];
  for (const item of lista ?? []) {
    if (!item?.pmid || vistos.has(item.pmid)) continue;
    vistos.add(item.pmid);
    out.push(item);
  }
  return out;
}

/**
 * Mescla acervo existente + lote novo: novos têm precedência, ordena por
 * data de publicação (mais recente primeiro) e corta no teto.
 */
export function mergeNovidades(existentes, novos, limite = NOVIDADES_LIMIT) {
  const uniao = dedupeArtigos([...(novos ?? []), ...(existentes ?? [])]);
  uniao.sort((a, b) => String(b.dataPublicacao ?? "").localeCompare(String(a.dataPublicacao ?? "")));
  return uniao.slice(0, Math.max(0, limite)).map(({ resumo, resumoOriginal, ...referencia }) => referencia);
}

/**
 * Divide um texto em partes de até `max` caracteres, preferindo fronteiras
 * de frase e, no pior caso, de palavra. Usado para respeitar o limite por
 * requisição dos tradutores gratuitos.
 */
export function chunkText(texto, max = 450) {
  const limpo = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (!limpo) return [];
  if (limpo.length <= max) return [limpo];
  const frases = limpo.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [limpo];
  const partes = [];
  let atual = "";
  const empurra = () => {
    if (atual.trim()) partes.push(atual.trim());
    atual = "";
  };
  for (const frase of frases) {
    if (frase.length > max) {
      empurra();
      let resto = frase.trim();
      while (resto.length > max) {
        let corte = resto.lastIndexOf(" ", max);
        if (corte < max * 0.4) corte = max;
        partes.push(resto.slice(0, corte).trim());
        resto = resto.slice(corte).trim();
      }
      atual = resto;
      continue;
    }
    if ((atual + frase).length > max) empurra();
    atual += frase;
  }
  empurra();
  return partes.filter(Boolean);
}

/**
 * Cadeia de tradução: tenta cada provedor na ordem; o primeiro resultado
 * não vazio vence. Se todos falharem, devolve o texto original com
 * `traduzido: false` — nunca inventa tradução.
 * Provedor: { nome, traduzir: async (texto) => string | null }.
 */
export async function translateWithChain(texto, providers) {
  const original = String(texto ?? "");
  if (!original.trim()) return { texto: original, traduzido: false, provedor: null };
  for (const provider of providers ?? []) {
    try {
      const resultado = await provider.traduzir(original);
      if (typeof resultado === "string" && resultado.trim()) {
        return { texto: resultado.trim(), traduzido: true, provedor: provider.nome };
      }
    } catch {
      // Provedor indisponível: segue para o próximo da cadeia.
    }
  }
  return { texto: original, traduzido: false, provedor: null };
}
