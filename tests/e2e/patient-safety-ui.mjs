import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dist = ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "populated", userRole: "professional", multiTenant: true }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  const writes = [];
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/live/patients") writes.push(request.url());
  });
  await page.goto(server.origin + "/?next=%2Fpacientes#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/pacientes");
  await page.getByRole("heading", { name: "Paciente Sintético Alfa" }).waitFor();

  await page.getByTestId("button-new-patient").click();
  const form = page.getByRole("dialog", { name: "Novo Paciente" });
  await form.getByTestId("input-patient-name").fill("Paciente sintético com data futura");
  const birth = form.getByTestId("input-patient-birth");
  const today = await birth.getAttribute("max");
  assert.match(today ?? "", /^\d{4}-\d{2}-\d{2}$/);
  const future = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  await birth.fill(future);
  await form.getByTestId("button-save-patient").click();
  await page.getByText("Data de nascimento não pode estar no futuro.").waitFor();
  assert.equal(writes.length, 0, "o navegador não envia cadastro com nascimento futuro");
  await form.getByRole("button", { name: "Fechar" }).click();

  await page.getByRole("button", { name: "Arquivar cadastro de Paciente Sintético Alfa" }).click();
  const archive = page.getByRole("alertdialog", { name: "Arquivar Paciente Sintético Alfa?" });
  await archive.getByText(/exclusão definitiva é um processo separado/).waitFor();
  await archive.getByRole("button", { name: "Arquivar", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Excluir cadastro de Paciente Sintético Alfa" }).count(), 0);
  console.log("Paciente LIVE: futuro bloqueado no cliente e arquivamento descrito sem promessa de exclusão.");
  await context.close();
} finally {
  await browser.close();
  await server.close();
}
