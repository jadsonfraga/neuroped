import { testCard } from "../fixtures/owner-pdf-test-card.mjs";
/**
 * PANT renderer E2E: authenticates with a synthetic account, inserts an
 * explicit table and proves the Studio never labels a local artifact as
 * definitive, even when a synthetic owner PNG is available.
 * Uses synthetic text only and performs no clinical writes.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import {
  createSyntheticClinicalApi,
  SYNTHETIC_CREDENTIALS,
} from "../../scripts/lib/synthetic-clinical-api.mjs";
import { structuredTableTemplate } from "../../client/src/lib/renderizador/table-editor.mjs";

const artifactDir = process.env.PANT_RENDERIZADOR_ARTIFACT_DIR || "/tmp/pant-renderizador-e2e";
await mkdir(artifactDir, { recursive: true });
const ownerPng = testCard();
const syntheticApi = createSyntheticClinicalApi({ patients: "empty", appOwner: true });
let assetReads = 0;
const server = await startStaticServer("dist/public", {
  port: 0,
  apiHandler(request, response, pathname, searchParams) {
    if (ownerPng && pathname === "/api/me/pdf-facsimile" && request.method === "GET") {
      assetReads += 1;
      assert.ok(request.headers.authorization?.startsWith("Bearer "));
      response.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "no-store" });
      response.end(ownerPng);
      return true;
    }
    return syntheticApi(request, response, pathname, searchParams);
  },
});
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ acceptDownloads: true, reducedMotion: "reduce" });
await context.addInitScript(() => {
  const nativeGet = Storage.prototype.getItem;
  Storage.prototype.getItem = function(key) {
    if (String(key).startsWith("neuroped.renderizador.assinatura.")) {
      window.__pantLegacySignatureReads = (window.__pantLegacySignatureReads || 0) + 1;
    }
    return nativeGet.call(this, key);
  };
});
const page = await context.newPage();
const errors = [];
const clinicalWrites = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("request", (request) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method()) &&
      /\/api\//.test(request.url()) && !/\/api\/auth\//.test(request.url())) {
    clinicalWrites.push(request.method() + " " + new URL(request.url()).pathname);
  }
});

async function downloadedBytes(button) {
  const pending = page.waitForEvent("download");
  await button.click();
  const download = await pending;
  assert.ok(download.suggestedFilename().toLowerCase().endsWith(".pdf"));
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}
function pdfPages(bytes) {
  return (bytes.toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length;
}

async function verifyNonOwnerDenied() {
  const nonOwnerServer = await startStaticServer("dist/public", {
    port: 0,
    apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "admin" }),
  });
  const nonOwnerContext = await browser.newContext({ serviceWorkers: "block" });
  try {
    await nonOwnerContext.addInitScript((storage) => {
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
    }, ACCEPTED_FIRST_VISIT_STORAGE);
    const restrictedPage = await nonOwnerContext.newPage();
    await restrictedPage.goto(nonOwnerServer.origin + "/#/renderizador");
    await restrictedPage.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await restrictedPage.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await restrictedPage.getByTestId("login-form").locator('button[type="submit"]').click();
    await restrictedPage.getByRole("heading", { name: "Acesso não autorizado" }).waitFor();
    assert.equal(await restrictedPage.locator('a[href$="/renderizador"]').count(), 0);
    assert.equal(await restrictedPage.getByLabel("Markdown do laudo").count(), 0);
  } finally {
    await nonOwnerContext.close();
    await nonOwnerServer.close();
  }
}

try {
  await verifyNonOwnerDenied();
  await page.goto(server.origin + "/", { waitUntil: "domcontentloaded" });
  await page.evaluate((storage) => {
    for (const [key, value] of Object.entries(storage)) window.localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await page.goto(server.origin + "/#/renderizador", { waitUntil: "domcontentloaded" });
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  await page.getByRole("heading", { name: "Renderizador" }).waitFor({ timeout: 20000 });
  assert.ok(await page.locator('a[href$="/renderizador"]').count());
  assert.equal(await page.getByTestId("signature-panel").count(), 0, "Studio não deve oferecer cadastro de assinatura para emissão");
  await page.getByTestId("pant-studio-draft-only").getByText(/emissão definitiva indisponível/i).waitFor();

  // Texto colado sem nenhum "#": deve gerar a prévia com estrutura automática.
  const plainEditor = page.getByLabel("Markdown do laudo");
  await plainEditor.fill([
    "DOCUMENTO DEMONSTRATIVO",
    "Texto sintético de demonstração colado sem marcação, apenas para teste do fluxo.",
    "Intervenção\tFrequência",
    "Exemplo\t1 h/semana",
  ].join("\n"));
  await page.locator('input[placeholder="Nome completo"]').fill("Paciente Demonstrativo");
  await page.getByRole("button", { name: "Gerar prévia PDF" }).click();
  await page.locator('iframe[title="Prévia integral do PDF"]').waitFor({ timeout: 20000 });
  await page.getByRole("status").filter({ hasText: "todas as palavras preservadas" }).waitFor();
  assert.equal(await page.getByRole("alert").count(), 0, "texto sem # não pode ser bloqueado");
  await page.getByText("Ver os 1 títulos usados no PDF").click();
  assert.equal(await page.locator(".structure-titles li").first().textContent(), "DOCUMENTO DEMONSTRATIVO",
    "a tela mostra as linhas que viraram título");

  // Quadro de terapias do texto padrão (#1385/#1386): prescrição em texto livre não é bloqueada
  // e o quadro é enquadrado automaticamente em tabela, sem alterar nenhuma palavra.
  const prescriptionEditor = page.getByLabel("Markdown do laudo");
  await prescriptionEditor.fill([
    "QUADRO DE TERAPIAS",
    "Terapia  Carga  Responsável  Objetivo",
    "Fonoaudiologia  2 h/semana  Fonoaudióloga  Exemplo sintético",
    "Psicoterapia  1 h/semana  Psicóloga  Exemplo sintético",
  ].join("\n"));
  await page.getByRole("button", { name: "Gerar prévia PDF" }).click();
  await page.locator('iframe[title="Prévia integral do PDF"]').waitFor({ timeout: 20000 });
  await page.getByRole("status").filter({ hasText: "1 tabela(s) convertida(s)" }).waitFor();
  assert.equal(await page.getByRole("alert").count(), 0, "quadro de terapias do texto padrão não pode ser bloqueado");

  const markdown = [
    "# Documento demonstrativo",
    "",
    "+++Observação de teste+++ sem conteúdo clínico real.",
    "",
    "## Plano demonstrativo",
    "",
    "==Revisar manualmente== antes da liberação.",
  ].join("\n");
  const editor = page.getByLabel("Markdown do laudo");
  await editor.fill(markdown);
  await page.locator('input[placeholder="Nome completo"]').fill("Paciente Demonstrativo");

  // Campos de exemplo permanecem visíveis no rascunho, mas são sinalizados.
  await editor.fill(markdown + "\n\n" + structuredTableTemplate());
  await page.getByRole("button", { name: "Gerar prévia PDF" }).click();
  await page.locator('iframe[title="Prévia integral do PDF"]').waitFor({ timeout: 20000 });
  await page.getByTestId("pant-studio-placeholders").waitFor();
  const completed = (await editor.inputValue())
    .replaceAll("Cabeçalho 1", "Intervenção")
    .replaceAll("Cabeçalho 2", "Frequência")
    .replaceAll("Cabeçalho 3", "Objetivo")
    .replaceAll("[preencher]", "Exemplo sintético");
  await editor.fill(completed);
  await page.getByRole("button", { name: "Gerar prévia PDF" }).click();
  await page.locator('iframe[title="Prévia integral do PDF"]').waitFor({ timeout: 20000 });
  assert.equal(await page.getByTestId("pant-studio-placeholders").count(), 0);
  const draft = await downloadedBytes(page.getByRole("button", { name: /Baixar PDF de rascunho/ }));
  assert.ok(draft.name.includes("RASCUNHO_NAO_LIBERADO"));
  assert.equal(draft.bytes.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdfPages(draft.bytes) >= 2, "rascunho precisa conter capa e página de conteúdo");
  const previewSource = (await page.getByTitle("Prévia integral do PDF").getAttribute("src")).split("#", 1)[0];
  const previewBytes = Buffer.from(await page.evaluate(async src => [...new Uint8Array(await (await fetch(src)).arrayBuffer())], previewSource));
  assert.deepEqual(previewBytes, draft.bytes, "o download deve conter os bytes exatos da prévia");

  assert.equal(await page.getByRole("checkbox", { name: /Autorizo esta versão/ }).count(), 0);
  assert.equal(await page.getByRole("button", { name: "Baixar PDF", exact: true }).count(), 0);
  assert.equal(await page.getByText("Versão definitiva liberada").count(), 0);
  assert.equal(assetReads, 0, "o Studio não busca imagem privada, mesmo se a API a disponibilizar");
  assert.equal(await page.evaluate(() => window.__pantLegacySignatureReads || 0), 0, "o Studio não consulta armazenamento legado de assinatura");

  const manifestPending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar manifesto do rascunho" }).click();
  const manifestDownload = await manifestPending;
  assert.equal(manifestDownload.suggestedFilename(), "PANT_manifesto_RASCUNHO_NAO_LIBERADO.json");
  const manifest = JSON.parse(await readFile(await manifestDownload.path(), "utf8"));
  assert.equal(manifest.release_status, "draft_not_released");
  assert.equal(manifest.clinical_release_allowed, false);
  assert.equal(manifest.medical_acceptance_at, null);
  assert.equal(manifest.handwritten_signature_applied, false);
  assert.equal(manifest.pdf_sha256, createHash("sha256").update(draft.bytes).digest("hex"));
  assert.equal(manifest.markdown_sha256, createHash("sha256").update(completed).digest("hex"));
  assert.deepEqual(errors, [], "sem exceções JavaScript no fluxo de geração");
  assert.deepEqual(clinicalWrites, [], "geração local não grava dados clínicos no backend");

  // Alteração invalida ambos os downloads, não apenas a prévia.
  await editor.fill(completed + "\nAlteração sintética.");
  assert.equal(await page.getByRole("button", { name: /Baixar PDF de rascunho/ }).count(), 0);
  assert.equal(await page.getByRole("button", { name: "Baixar manifesto do rascunho" }).count(), 0);

  await writeFile(artifactDir + "/draft-test-only.pdf", draft.bytes);
  await writeFile(artifactDir + "/result.json", JSON.stringify({
    passed: true,
    draft: { filename: draft.name, pages: pdfPages(draft.bytes) },
    manifest_hash_matches_draft_pdf: true,
    clinical_release_allowed: false,
    javascript_errors: errors,
    clinical_writes: clinicalWrites,
  }, null, 2));
  console.log("✓ PANT Studio E2E: rascunho e manifesto dos mesmos bytes, sem assinatura ou emissão clínica");
} catch (error) {
  await page.screenshot({ path: artifactDir + "/failure.png", fullPage: true }).catch(() => {});
  await writeFile(artifactDir + "/failure.txt", String(error.stack || error));
  throw error;
} finally {
  await context.close();
  await browser.close();
  await server.close();
}
