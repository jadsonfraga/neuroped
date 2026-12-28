import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

// O app tira o patientId da URL (fica em history.state). Para reabrir a ficha em
// outra aba ou contexto, o teste monta o link profundo com o patientId explícito.
const withPatientId = (href, patientId, drop = []) => {
  const url = new URL(href);
  const raw = url.hash.replace(/^#/, "");
  const index = raw.indexOf("?");
  const path = index >= 0 ? raw.slice(0, index) : raw;
  const params = new URLSearchParams(index >= 0 ? raw.slice(index + 1) : "");
  for (const name of drop) params.delete(name);
  params.set("patientId", patientId);
  url.hash = path + "?" + params.toString();
  return url.href;
};

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.equal(base.hostname, "127.0.0.1");
const email = process.env.LIVE_DISCOVERY_EMAIL;
assert.match(email, /@example\.test$/);
const clinic = "clinica-alfa-sintetica";
const otherClinic = "clinica-beta-sintetica";
const patient = "audit-patient-000";
const otherPatient = "audit-patient-001";
const patientName = "Paciente Remoto Sintético Distante";
const note = "Observação sintética da jornada integrada do consultório.";
const day = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
const browser = await chromium.launch(auditBrowserLaunchOptions());

const matches = (response, path, method) =>
  new URL(response.url()).pathname === path && response.request().method() === method;
const operation = (response, action) =>
  matches(response, "/api/operations", "POST") && response.request().postDataJSON()?.action === action;

async function signIn() {
  const ctx = await browser.newContext({ acceptDownloads: true, serviceWorkers: "block" });
  // Uma única camada encerra cada interceptação. Registrar/remover handlers na
  // página enquanto o contexto tratava as mesmas rotas era intermitente no Chromium.
  const fault = { read: false, save: false, archive: false, readFailed: false, saved: null, committedDraftId: null };
  await ctx.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base.origin) return route.abort();
    if (url.pathname === "/api/live/events" && request.method() === "GET" && fault.read) {
      fault.read = false;
      fault.readFailed = true;
      return route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
    }
    if (url.pathname === "/api/live/events" && request.method() === "POST" && fault.save) {
      fault.save = false;
      const response = await route.fetch({ maxRetries: 0 });
      assert.equal(response.status(), 201);
      fault.saved = { request: request.postDataJSON(), id: (await response.json()).id };
      return route.abort("failed");
    }
    if (url.pathname === "/api/live/documents" && request.method() === "POST" && fault.archive) {
      fault.archive = false;
      const response = await route.fetch({ maxRetries: 0 });
      assert.equal(response.status(), 201);
      fault.committedDraftId = (await response.json()).id;
      assert.ok(fault.committedDraftId);
      return route.abort("failed");
    }
    return route.continue();
  });
  await ctx.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await ctx.newPage();
  page.setDefaultTimeout(12_000);
  await page.goto(new URL("/?next=%2Fpacientes#/login", base).href);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
  const login = page.waitForResponse(response => matches(response, "/api/auth/login", "POST"));
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const response = await login;
  assert.equal(response.status(), 200);
  const { accessToken } = await response.json();
  await page.waitForURL(url => url.hash === "#/pacientes");
  await page.getByTestId("select-active-clinic").selectOption(clinic);
  return { ctx, page, fault, headers: { Authorization: "Bearer " + accessToken } };
}

async function afterRateLimit(request) {
  let response = await request();
  if (response.status() === 429) {
    const retryAfter = response.headers()["retry-after"];
    const seconds = Number(retryAfter);
    assert.ok(retryAfter && Number.isInteger(seconds) && seconds >= 0 && seconds <= 60);
    await pause((seconds + 1) * 1000);
    response = await request();
  }
  return response;
}

async function getData(session, path, query) {
  const url = new URL(path, base);
  url.search = new URLSearchParams(query);
  const response = await afterRateLimit(() => session.ctx.request.get(url.href, {
    headers: { ...session.headers, "X-Tenant-Id": query.clinicId },
  }));
  assert.equal(response.status(), 200, url.pathname);
  return response.json();
}

async function download(page, button, doubleClick = false) {
  const pending = page.waitForEvent("download");
  if (doubleClick) await button.dblclick();
  else await button.click();
  const file = await pending;
  const bytes = await readFile(await file.path());
  await file.delete();
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
  return bytes;
}

