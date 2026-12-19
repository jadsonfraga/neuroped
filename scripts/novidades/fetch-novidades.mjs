#!/usr/bin/env node
/**
 * Coletor diário — Novidades em Neuropediatria.
 *
 * Busca artigos recentes no PubMed (NCBI E-utilities, gratuito, sem chave),
 * traduz título e resumo para pt-BR por provedores gratuitos em cadeia
 * (Argos offline → Google Translate → MyMemory) e grava o resultado em
 * client/public/data/novidades.json, mesclado ao acervo já publicado
 * (máx. 30 itens, mais recentes primeiro, sem duplicar PMID).
 *
 * Nenhum texto clínico é criado: só se traduz a fonte, com atribuição.
 * Se todos os tradutores falharem, o item entra com o texto original e
 * `traduzido: false` — a página exibe o selo correspondente.
 *
 * Uso: node scripts/novidades/fetch-novidades.mjs
 * Env opcionais:
 *   NCBI_API_KEY           chave gratuita do NCBI (eleva o limite de req/s)
 *   NOVIDADES_DIAS=14      janela de busca em dias
 *   NOVIDADES_MAX=40       máx. de artigos novos por execução
 *   NOVIDADES_ARGOS=1      habilita o Argos (python3 + modelo en->pt)
 *   NOVIDADES_SEM_TRADUCAO=1  pula a tradução (depuração)
 *   NOVIDADES_SAIDA=path   caminho alternativo do JSON de saída
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildSearchTerm,
  parsePubmedXml,
  dedupeArtigos,
  mergeNovidades,
  chunkText,
  translateWithChain,
} from "./novidades-core.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SAIDA = process.env.NOVIDADES_SAIDA
  ? resolve(process.env.NOVIDADES_SAIDA)
  : resolve(RAIZ, "client/public/data/novidades.json");
const DIAS = Number(process.env.NOVIDADES_DIAS ?? 14) || 14;
const MAX_NOVOS = Number(process.env.NOVIDADES_MAX ?? 40) || 40;
const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
const RESUMO_MAX = 2000;
/** Trecho do resumo enviado à tradução (o cartão exibe resumo curto). */
const TRADUCAO_RESUMO_MAX = 1200;

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchTexto(url, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "NeuroPed-Novidades/1.0 (coletor editorial; contato drjadsonfraga@proton.me)" },
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.text();
  } finally {
    clearTimeout(timer);
  }
}

function paramsEutils(extra) {
  const p = new URLSearchParams({ tool: "neuroped-novidades", ...extra });
  if (process.env.NCBI_API_KEY) p.set("api_key", process.env.NCBI_API_KEY);
  return p;
}

async function buscarIds() {
  const p = paramsEutils({
    db: "pubmed",
    term: buildSearchTerm(DIAS),
    retmax: String(MAX_NOVOS),
    retmode: "json",
    sort: "date",
  });
  const json = JSON.parse(await fetchTexto(`${EUTILS}/esearch.fcgi?${p}`));
  return json?.esearchresult?.idlist ?? [];
}

async function buscarArtigos(ids) {
  if (ids.length === 0) return [];
  const p = paramsEutils({ db: "pubmed", id: ids.join(","), retmode: "xml", rettype: "abstract" });
  const xml = await fetchTexto(`${EUTILS}/efetch.fcgi?${p}`, 60000);
  return parsePubmedXml(xml);
}

// ───────────────────────────── Tradutores ─────────────────────────────

async function googleTranslate(texto) {
  const partes = [];
  for (const chunk of chunkText(texto, 450)) {
    const url =
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=" +
      encodeURIComponent(chunk);
    const resp = JSON.parse(await fetchTexto(url, 8000));
    const traduzido = (resp?.[0] ?? []).map((seg) => seg?.[0] ?? "").join("");
    if (!traduzido.trim()) return null;
    partes.push(traduzido);
    await espera(150);
  }
  return partes.join(" ");
}

async function myMemoryTranslate(texto) {
  const partes = [];
  for (const chunk of chunkText(texto, 450)) {
    const url =
      "https://api.mymemory.translated.net/get?langpair=en|pt-BR&q=" + encodeURIComponent(chunk);
    const resp = JSON.parse(await fetchTexto(url, 8000));
    const traduzido = resp?.responseData?.translatedText ?? "";
    // Cota esgotada volta como texto de aviso, não como tradução.
    if (!traduzido.trim() || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(traduzido)) return null;
    partes.push(traduzido);
    await espera(150);
  }
  return partes.join(" ");
}

