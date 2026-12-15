// Contrato estático da Receita de Controle Especial (C1): campos legais, layout
// sem sobreposição do emitente, metadados ITI e trava de transição SNCR.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pages = ["client/src/pages/receita-c1.tsx", "client/src/pages/receita-c1-express.tsx"];
for (const path of pages) {
  const src = readFileSync(path, "utf8");
  // Portaria 06/1999 art. 85 (red. RDC 1.000/2025): paciente identificado por CPF ou passaporte.
  assert.match(src, /cpf: string;/, `${path}: campo CPF ausente`);
  assert.match(src, /CPF \(ou passaporte\)/, `${path}: rótulo CPF/passaporte ausente`);
  assert.match(src, /CPF\/PASSAPORTE/, `${path}: CPF fora do PDF`);
  // Tabela do paciente abaixo do quadro do emitente (que termina em top - 94).
  const tableY = Number(src.match(/const tableY = top - (\d+);/)?.[1]);
  const rows = Number(src.match(/height: rowH \* (\d)/)?.[1]);
  assert.ok(tableY - rows * 13 >= 94 + 4, `${path}: tabela sobrepõe a identificação do emitente`);
  // Título medido para caber na faixa bordô.
  assert.match(src, /widthOfTextAtSize\(tituloC1, tituloSize\)/, `${path}: título C1 sem ajuste de largura`);
  // OIDs ITI de prescrição e trava SNCR.
  if (path.endsWith("/receita-c1.tsx")) {
    assert.match(src, /healthDocument[=:]\s*\{\{?\s*kind: "prescricao"/, `${path}: metadados ITI ausentes`);
    assert.match(src, /signingBlockedReason=\{electronicRceBlockReason\(\) \?\? C1_UNVERIFIED_BLOCK_REASON\}/);
  } else {
    assert.match(src, /C1_UNVERIFIED_BLOCK_REASON/);
    assert.doesNotMatch(src, /signPdfWithP12|gerarEAssinar|Assinar e baixar C1/);
  }
  assert.match(src, /Identificação do comprador/, `${path}: bloco do comprador ausente na impressão`);
  assert.match(src, /Identificação do fornecedor/, `${path}: bloco do fornecedor ausente na impressão`);
}
const panel = readFileSync("client/src/components/AssinaturaIcpPanel.tsx", "utf8");
assert.match(panel, /disabled=\{!!busy \|\| \(!p12 && !accountCertificate\) \|\| !senha \|\| !!signingBlockedReason\}/);
assert.match(panel, /healthDocument,\n\s*\}\);/);
// Todo texto livre desenhado no PDF da receita passa por pdfSafe: pdf-lib (WinAnsi)
// lança em caractere fora do Latin-1 e a receita assinada não sai.
const expressPdf = readFileSync("client/src/pages/receita-c1-express.tsx", "utf8");
assert.doesNotMatch(expressPdf, /CID-10: \$\{f\.cid\}/);
assert.match(expressPdf, /CID-10: \$\{pdfSafe\(f\.cid\)\}/);
assert.doesNotMatch(expressPdf, /function _buildC1PdfBytes|function _canonicalExpressPayload/);

// HTML da prévia e de imprimir duas vias não é assinado e não é um PDF eletrônico.
const printHtml = expressPdf.slice(
  expressPdf.indexOf("function buildC1PrintHtml("),
  expressPdf.indexOf('export default function ReceitaC1Express'),
);
assert.match(printHtml, /Campo para assinatura manuscrita do prescritor/);
assert.match(printHtml, /Sem assinatura eletrônica/);
assert.doesNotMatch(printHtml, /PAdES|ICP-Brasil|validar\.iti|qrCode|qrcode/i);
assert.match(expressPdf, /document\.write\(buildC1PrintHtml\(form, issuer\)\)/);
assert.match(expressPdf, /srcDoc=\{buildC1PrintHtml\(form, issuer\)\}/);

console.log("[receita-c1-compliance] ✓ CPF, layout do emitente, metadados ITI e trava SNCR conectados.");
