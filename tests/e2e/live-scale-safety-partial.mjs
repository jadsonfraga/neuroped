// Chromium → compiled local Pages Functions → disposable synthetic D1.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const email = process.env.LIVE_DISCOVERY_EMAIL;
const password = process.env.LIVE_DISCOVERY_PASSWORD;
assert.ok(email?.endsWith("@example.test") && password);
const clinicId = "clinica-alfa-sintetica";
const patientId = "audit-patient-155";
const patientName = "Paciente fictício 155";
const path = "/#/generic-scale/phq9-cuidador";
const alertHeading = "Alerta de segurança — interrompa a aplicação";
const endpoints = ["/api/live/assessments", "/api/live/documents"];
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function signIn() {
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true, serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  await context.addInitScript(items => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  await page.goto(new URL("/?next=%2Fpacientes#/login", base).href);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  const login = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const response = await login;
  assert.equal(response.status(), 200);
  const { accessToken } = await response.json();
  assert.ok(accessToken);
  await page.waitForURL(u => u.hash === "#/pacientes");
  return { context, page, accessToken };
}

async function readBack({ context, accessToken }, endpoint) {
  const query = new URLSearchParams({ clinicId, patientId });
  const response = await context.request.get(new URL(`${endpoint}?${query}`, base).href, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  assert.equal(response.status(), 200);
  const payload = await response.json();
  return Array.isArray(payload) ? payload : payload.data;
}

try {
  const session = await signIn();
  const { context, page } = session;
  for (const endpoint of endpoints) assert.deepEqual(await readBack(session, endpoint), []);
  const posts = [];
  page.on("request", req => {
    const route = new URL(req.url()).pathname;
    if (req.method() === "POST" && endpoints.includes(route)) posts.push(route);
  });
  await page.goto(new URL(path, base).href);
  const groups = page.getByRole("radiogroup");
  await groups.nth(8).waitFor();
  assert.equal(await groups.count(), 9);

  // Uma marcação comum permanece só na sessão da aba, sem induzir o operador a recarregar.
  await groups.first().locator("label").first().click();
  const draftStatus = page.getByRole("status").filter({ hasText: /Rascunho (criptografado|temporário)/ });
  await draftStatus.waitFor();
  assert.equal((await draftStatus.innerText()).trim(),
    "Rascunho temporário. Recarregar ou fechar esta aba apaga as respostas.",
    "LIVE deve informar que o rascunho existe somente na aba.");
  assert.deepEqual(posts, []);
  assert.deepEqual(await page.evaluate(() =>
    [localStorage, sessionStorage].flatMap(store => Object.keys(store).filter(key => /scale-draft:/.test(key)))), []);
  await page.reload();
  await groups.nth(8).waitFor();
  assert.equal(await groups.first().getByRole("radio").first().getAttribute("aria-checked"), "false");
  assert.deepEqual(posts, []);

  // Positiva no item configurado, antes de qualquer outra resposta.
  await groups.nth(8).locator("label").nth(1).click();
  const gate = page.getByRole("alert").filter({ has: page.getByRole("heading", { name: alertHeading, exact: true }) });
  await gate.waitFor();
  assert.match(await gate.innerText(), /avaliação clínica imediata/);
  await gate.getByRole("button", { name: "Abrir registro para avaliação imediata", exact: true }).click();
  const finished = page.getByText("Avaliação concluída", { exact: true });
  const partial = page.getByRole("heading", { name: "Registro parcial para avaliação imediata", exact: true });
  await finished.or(partial).first().waitFor();
  assert.equal(await finished.isVisible(), false,
    "resposta positiva com oito itens vazios não pode virar aplicação concluída");
  await partial.waitFor();
  assert.match(await gate.innerText(), /8 respostas obrigatórias ainda não registradas/);
  assert.match(await gate.innerText(), /Vários dias/);
  assert.equal(await page.getByTestId("button-save-to-patient").count(), 0);
  assert.equal(await page.getByTestId("button-download-report").count(), 0);
  assert.equal(await page.getByText("Perguntas e respostas", { exact: true }).count(), 0);
  assert.deepEqual(posts, []);
  for (const endpoint of endpoints) assert.deepEqual(await readBack(session, endpoint), []);

  // Voltar preserva seleção sem inventar dados. A nova resposta negativa
  // seguida de uma aplicação completa percorre o caminho de rotina.
  await gate.getByRole("button", { name: "Voltar e revisar respostas", exact: true }).click();
  await groups.nth(8).waitFor();
  assert.equal(await groups.nth(8).getByRole("radio").nth(1).getAttribute("aria-checked"), "true");
  for (const group of await groups.all()) await group.locator("label").first().click();
  await page.getByTestId("button-submit").click();
  await page.getByText("Avaliação concluída", { exact: true }).waitFor();
  assert.equal(await page.getByText("Alerta sentinela positivo", { exact: true }).count(), 0);
  assert.equal(await page.getByRole("heading", { name: alertHeading, exact: true }).count(), 0);
  assert.equal(await page.getByText("Não respondida", { exact: true }).count(), 0);
  const picker = page.getByTestId("select-patient");
  await picker.click();
  await page.getByRole("option", { name: patientName, exact: true }).click();
  await page.getByTestId("button-save-to-patient").click();
  await page.getByText("Respostas salvas com sucesso!", { exact: true }).waitFor();
  assert.deepEqual(posts, endpoints, "cada entidade foi gravada uma vez somente após aplicação completa");
  await context.close();

  const fresh = await signIn();
  const assessments = await readBack(fresh, endpoints[0]);
  const documents = await readBack(fresh, endpoints[1]);
  assert.equal(assessments.length, 1);
  assert.equal(documents.length, 1);
  const [assessment] = assessments;
  const [document] = documents;
  assert.equal(assessment.patientId, patientId);
  assert.equal(assessment.instrumentVersion, "phq9-cuidador-v1");
  assert.equal(assessment.responses.length, 9);
  assert.ok(assessment.responses.every(item => item.value.answer === "Nenhuma vez"));
  assert.equal(document.familyVisibility, false);
  assert.equal(document.version.content.assessmentId, assessment.id);
  assert.deepEqual(document.version.content.responses, assessment.responses);
  // Se todos os itens já foram respondidos, o caminho completo de
  // avaliação imediata continua disponível com a sentinela no resultado.
  await fresh.page.goto(new URL(path, base).href);
  const completedGroups = fresh.page.getByRole("radiogroup");
  await completedGroups.nth(8).waitFor();
  for (const group of (await completedGroups.all()).slice(0, 8)) {
    await group.locator("label").first().click();
  }
  await completedGroups.nth(8).locator("label").nth(1).click();
  await fresh.page.getByRole("heading", { name: alertHeading, exact: true }).waitFor();
  await fresh.page.getByRole("button", { name: "Abrir registro para avaliação imediata", exact: true }).click();
  await fresh.page.getByText("Alerta sentinela positivo", { exact: true }).waitFor();
  await fresh.page.getByTestId("button-save-to-patient").waitFor();
  assert.equal(await fresh.page.getByRole("heading", { name: "Registro parcial para avaliação imediata" }).count(), 0);
  assert.equal((await readBack(fresh, endpoints[0])).length, 1);
  assert.equal((await readBack(fresh, endpoints[1])).length, 1);
  await fresh.context.close();
  console.log("[live-scale-safety-partial] ✓ alerta imediato, parcial sem escrita, retorno preservado, fluxo positivo completo e aplicação sem alerta relida em nova sessão");
} finally {
  await browser.close();
}
