// Chromium → canonical local Pages Worker → disposable D1 (no real invitations).
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.equal(base.hostname, "127.0.0.1");
const email = process.env.LIVE_DISCOVERY_EMAIL;
assert.ok(email?.endsWith("@example.test"));
const patientId = "audit-patient-155";
const clinicId = "clinica-alfa-sintetica";
const staffPath = "/api/live/scale-invitations";
const publicPath = "/api/public-scale";
const terminalHeading = "Este convite já recebeu respostas";
const browser = await chromium.launch(auditBrowserLaunchOptions());
const isResponse = (r, path, method) => new URL(r.url()).pathname === path && r.request().method() === method;

async function createContext(options = {}) {
  const context = await browser.newContext({ ...options, serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  return context;
}

async function signIn() {
  const context = await createContext();
  await context.addInitScript(items => {
    for (const [key, val] of Object.entries(items)) localStorage.setItem(key, val);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  await page.goto(new URL("/?next=%2Fpacientes#/login", base).href);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
  const accepted = page.waitForResponse(r => isResponse(r, "/api/auth/login", "POST"));
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const login = await accepted;
  assert.equal(login.status(), 200);
  const { accessToken } = await login.json();
  assert.ok(accessToken);
  await page.waitForURL(url => url.hash === "#/pacientes");
  return { context, headers: { Authorization: `Bearer ${accessToken}` } };
}

async function rowsFor({ context, headers }) {
  const url = new URL(staffPath, base);
  url.search = new URLSearchParams({ clinicId, patientId }).toString();
  const response = await context.request.get(url.href, { headers });
  assert.equal(response.status(), 200);
  const { data } = await response.json();
  return data;
}

async function issue({ context, headers }, id, respondentKind) {
  return context.request.post(new URL(staffPath, base).href, {
    headers,
    data: { clinicId, patientId, scaleId: id, respondentKind },
  });
}

async function prepareAnswers(page) {
  const rows = page.locator("#items .item-row");
  for (const row of await rows.all()) await row.locator(".option-pill").first().click();
  await page.locator("#consent").check();
  return page.locator("#submit-button");
}

try {
  const staff = await signIn();
  assert.deepEqual(await rowsFor(staff), []);
  const excluded = ["cssrs", "world-c-ssrs", "phq9", "phq9-cuidador", "epds", "hamd",
    "ipn-tea-adolescente-60", "ipn-tdah-fe-adolescente-20", "mchat"];
  for (const riskOrRetired of excluded) {
    const response = await issue(staff, riskOrRetired, "family");
    assert.equal(response.status(), 400);
    const body = await response.json();
    assert.equal(body.code, "VALIDATION_ERROR");
    assert.equal(Object.hasOwn(body, "token"), false);
  }
  assert.deepEqual(await rowsFor(staff), []);

  const family = await createContext({ viewport: { width: 390, height: 844 } });
  const opened = {};
  for (const [scaleId, itemCount, respondentKind] of [
    ["q-chat-10", 10, "family"], ["psc17", 17, "family"], ["ari", 6, "family"],
    ["gad7ped", 7, "patient"], ["smfq", 13, "patient"],
  ]) {
    const created = await issue(staff, scaleId, respondentKind);
    assert.equal(created.status(), 201);
    const { id, token } = await created.json();
    const link = new URL("/escala.html", base);
    link.hash = new URLSearchParams({ token }).toString();
    const page = await family.newPage();
    const get = page.waitForResponse(r => isResponse(r, publicPath, "GET"));
    await page.goto(link.href);
    const response = await get;
    assert.equal(response.status(), 200);
    assert.equal(response.request().headers()["authorization"]?.startsWith("Scale "), true);
    const descriptor = await response.json();
    assert.equal(descriptor.scaleId, scaleId);
    assert.equal(descriptor.respondentKind, respondentKind);
    assert.equal(descriptor.scale.items.length, itemCount);
    for (const item of descriptor.scale.items) {
      assert.equal(Object.hasOwn(item, "sentinel"), false);
      assert.equal(Object.hasOwn(item, "positiveOptionIndexes"), false);
      for (const option of item.options) assert.deepEqual(Object.keys(option), ["label"]);
    }
    assert.equal(Object.hasOwn(descriptor.scale, "bands"), false);
    await page.locator("#items .item-row").nth(itemCount - 1).waitFor();
    assert.equal(await page.locator("#items .item-row").count(), itemCount);
    assert.match(await page.locator("#safety-notice").innerText(), /não é canal de urgência nem é monitorado em tempo real/i);
    assert.equal(new URL(page.url()).hash, "");
    assert.equal(await page.locator("#submit-button").isDisabled(), true);
    // Two forms only need the descriptor and DOM checks above. Keep the
    // browser lean for the three subsequent submission scenarios.
    if (scaleId === "q-chat-10" || scaleId === "smfq") await page.close();
    else opened[scaleId] = { id, link, page, descriptor };
  }
  assert.equal((await rowsFor(staff)).length, 5);
  console.log("[remote-scales-confirmation] ✓ cinco rotas autorizadas; sem sentinela, escore ou interpretação; nove IDs recusados sem convite");

  // Corte 1: não chegou ao Worker. Tentativa explicitamente manual continua disponível.
  const before = opened.psc17;
  const beforeButton = await prepareAnswers(before.page);
  await before.page.route(url => url.pathname === publicPath, route => {
    if (route.request().method() !== "POST") return route.fallback();
    return route.abort("failed");
  }, { times: 1 });
  await beforeButton.click();
  const beforeError = before.page.locator("#submit-error:not(.hidden)");
  await beforeError.waitFor();
  assert.match(await beforeError.innerText(), /não foram confirmadas/i);
  assert.equal((await rowsFor(staff)).find(row => row.invitationId === before.id)?.response, null);
  assert.equal(await before.page.locator("#success").isVisible(), false);
  const manual = before.page.waitForResponse(r => isResponse(r, publicPath, "POST"));
  await beforeButton.click();
  assert.equal((await manual).status(), 201);
  await before.page.locator("#success:not(.hidden)").waitFor();

  // Corte 2: a fixture perde o status HTTP só depois da confirmação do Worker.
  const after = opened.gad7ped;
  const afterButton = await prepareAnswers(after.page);
  await after.page.route(url => url.pathname === publicPath, async route => {
    if (route.request().method() !== "POST") return route.fallback();
    const accepted = await route.fetch({ maxRetries: 0 });
    assert.equal(accepted.status(), 201, "o Worker confirmou a gravação antes do corte");
    assert.equal((await accepted.json()).submitted, true);
    return route.abort("failed");
  }, { times: 1 });
  await afterButton.click();
  const afterError = after.page.locator("#submit-error:not(.hidden)");
  await afterError.waitFor();
  assert.match(await afterError.innerText(), /não foram confirmadas/i);
  assert.equal(await after.page.locator("#success").isVisible(), false, "a ausência do status HTTP não pode gerar sucesso");
  const committed = (await rowsFor(staff)).find(row => row.invitationId === after.id);
  assert.equal(committed.invitationStatus, "submitted");
  assert.equal(committed.response.reviewStatus, "pending");
  assert.equal(committed.response.answers[0].value, after.descriptor.scale.items[0].options[0].label);

  // Outra seleção no browser não pode sobrescrever aquilo que o convite já recebeu.
  await after.page.locator("#items .item-row").first().locator(".option-pill").nth(1).click();
  const conflict = after.page.waitForResponse(r => isResponse(r, publicPath, "POST"));
  await afterButton.click();
  const retry = await conflict;
  assert.equal(retry.status(), 409);
  assert.equal((await retry.json()).code, "SCALE_ALREADY_SUBMITTED");
  const originalError = after.page.locator("#submit-error:not(.hidden)");
  const terminal = after.page.getByRole("heading", { name: terminalHeading, exact: true });
  await originalError.or(terminal).first().waitFor();
  assert.equal(await originalError.isVisible(), false, "409 consumido não pode continuar em erro com reenvio");
  await terminal.waitFor();
  assert.equal(await afterButton.isVisible(), false);
  assert.equal(await after.page.locator("#items .item-row").count(), 0);
  assert.match(await after.page.locator("#error-message").innerText(), /não confirma que tenha sido desta tentativa/i);
  assert.equal(await after.page.locator("#success").isVisible(), false);

  const again = await family.newPage();
  const revisit = again.waitForResponse(r => isResponse(r, publicPath, "GET"));
  await again.goto(after.link.href);
  assert.equal((await revisit).status(), 409);
  await again.getByRole("heading", { name: terminalHeading, exact: true }).waitFor();
  assert.equal(await again.locator("#submit-button").isVisible(), false);

  // Um conflito de outro código não é confirmação de resposta recebida.
  const different = opened.ari;
  await different.page.route(url => url.pathname === publicPath, route => {
    if (route.request().method() !== "POST") return route.fallback();
    return route.fulfill({
      status: 409,
      json: { code: "SCALE_SUBMIT_RACE", error: "O convite não está mais disponível." },
    });
  });
  await (await prepareAnswers(different.page)).click();
  const differentMessage = different.page.locator("#submit-error:not(.hidden)");
  await differentMessage.waitFor();
  assert.match(await differentMessage.innerText(), /não está mais disponível/i);
  assert.equal(await different.page.getByRole("heading", { name: terminalHeading, exact: true }).isVisible(), false);
  assert.equal(await different.page.locator("#submit-button").isEnabled(), true);

  const fresh = await signIn();
  const readback = await rowsFor(fresh);
  assert.equal(readback.filter(row => row.response !== null).length, 2);
  const retained = readback.find(row => row.invitationId === after.id);
  assert.deepEqual(retained.response, committed.response);
  assert.equal(readback.filter(row => row.response?.reviewStatus === "reviewed").length, 0);
  assert.equal(readback.find(row => row.invitationId === before.id).response.reviewStatus, "pending");
  await fresh.context.close();
  console.log("[remote-scales-confirmation] ✓ corte antes/depois da gravação; resposta única por convite, preservada e ainda não revisada");
} finally {
  await browser.close();
}
