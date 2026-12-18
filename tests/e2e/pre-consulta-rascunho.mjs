import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Testa a interface do PRÉ; persistência real, exportação e expiração do
// token são verificadas separadamente no teste do backend.
const scenario = { patients: "empty", expiredSession: false };
const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi(scenario) });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 900, height: 900 } });
  await context.addInitScript(values => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key,value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", r => r.request().url().startsWith(server.origin + "/") ? r.continue() : r.abort());
  const page = await context.newPage();
  const writes = [];
  const errors = [];
  const facsimile = [];
  context.on("request", r => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith("/api/") && !path.startsWith("/api/auth/") && !["GET","HEAD"].includes(r.method())) writes.push(path);
    if (path.startsWith("/api/") && /facsimile/i.test(path)) facsimile.push(path);
  });
  page.on("pageerror", error => errors.push(error.message));
  const visit = server.origin + "/?next=%2Fpre-consulta#/login";
  await page.goto(visit);
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const heading = page.getByRole("heading", { name: "Pré-consulta guiada" });
  await heading.waitFor();
  const name = page.locator("#pre-consulta-paciente");
  const notes = page.locator("#pre-consulta-observacoes");
  const summary = page.getByRole("region", { name: "Resumo para o médico" });
  await name.fill("Pessoa Fictícia Lima Alfa");
  await notes.fill("Rascunho não confirmado de Alfa");
  assert.match(await summary.innerText(), /Rascunho não confirmado de Alfa/);
  assert.equal(await page.getByTestId("pre-consulta-salvar-prontuario").count(), 0);
  assert.equal(await page.getByRole("button", { name: "Salvar pré-consulta", exact: true }).count(), 0);
  const popup = context.waitForEvent("page");
  await page.getByRole("button", { name: "Imprimir", exact:true }).click();
  const print = await popup;
  const preview = await print.locator("#report").innerText();
  assert.match(preview, /^RASCUNHO · NÃO LIBERADO/);
  assert.match(preview, /Pessoa Fictícia Lima Alfa/);
  assert.doesNotMatch(preview, /Pessoa Fictícia Lima Alba/);
  assert.equal(await print.locator("[data-owner-facsimile]").count(),0);
  await print.close();

  // A troca de identidade declarada não pode herdar o corpo digitado.
  await page.reload();
  await heading.waitFor();
  assert.equal(await name.inputValue(),"");
  assert.equal(await notes.inputValue(),"");
  await name.fill("Pessoa Fictícia Lima Alba");
  await notes.fill("Rascunho não confirmado de Alba");
  assert.match(await summary.innerText(), /Rascunho não confirmado de Alba/);
  assert.doesNotMatch(await summary.innerText(), /Rascunho não confirmado de Alfa/);
  const expire = async route => route.fulfill({ status:401, json:{error:"Sessão fictícia expirada"} });
  await page.route("**/api/auth/me", expire);
  await page.route("**/api/auth/refresh", expire);
  const unauthorized = page.waitForResponse(r =>
    new URL(r.url()).pathname === "/api/auth/me" && r.status() === 401);
  await page.reload();
  await unauthorized;
  await page.waitForFunction(() =>
    Boolean(document.querySelector("#login-email") || document.querySelector("#pre-consulta-paciente")));
  if (await name.isVisible()) {
    assert.equal(await name.inputValue(), "");
    assert.equal(await notes.inputValue(), "");
  }
  assert.doesNotMatch(await page.locator("body").innerText(), /Rascunho não confirmado/);
  assert.deepEqual(writes,[]);
  assert.deepEqual(facsimile,[]);
  assert.deepEqual(errors,[]);
  console.log("PRÉ: rascunho sem lançamento ou assinatura, isolamento após recarga dos quase homônimos e nenhum rascunho reapresentado na expiração simulada.");
} finally {
  await browser?.close();
  await server.close();
}
