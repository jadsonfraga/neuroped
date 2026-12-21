// Novidades em Neuropediatria — leitura do JSON público no cliente.
// A página precisa sobreviver a JSON vazio, ausente ou malformado sem quebrar:
// nesses casos a lista é vazia e a tela mostra o estado vazio.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseNovidadesPayload,
  formatNovidadeData,
  type NovidadeItem,
} from "../../client/src/lib/novidades.ts";

const itemValido: NovidadeItem = {
  pmid: "39000001",
  titulo: "Avanços na intervenção precoce no autismo",
  tituloOriginal: "Advances in early autism intervention",
  autores: ["Ana Silva", "John Smith"],
  periodico: "Journal of Child Neurology",
  dataPublicacao: "2026-12-10",
  traduzido: true,
  doi: "10.1000/xyz123",
  url: "https://pubmed.ncbi.nlm.nih.gov/39000001/",
  coletadoEm: "2026-12-17",
};

test("parseNovidadesPayload aceita o formato gerado pelo coletor", () => {
  const payload = { geradoEm: "2026-12-17T09:00:00.000Z", fonte: "PubMed", itens: [{ ...itemValido, resumo: "legado", resumoOriginal: "legacy" }] };
  const out = parseNovidadesPayload(payload);
  assert.equal(out.itens.length, 1);
  assert.equal(out.itens[0].pmid, "39000001");
  assert.equal(out.geradoEm, "2026-12-17T09:00:00.000Z");
  assert.equal("resumo" in out.itens[0], false);
  assert.equal("resumoOriginal" in out.itens[0], false);
});

test("parseNovidadesPayload trata vazio/ausente/malformado como lista vazia", () => {
  for (const ruim of [null, undefined, {}, { itens: "não" }, { itens: [null, 42, {}] }, "texto"]) {
    const out = parseNovidadesPayload(ruim as unknown);
    assert.deepEqual(out.itens, []);
  }
});

test("parseNovidadesPayload descarta itens sem título ou sem link da fonte", () => {
  const semTitulo = { ...itemValido, pmid: "1", titulo: "", tituloOriginal: "" };
  const semUrl = { ...itemValido, pmid: "2", url: "" };
  const out = parseNovidadesPayload({ itens: [semTitulo, semUrl, itemValido] });
  assert.deepEqual(out.itens.map((i) => i.pmid), ["39000001"]);
});

test("formatNovidadeData formata em pt-BR e tolera data inválida", () => {
  assert.match(formatNovidadeData("2026-12-10"), /10 de dez/i);
  assert.equal(formatNovidadeData(""), "");
  assert.equal(formatNovidadeData("não-é-data"), "");
});
