// Editor de Laudos: contrato estático do gate de emissão do PDF
// (decisão do titular, 2026-12-20 — mesmo gate do Renderizador:
// auditoria 5-A + aprovação explícita ligada ao hash do texto).
// Sem navegador: lê a fonte da página e confere que as peças testadas em
// tests/laudo estão de fato ligadas aos dois caminhos de emissão.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const pagina = read("client/src/pages/laudo-neuroped.tsx");

test("editor importa o gate de emissão e o ato de aprovação", () => {
  assert.match(pagina, /emissaoEditor/);
  assert.match(pagina, /criarAprovacaoEditorPdf/);
  assert.match(pagina, /exigirPdfEditorLiberado/);
  assert.match(pagina, /Aprovar este texto para PDF/);
});

test("buildPdf do painel ICP passa pelo gate antes de montar o documento", () => {
  const buildPdf = pagina.slice(pagina.indexOf("buildPdf={async () => {"));
  const gate = buildPdf.indexOf("exigirPdfEditorLiberado");
  const monta = buildPdf.indexOf("buildDocumentPdf");
  assert.ok(gate > -1, "buildPdf precisa chamar o gate de emissão");
  assert.ok(monta > gate, "o gate precisa vir antes de buildDocumentPdf");
});

test("imprimir/salvar PDF passa pelo gate antes de abrir a janela", () => {
  const handlePrint = pagina.slice(
    pagina.indexOf("const handlePrint"),
    pagina.indexOf("const filename"),
  );
  assert.match(handlePrint, /exigirPdfEditorLiberado/);
  assert.ok(
    handlePrint.indexOf("exigirPdfEditorLiberado") < handlePrint.indexOf("window.open"),
    "o gate precisa vir antes de window.open",
  );
});
