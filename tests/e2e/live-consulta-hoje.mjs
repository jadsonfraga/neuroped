import assert from "node:assert/strict";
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
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
assert.ok(process.env.LIVE_DISCOVERY_EMAIL?.endsWith("@example.test"));
const clinic = "clinica-alfa-sintetica";
const patient = "audit-patient-000";
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  await ctx.addInitScript(data => {
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await ctx.newPage();
  await page.route("**/*", route => route.request().url().startsWith(base.origin + "/") ? route.continue() : route.abort());
  await page.goto(new URL("/?next=%2Fpacientes#/login", base).href);
  await page.locator("#login-email").fill(process.env.LIVE_DISCOVERY_EMAIL);
  await page.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
  const loggedIn = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
  await page.getByTestId("login-form").locator("button[type=submit]").click();
  const login = await loggedIn;
  assert.equal(login.status(), 200);
  const { accessToken } = await login.json();
  await page.waitForURL(url => url.hash === "#/pacientes");
  const operation = async data => {
    const result = await fetch(new URL("/api/operations", base), {
      method: "POST", headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, clinicId: clinic }),
    });
    assert.equal(result.status, 200);
    return result.json();
  };
  const serviceName = "Consulta fictícia vínculo clínico";
  const schedule = await operation({ action: "create_service", name: serviceName, durationMinutes: 60, priceCents: 0 });
  const service = schedule.services.find(item => item.name === serviceName);
  assert.ok(service?.id);
  const day = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
  const appointmentName = "Paciente fictício vinculado pela Agenda";
  const booked = await operation({ action: "create_appointment", serviceId: service.id, startsAtLocal: day + "T09:00", patientId: patient, patientName: appointmentName });
  const appointment = booked.appointments.find(item => item.patientName === appointmentName);
  assert.ok(appointment?.id);
  assert.equal(appointment.patientId, patient);

  await page.goto(new URL("/#/agenda", base).href);
  await page.locator("#agenda-date").fill(day);
  await page.getByTestId("agenda-consulta-hoje").getByRole("link", {name:/Abrir consulta/}).click();
  await page.getByTestId("consulta-hoje").waitFor();
  await page.getByRole("button", {name:"Avaliar",exact:true}).click();
  await page.locator("#assistant-exam-age").selectOption("0");
  await page.getByRole("button", {name:/^Abrir:/}).first().click();
  const note = "Observação sintética com texto único, sem redigitação.";
  await page.getByRole("textbox", {name:/O que aconteceu/}).filter({visible:true}).first().fill(note);
  await page.getByRole("button", {name:"Encerrar",exact:true}).click();
  const writes = [];
  page.on("request", r => { if (r.method() !== "GET" && new URL(r.url()).pathname.startsWith("/api/live/")) writes.push(r.method()); });
  await page.getByRole("link",{name:"Revisar no prontuário",exact:true}).click();
  await page.waitForURL(url => url.href.includes("/prontuario") && url.href.includes(appointment.id) && !url.href.includes(patient));
  assert.equal(await page.evaluate(() => history.state?.npRouteParams?.patientId), patient, "o paciente segue no estado do histórico, fora da URL");
  assert.ok(!decodeURIComponent(page.url()).includes(note));
  await page.getByTestId("consulta-hoje-revisao").getByText(note,{exact:false}).waitFor({timeout:6000});
  assert.deepEqual(writes, [], "abrir a revisão não pode gravar observações");
  const reviewUrl = withPatientId(page.url(), patient);
  const panel = page.getByTestId("consulta-hoje-revisao");
  const approve = panel.getByRole("button", {name:"Aprovar e gravar observação"});
  await approve.waitFor({timeout:6000});
  const eventsEndpoint = url => url.pathname === "/api/live/events";
  let dropped = false;
  let firstId;
  let draftBody;
  await page.route(eventsEndpoint, async route => {
    if (route.request().method() !== "POST" || dropped) return route.fallback();
    dropped = true;
    draftBody = route.request().postDataJSON();
    const response = await route.fetch({maxRetries:0});
    assert.equal(response.status(),201);
    firstId = (await response.json()).id;
    await route.abort("failed");
  });
  await approve.click();
  await panel.getByRole("alert").getByText(/não foi possível confirmar/i).waitFor();
  const replay = page.waitForResponse(response => {
    return eventsEndpoint(new URL(response.url())) && response.request().method() === "POST";
  });
  await panel.getByRole("button",{name:"Tentar confirmar gravação"}).click();
  assert.deepEqual(await (await replay).json(), {id:firstId, duplicate:true});
  await page.getByTestId("consulta-hoje-gravada").getByText(note,{exact:false}).waitFor();
  assert.equal(draftBody.patientId, patient);
  assert.equal(draftBody.clinicId, clinic);
  const listing = new URL("/api/live/events", base);
  for (const [key,value] of Object.entries({clinicId:clinic, patientId:patient, limit:"100"})) listing.searchParams.set(key,value);
  const result = await fetch(listing,{headers:{Authorization:"Bearer " + accessToken}});
  assert.equal(result.status,200);
  const matches = (await result.json()).data.filter(event => event.encounterId === draftBody.encounterId);
  assert.equal(matches.length,1);
  assert.equal(matches[0].id,firstId);

  await page.evaluate(({ appointmentId }) => {
    location.hash = "/prontuario?patientId=audit-patient-001&appointmentId=" + encodeURIComponent(appointmentId) + "&consultaReview=1";
  }, { appointmentId: appointment.id });
  await page.waitForFunction(() => history.state?.npRouteParams?.patientId === "audit-patient-001");
  await page.getByTestId("consulta-hoje-revisao").waitFor({state:"detached"});
  await page.getByTestId("consulta-hoje-gravada").waitFor({state:"detached"});
  await page.goto(reviewUrl);
  await page.getByRole("tab", {name:/Anamnese/}).waitFor();
  assert.equal(await page.getByTestId("consulta-hoje-revisao").count(), 0, "o rascunho já consumido não reaparece");
  await page.reload();
  await page.getByRole("tab", {name:/Anamnese/}).waitFor();
  assert.equal(await page.getByTestId("consulta-hoje-revisao").count(), 0, "recarregar não pode recuperar o texto temporário");
  const fresh = await browser.newContext({serviceWorkers:"block"});
  await fresh.addInitScript(values => {
    for (const [k,v] of Object.entries(values)) localStorage.setItem(k,v);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const reread = await fresh.newPage();
  await reread.route("**/*", route => route.request().url().startsWith(base.origin + "/") ? route.continue() : route.abort());
  await reread.goto(new URL("/?next=%2Fpacientes#/login",base).href);
  await reread.locator("#login-email").fill(process.env.LIVE_DISCOVERY_EMAIL);
  await reread.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
  await reread.getByTestId("login-form").locator("button[type=submit]").click();
  await reread.waitForURL(url => url.hash === "#/pacientes");
  await reread.goto(withPatientId(reviewUrl, patient, ["consultaReview"]));
  await reread.getByTestId("consulta-hoje-gravada").getByText(note,{exact:false}).waitFor();
  assert.equal(await reread.getByTestId("consulta-hoje-revisao").count(),0);
  const watchRecord = patientId => {
    let responses = [];
    const observe = response => {
      if (response.request().method() !== "GET") return;
      const url = new URL(response.url());
      if (url.searchParams.get("clinicId") !== clinic) return;
      if (url.pathname === "/api/live/patients/" + patientId
        || (url.pathname === "/api/live/events" && url.searchParams.get("patientId") === patientId
          && url.searchParams.get("status") === "active" && !url.searchParams.has("cursor"))) responses.push(response);
    };
    reread.on("response", observe);
    const finish = () => reread.off("response", observe);
    const tab = reread.getByRole("tab", { name: /Anamnese/ });
    const retry = reread.getByTestId("prontuario-load-error").getByRole("button", { name: "Tentar novamente" });
    return async () => {
      try {
        await tab.or(retry).waitFor({ timeout: 8000 });
        if (await retry.isVisible()) {
          // As duas sessões compartilham o IP. Respeite o limite real, sem
          // contornar o Worker nem repetir falhas de transporte ou de dados.
          const limited = responses.filter(r => r.status() === 429);
          assert.ok(limited.length > 0, "A leitura só pode repetir por HTTP 429 confirmado pelo Worker");
          for (const r of limited) assert.match(r.headers()["retry-after"] ?? "", /^\d+$/);
          const seconds = Math.max(...limited.map(r => Number(r.headers()["retry-after"])));
          assert.ok(Number.isInteger(seconds) && seconds >= 0 && seconds <= 60);
          assert.equal(await reread.getByTestId("consulta-hoje-historico").count(), 0);
          console.log("Consulta de hoje: 429 real recebido; aguardando Retry-After antes da confirmação na UI.");
          await pause((seconds + 1) * 1000);
          responses = [];
          await retry.click();
          await tab.waitFor({ timeout: 8000 });
        }
        const events = responses.findLast(r => new URL(r.url()).pathname === "/api/live/events");
        assert.equal(events?.status(), 200, "A leitura dos eventos ativos deve ser confirmada pelo Worker");
        return events;
      } finally {
        finish();
      }
    };
  };
  await reread.goto(new URL("/#/paciente/" + patient, base).href);
  await reread.getByTestId("button-open-prontuario").waitFor();
  const historyRead = watchRecord(patient);
  await reread.getByTestId("button-open-prontuario").click();
  // O identificador do paciente sai da URL e fica no estado do histórico (sensitiveRouteParams).
  await reread.waitForURL(url => url.href.includes("/prontuario") && !url.href.includes("patientId=") && !url.href.includes("appointmentId="));
  assert.equal(await reread.evaluate(() => history.state?.npRouteParams?.patientId ?? null), patient);
  await historyRead();
  const history = reread.getByTestId("consulta-hoje-historico");
  await history.waitFor({timeout:6000});
  const entry = history.locator("details").first();
  await entry.locator("summary").click();
  await entry.getByText(note,{exact:false}).waitFor();
  assert.match(await entry.locator("time").getAttribute("datetime"), /^\d{4}-\d{2}-\d{2}T/);
  const source = await entry.getByRole("link",{name:"Abrir atendimento de origem"}).getAttribute("href");
  assert.ok(source?.includes("appointmentId=" + appointment.id));
  assert.equal(await history.locator("details").count(),1);
  const otherPatient = "audit-patient-001";
  const otherRecord = watchRecord(otherPatient);
  await reread.evaluate(patientId => {
    history.pushState(null, "", "/?patientId=" + encodeURIComponent(patientId) + "#/prontuario");
  }, otherPatient);
  const other = await otherRecord();
  assert.deepEqual((await other.json()).data,[]);
  await reread.getByRole("tab", {name:/Anamnese/}).waitFor({timeout:8000});
  assert.equal(await reread.getByTestId("consulta-hoje-historico").count(),0);
  await fresh.close();
  console.log("Consulta de hoje: aceite explícito, resposta perdida após gravação, reenvio sem duplicar, troca de paciente e releitura em sessão independente.");
} finally {
  await browser.close();
}
