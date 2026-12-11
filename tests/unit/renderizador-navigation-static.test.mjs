import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
const read = (path) => readFileSync(path, "utf8");
const app = read("client/src/App.tsx");
const nav = read("client/src/data/navigation.ts");
const page = read("client/src/pages/renderizador.tsx");
test("Renderizador integra menu e roteador sem redirecionar a outro site", () => {
  assert.match(
    app,
    /const RenderizadorPage = lazy\(\(\) => import\("@\/pages\/renderizador"\)\)/,
  );
  assert.match(
    app,
    /<Route path="\/renderizador" component=\{RenderizadorPage\} \/>/,
  );
  assert.equal([...nav.matchAll(/href: "\/renderizador"/g)].length, 2);
  assert.match(read("client/src/security/knownRoutes.ts"), /"\/renderizador"/);
  assert.doesNotMatch(page, /chatgpt\.site|target="_blank"|window\.open/);
});
test("o Studio renderiza rascunhos locais com revisão, sem acesso ao prontuário", () => {
  assert.match(page, /import\(["\']jspdf["\']\)/);
  assert.match(page, /createPdfBlob\(jsPDF/);
  assert.match(page, /crypto\.subtle\.digest\(["\']SHA-256["\']/);
  assert.doesNotMatch(
    page,
    /postMessage|localStorage|sessionStorage|usePatient|\/api\//,
  );
  // Auth provides the scope alone; the renderer makes no clinical network writes.
  assert.match(page, /<RenderizadorSession key=\{scope\}/);
  assert.equal([...page.matchAll(/\bfetch\(/g)].length, 2, "only static visual assets are fetched directly");
  assert.equal([...page.matchAll(/\bfetch\(import\.meta\.env\.BASE_URL \+ "renderizador\//g)].length, 2);
  assert.match(page, /BASE_URL\s*\+\s*["\']renderizador\//);
});
test("o Studio não coleta, consulta nem incorpora a assinatura manuscrita", () => {
  assert.doesNotMatch(page, /loadOwnerPdfFacsimile|captureOwnerPdfScope|signature-store|prepareSignaturePng|signature-panel|accept="image\/png"/);
  assert.match(page, /handwritten_signature_applied: false/);
  assert.match(page, /handwritten_signature_source: "none"/);
  assert.match(page, /handwritten_signature_data_url_sha256: null/);
  // O transporte proprietário, utilizado por outros fluxos, continua somente leitura.
  const owner = read("client/src/lib/ownerPdfFacsimile.ts");
  assert.match(owner, /authFetch\("\/api\/me\/pdf-facsimile", \{ cache: "no-store", signal:/);
  assert.doesNotMatch(owner, /method: "(?:POST|PUT|PATCH)"|\bbody:/);
});
test("Cloudflare e Vercel permitem somente a prévia local de PDF no frame", () => {
  for (const path of ["client/public/_headers", "vercel.json"]) {
    assert.match(read(path), /frame-src 'self' blob:;/);
    assert.match(read(path), /frame-ancestors 'none'/);
  }
});

test("exporta apenas rascunho após computar hashes, sem declarar aceite ou QA", () => {
  assert.match(page, /releaseStatus: "draft"/);
  assert.match(page, /release_status: "draft_not_released"/);
  assert.match(page, /clinical_release_allowed: false/);
  assert.match(page, /medical_acceptance_at: null/);
  assert.match(page, /hasUnfilledTableTemplate\(structure\.markdown\)/);
  assert.doesNotMatch(page, /authorizeReviewedPdf|definitive_after_medical_review|releaseStatus: "definitive"|review_confirmed: true/);
  assert.equal([...page.matchAll(/manifest\?\.release_status !== "draft_not_released"/g)].length, 2);
  const hashes = "const [markdownHash, renderedHash, pdfHash]";
  assert.ok(page.indexOf(hashes) > -1);
  assert.ok(page.indexOf(hashes) < page.indexOf("URL.createObjectURL(blob)"));
  assert.match(page, /createPdfBlob\(jsPDF, prepared\.markdown,/);
  assert.match(page, /rendered_markdown_sha256: renderedHash/);
  assert.match(page, /hash\(await blob.arrayBuffer\(\)\)/);
  assert.match(page, /if \(job !== generation\.current\) return;/);
  assert.match(page, /const content = await f.text\(\);\s*if \(selection !== generation\.current\) return;/);
  assert.match(page, /<RenderizadorWindowsBridge \/>/);
});
