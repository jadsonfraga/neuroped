// Editor de Laudos (/laudo-neuroped): contrato estático do rascunho local,
// da guarda de PDF e da confirmação de limpeza. Sem navegador: lê a fonte da
// página e confere que as peças testadas em tests/laudo estão de fato ligadas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const pagina = read("client/src/pages/laudo-neuroped.tsx");

test("editor restaura e salva o rascunho local pela chave do vínculo", () => {
  assert.match(pagina, /chaveRascunhoEditorLaudo/);
  assert.match(pagina, /lerRascunhoEditorLaudo/);
  assert.match(pagina, /serializarRascunhoEditorLaudo/);
  assert.match(pagina, /localStorage\.setItem\(chaveRascunho/);
  assert.match(pagina, /localStorage\.removeItem\(chaveRascunho\)/);
});

test("buildPdf do editor falha fechado sem texto, nos dois modos", () => {
  assert.match(pagina, /exigirTextoParaPdf\(texto\)/);
  assert.doesNotMatch(pagina, /texto\.trim\(\) \|\| "Sem conteudo informado\."/);
});

test("limpar o editor com conteúdo pede confirmação antes de apagar", () => {
  assert.match(pagina, /window\.confirm\("Limpar todos os campos e o texto do laudo\?/);
});

test("editor avisa quando os campos mudam depois da geração do texto", () => {
  assert.match(pagina, /textoLaudoDesatualizado/);
  assert.match(pagina, /Os campos clínicos mudaram depois da última geração/);
});

test("paraTexto compõe a abertura (inicial) dos blocos de parágrafo", () => {
  const paraTexto = read("client/src/lib/laudo/paraTexto.ts");
  assert.match(paraTexto, /b\.inicial/);
  const types = read("client/src/lib/laudo/types.ts");
  assert.match(types, /tipo: "p"; inicial\?: string/);
});
