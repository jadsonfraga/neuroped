// Jornada costurada do consultório, com a interface real, Pages Functions e D1
// descartável. Cada etapa consome o identificador produzido pela anterior:
// agendamento criado no formulário → pré-consulta aberta pela agenda →
// prontuário do mesmo paciente e consulta → rascunho de documento privado →
// saída e nova sessão → releitura. Repete em duas clínicas com o mesmo
// profissional para provar que a troca de contexto não reaproveita dados.
// Somente dados sintéticos; nenhum envio, assinatura ou tráfego externo.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const email = process.env.LIVE_DISCOVERY_EMAIL;
const password = process.env.LIVE_DISCOVERY_PASSWORD;
assert.ok(email?.endsWith("@example.test") && password);
const day = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
const journeys = [
  { clinic: "clinica-alfa-sintetica", patient: "audit-patient-007", profileName: "Paciente fictício 7", label: "Jornada fictícia Alfa", time: "08:00", note: "Nota sintética da jornada Alfa, sem finalidade clínica." },
  { clinic: "clinica-beta-sintetica", patient: "jornada-beta-001", profileName: "Paciente fictício da clínica Beta", label: "Jornada fictícia Beta", time: "09:00", note: "Nota sintética da jornada Beta, sem finalidade clínica." },
];
const path = r => new URL(r.url()).pathname;
const startedAt = Date.now();
let currentStep = "início";
const step = name => { currentStep = name; console.log(`[jornada +${((Date.now() - startedAt) / 1000).toFixed(1)}s] ${name}`); };
// Uma espera sem prazo (ex.: download) não pode consumir o timeout do gate
// em silêncio: registra a etapa e falha antes.
const watchdog = setTimeout(() => { console.error(`[jornada] watchdog: parada em "${currentStep}"`); process.exit(1); }, 240_000);
watchdog.unref();
const browser = await chromium.launch(auditBrowserLaunchOptions());
const openPages = [];
const VERIFIER_IP = "198.51.100.7";
const lastRetryAfter = new Map();
let rateLimitRecoveries = 0;

// O Worker limita 60 requisições/min por IP. Quando a tela falha fechada por
// isso, espera o Retry-After real e usa o botão da própria interface.
async function visible(page, locator) {
  const blocked = page.getByTestId("consulta-hoje-indisponivel").or(page.getByTestId("prontuario-load-error")).or(page.getByTestId("resumo-erro"));
  for (let attempt = 0; attempt < 3; attempt++) {
    await locator.or(blocked).first().waitFor();
    if (await locator.first().isVisible()) return;
    const wait = lastRetryAfter.get(page);
    assert.ok(Number.isInteger(wait) && wait >= 0 && wait <= 60, "erro de carga sem 429 do Worker");
    lastRetryAfter.delete(page);
    rateLimitRecoveries++;
    await pause((wait + 1) * 1000);
    const retry = blocked.getByRole("button", { name: "Tentar novamente" });
    if (await retry.count()) await retry.first().click(); else await page.reload();
  }
  await locator.first().waitFor({ timeout: 1 });
}
const debugDir = process.env.JOURNEY_DEBUG_DIR;

