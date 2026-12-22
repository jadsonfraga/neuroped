// Novidades em Neuropediatria — núcleo do coletor PubMed (scripts/novidades).
// Cobre: parsing do XML do efetch, deduplicação por PMID, mesclagem com o
// acervo existente (teto de itens, mais recentes primeiro), divisão de texto
// para tradução e a cadeia de tradução com fallback honesto (sem provedor
// disponível, o texto original volta marcado como não traduzido).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  parsePubmedXml,
  dedupeArtigos,
  mergeNovidades,
  chunkText,
  translateWithChain,
  buildSearchTerm,
  classifyAgeBands,
  extractAgeDescriptors,
  NOVIDADES_LIMIT,
} from "../../scripts/novidades/novidades-core.mjs";

const XML_FIXTURE = `<?xml version="1.0" ?>
<PubmedArticleSet>
  <PubmedArticle>
    <MedlineCitation>
      <PMID Version="1">39000001</PMID>
      <Article>
        <ArticleTitle>Advances in early autism intervention</ArticleTitle>
        <Abstract>
          <AbstractText Label="BACKGROUND">Early support matters.</AbstractText>
          <AbstractText Label="RESULTS">Children improved communication.</AbstractText>
        </Abstract>
        <AuthorList>
          <Author><LastName>Silva</LastName><ForeName>Ana</ForeName></Author>
          <Author><LastName>Smith</LastName><ForeName>John</ForeName></Author>
        </AuthorList>
        <Journal>
          <Title>Journal of Child Neurology</Title>
          <JournalIssue><PubDate><Year>2026</Year><Month>Dec</Month><Day>10</Day></PubDate></JournalIssue>
        </Journal>
        <ELocationID EIdType="doi">10.1000/xyz123</ELocationID>
      </Article>
    </MedlineCitation>
  </PubmedArticle>
  <PubmedArticle>
    <MedlineCitation>
      <PMID Version="1">39000002</PMID>
      <Article>
        <ArticleTitle>Seizure outcomes in childhood epilepsy</ArticleTitle>
        <AuthorList>
          <Author><LastName>Doe</LastName><ForeName>Jane</ForeName></Author>
        </AuthorList>
        <Journal>
          <Title>Epilepsia</Title>
          <JournalIssue><PubDate><Year>2026</Year><Month>Nov</Month></PubDate></JournalIssue>
        </Journal>
      </Article>
    </MedlineCitation>
  </PubmedArticle>
</PubmedArticleSet>`;

test("parsePubmedXml extrai título, autores, periódico, data, resumo e DOI", () => {
  const artigos = parsePubmedXml(XML_FIXTURE);
  assert.equal(artigos.length, 2);
  const [a, b] = artigos;
  assert.equal(a.pmid, "39000001");
  assert.equal(a.tituloOriginal, "Advances in early autism intervention");
  assert.deepEqual(a.autores, ["Ana Silva", "John Smith"]);
  assert.equal(a.periodico, "Journal of Child Neurology");
  assert.equal(a.dataPublicacao, "2026-12-10");
  assert.match(a.resumoOriginal, /Early support matters/);
  assert.match(a.resumoOriginal, /Children improved communication/);
  assert.equal(a.doi, "10.1000/xyz123");
  assert.equal(a.url, "https://pubmed.ncbi.nlm.nih.gov/39000001/");
  // Sem dia no XML: usa o primeiro dia do mês, sem inventar precisão.
  assert.equal(b.dataPublicacao, "2026-11-01");
  assert.equal(b.resumoOriginal, "");
});

