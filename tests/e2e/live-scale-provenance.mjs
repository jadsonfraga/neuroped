// Chromium → compiled local Pages Functions → disposable D1. Synthetic data only.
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
const assessmentsPath = "/api/live/assessments";
const documentsPath = "/api/live/documents";
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: "block" });
const outbound = [];
await context.route("**/*", route => {
  const url = new URL(route.request().url());
  if (url.origin === base.origin) return route.continue();
  outbound.push(url.origin);
  return route.abort();
});
await context.addInitScript(items => {
  for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
}, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
const errors = [];
page.on("pageerror", err => errors.push(err.message));

try {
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
  await page.getByTestId("select-active-clinic").selectOption(clinicId);
  const headers = { Authorization: `Bearer ${accessToken}` };
  const read = async path => {
    const query = new URLSearchParams({ clinicId, patientId });
    const result = await context.request.get(new URL(`${path}?${query}`, base).href, { headers });
    assert.equal(result.status(), 200);
    return (await result.json()).data;
  };
  const write = async (instrumentVersion, provenanceSource, appliedAt, supersedesAssessmentId) => {
    const result = await context.request.post(new URL(assessmentsPath, base).href, {
      headers,
      data: {
        clinicId, patientId, instrumentId: "phq-a", instrumentVersion, appliedAt, provenanceSource,
        supersedesAssessmentId, payload: { title: "PHQ-A", score: 99 },
        responses: [{ itemId: "item-sintetico", itemPosition: 0, value: 17 }],
      },
    });
    assert.equal(result.status(), 201, await result.text());
    return (await result.json()).id;
  };

  assert.deepEqual(await read(assessmentsPath), []);
  const prior = await write("sintetica-substituida", "clinician", "2026-03-01T12:00:00Z");
  const current = await write("sintetica-v2", "school", "2026-03-01T12:00:00Z", prior);
  const independent = await write("sintetica-v3", "family", "2026-06-01T12:00:00Z");
  const before = await read(assessmentsPath);
  assert.equal(before.length, 3);
  assert.deepEqual(new Map(before.map(r => [r.id, r.status])),
    new Map([[prior, "corrected"], [current, "active"], [independent, "active"]]));

  const writes = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if ([assessmentsPath, documentsPath].includes(path) && !["GET", "HEAD"].includes(request.method())) writes.push(path);
  });

  await page.goto(new URL(`/#/evolucao-escalas?patientId=${patientId}`, base).href);
  const pending = page.getByTestId("evolucao-pendente").filter({ hasText: "PHQ-A" });
  await pending.waitFor();
  assert.match(await page.getByTestId("evolucao-paciente").innerText(), /Paciente fictício 155/);
  const evolution = await pending.innerText();
  assert.equal(evolution.match(/sem escore \(versão:/g)?.length, 2);
  assert.match(evolution, /01\/03\/2026 sem escore \(versão: sintetica-v2; fonte: Escola\)/);
  assert.match(evolution, /01\/06\/2026 sem escore \(versão: sintetica-v3; fonte: Família\)/);
  assert.doesNotMatch(evolution, /sintetica-substituida|escore (17|99)/);
  assert.equal(await page.getByTestId("evolucao-grafico-phqa").count(), 0);
  assert.equal(await page.getByTestId("evolucao-alertas-phqa").count(), 0);

  await page.goto(new URL(`/#/laudo-um-clique?patientId=${patientId}`, base).href);
  const scaleBox = page.getByTestId("luc-escalas");
  const rows = scaleBox.locator('[data-testid^="luc-escala-"]');
  await rows.nth(1).waitFor();
  assert.equal(await page.getByTestId("luc-paciente").inputValue(), "Paciente fictício 155");
  assert.equal(await rows.count(), 2);
  const report = await scaleBox.innerText();
  assert.match(report, /Fonte registrada: Escola · Versão: sintetica-v2/);
  assert.match(report, /Fonte registrada: Família · Versão: sintetica-v3/);
  assert.equal(report.match(/sem escore salvo/g)?.length, 2);
  assert.doesNotMatch(report, /sintetica-substituida|escore (17|99)/);
  assert.equal(await scaleBox.getByRole("checkbox", { name: "Incluir PHQ-A", exact: true }).and(page.locator(":checked")).count(), 0);

  assert.deepEqual(writes, []);
  assert.deepEqual(await read(assessmentsPath), before);
  assert.deepEqual(await read(documentsPath), []);
  assert.deepEqual(outbound, []);
  assert.deepEqual(errors, []);
  console.log("Evolução e Laudo Um Clique LIVE: duas aplicações vigentes, fonte e versão, correção excluída, sem escore inventado e sem escrita de documento.");
} finally {
  await browser.close();
}
