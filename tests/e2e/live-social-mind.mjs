// Chromium → compiled Pages Functions → disposable D1.
// In the deployed-assets smoke, only static GETs reach the published site.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const deployedOrigin = process.env.SOCIAL_MIND_DEPLOYED_ORIGIN;
assert.ok(deployedOrigin === undefined || ["https://neuroped.pages.dev", "https://superneuroped.vercel.app"].includes(deployedOrigin));
const frontend = deployedOrigin ? new URL(deployedOrigin) : base;
const supportLevel = process.env.SOCIAL_MIND_SMOKE_SUPPORT ?? "level-2";
assert.ok(["level-1", "level-2", "unknown"].includes(supportLevel));
const email = process.env.LIVE_DISCOVERY_EMAIL;
const password = process.env.LIVE_DISCOVERY_PASSWORD;
assert.ok(email?.endsWith("@example.test") && password);
const clinicId = "clinica-alfa-sintetica";
const patientId = "audit-patient-012";
const findings = "/api/live/assessments";
const archive = "/api/live/documents";
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function signIn() {
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: "block" });
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== frontend.origin) return route.abort();
    if (!deployedOrigin) return route.continue();
    if (!url.pathname.startsWith("/api/")) {
      return request.method() === "GET" || request.method() === "HEAD" ? route.continue() : route.abort();
    }
    const headers = { ...request.headers(), origin: base.origin, referer: base.href };
    delete headers.host;
    const synthetic = await route.fetch({ url: new URL(url.pathname + url.search, base).href, headers, maxRedirects: 0 });
    return route.fulfill({ response: synthetic });
  });
  await context.addInitScript(items => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  await page.goto(new URL("/?next=%2Fpacientes#/login", frontend).href);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  const result = page.waitForResponse(response =>
    new URL(response.url()).pathname === "/api/auth/login" && response.request().method() === "POST",
  );
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const response = await result;
  assert.equal(response.status(), 200);
  const { accessToken } = await response.json();
  assert.ok(accessToken);
  await page.waitForURL(url => url.hash === "#/pacientes");
  return { context, page, accessToken };
}

function clinicalGet({ context, accessToken }, endpoint, clinic = clinicId, patient = patientId) {
  const query = new URLSearchParams({ clinicId: clinic, patientId: patient });
  return context.request.get(new URL(`${endpoint}?${query}`, base).href, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

try {
  const session = await signIn();
  const { page, context } = session;
  const posts = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && [findings, archive].includes(path)) posts.push(path);
  });
  await page.goto(new URL(`/#/social-mind?months=192&patientId=${patientId}`, frontend).href);
  await page.getByLabel("Nível de suporte", { exact: true }).selectOption(supportLevel);
  const tasks = page.getByRole("button", { name: "Selecionar tarefa", exact: true });
  await tasks.nth(15).waitFor();
  assert.equal(await tasks.count(), 16);
  for (let index = 0; index < 16; index++) {
    await tasks.nth(index).click();
    const controls = page.getByRole("combobox", { name: /Resultado do controle/ });
    for (const item of await controls.all()) await item.selectOption("pass");
    await page.getByRole("combobox", { name: "Resultado da tarefa" }).selectOption("independent");
    await page.getByLabel("Resposta apresentada", { exact: true }).fill(`Resposta fictícia ${index + 1}`);
    await page.getByRole("button", { name: "Salvar registro", exact: true }).click();
    if (index < 15) await page.getByRole("button", { name: "Voltar às tarefas", exact: true }).click();
  }
  assert.deepEqual(posts, [], "a aplicação descritiva não grava automaticamente");
  await page.getByRole("button", { name: /Revisar registros/ }).click();
  await page.getByTestId("social-mind-record").getByText("Paciente fictício 12", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("select-patient").isDisabled(), true);
  assert.equal(await page.getByTestId("button-whatsapp-report").count(), 0);
  assert.equal(await page.getByTestId("button-send-email").count(), 0);
  if (!deployedOrigin) {
    // Exercise a definitive no-write rejection on the first approval, with
    // the real local handler and no change to the displayed patient binding.
    await page.route(url => url.pathname === findings, async route => {
      const response = await context.request.post(new URL(findings, base).href, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
        data: { ...route.request().postDataJSON(), patientId: "unknown-synthetic-patient" },
      });
      assert.equal(response.status(), 404);
      await route.fulfill({ response });
    }, { times: 1 });
    await page.getByTestId("button-save-to-patient").click();
    await page.getByText("O prontuário recusou a gravação.", { exact: false }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Preparar sessão", exact: true }).isEnabled(), true);
  }
  await page.getByTestId("button-save-to-patient").click();
  await page.getByText("Respostas salvas com sucesso!", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Preparar sessão", exact: true }).isDisabled(), true);
  assert.equal(await page.getByTestId("button-save-to-patient").count(), 0);
  const linkedRecord = await page.getByRole("link", { name: "Abrir prontuário do registro" }).getAttribute("href");
  assert.equal(linkedRecord?.replace(/^#/, ""), `/paciente/${patientId}`);
  assert.deepEqual(posts, deployedOrigin ? [findings, archive] : [findings, findings, archive]);
  await context.close();

  const fresh = await signIn();
  const result = await clinicalGet(fresh, findings);
  const documents = await clinicalGet(fresh, archive);
  assert.equal(result.status(), 200);
  assert.equal(documents.status(), 200);
  const assessments = (await result.json()).data;
  const documentsData = (await documents.json()).data;
  assert.equal(assessments.length, 1);
  assert.equal(documentsData.length, 1);
  const [assessment] = assessments;
  const [document] = documentsData;
  assert.equal(assessment.clinicId, clinicId);
  assert.equal(assessment.patientId, patientId);
  assert.equal(assessment.instrumentId, "neuroped-social-mind");
  assert.equal(assessment.instrumentVersion, "social-mind-2.0");
  assert.equal(assessment.responses.length, 17);
  assert.equal(assessment.responses[0].itemId, "social-mind-context");
  assert.match(assessment.responses[0].value.answer, /sem validação psicométrica/i);
  assert.equal(new Set(assessment.responses.map(item => item.itemId)).size, 17);
  assert.ok(assessment.responses.slice(1).every(item => /^sm-192-/.test(item.itemId) && /Resposta fictícia/.test(item.value.answer)));
  assert.equal(document.familyVisibility, false);
  assert.equal(document.version.content.assessmentId, assessment.id);
  assert.deepEqual(document.version.content.responses, assessment.responses);
  const denied = await clinicalGet(fresh, findings, "clinica-beta-sintetica");
  assert.equal(denied.status(), 403);
  const another = await clinicalGet(fresh, findings, clinicId, "audit-patient-013");
  assert.equal(another.status(), 200);
  assert.deepEqual((await another.json()).data, []);
  await fresh.page.goto(new URL(`/#/paciente/${patientId}`, frontend).href);
  await fresh.page.getByText("NeuroPed Social Mind", { exact: true }).first().waitFor();
  await fresh.context.close();
  console.log("Social Mind: 16 tarefas, itens estáveis e versão no histórico, documento privado e isolamento em D1 descartável.");
} finally {
  await browser.close();
}
