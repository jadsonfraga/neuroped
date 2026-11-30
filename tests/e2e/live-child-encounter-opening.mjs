import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
assert.equal(process.env.LIVE_DISCOVERY_EMAIL, "owner-a@example.test");
const clinic = "clinica-alfa-sintetica";
const patient = "audit-patient-000";
const otherPatient = "audit-patient-001";
const launch = () => chromium.launch(auditBrowserLaunchOptions({ args: ["--no-zygote", "--single-process"] }));
let browser = await launch();
const name = "Consulta sintética de abertura";
const caregiver = "Acho que é o recreio (teste).";
const aid = "Apresentei a prancha e aguardei (teste).";
let context;

async function login() {
  context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 900 } });
  await context.addInitScript(data => {
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  await page.route("**/*", route =>
    /^blob:/.test(route.request().url()) || route.request().url().startsWith(base.origin + "/") ? route.continue() : route.abort());
  await page.goto(new URL("/?next=%2Fagenda#/login", base).href);
  await page.locator("#login-email").fill(process.env.LIVE_DISCOVERY_EMAIL);
  await page.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
  const response = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
  await page.getByTestId("login-form").locator("button[type=submit]").click();
  const result = await response;
  assert.equal(result.status(), 200);
  await page.waitForURL(url => url.hash === "#/agenda");
  return { page, token: (await result.json()).accessToken };
}

try {
  const { page, token } = await login();
  const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const serviceName = "Serviço fictício: primeira palavra";
  const operation = async data => {
    const result = await fetch(new URL("/api/operations", base), {
      method: "POST", headers, body: JSON.stringify({ ...data, clinicId: clinic }),
    });
    assert.equal(result.status, 200, await result.clone().text());
    return result.json();
  };
  const schedule = await operation({ action: "create_service", name: serviceName, durationMinutes: 60, priceCents: 0 });
  const service = schedule.services.find(item => item.name === serviceName);
  const day = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
  const booked = await operation({ action: "create_appointment", serviceId: service.id, startsAtLocal: day + "T09:00", patientId: patient, patientName: name });
  const appointment = booked.appointments.find(item => item.patientName === name);
  assert.ok(appointment?.id);
  await page.reload();
  const appointmentCard = page.getByText(name, { exact: true }).locator("../../../..");
  await appointmentCard.getByRole("link", { name: "Prontuário", exact: true }).click();
  const route = page.url();
  const panel = page.getByRole("region", { name: "Primeira palavra da criança" });
  const requests = [];
  page.on("request", r => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/live/events") requests.push(r.postDataJSON());
  });
  await panel.getByText("O que você quer que o doutor saiba hoje?", { exact: true }).waitFor({ timeout: 15000 });
  await panel.getByRole("button", { name: "Convidar a criança", exact: true }).click();
  await panel.getByRole("button", { name: "Passar", exact: true }).click();
  const review = panel.getByRole("button", { name: "Revisar as três fontes", exact: true });
  await review.click();
  await panel.getByText("Preferiu passar.", { exact: true }).waitFor();
  assert.equal(await panel.getByText("Sem queixa", { exact: true }).count(), 0);
  const back = panel.getByRole("button", { name: "Voltar à edição", exact: true });
  await back.click();
  await panel.getByRole("button", { name: "Falar", exact: true }).click();
  await panel.getByLabel("O que a criança disse").fill("Espero meu desenho.");
  await review.click();
  await panel.getByText("Espero meu desenho.", { exact: true }).waitFor();
  await back.click();
  await panel.getByRole("button", { name: "Apontar", exact: true }).click();
  assert.equal(await panel.getByLabel("O que a criança apontou").inputValue(), "");
  await panel.getByLabel("O que a criança apontou").fill("Apontou para a porta.");
  await review.click();
  await panel.getByText("Apontou para a porta.", { exact: true }).waitFor();
  await back.click();
  await panel.getByRole("button", { name: "Escolher símbolos", exact: true }).click();
  const core = panel.getByRole("group", { name: "Palavras essenciais em posições fixas" }).getByRole("button");
  const familiar = await context.newPage();
  await familiar.goto(new URL("/#/caa", base).href);
  const original = familiar.getByRole("region", { name: "Palavras essenciais" }).getByRole("button");
  await original.first().waitFor();
  assert.deepEqual(await core.allTextContents(), await original.allTextContents());
  await familiar.close();
  await panel.getByLabel("Categoria da prancha").selectOption("Sensorial");
  await panel.getByRole("button", { name: "Menos barulho", exact: true }).click();
  await panel.getByText("Escolhas da criança: Menos barulho", { exact: true }).waitFor();
  await panel.getByLabel("Qual apoio foi oferecido").fill(aid);
  await review.click();
  await panel.getByRole("alert").getByText(/Indique quem ofereceu o apoio/).waitFor();
  await panel.getByLabel("Quem ofereceu o apoio, se houve").selectOption("clinician");
  await panel.getByLabel("O que o acompanhante acha que a criança quis dizer").fill(caregiver);
  await review.click();
  const split = panel.getByLabel("Contribuições com fontes separadas");
  await split.locator("div").filter({ hasText: "Expressão da criança" }).getByText("Menos barulho", { exact: true }).waitFor();
  await split.locator("div").filter({ hasText: "Apoio oferecido" }).getByText("Profissional: " + aid, { exact: true }).waitFor();
  await split.locator("div").filter({ hasText: "Interpretação do acompanhante" }).getByText(caregiver, { exact: true }).waitFor();
  assert.equal(requests.length, 0, "nada deve ser salvo antes da aprovação");
  await panel.getByRole("button", { name: "Aprovar e incorporar ao prontuário", exact: true }).click();
  await panel.getByRole("alert").getByText(/confirmar a gravação/).waitFor();
  assert.equal(requests.length, 1, "sem reenvio automático");
  await panel.getByRole("button", { name: "Confirmar novamente a mesma revisão", exact: true }).click();
  await panel.getByText("Incorporado ao prontuário.", { exact: true }).waitFor();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0], requests[1]);

  const eventsUrl = new URL("/api/live/events", base);
  eventsUrl.search = new URLSearchParams({ clinicId: clinic, patientId: patient, status: "active" }).toString();
  const stored = await fetch(eventsUrl, { headers });
  assert.equal(stored.status, 200);
  const matching = (await stored.json()).data.filter(row => row.encounterId === requests[0].encounterId);
  assert.equal(matching.length, 1, "reenvio mantém um único evento clínico");
  assert.equal(matching[0].provenanceSource, "clinician");
  assert.deepEqual(matching[0].payload.childOpening, {
    child: { mode: "symbols", symbols: ["Menos barulho"] },
    support: { source: "clinician", description: aid },
    interpretation: { source: "caregiver", description: caregiver },
  });

  const wrongChild = await fetch(new URL("/api/live/events", base), {
    method: "POST", headers, body: JSON.stringify({ ...requests[0], patientId: otherPatient }),
  });
  assert.equal(wrongChild.status, 404);
  assert.equal((await wrongChild.json()).code, "CHILD_OPENING_APPOINTMENT_REQUIRED");
  const bypass = await fetch(new URL("/api/live/events", base), {
    method: "POST", headers, body: JSON.stringify({ ...requests[0], encounterId: "unsafe-mismatched-id" }),
  });
  assert.equal(bypass.status, 400);
  assert.equal((await bypass.json()).code, "CHILD_OPENING_INVALID");
  assert.equal(await page.evaluate(text => JSON.stringify({ ...localStorage, ...sessionStorage }).includes(text), caregiver), false);

  const reception = await fetch(new URL("/api/auth/login", base), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "sec-a@example.test", password: process.env.LIVE_DISCOVERY_PASSWORD }),
  });
  assert.equal(reception.status, 200);
  const receptionToken = (await reception.json()).accessToken;
  const forbidden = await fetch(new URL("/api/live/events", base), {
    method: "POST", headers: { ...headers, Authorization: "Bearer " + receptionToken }, body: JSON.stringify(requests[0]),
  });
  assert.equal(forbidden.status, 403, "recepção não aprova a voz da criança");
  const keyReservation = await fetch(new URL("/api/live/events", base), {
    method: "POST", headers, body: JSON.stringify({
      ...requests[0], encounterId: "other-encounter",
      payload: { domain: "other", findingStatus: "not_assessed" },
    }),
  });
  assert.equal(keyReservation.status, 400, "o prefixo reservado não pode ser usado por outro evento");
  const nextSlot = await operation({ action: "create_appointment", serviceId: service.id, startsAtLocal: day + "T10:00", patientId: patient, patientName: name + " 2" });
  const nextAppointment = nextSlot.appointments.find(item => item.patientName === name + " 2");
  assert.ok(nextAppointment?.id);

  await context.close();
  await browser.close();
  browser = await launch();
  const fresh = await login();
  await fresh.page.goto(route);
  const persisted = fresh.page.getByRole("region", { name: "Primeira palavra da criança" });
  await persisted.getByText("Incorporado ao prontuário.", { exact: true }).waitFor({ timeout: 15000 });
  await persisted.getByText(caregiver, { exact: true }).waitFor();
  const otherRoute = new URL(route);
  otherRoute.hash = "/prontuario?patientId=" + otherPatient + "&appointmentId=" + appointment.id;
  await fresh.page.goto(otherRoute.href);
  await fresh.page.getByText("O que você quer que o doutor saiba hoje?", { exact: true }).waitFor();
  assert.equal(await fresh.page.getByText(caregiver, { exact: true }).count(), 0);
  otherRoute.hash = "/prontuario?patientId=" + patient + "&appointmentId=" + nextAppointment.id;
  await fresh.page.goto(otherRoute.href);
  await fresh.page.getByRole("button", { name: "Convidar a criança", exact: true }).waitFor();
  assert.equal(await fresh.page.getByText(caregiver, { exact: true }).count(), 0);
  console.log("[child-opening] ✓ Agenda → quatro formas → fontes → revisão → perda de resposta após D1 → reprodução idempotente → releitura autenticada sem vazamento");
} finally {
  await context?.close();
  await browser.close();
}
