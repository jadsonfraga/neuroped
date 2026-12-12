// Chromium → Pages Functions compiladas → D1 sintético e descartável.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const ownerEmail = process.env.LIVE_DISCOVERY_EMAIL;
const assistantEmail = process.env.LIVE_DIRECT5_ASSISTANT_EMAIL;
const password = process.env.LIVE_DISCOVERY_PASSWORD;
assert.ok(ownerEmail?.endsWith("@example.test") && assistantEmail?.endsWith("@example.test") && password);
const clinicId = "clinica-alfa-sintetica";
const patientId = "audit-patient-155";
const patientName = "Paciente fictício 155";
const assessments = "/api/live/assessments";
const documents = "/api/live/documents";
const note = "Observação inteiramente sintética do DIRECT-5.";
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function signIn(email) {
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  await context.addInitScript(items => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  await page.goto(new URL("/?next=%2Fdirect5#/login", base).href);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  const login = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const response = await login;
  assert.equal(response.status(), 200, "a autenticação deve passar pelo Worker local");
  const { accessToken } = await response.json();
  assert.ok(accessToken);
  await page.waitForURL(url => url.hash === "#/direct5");
  await page.getByTestId("direct5-workspace").waitFor();
  return { context, page, accessToken };
}
function observeWrites(page) {
  const paths = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && [assessments, documents, "/api/live/patients", "/api/results"].includes(path)) paths.push(path);
  });
  return paths;
}
async function reviewOne({ page }) {
  const workspace = page.getByTestId("direct5-workspace");
  await workspace.getByLabel("Idade cronológica (meses completos)", { exact: true }).fill("24");
  await workspace.getByRole("button", { name: "Iniciar cinco estações", exact: true }).click();
  await page.getByTestId("direct5-task").getByRole("heading", { name: "Toque dirigido", exact: true }).waitFor();
  await workspace.getByRole("button", { name: "Abrir tela da criança", exact: true }).click();
  const child = page.getByTestId("direct5-child");
  await child.getByTestId("direct5-choice").first().tap();
  await child.getByRole("button", { name: "Voltar à aplicadora", exact: true }).press("Enter");
  await workspace.getByLabel("Controle de acesso e compreensão").selectOption({ label: "Acesso e compreensão suficientes para esta tarefa" });
  await workspace.getByLabel("Como respondeu?").selectOption({ label: "Toque direto pela criança" });
  await workspace.getByLabel("Após convite inicial", { exact: true }).check();
  await workspace.getByLabel("Resposta literal, ação, apoio e interferentes").fill(note);
  await workspace.getByTestId("direct5-register").click();
  await workspace.getByRole("button", { name: "Encerrar parcialmente", exact: true }).click();
  const review = workspace.getByTestId("direct5-review");
  await review.waitFor();
  assert.equal(await review.getByText("Não aplicado nesta sessão", { exact: true }).count(), 9);
  assert.match(await review.innerText(), /Observação inteiramente sintética/);
}
function read(session, path, clinic = clinicId, patient = patientId) {
  const query = new URLSearchParams({ clinicId: clinic, patientId: patient });
  return session.context.request.get(new URL(`${path}?${query}`, base).href, {
    headers: { Authorization: "Bearer " + session.accessToken },
  });
}

try {
  const assistant = await signIn(assistantEmail);
  const assistantWrites = observeWrites(assistant.page);
  await reviewOne(assistant);
  await assistant.page.getByText("Salvamento disponível apenas em clínica autenticada com permissão de escrita.", { exact: true }).waitFor();
  assert.equal(await assistant.page.getByTestId("select-patient").count(), 0);
  assert.equal(await assistant.page.getByTestId("button-save-to-patient").count(), 0);
  assert.deepEqual(assistantWrites, []);
  await assistant.context.close();

  const owner = await signIn(ownerEmail);
  const ownerWrites = observeWrites(owner.page);
  await reviewOne(owner);
  assert.deepEqual(ownerWrites, [], "revisar não grava automaticamente");
  const picker = owner.page.getByTestId("select-patient");
  await picker.click();
  await owner.page.getByRole("option", { name: patientName, exact: true }).waitFor();
  assert.equal(await owner.page.getByRole("option", { name: "+ Criar novo paciente", exact: true }).count(), 0);
  await owner.page.getByRole("option", { name: patientName, exact: true }).click();
  await owner.page.getByTestId("button-save-to-patient").click();
  await owner.page.getByText("Registro salvo no prontuário.", { exact: true }).waitFor();
  assert.deepEqual(ownerWrites, [assessments, documents], "a gravação explícita cria apenas uma avaliação e um registro");
  await owner.context.close();

  const fresh = await signIn(ownerEmail);
  const [a, d] = await Promise.all([read(fresh, assessments), read(fresh, documents)]);
  assert.equal(a.status(), 200);
  assert.equal(d.status(), 200);
  const { data: observations } = await a.json();
  const { data: archive } = await d.json();
  assert.equal(observations.length, 1);
  assert.equal(archive.length, 1);
  const [observation] = observations;
  const [record] = archive;
  assert.equal(observation.clinicId, clinicId);
  assert.equal(observation.patientId, patientId);
  assert.equal(observation.instrumentId, "neuroped-direct-5-digital");
  assert.ok(observation.instrumentVersion);
  assert.equal(observation.responses.length, 11);
  assert.equal(new Set(observation.responses.map(item => item.itemId)).size, 11);
  assert.equal(observation.responses[0].itemId, "direct5-context");
  assert.match(observation.responses[0].value.answer, /sem validação psicométrica/);
  assert.equal(observation.responses[1].itemId, "d5-24-01");
  assert.ok(observation.responses[1].value.answer.includes(note));
  assert.ok(observation.responses.slice(2).every(item => item.value.answer === "Não aplicado nesta sessão"));
  assert.equal(record.familyVisibility, false);
  assert.equal(record.version.content.assessmentId, observation.id);
  assert.deepEqual(record.version.content.responses, observation.responses);
  for (const path of [assessments, documents]) {
    assert.equal((await read(fresh, path, "clinica-beta-sintetica")).status(), 403);
    const another = await read(fresh, path, clinicId, "audit-patient-154");
    assert.equal(another.status(), 200);
    assert.deepEqual((await another.json()).data, []);
  }
  await fresh.page.goto(new URL(`/#/paciente/${patientId}`, base).href);
  await fresh.page.getByText("NeuroPed DIRECT-5 Digital", { exact: true }).first().waitFor();
  await fresh.context.close();
  console.log("DIRECT-5: revisão da assistente sem escrita, gravação profissional explícita e releitura privada em D1 isolado.");
} finally {
  await browser.close();
}
