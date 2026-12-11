import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Dados 100% sintéticos. Prova que registros antigos da ficha aparecem com
// "Origem não registrada" por item, e que um registro novo não recebe o rótulo.
const PATIENT_ID = "paciente-sintetico-alfa";
const CLINIC_ID = "clinic-sintetica-alfa";
const legacyRecord = {
  id: "avaliacao-ficha-legada-1",
  clinicId: CLINIC_ID,
  patientId: PATIENT_ID,
  instrumentId: "tde-2-adaptado",
  instrumentVersion: "client-v1",
  status: "final",
  appliedAt: "2026-08-19T12:30:00.000Z",
  payload: { title: "TDE-2 Adaptado" },
  responses: [
    { question: "[Leitura] Lê sílabas simples (sintético)", answer: "Consegue" },
    { question: "[Escrita] Escreve o nome completo (sintético)", answer: "Com dificuldade" },
  ],
};
const currentRecord = {
  id: "avaliacao-ficha-atual-1",
  clinicId: CLINIC_ID,
  patientId: PATIENT_ID,
  instrumentId: "tde-2-adaptado",
  instrumentVersion: "ficha-pedagogica-v2",
  status: "final",
  appliedAt: "2026-08-20T12:30:00.000Z",
  payload: { title: "Ficha pedagógica autoral" },
  responses: [
    { question: "Contexto · idade cronológica (sintético)", answer: "8 anos" },
    { question: "[Leitura] Lê textos curtos (sintético)", answer: "Consegue · origem: observada pelo profissional" },
  ],
};

const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), {
  port: 0,
  apiHandler: createSyntheticClinicalApi({ assessments: [legacyRecord, currentRecord] }),
});
const results = [];
async function scenario(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, message: String(error.message).split("\n")[0] });
  }
}

let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript(data => {
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);

  await page.goto(server.origin + "/?next=%2Fpaciente%2F" + PATIENT_ID + "#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => !url.hash.startsWith("#/login"));
  await page.evaluate(id => { location.hash = "#/paciente/" + id; }, PATIENT_ID);
  await page.getByRole("tab", { name: "Respostas" }).waitFor();

  await scenario("registro antigo da ficha exibe 'Origem não registrada' em cada item", async () => {
    await page.getByRole("tab", { name: "Respostas" }).click();
    await page.getByText("TDE-2 Adaptado", { exact: true }).first().waitFor();
    // Dois itens no registro antigo; o registro atual não recebe o rótulo.
    assert.equal(await page.getByText("Origem não registrada", { exact: true }).count(), 2);
  });

  await scenario("registro atual mantém a origem gravada e não recebe o rótulo", async () => {
    assert.ok(await page.getByText(/origem: observada pelo profissional/).count() > 0, "origem gravada ausente");
  });

  await scenario("o registro completo também marca o registro antigo", async () => {
    await page.getByRole("tab", { name: "Registro completo" }).click();
    await page.getByText("Origem não registrada", { exact: true }).first().waitFor();
    assert.equal(await page.getByText("Origem não registrada", { exact: true }).count(), 2);
  });
} finally {
  await browser?.close();
  await server.close();
}

for (const result of results) {
  console.log(`${result.ok ? "PASS" : "FAIL"} ${result.name}${result.ok ? "" : ` — ${result.message}`}`);
}
const failed = results.filter(result => !result.ok).length;
console.log(`${results.length - failed}/${results.length} cenários verdes`);
process.exitCode = failed === 0 ? 0 : 1;
