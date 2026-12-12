// E2E: identificador do paciente fora da URL (dossiê 11/12/2026, P1).
// API sintética local, pacientes fictícios; nenhuma rede externa.
// Prova: o patientId sai da barra de endereço, o prontuário continua no paciente
// certo, sobrevive ao recarregamento, e o login não leva o identificador no next=.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { startStaticServer, auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dir = process.env.PATIENTID_ARTIFACT_DIR || "/tmp/patientid-fora-da-url";
await mkdir(dir, { recursive: true });
const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "populated" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const ALFA = { id: "paciente-sintetico-alfa", name: "Paciente Sintético Alfa" };
const BRAVO = { id: "paciente-sintetico-bravo", name: "Paciente Sintético Bravo" };

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  await context.addInitScript((st) => { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  const errors = [];
  const documents = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => { if (r.isNavigationRequest()) documents.push(r.url()); });
  return { context, page, errors, documents };
}

async function login(page) {
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
}

// O nome do paciente aparece no campo de identificação ou no texto da ficha.
async function waitPatientShown(page, name) {
  await page.getByTestId("prontuario-shell").waitFor({ timeout: 20000 });
  await page.waitForFunction((expected) => {
    const shell = document.querySelector('[data-testid="prontuario-shell"]');
    if (!shell) return false;
    if ([...shell.querySelectorAll("input")].some((input) => input.value === expected)) return true;
    return (shell.textContent || "").includes(expected);
  }, name, { timeout: 20000 });
}

const statePatient = (page) => page.evaluate(() => history.state?.npRouteParams?.patientId ?? null);

try {
  // 1. Sessão aberta, navegação para o prontuário com patientId na URL.
  const a = await newPage();
  await a.page.goto(`${server.origin}/#/agenda`);
  await login(a.page);
  await a.page.waitForURL((url) => url.hash === "#/agenda", { timeout: 20000 });
  await a.page.evaluate((id) => { location.hash = `#/prontuario?patientId=${id}`; }, ALFA.id);
  await a.page.waitForURL((url) => url.hash.startsWith("#/prontuario") && !url.href.includes("patientId="), { timeout: 15000 });
  assert.equal(await statePatient(a.page), ALFA.id, "o paciente fica no estado do histórico");
  await waitPatientShown(a.page, ALFA.name);

  // 2. Recarregar: a URL enviada ao servidor não tem o identificador e o paciente continua.
  await a.page.reload();
  await waitPatientShown(a.page, ALFA.name);
  assert.doesNotMatch(a.page.url(), /patientId=/);
  assert.equal(await statePatient(a.page), ALFA.id);
  for (const url of a.documents) assert.doesNotMatch(url, /patientId=|paciente-sintetico/, `nenhuma requisição de página leva o paciente: ${url}`);

  // 3. Voltar e avançar não trocam de paciente.
  await a.page.evaluate(() => { location.hash = "#/agenda"; });
  await a.page.waitForURL((url) => url.hash === "#/agenda");
  await a.page.goBack();
  await waitPatientShown(a.page, ALFA.name);
  assert.doesNotMatch(a.page.url(), /patientId=/);
  await a.page.screenshot({ path: `${dir}/prontuario-sem-patientid.png` });
  assert.deepEqual(a.errors, []);
  await a.context.close();

  // 4. Sem sessão: o link com patientId passa pelo login sem o identificador no next=.
  const b = await newPage();
  await b.page.goto(`${server.origin}/#/prontuario?patientId=${BRAVO.id}`);
  await b.page.locator("#login-email").waitFor({ timeout: 20000 });
  assert.doesNotMatch(b.page.url(), /patientId|paciente-sintetico/, "o next= do login não leva o paciente");
  await login(b.page);
  await b.page.waitForURL((url) => url.hash.startsWith("#/prontuario"), { timeout: 20000 });
  await waitPatientShown(b.page, BRAVO.name);
  assert.doesNotMatch(b.page.url(), /patientId=/);
  assert.equal(await statePatient(b.page), BRAVO.id);
  assert.deepEqual(b.errors, []);
  await b.context.close();

  console.log("✓ patientId fora da URL: prontuário certo, recarregar, voltar e login sem o identificador");
} finally {
  await browser.close();
  await server.close();
}
