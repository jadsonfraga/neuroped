import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.equal(base.hostname, "127.0.0.1");
assert.ok(process.env.LIVE_DISCOVERY_EMAIL.endsWith("@example.test"));
const patientId = "audit-patient-155";
const otherPatient = "audit-patient-154";
const browser = await chromium.launch(auditBrowserLaunchOptions());
const match = (r, path, method) => new URL(r.url()).pathname === path && r.request().method() === method;
try {
  const clinic = await browser.newContext({ serviceWorkers: "block" });
  const family = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  for (const context of [clinic, family]) {
    await context.route("**/*", (r) => new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort());
  }
  await clinic.addInitScript((items) => {
    for (const [key, val] of Object.entries(items)) localStorage.setItem(key, val);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const professional = await clinic.newPage();
  await professional.goto(new URL("/?next=" + encodeURIComponent("/paciente/" + patientId) + "#/login", base).href);
  await professional.locator("#login-email").fill(process.env.LIVE_DISCOVERY_EMAIL);
  await professional.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
  const login = professional.waitForResponse((r) => match(r, "/api/auth/login", "POST"));
  await professional.getByTestId("login-form").locator('button[type="submit"]').click();
  assert.equal((await login).status(), 200);
  await professional.waitForURL((url) => url.hash === "#/paciente/" + patientId);
  const panel = professional.getByTestId("remote-scale-panel");
  const invites = "/api/live/scale-invitations";
  const start = professional.waitForResponse((r) => match(r, invites, "POST"));
  await panel.getByRole("button", { name: /Gerar link/ }).click();
  const created = await start;
  assert.equal(created.status(), 201);
  assert.equal(created.request().postDataJSON().patientId, patientId);
  const temporaryLink = panel.getByRole("textbox", { name: "Link temporário da escala" });
  await temporaryLink.waitFor();
  const link = new URL(await temporaryLink.inputValue());
  assert.equal(link.origin, base.origin);
  assert.equal(link.pathname, "/escala.html");
  assert.ok(link.hash.startsWith("#token="));
  const publicPage = await family.newPage();
  const remote = "/api/public-scale";
  const load = publicPage.waitForResponse((r) => match(r, remote, "GET"));
  await publicPage.goto(link.href);
  assert.equal((await load).status(), 200);
  const rows = publicPage.locator("#items .item-row");
  await rows.first().waitFor();
  assert.equal(new URL(publicPage.url()).hash, "");
  assert.equal(await publicPage.locator("#submit-button").isDisabled(), true);
  await publicPage.locator("#respondent-name").fill("Responsável fictício");
  for (const row of await rows.all()) await row.locator(".option-pill").first().click();
  await publicPage.locator("#consent").check();
  const submit = publicPage.waitForResponse((r) => match(r, remote, "POST"));
  await publicPage.locator("#submit-button").click();
  const received = await submit;
  assert.ok(received.ok(), "respostas precisam ser recebidas");
  assert.ok(received.request().headers()["authorization"]?.startsWith("Scale "), "somente o convite autoriza a família");
  await publicPage.locator("#success:not(.hidden)").waitFor();
  if (process.env.NP_REMOTE_SCALES_BASELINE === "1") await professional.reload();
  else if (process.env.NP_REMOTE_SCALES_AUTO !== "1") {
    await panel.getByRole("button", { name: "Atualizar respostas", exact: true }).click({ timeout: 3000 });
  }
  await panel.getByText("Pendente de revisão", { exact: true }).waitFor({ timeout: 42_000 });
  await panel.getByText(/Resposta recebida/).waitFor();
  const review = professional.waitForResponse((r) => match(r, invites, "PATCH"));
  await panel.getByRole("button", { name: "Marcar como revisada" }).click();
  assert.equal((await review).status(), 200);
  await panel.getByText("Revisada", { exact: true }).waitFor();
  await professional.goto(new URL("/#/paciente/" + otherPatient, base).href);
  await panel.getByText("Nenhuma escala remota criada para este paciente.").waitFor();
  assert.equal(await temporaryLink.count(), 0);
  const second = await family.newPage();
  const reused = second.waitForResponse((r) => match(r, remote, "GET"));
  await second.goto(link.href);
  assert.equal((await reused).status(), 409);
  console.log("Convite clínico → família sem login → consentimento → resposta na ficha original → revisão → link consumido; outro paciente sem resposta.");
} finally {
  await browser.close();
}