const XML_MESH = `<?xml version="1.0" ?>
<PubmedArticleSet>
  <PubmedArticle>
    <MedlineCitation>
      <PMID Version="1">39000003</PMID>
      <Article>
        <ArticleTitle>Early language support in toddlers</ArticleTitle>
        <Journal>
          <Title>Developmental Medicine</Title>
          <JournalIssue><PubDate><Year>2026</Year><Month>Dec</Month></PubDate></JournalIssue>
        </Journal>
      </Article>
      <MeshHeadingList>
        <MeshHeading><DescriptorName UI="D007223" MajorTopicYN="N">Infant</DescriptorName></MeshHeading>
        <MeshHeading><DescriptorName UI="D002675" MajorTopicYN="N">Child, Preschool</DescriptorName></MeshHeading>
        <MeshHeading><DescriptorName UI="D006801" MajorTopicYN="N">Humans</DescriptorName></MeshHeading>
      </MeshHeadingList>
    </MedlineCitation>
  </PubmedArticle>
  <PubmedArticle>
    <MedlineCitation>
      <PMID Version="1">39000004</PMID>
      <Article>
        <ArticleTitle>Registry study without age indexing yet</ArticleTitle>
        <Journal>
          <Title>Registry Reports</Title>
          <JournalIssue><PubDate><Year>2026</Year><Month>Dec</Month></PubDate></JournalIssue>
        </Journal>
      </Article>
    </MedlineCitation>
  </PubmedArticle>
</PubmedArticleSet>`;

test("parsePubmedXml classifica faixas etárias a partir dos descritores MeSH da fonte", () => {
  const artigos = parsePubmedXml(XML_MESH);
  assert.equal(artigos.length, 2);
  // Infant (1–23 meses) → 0-1; Child, Preschool (2–5 anos) → 2-3 e 4-5.
  assert.deepEqual(artigos[0].faixasEtarias, ["0-1", "2-3", "4-5"]);
  // Sem MeshHeadingList: o campo nem existe (fail-closed na família).
  assert.equal("faixasEtarias" in artigos[1], false);
});

test("classifyAgeBands mapeia descritores MeSH para as faixas do filtro da família", () => {
  assert.deepEqual(classifyAgeBands(["Infant, Newborn"]), ["0-1"]);
  assert.deepEqual(classifyAgeBands(["Infant"]), ["0-1"]);
  assert.deepEqual(classifyAgeBands(["Child, Preschool"]), ["2-3", "4-5"]);
  assert.deepEqual(classifyAgeBands(["Child"]), ["6-9", "10-13"]);
  // Adolescent (13–18 anos) intersecta 10-13 (13), 14-17 e 18+ (18).
  assert.deepEqual(classifyAgeBands(["Adolescent"]), ["10-13", "14-17", "18+"]);
  assert.deepEqual(classifyAgeBands(["Adult"]), ["18+"]);
  assert.deepEqual(classifyAgeBands(["Young Adult", "Aged"]), ["18+"]);
  // União ordenada, sem duplicar.
  assert.deepEqual(classifyAgeBands(["Child", "Infant"]), ["0-1", "6-9", "10-13"]);
  // Descritor que não é de idade (ou desconhecido) não classifica nada.
  assert.deepEqual(classifyAgeBands(["Humans", "Epilepsy"]), []);
  assert.deepEqual(classifyAgeBands([]), []);
});

test("extractAgeDescriptors só lê a MeshHeadingList e ignora não-idades", () => {
  const bloco = `<MeshHeadingList>
      <MeshHeading><DescriptorName UI="D000293">Adolescent</DescriptorName><QualifierName>therapy</QualifierName></MeshHeading>
      <MeshHeading><DescriptorName UI="D006801">Humans</DescriptorName></MeshHeading>
    </MeshHeadingList>`;
  assert.deepEqual(extractAgeDescriptors(bloco), ["Adolescent"]);
  assert.deepEqual(extractAgeDescriptors("<ArticleTitle>x</ArticleTitle>"), []);
});

test("parsePubmedXml com XML vazio ou inválido devolve lista vazia", () => {
  assert.deepEqual(parsePubmedXml(""), []);
  assert.deepEqual(parsePubmedXml("<html>erro</html>"), []);
});

