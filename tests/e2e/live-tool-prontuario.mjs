// Browser -> actual Pages Functions -> disposable local D1. No API intercepts.
// Exame por idade grava o que a tela mostra no paciente fictício escolhido e a
// releitura em nova sessão devolve exatamente o mesmo texto. O bloco de salvar
// é o mesmo componente usado pelas demais ferramentas (Sonda 10, Observação
// social, EON, Reconhecimento visual, Arena, OBS-10 e Amanda).
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL ?? "http://127.0.0.1:8794");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const email = process.env.LIVE_DISCOVERY_EMAIL;
const password = process.env.LIVE_DISCOVERY_PASSWORD;
assert.ok(email?.endsWith("@example.test") && password, "use somente credenciais sintéticas");
const patientName = "Paciente fictício 155";
const patientId = "audit-patient-155";
const note = "Registro fictício do ensaio de gravação 48213";
const browser = await chromium.launch(auditBrowserLaunchOptions());
const hasPath = (response, path, method) => new URL(response.url()).pathname === path && response.request().method() === method;

async function signIn(target) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.addInitScript(items => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  await page.goto(new URL(`/?next=${encodeURIComponent(target)}#/login`, base).href);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  const login = page.waitForResponse(r => hasPath(r, "/api/auth/login", "POST"));
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const response = await login;
  assert.equal(response.status(), 200);
  const { accessToken } = await response.json();
  assert.ok(accessToken);
  await page.waitForURL(u => u.hash === "#" + target);
  return { context, page, accessToken };
}

try {
  const { context, page } = await signIn("/exame-neurologico-mental");
  await page.getByRole("heading", { name: "Exame neurológico e mental", exact: true }).waitFor();
  await page.getByLabel("Faixa etária", { exact: true }).selectOption({ label: "3 anos" });
  const save = page.getByTestId("salvar-prontuario-exame-por-idade");
  assert.equal(await save.count(), 0, "sem registro não há o que salvar");

  await page.getByText("Abrir ficha médica completa", { exact: true }).click();
  const firstNote = page.locator('textarea[aria-label^="Observação temporária · "]').first();
  const stepTitle = (await firstNote.getAttribute("aria-label")).replace("Observação temporária · ", "");
  await firstNote.fill(note);
  const records = page.getByRole("list", { name: "Registros do exame" });
  await records.getByText(note, { exact: true }).waitFor();

  await save.waitFor();
  const calls = { assessments: 0, documents: 0, patients: 0 };
  page.on("request", req => {
    const entity = new URL(req.url()).pathname.match(/^\/api\/live\/(patients|assessments|documents)$/)?.[1];
    if (entity && req.method() === "POST") calls[entity]++;
  });
  const picker = save.getByTestId("select-patient");
  await picker.click();
  await page.getByRole("option", { name: patientName, exact: true }).click();
  const assessmentWrite = page.waitForResponse(r => hasPath(r, "/api/live/assessments", "POST"));
  const documentWrite = page.waitForResponse(r => hasPath(r, "/api/live/documents", "POST"));
  await save.getByTestId("button-save-to-patient").click();
  const assessmentResponse = await assessmentWrite;
  assert.equal(assessmentResponse.status(), 201);
  const assessment = await assessmentResponse.json();
  assert.equal((await documentWrite).status(), 201);
  await save.getByText("Respostas salvas com sucesso!", { exact: true }).waitFor();
  assert.deepEqual(calls, { assessments: 1, documents: 1, patients: 0 }, "uma avaliação, um documento, nenhum cadastro novo");

  assert.equal(assessment.patientId, patientId);
  assert.equal(assessment.instrumentId, "exame-por-idade");
  const text = JSON.stringify(assessment.responses);
  assert.ok(text.includes(note), "a observação vai por extenso");
  assert.ok(text.includes(stepTitle), "o item examinado vai identificado");
  assert.ok(text.includes("3 anos"), "a faixa etária vai junto");
  await context.close();

  const fresh = await signIn("/pacientes");
  const query = new URLSearchParams({ clinicId: assessment.clinicId, patientId });
  for (const entity of ["assessments", "documents"]) {
    const read = await fresh.context.request.get(new URL(`/api/live/${entity}?${query}`, base).href, {
      headers: { Authorization: `Bearer ${fresh.accessToken}` },
    });
    assert.equal(read.status(), 200);
    const payload = await read.json();
    const rows = (Array.isArray(payload) ? payload : payload.data ?? payload[entity])
      .filter(row => entity === "assessments" ? row.id === assessment.id : row.version?.content?.assessmentId === assessment.id);
    assert.equal(rows.length, 1, `releitura de ${entity}`);
    const [row] = rows;
    assert.equal(row.patientId, patientId);
    if (entity === "documents") {
      assert.equal(row.familyVisibility, false);
      assert.deepEqual(row.version.content.responses, assessment.responses);
    } else {
      assert.equal(row.instrumentId, "exame-por-idade");
      assert.deepEqual(row.responses, assessment.responses);
    }
  }
  await fresh.context.close();
  console.log("Exame por idade LIVE: registro salvo no paciente fictício e relido igual em nova sessão.");
} finally {
  await browser.close();
}