async function signIn() {
  const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: true });
  // Uma rota de página (falha injetada) pode já ter atendido a requisição.
  const handled = error => { if (!/already handled/i.test(String(error?.message))) throw error; };
  await context.route("**/*", route => (new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort()).catch(handled));
  await context.addInitScript(st => { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  openPages.push(page);
  page.on("response", r => { if (r.status() === 429 && path(r).startsWith("/api/")) lastRetryAfter.set(page, Number(r.headers()["retry-after"])); });
  if (debugDir) page.on("response", r => { if (path(r).startsWith("/api/")) console.log("[debug]", r.request().method(), r.status(), path(r), new URL(r.url()).searchParams.get("patientId") ?? ""); });
  page.on("dialog", dialog => void dialog.accept());
  await page.goto(new URL("/?next=%2Fpacientes#/login", base).href);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  const login = page.waitForResponse(r => path(r) === "/api/auth/login" && r.request().method() === "POST");
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const response = await login;
  assert.equal(response.status(), 200);
  const { accessToken } = await response.json();
  await page.waitForURL(u => u.hash === "#/pacientes");
  return { page, context, accessToken };
}

async function useClinic(page, clinic) {
  const select = page.getByTestId("select-active-clinic");
  await select.waitFor();
  if (await select.inputValue() !== clinic) await select.selectOption(clinic);
  await page.waitForFunction(id => sessionStorage.getItem("neuroped:active-clinic-id") === id
    && document.querySelector("#active-clinic-select")?.value === id, clinic);
}

function api(session, clinic) {
  // As conferências do teste usam outro cliente (IP sintético de documentação)
  // para não consumir o limite de requisições do navegador que faz a jornada.
  const headers = { Authorization: `Bearer ${session.accessToken}`, "X-Tenant-Id": clinic, "CF-Connecting-IP": VERIFIER_IP };
  return {
    async get(route, params) {
      const url = new URL(route, base);
      for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v);
      for (let attempt = 0; ; attempt++) {
        const res = await session.context.request.get(url.href, { headers });
        if (res.status() === 429 && attempt < 2) {
          const wait = Number(res.headers()["retry-after"]);
          assert.ok(Number.isInteger(wait) && wait >= 0 && wait <= 60);
          await pause((wait + 1) * 1000);
          continue;
        }
        return res;
      }
    },
    post: (route, data) => session.context.request.post(new URL(route, base).href, { headers, data: { ...data, clinicId: clinic } }),
  };
}

async function liveEvents(session, clinic, patient) {
  const res = await api(session, clinic).get("/api/live/events", { clinicId: clinic, patientId: patient, limit: "100" });
  assert.equal(res.status(), 200);
  return (await res.json()).data;
}
async function liveDocuments(session, clinic, patient) {
  const res = await api(session, clinic).get("/api/live/documents", { clinicId: clinic, patientId: patient });
  assert.equal(res.status(), 200);
  return (await res.json()).data;
}

