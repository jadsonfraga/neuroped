// Editor de Laudos: contrato estático da trava de emissão sobre QA de
// doutrina REPROVADO (decisão do titular, 2026-12-20 — fases 2b/2c).
// Sem navegador: lê as fontes e confere que a trava testada em
// tests/laudo está ligada aos dois caminhos de emissão, DEPOIS do gate
// do PDF, e que o ato de confirmação do titular existe na página.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const pagina = read("client/src/pages/laudo-neuroped.tsx");
const lib = read("client/src/lib/laudo/emissaoEditor.ts");

test("a trava valida o papel pela matriz única (clinical.write)", () => {
  assert.match(lib, /roleHasPermission/);
  assert.match(lib, /"clinical\.write"/);
  assert.match(lib, /papelPodeConfirmarEmissaoQa/);
});

test("editor importa a trava de QA e o ato de confirmação do titular", () => {
  assert.match(pagina, /exigirEmissaoQaLiberada/);
  assert.match(pagina, /criarConfirmacaoEmissaoQa/);
  assert.match(pagina, /Confirmar emissão com QA reprovado/);
});

test("handlePrint: gate do PDF primeiro, trava de QA depois, janela por último", () => {
  const handlePrint = pagina.slice(
    pagina.indexOf("const handlePrint"),
    pagina.indexOf("const filename"),
  );
  const gatePdf = handlePrint.indexOf("exigirPdfEditorLiberado");
  const travaQa = handlePrint.indexOf("exigirEmissaoQaLiberada");
  const janela = handlePrint.indexOf("window.open");
  assert.ok(gatePdf > -1 && travaQa > gatePdf, "a trava de QA vem depois do gate do PDF");
  assert.ok(janela > travaQa, "a trava de QA vem antes de abrir a janela");
});

test("buildPdf do painel ICP: gate do PDF primeiro, trava de QA antes de montar o documento", () => {
  const buildPdf = pagina.slice(pagina.indexOf("buildPdf={async () => {"));
  const gatePdf = buildPdf.indexOf("exigirPdfEditorLiberado");
  const travaQa = buildPdf.indexOf("exigirEmissaoQaLiberada");
  const monta = buildPdf.indexOf("buildDocumentPdf");
  assert.ok(gatePdf > -1 && travaQa > gatePdf, "a trava de QA vem depois do gate do PDF");
  assert.ok(monta > travaQa, "a trava de QA vem antes de buildDocumentPdf");
});