/** Argos em lote: traduz todos os textos de uma vez via processo python. */
function criarProvedorArgos() {
  let lote = null; // Map<string, string> preenchido sob demanda
  return {
    nome: "argos",
    async preparar(textos) {
      lote = new Map();
      await new Promise((resolvePromise) => {
        const proc = spawn("python3", [resolve(RAIZ, "scripts/novidades/translate_argos.py")], {
          stdio: ["pipe", "pipe", "ignore"],
        });
        let saida = "";
        proc.stdout.on("data", (d) => (saida += d));
        proc.on("error", () => resolvePromise());
        proc.on("close", () => {
          try {
            const arr = JSON.parse(saida || "[]");
            textos.forEach((t, i) => lote.set(t, typeof arr[i] === "string" ? arr[i] : ""));
          } catch {
            // Sem Argos utilizável: o provedor simplesmente falha item a item.
          }
          resolvePromise();
        });
        proc.stdin.end(JSON.stringify(textos));
      });
    },
    async traduzir(texto) {
      const r = lote?.get(texto);
      return r && r.trim() ? r : null;
    },
  };
}

async function traduzirArtigos(artigos) {
  if (process.env.NOVIDADES_SEM_TRADUCAO === "1") {
    return artigos.map((a) => ({ ...a, titulo: a.tituloOriginal, resumo: a.resumoOriginal, traduzido: false }));
  }
  const argos = criarProvedorArgos();
  const providers = [argos, { nome: "google", traduzir: googleTranslate }, { nome: "mymemory", traduzir: myMemoryTranslate }];

  // Argos traduz em lote (processo único); os demais são sob demanda.
  if (process.env.NOVIDADES_ARGOS === "1") {
    const textos = [];
    for (const a of artigos) {
      textos.push(a.tituloOriginal);
      if (a.resumoOriginal) textos.push(a.resumoOriginal.slice(0, RESUMO_MAX));
    }
    await argos.preparar(textos);
  } else {
    providers.shift(); // sem a flag, Argos nem entra na cadeia
  }

  const hoje = new Date().toISOString().slice(0, 10);
  const prontos = [];
  for (const a of artigos) {
    const titulo = await translateWithChain(a.tituloOriginal, providers);
    let resumo = { texto: a.resumoOriginal, traduzido: false };
    if (a.resumoOriginal) {
      resumo = await translateWithChain(a.resumoOriginal.slice(0, TRADUCAO_RESUMO_MAX), providers);
    }
    prontos.push({
      pmid: a.pmid,
      titulo: titulo.texto,
      tituloOriginal: a.tituloOriginal,
      autores: a.autores.slice(0, 8),
      periodico: a.periodico,
      dataPublicacao: a.dataPublicacao,
      resumo: resumo.texto,
      resumoOriginal: a.resumoOriginal.slice(0, RESUMO_MAX),
      traduzido: titulo.traduzido,
      doi: a.doi,
      url: a.url,
      coletadoEm: hoje,
      // Marcação de idade da fonte (MeSH → faixas do filtro da família);
      // sem descritor classificável, o campo nem é emitido (fail-closed).
      ...(a.faixasEtarias?.length ? { faixasEtarias: a.faixasEtarias } : {}),
    });
    console.log(`• PMID ${a.pmid} — ${titulo.traduzido ? `traduzido (${titulo.provedor})` : "original (sem tradutor disponível)"}`);
    await espera(120);
  }
  return prontos;
}

// ─────────────────────────────── Principal ─────────────────────────────

async function main() {
  let existentes = [];
  if (existsSync(SAIDA)) {
    try {
      existentes = JSON.parse(readFileSync(SAIDA, "utf8"))?.itens ?? [];
    } catch {
      existentes = [];
    }
  }
  const pmidsExistentes = new Set(existentes.map((i) => i.pmid));

  console.log(`Buscando no PubMed (janela de ${DIAS} dias, máx. ${MAX_NOVOS})…`);
  const ids = await buscarIds();
  console.log(`${ids.length} artigos encontrados.`);
  await espera(400);
  const encontrados = dedupeArtigos(await buscarArtigos(ids));
  const novos = encontrados.filter((a) => !pmidsExistentes.has(a.pmid));
  console.log(`${novos.length} novos para traduzir e publicar.`);

  const traduzidos = await traduzirArtigos(novos);
  const itens = mergeNovidades(existentes, traduzidos);
  const payload = {
    geradoEm: new Date().toISOString(),
    fonte: "PubMed (NCBI E-utilities)",
    itens,
  };
  writeFileSync(SAIDA, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log(`OK: ${itens.length} itens em ${SAIDA}`);
}

main().catch((erro) => {
  console.error(`FALHA no coletor de novidades: ${erro?.message ?? erro}`);
  process.exit(1);
});