async function runJourney(session, j) {
  const { page, context } = session;
  await useClinic(page, j.clinic);

  // Preparação mínima pela API real: um serviço da clínica ativa.
  const service = `Consulta sintética ${j.label}`;
  const setup = await api(session, j.clinic).post("/api/operations", { action: "create_service", name: service, durationMinutes: 60, priceCents: 0 });
  assert.equal(setup.status(), 200);
  const serviceId = (await setup.json()).services.find(s => s.name === service)?.id;
  assert.ok(serviceId);

  step(`${j.label} · agendamento`);
  // 1. Agendamento pelo formulário, com duplo clique deliberado.
  await page.goto(new URL("/#/agenda", base).href);
  await page.getByTestId("agenda-shell").waitFor();
  const manual = page.getByText("Novo agendamento manual", { exact: true }).locator("../..");
  const selectPatient = manual.getByRole("combobox", { name: "Selecionar paciente para vínculo clínico" });
  // Uso real do consultório: buscar pelo nome antes de vincular ao prontuário.
  await manual.getByRole("textbox", { name: "Buscar paciente para vínculo clínico" }).fill(j.profileName);
  await selectPatient.locator(`option[value="${j.patient}"]`).waitFor({ state: "attached" });
  await manual.locator(`select:has(option[value="${serviceId}"])`).selectOption(serviceId);
  await selectPatient.selectOption(j.patient);
  await manual.getByPlaceholder("Nome", { exact: true }).fill(j.label);
  await manual.locator('input[type="datetime-local"]').fill(`${day}T${j.time}`);
  const creates = [];
  const onCreate = r => { if (path(r) === "/api/operations" && r.request().method() === "POST" && r.request().postDataJSON()?.action === "create_appointment") creates.push(r); };
  page.on("response", onCreate);
  const first = page.waitForResponse(r => path(r) === "/api/operations" && r.request().postDataJSON()?.action === "create_appointment");
  await manual.getByRole("button", { name: "Adicionar", exact: true }).dblclick();
  assert.equal((await first).status(), 200);
  await page.getByText("Consulta adicionada à agenda.", { exact: true }).waitFor();
  await pause(800);
  page.off("response", onCreate);
  const agendaRes = await api(session, j.clinic).get("/api/operations");
  assert.equal(agendaRes.status(), 200);
  const booked = (await agendaRes.json()).appointments.filter(a => a.patientName === j.label);
  assert.equal(booked.length, 1, "duplo clique não pode criar dois agendamentos");
  const appointment = booked[0];
  assert.equal(appointment.patientId, j.patient);
  assert.equal(appointment.startsAtLocal, `${day}T${j.time}`);
  console.log(`[${j.label}] agendamento ${appointment.id}; requisições de criação observadas: ${creates.length} (${creates.map(r => r.status()).join(",")})`);

  step(`${j.label} · pré-consulta`);
  // 2. Pré-consulta aberta pelo atendimento do dia na própria agenda.
  await page.locator("#agenda-date").fill(day);
  await page.getByTestId("agenda-consulta-hoje").getByRole("link", { name: new RegExp(`Abrir consulta · ${j.time} · ${j.label}`) }).click();
  await page.waitForURL(u => u.href.includes("/resumo-pre-consulta") && u.href.includes(`appointmentId=${encodeURIComponent(appointment.id)}`));
  await visible(page, page.getByTestId("resumo-identificacao").getByText(j.profileName, { exact: false }));
  await page.getByTestId("consulta-hoje").waitFor();
  for (const other of journeys.filter(o => o !== j)) {
    assert.equal(await page.getByText(other.profileName, { exact: false }).count(), 0, "a pré-consulta não pode mostrar paciente de outra clínica");
    assert.equal(await page.getByText(other.note, { exact: false }).count(), 0);
  }

  step(`${j.label} · observação e revisão`);
  // 3. Observação em memória e revisão no prontuário do mesmo paciente e consulta.
  await page.getByRole("button", { name: "Avaliar", exact: true }).click();
  await page.locator("#assistant-exam-age").selectOption("0");
  await page.getByRole("button", { name: /^Abrir:/ }).first().click();
  await page.getByRole("textbox", { name: /O que aconteceu/ }).filter({ visible: true }).first().fill(j.note);
  await page.getByRole("button", { name: "Encerrar", exact: true }).click();
  // Falha de leitura injetada ao abrir o prontuário: a nota em memória não pode se perder.
  let readFailed = false;
  const readFault = u => u.pathname === "/api/live/events";
  await page.route(readFault, route => {
    if (route.request().method() !== "GET" || readFailed) return route.fallback();
    readFailed = true;
    return route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
  });
  await page.getByRole("link", { name: "Revisar no prontuário", exact: true }).click();
  const loadError = page.getByTestId("prontuario-load-error");
  await loadError.waitFor();
  assert.ok(readFailed);
  assert.equal(await page.getByTestId("consulta-hoje-gravada").count(), 0);
  await page.unroute(readFault);
  await loadError.getByRole("button", { name: "Tentar novamente" }).click();
  await page.waitForURL(u => u.href.includes("/prontuario") && u.href.includes(appointment.id) && u.href.includes(`patientId=${j.patient}`));
  const panel = page.getByTestId("consulta-hoje-revisao");
  await visible(page, panel.getByText(j.note, { exact: false }));

  // Falha de gravação antes de chegar ao Worker: nada pode ser anunciado como gravado.
  let failed = false;
  const posts = [];
  page.on("request", r => { if (r.method() === "POST" && path(r) === "/api/live/events") posts.push(r.postDataJSON()); });
  await page.route(u => u.pathname === "/api/live/events", async route => {
    if (route.request().method() !== "POST" || failed) return route.fallback();
    failed = true;
    await route.abort("failed");
  });
  await panel.getByRole("button", { name: "Aprovar e gravar observação" }).click();
  await panel.getByRole("alert").getByText(/não foi possível confirmar/i).waitFor();
  assert.equal(await page.getByTestId("consulta-hoje-gravada").count(), 0);
  assert.equal((await liveEvents(session, j.clinic, j.patient)).length, 0, "falha antes do Worker não grava");
  // Reenvio com duplo clique: a mesma chave não pode duplicar o evento.
  await panel.getByRole("button", { name: "Tentar confirmar gravação" }).dblclick();
  await page.getByTestId("consulta-hoje-gravada").getByText(j.note, { exact: false }).waitFor();
  await page.unroute(u => u.pathname === "/api/live/events");
  assert.ok(posts.length >= 2);
  assert.ok(posts.every(p => p.patientId === j.patient && p.clinicId === j.clinic));
  const events = await liveEvents(session, j.clinic, j.patient);
  assert.equal(events.length, 1, "uma única observação gravada");
  const recordUrl = page.url();

  step(`${j.label} · rascunho de documento`);
  // 4. Rascunho de documento a partir da ficha do mesmo paciente. Navegação
  // completa antes do documento: o Chrome atual pode reter um segundo
  // download automático no mesmo documento à espera de permissão.
  await page.goto(new URL(`/#/paciente/${j.patient}`, base).href);
  await page.reload();
  await useClinic(page, j.clinic);
  await page.getByTestId("button-open-laudo").click();
  await page.waitForURL(u => u.href.includes("/laudo-neuroped") && u.href.includes(`patientId=${j.patient}`));
  await page.getByTestId("input-paciente").fill(j.profileName.toUpperCase());
  await page.getByTestId("textarea-motivoAvaliacao").fill("SIMULAÇÃO DE SOFTWARE. Sem finalidade clínica, sem assinatura e sem emissão.");
  await page.getByRole("button", { name: "Gerar laudo", exact: true }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "PDF sem assinar", exact: true }).click()]);
  step(`${j.label} · aguardando PDF baixado`);
  const saved = await Promise.race([download.path(), pause(30_000).then(() => null)]);
  if (!saved) {
    const failure = await Promise.race([download.failure(), pause(5_000).then(() => "sem resposta de failure()")]);
    throw new Error(`${j.label}: download do PDF não concluiu em 30 s (${download.suggestedFilename()}): ${failure}`);
  }
  const bytes = await readFile(saved);
  await download.delete();
  assert.match(bytes.subarray(0, 5).toString(), /^%PDF-/);
  const sha = createHash("sha256").update(bytes).digest("hex");
  await page.getByText(/baixado e arquivado/i).waitFor();
  return { ...j, appointmentId: appointment.id, eventId: events[0].id, sha, bytes, recordUrl };
}