try {
  const session = await signIn();
  const { page, fault } = session;
  const serviceResponse = await session.ctx.request.post(new URL("/api/operations", base).href, {
    headers: { ...session.headers, "X-Tenant-Id": clinic },
    data: { action: "create_service", clinicId: clinic, name: "Consulta sintética", durationMinutes: 60, priceCents: 0 },
  });
  assert.equal(serviceResponse.status(), 200, await serviceResponse.text());
  const service = (await serviceResponse.json()).services.find(item => item.name === "Consulta sintética");
  assert.ok(service?.id);

  await page.goto(new URL("/#/agenda", base).href);
  await page.getByTestId("agenda-shell").waitFor();
  const manual = page.getByText("Novo agendamento manual", { exact: true }).locator("../..");
  await manual.locator(`select:has(option[value="${service.id}"])`).selectOption(service.id);
  await manual.getByRole("combobox", { name: "Selecionar paciente para vínculo clínico" }).selectOption(patient);
  await manual.getByPlaceholder("Nome", { exact: true }).fill(patientName);
  await manual.locator('input[type="datetime-local"]').fill(day + "T08:00");
  const creation = page.waitForResponse(response => operation(response, "create_appointment"));
  await manual.getByRole("button", { name: "Adicionar", exact: true }).click();
  assert.equal((await creation).status(), 200);
  await page.getByText("Consulta adicionada à agenda.", { exact: true }).waitFor();
  const { appointments, access } = await getData(session, "/api/operations", { clinicId: clinic });
  assert.equal(appointments.length, 1);
  const [appointment] = appointments;
  assert.equal(appointment.patientId, patient);
  assert.equal(access.clinicId, clinic);
  console.log("Consultório: agendamento criado no formulário e relido no D1.");

  await page.locator("#agenda-date").fill(day);
  const openVisit = page.getByTestId("agenda-consulta-hoje").getByRole("link", { name: /Abrir consulta/ });
  assert.ok((await openVisit.getAttribute("href")).includes("appointmentId=" + appointment.id));
  await openVisit.click();
  await page.getByTestId("consulta-hoje").waitFor();
  await page.getByTestId("page-resumo-pre-consulta").waitFor();
  await page.getByTestId("resumo-identificacao").getByText(patientName, { exact: true }).waitFor();
  await page.getByRole("button", { name: "Avaliar", exact: true }).click();
  await page.locator("#assistant-exam-age").selectOption("0");
  await page.getByRole("button", { name: /^Abrir:/ }).first().click();
  await page.getByRole("textbox", { name: /O que aconteceu/ }).filter({ visible: true }).first().fill(note);
  await page.getByRole("button", { name: "Encerrar", exact: true }).click();
  // Falha transitória ao ler o prontuário: a nota ainda não gravada precisa
  // sobreviver ao "Tentar novamente" da própria tela.
  fault.read = true;
  await page.getByRole("link", { name: "Revisar no prontuário", exact: true }).click();
  await page.waitForURL(url => url.href.includes("/prontuario") && url.href.includes(appointment.id) && !url.href.includes(patient));
  assert.equal(await page.evaluate(() => history.state?.npRouteParams?.patientId), patient, "o paciente segue no estado do histórico, fora da URL");
  const loadError = page.getByTestId("prontuario-load-error");
  await loadError.waitFor();
  assert.ok(fault.readFailed);
  await loadError.getByRole("button", { name: "Tentar novamente" }).click();

  const review = page.getByTestId("consulta-hoje-revisao");
  await review.getByText(note, { exact: false }).waitFor();
  console.log("Consultório: falha de leitura do prontuário não descarta a nota da consulta.");
  const approve = review.getByRole("button", { name: "Aprovar e gravar observação" });
  fault.save = true;
  await approve.click();
  await review.getByRole("alert").getByText(/não foi possível confirmar/i).waitFor();
  const replay = page.waitForResponse(response => matches(response, "/api/live/events", "POST"));
  await review.getByRole("button", { name: "Tentar confirmar gravação" }).click();
  const receipt = await (await replay).json();
  const { saved } = fault;
  assert.ok(saved, "a primeira gravação deve ter persistido antes da perda de resposta");
  assert.deepEqual(receipt, { id: saved.id, duplicate: true });
  assert.equal(saved.request.patientId, patient);
  assert.equal(saved.request.clinicId, clinic);
  await page.getByTestId("consulta-hoje-gravada").getByText(note, { exact: false }).waitFor();
  const recordUrl = withPatientId(page.url(), patient, ["consultaReview"]);
  console.log("Consultório: pré-consulta do mesmo agendamento e reenvio da observação sem duplicidade.");

  await page.getByRole("tab", { name: "Documentos" }).click();
  const startDraft = page.getByRole("link", { name: "Preparar laudo do atendimento" });
  await startDraft.click();
  await page.waitForURL(url => url.href.includes("/laudo-neuroped") && url.href.includes(appointment.id) && !url.href.includes(patient));
  assert.equal(await page.evaluate(() => history.state?.npRouteParams?.patientId), patient, "o paciente segue no estado do histórico, fora da URL");
  await page.waitForFunction(name => document.querySelector('[data-testid="input-paciente"]')?.value === name, patientName);
  await page.getByTestId("textarea-motivoAvaliacao").fill(note);
  await page.getByRole("button", { name: "Gerar laudo", exact: true }).click();
  const save = page.getByRole("button", { name: "PDF sem assinar", exact: true });
  assert.equal(await page.getByRole("button", { name: "Imprimir / Salvar PDF" }).count(), 0);
  assert.equal(await page.getByTestId("button-sign").isDisabled(), true);
  await page.getByTestId("signing-blocked").getByText(/rascunho privado/i).waitFor();
  // Gate de emissão do Editor (decisão do titular, 2026-12-20): sem a
  // aprovação explícita ligada ao hash do texto, o painel não gera PDF —
  // o fluxo aprova o texto gerado antes de pedir o PDF sem assinar.
  await page.getByRole("button", { name: "Aprovar este texto para PDF", exact: true }).click();
  await page.getByText(/Texto aprovado para PDF por/).waitFor();
  // Trava de QA (decisão do titular, 2026-12-20): a geração deste fluxo
  // (só o motivo preenchido, sem CIDs) é REPROVADA pela doutrina, então a
  // emissão exige também a confirmação explícita do titular — o usuário
  // deste fluxo é o owner da clínica e confirma; a confirmação fica
  // registrada (quem, papel, quando, hash).
  await page.getByRole("button", { name: "Confirmar emissão com QA reprovado", exact: true }).click();
  await page.getByText(/Emissão com QA reprovado confirmada por/).waitFor();
  const failed = page.waitForResponse(response => matches(response, "/api/live/documents", "POST"));
  await download(page, save);
  console.log("Consultório: primeiro PDF local baixado.");
  const failure = await failed;
  assert.equal(failure.status(), 500);
  await page.getByText(/arquivamento a conferir/i).waitFor();
  assert.equal(await page.getByText(/baixado e arquivado/i).count(), 0);
  const empty = await getData(session, "/api/live/documents", { clinicId: clinic, patientId: patient });
  assert.deepEqual(empty.data, []);
  console.log("Consultório: DB_ERROR sem confirmação e sem artefato persistido.");

  let archiveAttempts = 0;
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/live/documents" && request.method() === "POST") archiveAttempts++;
  });
  fault.archive = true;
  const bytes = await download(page, save, true);
  await page.getByText(/arquivamento confirmado no Prontuário/i).waitFor();
  console.log("Consultório: após reenvio e duplo clique, PDF confirmado por releitura mesmo sem resposta do POST.");
  // O logout remoto é best-effort: authClient aborta a chamada após 3 s e
  // mantém a sessão local encerrada. Aguardar uma resposta HTTP aqui pode
  // prender o gate indefinidamente quando essa chamada é abortada.
  const logoutRequest = page.waitForRequest(request =>
    new URL(request.url()).pathname === "/api/auth/logout" && request.method() === "POST",
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Sair — encerrar sessão" }).click();
  await logoutRequest;
  await page.waitForFunction(
    () => !sessionStorage.getItem("neuroped:access") && !sessionStorage.getItem("neuroped:refresh"),
    null,
    { timeout: 15_000 },
  );
  assert.equal(archiveAttempts, 1, "um duplo clique deve gravar uma única vez");
  await session.ctx.close();
  const fresh = await signIn();
  console.log("Consultório: novo login após logout.");
  await fresh.page.goto(recordUrl);
  await fresh.page.getByTestId("consulta-hoje-gravada").getByText(note, { exact: false }).waitFor();
  await fresh.page.reload();
  await fresh.page.getByTestId("consulta-hoje-gravada").getByText(note, { exact: false }).waitFor();
  await fresh.page.getByRole("tab", { name: "Documentos" }).click();
  const panel = fresh.page.getByTestId("live-documents-panel");
  await panel.getByText("Deste atendimento", { exact: true }).waitFor();
  assert.deepEqual(await download(fresh.page, panel.getByRole("button", { name: "Baixar PDF" })), bytes);
  const { data: documents } = await getData(fresh, "/api/live/documents", { clinicId: clinic, patientId: patient });
  assert.equal(documents.length, 1);
  const [draft] = documents;
  assert.ok(fault.committedDraftId, "a primeira gravação do PDF deve ter persistido antes da perda de resposta");
  assert.equal(draft.id, fault.committedDraftId);
  assert.equal(draft.clinicId, clinic);
  assert.equal(draft.patientId, patient);
  assert.equal(draft.status, "draft");
  assert.equal(draft.familyVisibility, false);
  assert.equal(draft.version.content.metadata.appointmentId, appointment.id);
  assert.equal(draft.version.content.signature.status, "unsigned");
  assert.equal(draft.version.content.sha256, createHash("sha256").update(bytes).digest("hex"));
  assert.deepEqual(Buffer.from(draft.version.content.pdfBase64, "base64"), bytes);
  const { data: events } = await getData(fresh, "/api/live/events", { clinicId: clinic, patientId: patient });
  assert.deepEqual(events.filter(event => event.encounterId === saved.request.encounterId).map(event => event.id), [saved.id]);
  const eligible = await getData(fresh, "/api/live/family-portal", { clinicId: clinic, patientId: patient, view: "eligible-documents" });
  assert.deepEqual(eligible.data, []);

  await fresh.page.getByRole("link", { name: "Preparar laudo do atendimento" }).click();
  await fresh.page.getByTestId("input-paciente").waitFor();
  const unsaved = "Rascunho sintético preenchido antes da troca de clínica.";
  await fresh.page.getByTestId("textarea-motivoAvaliacao").fill(unsaved);
  // ClinicContext limpa os caches e só então faz um hard reload. A chave em
  // sessionStorage muda antes desse reload; lê-la não prova que o novo tenant
  // já montou a tela e pode produzir timeout sob carga no CI.
  const clinicReload = fresh.page.waitForEvent("load", { timeout: 30_000 });
  await fresh.page.getByTestId("select-active-clinic").selectOption(otherClinic);
  await clinicReload;
  await fresh.page.waitForFunction(id => sessionStorage.getItem("neuroped:active-clinic-id") === id, otherClinic);
  // /api/auth/me pode receber 429 após uma jornada longa: aguarda o Retry-After
  // (até 60 s) e exige que a sessão validada mostre o bloqueio entre clínicas.
  await fresh.page.getByRole("alert").getByText(/não foi possível confirmar o vínculo do laudo/i).waitFor({ timeout: 75_000 });
  assert.equal(await fresh.page.getByTestId("input-paciente").count(), 0);
  const mismatched = await afterRateLimit(() => fresh.ctx.request.post(new URL("/api/live/documents", base).href, {
    headers: { ...fresh.headers, "X-Tenant-Id": otherClinic },
    data: {
      clinicId: otherClinic, patientId: otherPatient, documentType: "report", origin: "clinician",
      status: "draft", familyVisibility: false, issuedAt: draft.version.issuedAt, content: draft.version.content,
    },
  }));
  assert.equal(mismatched.status(), 404);
  assert.equal((await mismatched.json()).code, "DOCUMENT_APPOINTMENT_REQUIRED");
  await fresh.page.goto(new URL("/#/paciente/" + otherPatient, base).href);
  await fresh.page.getByTestId("button-open-prontuario").click();
  await fresh.page.getByRole("tab", { name: "Documentos" }).click();
  await fresh.page.getByText("Nenhum documento clínico LIVE arquivado para este paciente.", { exact: true }).waitFor();
  assert.equal(await fresh.page.getByText(note, { exact: false }).count(), 0);
  assert.equal(await fresh.page.getByText(unsaved, { exact: false }).count(), 0);
  const { data: otherDocuments } = await getData(fresh, "/api/live/documents", { clinicId: otherClinic, patientId: otherPatient });
  assert.deepEqual(otherDocuments, []);
  const { data: otherEvents } = await getData(fresh, "/api/live/events", { clinicId: otherClinic, patientId: otherPatient });
  assert.deepEqual(otherEvents, []);
  console.log("Consultório: DB_ERROR sem falso sucesso, duplo clique com um POST, rascunho privado e bytes idênticos após novo login e recarga.");
  console.log("Consultório: troca de clínica invalida o laudo aberto, vínculo cruzado recusado e segundo prontuário limpo.");
} finally {
  await browser.close();
}