test("dedupeArtigos remove PMIDs repetidos mantendo a primeira ocorrência", () => {
  const lista = [
    { pmid: "1", tituloOriginal: "A" },
    { pmid: "2", tituloOriginal: "B" },
    { pmid: "1", tituloOriginal: "A repetido" },
    { pmid: "", tituloOriginal: "sem id" },
  ];
  const out = dedupeArtigos(lista);
  assert.deepEqual(out.map((x) => x.pmid), ["1", "2"]);
  assert.equal(out[0].tituloOriginal, "A");
});

test("mergeNovidades prioriza os mais recentes, deduplica e respeita o teto", () => {
  const antigos = [
    { pmid: "10", dataPublicacao: "2026-12-01" },
    { pmid: "11", dataPublicacao: "2026-11-20" },
  ];
  const novos = [
    { pmid: "12", dataPublicacao: "2026-12-15" },
    { pmid: "10", dataPublicacao: "2026-12-01" },
  ];
  const merged = mergeNovidades(antigos, novos, 2);
  assert.deepEqual(merged.map((x) => x.pmid), ["12", "10"]);
  assert.ok(NOVIDADES_LIMIT >= 1 && NOVIDADES_LIMIT <= 50);
});

test("mergeNovidades remove resumos legados sem perder referências e faixas", () => {
  const [item] = mergeNovidades([{ pmid: "1", titulo: "Título", url: "https://pubmed.ncbi.nlm.nih.gov/1/", periodico: "Revista", faixasEtarias: ["2-3"], resumo: "tradução", resumoOriginal: "abstract" }], []);
  assert.equal("resumo" in item, false);
  assert.equal("resumoOriginal" in item, false);
  assert.equal(item.titulo, "Título");
  assert.deepEqual(item.faixasEtarias, ["2-3"]);
});

test("JSON público versionado contém referências sem resumos", () => {
  const payload = JSON.parse(readFileSync(new URL("../../client/public/data/novidades.json", import.meta.url), "utf8"));
  assert.ok(payload.itens.length > 0);
  for (const item of payload.itens) {
    assert.ok(item.titulo && item.periodico && item.url);
    assert.equal("resumo" in item, false);
    assert.equal("resumoOriginal" in item, false);
  }
});

test("chunkText divide textos longos sem cortar palavras e sem perder conteúdo", () => {
  const texto = "Frase um é curta. " + "Palavra ".repeat(200) + "Fim.";
  const partes = chunkText(texto, 120);
  assert.ok(partes.length > 1);
  for (const p of partes) assert.ok(p.length <= 120, `parte maior que o teto: ${p.length}`);
  assert.equal(partes.join(" ").replace(/\s+/g, " ").trim(), texto.replace(/\s+/g, " ").trim());
  assert.deepEqual(chunkText("", 100), []);
  assert.deepEqual(chunkText("curto", 100), ["curto"]);
});

test("translateWithChain usa o primeiro provedor que responde", async () => {
  const providers = [
    { nome: "falha", traduzir: async () => null },
    { nome: "ok", traduzir: async (t) => `PT:${t}` },
    { nome: "nunca", traduzir: async () => "tarde demais" },
  ];
  const r = await translateWithChain("Hello", providers);
  assert.equal(r.texto, "PT:Hello");
  assert.equal(r.traduzido, true);
  assert.equal(r.provedor, "ok");
});

test("translateWithChain sem provedor devolve o original marcado como não traduzido", async () => {
  const providers = [
    { nome: "falha", traduzir: async () => { throw new Error("rede"); } },
    { nome: "vazio", traduzir: async () => "   " },
  ];
  const r = await translateWithChain("Original text", providers);
  assert.equal(r.texto, "Original text");
  assert.equal(r.traduzido, false);
  assert.equal(r.provedor, null);
});

test("buildSearchTerm cobre os temas do usuário e janela de dias", () => {
  const term = buildSearchTerm(14);
  for (const tema of ["autism", "ADHD", "epilep", "neurodevelopment", "language", "learning", "neurology"]) {
    assert.ok(term.toLowerCase().includes(tema.toLowerCase()), `tema ausente: ${tema}`);
  }
  assert.match(term, /\[dp\]/);
});