async function logout(session) {
  const out = session.page.waitForResponse(r => path(r) === "/api/auth/logout" && r.request().method() === "POST").catch(() => null);
  await session.page.getByRole("button", { name: "Sair — encerrar sessão" }).first().click();
  const res = await out;
  if (res) assert.ok(res.status() < 400);
  const after = await session.context.request.get(new URL("/api/live/events", base).href, {
    headers: { Authorization: `Bearer ${session.accessToken}`, "X-Tenant-Id": journeys[0].clinic, "CF-Connecting-IP": VERIFIER_IP },
  });
  assert.ok([401, 403].includes(after.status()), `token anterior não pode continuar válido após sair (${after.status()})`);
  await session.context.close();
}

try {
  const session = await signIn();
  const done = [];
  for (const j of journeys) done.push(await runJourney(session, j));
  await logout(session);

  step("nova sessão e releitura");
  // 5. Nova sessão: releitura de cada clínica pela interface e pela API.
  const fresh = await signIn();
  for (const d of done) {
    await useClinic(fresh.page, d.clinic);
    const others = done.filter(o => o !== d);
    const agenda = await api(fresh, d.clinic).get("/api/operations");
    assert.equal(agenda.status(), 200);
    const appointments = (await agenda.json()).appointments;
    assert.deepEqual(appointments.map(a => a.id), [d.appointmentId], "cada clínica vê apenas o próprio agendamento");
    assert.equal(appointments[0].patientId, d.patient);
    const events = await liveEvents(fresh, d.clinic, d.patient);
    assert.deepEqual(events.map(e => e.id), [d.eventId]);
    const docs = (await liveDocuments(fresh, d.clinic, d.patient)).filter(x => x.version?.content?.metadata?.source === "laudo-neuroped");
    assert.equal(docs.length, 1, "um único rascunho");
    assert.equal(docs[0].status, "draft");
    assert.equal(docs[0].familyVisibility, false, "rascunho não pode ficar visível à família");
    assert.equal(docs[0].version.content.signature.status, "unsigned");
    assert.equal(docs[0].version.content.metadata.patientId, d.patient);
    assert.equal(docs[0].version.content.sha256, d.sha);
    assert.deepEqual(Buffer.from(docs[0].version.content.pdfBase64, "base64"), d.bytes, "bytes preservados após nova sessão");
    for (const o of others) {
      // Paciente da outra clínica, pedido com o contexto desta: sem dados.
      const cross = await api(fresh, d.clinic).get("/api/live/events", { clinicId: d.clinic, patientId: o.patient, limit: "100" });
      assert.ok(cross.status() === 200 ? (await cross.json()).data.length === 0 : [403, 404].includes(cross.status()), "evento de outra clínica não pode vazar");
      const crossDocs = await api(fresh, d.clinic).get("/api/live/documents", { clinicId: d.clinic, patientId: o.patient });
      assert.ok(crossDocs.status() === 200 ? (await crossDocs.json()).data.length === 0 : [403, 404].includes(crossDocs.status()), "documento de outra clínica não pode vazar");
    }
    // Interface: o prontuário reaberto mostra a observação de origem, uma vez.
    await fresh.page.goto(d.recordUrl.replace("&consultaReview=1", ""));
    await visible(fresh.page, fresh.page.getByTestId("consulta-hoje-gravada").getByText(d.note, { exact: false }));
    for (const o of others) assert.equal(await fresh.page.getByText(o.note, { exact: false }).count(), 0);
    await fresh.page.goto(new URL(`/#/paciente/${d.patient}`, base).href);
    await fresh.page.getByTestId("button-open-prontuario").click();
    const history = fresh.page.getByTestId("consulta-hoje-historico");
    await visible(fresh.page, history);
    assert.equal(await history.locator("details").count(), 1);
    const entry = history.locator("details").first();
    await entry.locator("summary").click();
    await entry.getByText(d.note, { exact: false }).waitFor();
    const source = await entry.getByRole("link", { name: "Abrir atendimento de origem" }).getAttribute("href");
    assert.ok(source?.includes("appointmentId=" + d.appointmentId), "o histórico aponta para a consulta de origem");
  }
  await fresh.context.close();
  assert.equal(rateLimitRecoveries, 0, "o harness isola o limite por IP; um 429 aqui indica outra causa");
  console.log(JSON.stringify({
    journey: "agenda→pre-consulta→prontuario→rascunho→nova-sessao",
    clinics: done.map(d => ({ clinic: d.clinic, patient: d.patient, appointments: 1, events: 1, privateDrafts: 1, exactBytes: true })),
    writeFailureNotAnnounced: true, readFailurePreservesNote: true, doubleClickSingleWrite: true, crossClinicLeak: false, tokenRevokedOnLogout: true,
  }));
} catch (error) {
  console.error("[jornada] falha em", currentStep, error);
  if (debugDir) for (const [i, p] of openPages.entries()) await p.screenshot({ path: `${debugDir}/jornada-falha-${i}.png`, fullPage: true }).catch(() => {});
  throw error;
} finally {
  // Um download pendente não pode prender o encerramento em silêncio.
  await Promise.race([browser.close(), pause(10_000)]);
}
