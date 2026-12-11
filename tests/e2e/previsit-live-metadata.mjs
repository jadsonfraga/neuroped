// Navegador e bundle reais, com API controlada para simular falhas de leitura.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { expect } from "playwright/test";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const served = process.env.PREVISIT_STATIC_DIR || ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(served, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "populated" }) });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "America/Recife",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript(items => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const alpha = "paciente-sintetico-alfa";
  const beta = "paciente-sintetico-bravo";
  const query = id => `${server.origin}/#/resumo-pre-consulta?patientId=${id}`;
  const sentAt = "2026-11-09T01:00:00.000Z";
  const intakeContent = "Resposta sintética privada para revisão apenas.";
  let reviewStatus = "pending";
  let assessmentMode = "error";
  let diaryMode = "valid";
  let intakeMode = "valid";
  const dataReads = [];
  const report = new Map([
    [alpha, { id: "diario-ficticio-a", diaryId: "diario-sono", entryDate: "2026-11-07", reportedBy: "family", createdAt: sentAt }],
    [beta, { id: "diario-ficticio-b", diaryId: "diario-escola", entryDate: "2026-11-06", reportedBy: "school", createdAt: sentAt }],
  ]);
  await page.route("**/api/live/**", async route => {
    const request = route.request();
    const u = new URL(request.url());
    const previsit = u.searchParams.get("view") === "previsit-summary";
    const clinicId = u.searchParams.get("clinicId");
    const patientId = u.searchParams.get("patientId");
    if (!["/api/live/intake", "/api/live/diaries", "/api/live/assessments"].includes(u.pathname)) return route.fallback();
    if (previsit) {
      assert.equal(request.method(), "GET", "resumo não grava");
      assert.equal(request.headers()["x-tenant-id"], clinicId);
      dataReads.push([u.pathname, clinicId, patientId]);
      const scope = { view: "previsit-summary", clinicId, patientId };
      if (u.pathname === "/api/live/diaries") {
        if (diaryMode === "error") return route.fulfill({ status: 503, json: { error: "Diário fictício inacessível" } });
        return route.fulfill({ json: { ...scope, data: report.get(patientId) ?? null } });
      }
      if (intakeMode === "wrong-scope") return route.fulfill({ json: { ...scope, patientId: beta, data: [], hasMore: false } });
      const data = patientId === alpha && reviewStatus === "pending"
        ? [{ id: "intake-ficticio", formKind: "pre_consulta", respondentKind: "school", submittedAt: sentAt }]
        : [];
      return route.fulfill({ json: { ...scope, data, hasMore: false } });
    }
    if (u.pathname === "/api/live/intake") {
      if (request.method() === "PATCH") {
        const body = request.postDataJSON();
        assert.equal(body.action, "reject");
        assert.equal(body.patientId, alpha);
        assert.equal(body.submissionId, "intake-ficticio");
        reviewStatus = "rejected";
        return route.fulfill({ json: { id: "intake-ficticio", reviewStatus } });
      }
      const item = { invitationId: "convite-ficticio", formKind: "pre_consulta", formTitle: "Pré-consulta estruturada", respondentKind: "school", invitationStatus: "submitted", createdAt: sentAt, expiresAt: sentAt, submission: { id: "intake-ficticio", payload: { responses: { chief_complaint: intakeContent } }, reviewStatus, submittedAt: sentAt } };
      return route.fulfill({ json: { data: patientId === alpha ? [item] : [] } });
    }
    if (u.pathname === "/api/live/assessments") {
      if (assessmentMode === "error") return route.fulfill({ status: 503, json: { error: "Leitura de escala sintética falhou" } });
      if (assessmentMode === "malformed") return route.fulfill({ json: { data: "resposta sintética malformada" } });
      return route.fulfill({ json: { data: [] } });
    }
    return route.fallback();
  });
  await page.goto(server.origin + "/?next=" + encodeURIComponent(`/resumo-pre-consulta?patientId=${alpha}`) + "#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await expect(page.getByTestId("resumo-identificacao")).toContainText("Paciente Sintético Alfa");
  const metadata = page.getByTestId("previsit-live-metadata");
  const intake = metadata.getByTestId("previsit-intake");
  const diary = metadata.getByTestId("previsit-latest-diary");
  await expect(intake).toContainText("Escola");
  await expect(intake).toContainText("08/11/2026");
  await expect(diary).toContainText("Diário de sono");
  await expect(diary).toContainText("07/11/2026");
  await expect(diary).toContainText("Família");
  await expect(page.getByText(intakeContent, { exact: true })).toHaveCount(0);
  await expect(page.getByTestId("resumo-evolucao").getByRole("alert")).toContainText("Não foi possível consultar as escalas");
  await page.getByTestId("resumo-copiar").click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copied, /Não foi possível consultar as escalas/);
  assert.doesNotMatch(copied, /Sem série de escores|Resposta sintética privada/);

  assessmentMode = "empty";
  await intake.getByRole("link", { name: "Abrir ficha para revisar respostas" }).click();
  await expect(page).toHaveURL(url => url.hash === "#/paciente/" + alpha);
  const origin = page.getByTestId("remote-intake-panel");
  // A revisão é explícita e continua no painel existente, não no resumo.
  await expect(origin.getByText(/pendente de revisão/i)).toBeVisible();
  await origin.getByRole("button", { name: "Rejeitar", exact: true }).click();
  await expect(origin.getByText(/rejeitada/i)).toBeVisible();
  await page.goBack();
  await expect(intake).toContainText("Nenhuma resposta aguardando revisão");
  await expect(page.getByTestId("resumo-evolucao").getByRole("alert")).toHaveCount(0);
  assert.equal(reviewStatus, "rejected");

  diaryMode = "error";
  intakeMode = "wrong-scope";
  assessmentMode = "malformed";
  await page.reload();
  await expect(intake.getByRole("alert")).toContainText("Não foi possível consultar as respostas");
  await expect(diary.getByRole("alert")).toContainText("Não foi possível consultar o último diário");
  await expect(page.getByTestId("resumo-evolucao").getByRole("alert")).toContainText("Não foi possível consultar as escalas");
  await expect(diary).not.toContainText("Nenhum diário");
  await expect(intake).not.toContainText("Nenhuma resposta");
  diaryMode = intakeMode = "valid";
  await diary.getByRole("button", { name: "Tentar novamente" }).click();
  await intake.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(diary).toContainText("Diário de sono");
  await expect(intake).toContainText("Nenhuma resposta aguardando revisão");

  // A resposta autorizada do paciente antigo em trânsito não pode popular a nova ficha.
  const held = Promise.withResolvers();
  const release = Promise.withResolvers();
  const finished = Promise.withResolvers();
  const heldRead = async route => {
    const u = new URL(route.request().url());
    if (u.searchParams.get("patientId") !== alpha) return route.fallback();
    held.resolve();
    try {
      await release.promise;
      await route.fulfill({ json: { view: "previsit-summary", clinicId: u.searchParams.get("clinicId"), patientId: alpha,
        data: [{ id: "resposta-antiga", formKind: "pre_consulta", respondentKind: "therapist", submittedAt: sentAt }], hasMore: false } });
    } catch (error) {
      if (!/already handled|Target page|Request context|invalid interception|aborted/i.test(String(error))) throw error;
    } finally {
      finished.resolve();
    }
  };
  const intakeRoute = "**/api/live/intake?*view=previsit-summary*";
  await page.route(intakeRoute, heldRead);
  try {
    await page.reload();
    await Promise.race([held.promise, new Promise((_, reject) => {
      setTimeout(() => reject(Error("Leitura anterior não chegou ao teste.")), 10_000).unref();
    })]);
    await page.goto(query(beta));
    await expect(intake).toContainText("Nenhuma resposta aguardando revisão");
  } finally {
    release.resolve();
    await page.unroute(intakeRoute, heldRead);
  }
  await finished.promise;
  await expect(intake).not.toContainText("Terapeuta");
  await expect(diary).toContainText("Diário Escolar");
  await expect(diary).not.toContainText("Diário de sono");
  await expect(intake.getByRole("link", { name: "Abrir ficha para revisar respostas" })).toHaveAttribute("href", "/paciente/" + beta);
  assert.ok(dataReads.some(([path, , patientId]) => path === "/api/live/diaries" && patientId === beta));
  await context.close();
  console.log("Pré-consulta: indicadores, origem/Data do diário, revisão existente, falhas diferenciadas, retomada e troca de paciente.");
} finally {
  await browser?.close();
  await server.close();
}
