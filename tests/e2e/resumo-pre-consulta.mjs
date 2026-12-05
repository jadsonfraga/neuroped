// E2E: resumo pré-consulta (histórico, mudanças, pendências, evolução, perguntas). Dados fictícios.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { startStaticServer, auditBrowserLaunchOptions, ensureClientBuild, ACCEPTED_FIRST_VISIT_STORAGE } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dir = process.env.RESUMO_ARTIFACT_DIR || "/tmp/resumo-pre-consulta";
await mkdir(dir, { recursive: true });
const PATIENT = "paciente-sintetico-alfa";
const OTHER_PATIENT = "paciente-sintetico-bravo";
const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "populated" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
await context.route("**/*", route => route.request().url().startsWith(server.origin + "/") || route.request().url().startsWith("data:") ? route.continue() : route.abort());
await context.addInitScript((st) => { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); }, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
page.setDefaultTimeout(12_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const outbound = [];
const writes = [];
page.on("request", (r) => {
  if (!r.url().startsWith(server.origin) && !r.url().startsWith("data:")) outbound.push(r.url());
  if (/^(POST|PATCH|PUT|DELETE)$/.test(r.method()) && /\/api\/(live|clinical-core)\//.test(r.url())) writes.push(r.url());
});

const T0 = "2026-06-10T12:00:00.000Z";
const mk = (eventType, key, extra = {}, occurredAt = T0, status = "active") => ({ id: `ev-${key}-${status}-${occurredAt}`, patientId: PATIENT, eventType, status, occurredAt, note: JSON.stringify({ key, ...extra }), encounterId: key, data: extra.data ?? {}, payload: extra.data ?? {} });
const obs = (key, valueText) => mk("observation", key, { data: { valueText } });
const itemEv = (type, key, item, occurredAt = T0, status = "active") => ({ ...mk(type, key, { item }, occurredAt, status), payload: { reason: JSON.stringify({ item }), successCriterion: JSON.stringify({ item }) }, data: {} });
const familyQuote = "Na tarefa fictícia, parou no primeiro item e pediu ajuda.";
const schoolQuote = "Após um lembrete, escreveu sozinho até o último item.";
const reported = (source, kind, responses, at) => ({
  id: `intake-${source}`, patientId: PATIENT, eventType: "document", status: "active", occurredAt: at,
  provenanceKind: "imported", provenanceSource: source,
  payload: {
    documentKind: "remote_intake", formKind: kind, formId: `remote-intake:${kind}:v1`, respondentKind: source,
    review: { status: "accepted" }, content: { responses },
  },
});
const events = [
  reported("family", "pre_consulta", { chief_complaint: familyQuote }, "2026-06-08T12:00:00.000Z"),
  reported("school", "school_report", { main_difficulties: schoolQuote }, "2026-06-09T12:00:00.000Z"),
  mk("encounter", "encounter", { identificacao: { cid: "F90.0", hipoteseDiagnostica: "Hipótese fictícia A" } }),
  obs("anamnese:queixaPrincipal", "Queixa fictícia de desatenção."),
  obs("marcos:crises", "Sim"),
  itemEv("medication", "medicacao:m1", { id: "m1", nome: "Medicamento Alfa", peso: "", objetivo: "", efeitosAdversos: "", dose: "10 mg", posologia: "manhã", resposta: "boa", dataInicio: "2026-05-01" }, T0, "superseded"),
  itemEv("medication", "medicacao:m1", { id: "m1", nome: "Medicamento Alfa", peso: "", objetivo: "", efeitosAdversos: "", dose: "15 mg", posologia: "manhã", resposta: "boa", dataInicio: "2026-05-01" }, "2026-06-11T12:00:00.000Z"),
  itemEv("plan", "terapia:t1", { id: "t1", tipo: "Terapia Gama", profissional: "Prof. Fictício", frequencia: "2x/semana", evolucao: "" }),
  itemEv("plan", "exame:x1", { id: "x1", tipo: "Exame Delta", data: "2026-06-01", status: "Pendente", resultado: "" }),
];
let nextReadFailure = null;
let heldActiveRead = null;
let liveAssessments = [
  { id: "r1", instrumentId: "phq-a", instrumentVersion: "1.0", provenanceSource: "patient", appliedAt: "2026-03-01T12:00:00.000Z", payload: { title: "PHQ-A", totalScore: 4 } },
  { id: "r2", instrumentId: "phq-a", instrumentVersion: "1.0", provenanceSource: "patient", appliedAt: "2026-09-15T12:00:00.000Z", payload: { title: "PHQ-A", totalScore: 12 } },
  { id: "r3", instrumentId: "snap-iv", instrumentVersion: "1.0", appliedAt: "2026-09-15T12:00:00.000Z", payload: { title: "SNAP-IV", totalScore: 30 } },
];
await page.route(/\/api\/live\/assessments/, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: liveAssessments }) }));
let results = [
  { id: "r1", scaleName: "PHQ-A", scaleVersion: "1.0", provenanceSource: "patient", totalScore: 4, createdAt: "2026-03-01T12:00:00.000Z" },
  { id: "r2", scaleName: "PHQ-A", scaleVersion: "1.0", provenanceSource: "patient", totalScore: 12, createdAt: "2026-09-15T12:00:00.000Z" },
  { id: "r3", scaleName: "SNAP-IV", totalScore: 30, createdAt: "2026-09-15T12:00:00.000Z" },
];
await page.route(/\/api\/(?:live\/events|clinical-core\/events)/, async (route) => {
  const params = new URL(route.request().url()).searchParams;
  const requestedPatient = params.get("patientId") ?? params.get("patient_id");
  const live = new URL(route.request().url()).pathname === "/api/live/events";
  const scoped = live ? events : events.map((event) => event.eventType === "document" ? {
    ...event, eventType: "observation", provenance: { kind: "reported", source: event.provenanceSource },
    data: { valueText: Object.values(event.payload.content.responses)[0] },
  } : event);
  const activeOnly = live && params.get("status") === "active";
  if (activeOnly && heldActiveRead) {
    const held = heldActiveRead;
    heldActiveRead = null;
    held.arrive();
    await held.release;
  }
  if (activeOnly && nextReadFailure && (!nextReadFailure.secondPage || params.has("cursor"))) {
    const { status, retryAfter, malformed } = nextReadFailure;
    nextReadFailure = null;
    return route.fulfill({ status, json: malformed ? { data: "resposta sintética malformada" } : { error: "indisponibilidade fictícia" }, headers: retryAfter ? { "Retry-After": retryAfter } : {} });
  }
  if (activeOnly && nextReadFailure?.secondPage) {
    return route.fulfill({ json: { data: [{ ...events.find(e => e.status === "active"), clinicId: params.get("clinicId") }], nextCursor: "pagina-sintetica" } });
  }
  if (activeOnly && params.has("cursor")) return route.fulfill({ json: { data: [], nextCursor: null } });
  if (requestedPatient === OTHER_PATIENT || activeOnly) await new Promise((resolve) => setTimeout(resolve, 400));
  const data = requestedPatient === PATIENT ? scoped : [];
  const payload = activeOnly
    ? { data: data.filter((event) => event.status === "active").map((event) => ({ ...event, clinicId: params.get("clinicId") })), nextCursor: null }
    : { data };
  return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(payload) });
});
await page.route(`**/api/patients/${PATIENT}`, (route) => route.fulfill({
  status: 200, contentType: "application/json",
  body: JSON.stringify({ patient: { id: PATIENT, name: "Paciente Sintético Alfa" } }),
}));
await page.route(`**/api/patients/${PATIENT}/results**`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: results, total: 3, page: 1, limit: 200, hasMore: false }) }));

try {
  await page.goto(`${server.origin}/#/resumo-pre-consulta?patientId=${PATIENT}`);
  await page.waitForLoadState("networkidle");
  const login = page.locator("#login-email");
  if (await login.count()) {
    await login.fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  }
  await page.getByTestId("resumo-identificacao").waitFor({ timeout: 20000 });
  const externalHistory = page.getByRole("link", { name: "Abrir histórico da BoaConsulta (prévia local)" });
  const tab = context.waitForEvent("page");
  await externalHistory.click();
  const preview = await tab;
  await preview.getByRole("heading", { name: "Histórico local da BoaConsulta" }).waitFor();
  await preview.getByLabel("ID original na BoaConsulta", { exact: true }).waitFor();
  assert.equal(new URL(preview.url()).search, "", "não transferir paciente na URL");
  assert.equal(await preview.locator("#patient-key").inputValue(), "", "não associar paciente automaticamente");
  assert.equal(await preview.evaluate(() => document.referrer), "", "não compartilhar página de origem");
  await preview.close();
  assert.match(await page.getByTestId("resumo-aviso").innerText(), /apenas com dados já salvos/);
  assert.match(await page.getByTestId("resumo-identificacao").innerText(), /Paciente Sintético Alfa/);
  assert.match(await page.getByTestId("resumo-ultima-visita").innerText(), /Última consulta: 10\/06\/2026/);

  const historico = await page.getByTestId("resumo-historico").innerText();
  assert.match(historico, /Queixa fictícia de desatenção/);
  assert.match(historico, /Crises registradas/);
  assert.match(historico, /Medicamento Alfa · 15 mg/);

  assert.match(await page.getByTestId("resumo-mudancas").innerText(), /Medicamento Alfa: dose mudou de "10 mg" para "15 mg"/);
  const pend = await page.getByTestId("resumo-pendencias").innerText();
  assert.match(pend, /Exame "Exame Delta" sem resultado concluído/);
  assert.match(pend, /Terapia "Terapia Gama" sem evolução registrada/);

  // Evolução reaproveita o módulo do item 2.
  await page.getByTestId("evolucao-grafico-phqa").waitFor();
  assert.ok(await page.locator('[data-testid="resumo-evolucao"] svg.recharts-surface').count() > 0);
  const semRegra = page.getByTestId("resumo-evolucao").getByTestId("evolucao-pendente").filter({ hasText: "SNAP-IV" });
  assert.match(await semRegra.innerText(), /Sem regra de evolução validada no app[\s\S]*sem gráfico nem alerta/);
  assert.match(await page.getByTestId("evolucao-aviso-apoio").innerText(), /Não substituem o julgamento do médico/);

  // Perguntas sempre rotuladas como sugestão.
  assert.match(await page.getByTestId("resumo-rotulo-sugestao").innerText(), /^Sugestão/);
  const perguntas = await page.getByTestId("resumo-perguntas").innerText();
  assert.match(perguntas, /uso de Medicamento Alfa/);
  assert.match(perguntas, /novas crises/);
  const descobrir = page.getByTestId("resumo-descoberta");
  await descobrir.getByRole("heading", { name: "O que ainda preciso descobrir?" }).waitFor();
  assert.match(await descobrir.getByTestId("resumo-descoberta-sem-par").innerText(), /não identificam a mesma situação/);
  const quotes = descobrir.locator("blockquote");
  assert.deepEqual(await quotes.allTextContents(), [familyQuote, schoolQuote]);
  assert.match(await descobrir.locator("article").first().innerText(), /Família.*08\/06\/2026/s);
  assert.match(await descobrir.locator("article").last().innerText(), /Escola.*09\/06\/2026/s);
  const pergunta = descobrir.getByRole("textbox", { name: /Uma pergunta/ });
  assert.match(await pergunta.inputValue(), /casa e na escola/);
  const manuallyEdited = "Em qual etapa precisou de um lembrete?";
  await pergunta.fill(manuallyEdited);
  await descobrir.getByRole("button", { name: "Copiar pergunta" }).click();
  await descobrir.getByText("Só o texto da pergunta foi copiado.").waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), manuallyEdited);
  await descobrir.getByRole("button", { name: "Descartar pergunta" }).click();
  assert.equal(await pergunta.inputValue(), "");
  await descobrir.getByRole("button", { name: "Restaurar sugestão" }).click();
  assert.match(await pergunta.inputValue(), /casa e na escola/);
  await page.screenshot({ path: `${dir}/resumo.png`, fullPage: true });

  liveAssessments = liveAssessments.map(a => ({ ...a, provenanceSource: "instrument" }));
  results = results.map(a => ({ ...a, provenanceSource: "instrument" }));
  await page.reload();
  const tabela = page.getByTestId("evolucao-tabela-phqa");
  await tabela.waitFor();
  assert.equal(await tabela.locator("tbody tr").count(), 2);
  assert.equal(await page.getByTestId("evolucao-grafico-phqa").count(), 0);
  assert.equal(await page.locator('[data-codigo="fonte-indeterminada"]').count(), 1);
  assert.equal(await page.locator('[data-codigo="piora-de-faixa"]').count(), 0);

  await pergunta.fill("Rascunho do paciente Alfa.");
  const secondRequest = page.waitForRequest((request) => /(?:live\/events|clinical-core\/events)/.test(request.url()) && request.url().includes(OTHER_PATIENT));
  await page.evaluate((patient) => { location.hash = `#/resumo-pre-consulta?patientId=${patient}`; }, OTHER_PATIENT);
  await secondRequest;
  assert.equal(await page.getByText(familyQuote, { exact: true }).count(), 0);
  assert.equal(await page.getByText("Paciente Sintético Alfa", { exact: false }).count(), 0);
  assert.equal(await page.locator("textarea").count(), 0);
  await page.getByTestId("resumo-identificacao").getByText("Paciente Sintético Bravo", { exact: false }).waitFor();
  assert.match(await page.getByTestId("resumo-descoberta-faltam").innerText(), /faltam relatos atribuídos à família e à escola/);

  assert.equal(await pergunta.inputValue(), "");
  if (process.env.NP_PREVISIT_FOLLOWUP === "1") {
    const localized = "Quantos lembretes foram necessários até terminar?";
    const followup = page.getByTestId("followup-agreements");
    const form = followup.getByRole("textbox", { name: "Pergunta objetiva" });
    const retry = page.getByRole("button", { name: "Tentar novamente" });
    async function stage(failure = null) {
      await page.goto(`${server.origin}/#/resumo-pre-consulta?patientId=${PATIENT}`);
      await pergunta.fill(localized);
      await descobrir.getByText("Preparar como combinado", { exact: true }).click();
      await descobrir.getByLabel("Quem vai observar?").selectOption("teacher");
      const due = new Date(Date.now() + 86_400_000);
      const dateTime = new Date(due.getTime() - due.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
      await descobrir.getByLabel("Prazo de resposta").fill(dateTime);
      nextReadFailure = failure;
      await descobrir.getByRole("button", { name: "Revisar no prontuário" }).click();
      return dateTime;
    }
    async function expectDraft(dateTime) {
      await followup.waitFor();
      const formDetails = followup.getByText("Registrar combinado de acompanhamento", {exact:true});
      if (!(await form.isVisible())) await formDetails.click();
      assert.equal(await form.inputValue(), localized, "a leitura recuperada deve repor a pergunta do rascunho");
      assert.equal(await followup.getByLabel("Quem está autorizado a responder").inputValue(), "teacher");
      assert.equal(await followup.getByLabel("Prazo para resposta").inputValue(), dateTime);
      assert.equal(await followup.getByRole("checkbox", { name: /Confirmei o destinatário/ }).isChecked(), false);
      assert.ok(await followup.getByRole("button", { name: "Registrar e gerar acesso" }).isDisabled());
    }
    const after503 = await stage({status:503});
    await page.getByTestId("prontuario-load-error").waitFor();
    assert.equal(await followup.count(), 0, "falha de leitura não exibe o rascunho");
    await retry.click();
    await expectDraft(after503);
    const page2 = await stage({status:503,secondPage:true});
    await page.getByTestId("prontuario-load-error").waitFor();
    assert.equal(await followup.count(), 0, "apenas a primeira página não autoriza consumo");
    await retry.click();
    await expectDraft(page2);
    const after429 = await stage({status:429,retryAfter:"2"});
    await page.getByTestId("prontuario-load-error").waitFor();
    assert.ok(await retry.isDisabled(), "Retry-After deve bloquear o clique");
    await retry.click();
    await expectDraft(after429);
    for (const failure of [{status:403}, {status:200,malformed:true}]) {
      await stage(failure);
      await page.getByTestId("prontuario-load-error").waitFor();
      assert.equal(await followup.count(), 0, "a revisão fica oculta após leitura definitiva");
      await page.getByText(/O rascunho não está mais disponível/).waitFor();
      await retry.click();
      await followup.waitFor();
      await followup.getByText("Registrar combinado de acompanhamento", { exact: true }).click();
      assert.equal(await form.inputValue(), "", "leitura posterior não ressuscita transferência invalidada");
    }
    for (const destination of [
      `/prontuario?patientId=${OTHER_PATIENT}&followupDraft=1`,
      `/prontuario?patientId=${PATIENT}&appointmentId=consulta-sintetica-distinta&followupDraft=1`,
    ]) {
      const seen = Promise.withResolvers();
      const delayed = Promise.withResolvers();
      heldActiveRead = { arrive: seen.resolve, release: delayed.promise };
      try {
        await stage();
        await Promise.race([seen.promise, new Promise((_, reject) => {
          setTimeout(() => reject(new Error("Leitura sintética não entrou em espera.")), 12_000).unref();
        })]);
        assert.equal(await followup.count(), 0, "nenhuma transferência enquanto falta a leitura de eventos");
        await page.evaluate(hash => { location.hash = hash; }, destination);
        await page.getByText(/O rascunho não está mais disponível/).waitFor();
        await followup.waitFor();
        await followup.getByText("Registrar combinado de acompanhamento", { exact: true }).click();
        assert.equal(await form.inputValue(), "", "o novo contexto não recebe transferência pendente");
        const settled = page.waitForResponse(r => r.url().includes("/api/live/events") && r.url().includes("status=active"));
        delayed.resolve();
        await settled;
        assert.equal(await form.inputValue(), "", "leitura antiga não restaura o rascunho");
      } finally {
        delayed.resolve();
      }
    }
    await page.clock.install();
    await stage({status:429,retryAfter:"65"});
    await page.getByTestId("prontuario-load-error").waitFor();
    await page.clock.fastForward(60_000);
    await page.getByText(/O rascunho não está mais disponível/).waitFor();
    assert.ok(await retry.isDisabled(), "o TTL não encerra a espera de Retry-After");
    await page.clock.fastForward(5_001);
    await retry.click();
    await followup.waitFor();
    await followup.getByText("Registrar combinado de acompanhamento", { exact: true }).click();
    assert.equal(await form.inputValue(), "", "um rascunho expirado não reaparece depois da leitura");
    assert.doesNotMatch(decodeURIComponent(page.url()), /lembretes|resposta|Datas/);
    assert.doesNotMatch(JSON.stringify(await page.evaluate(() => [history.state, {...localStorage}, {...sessionStorage}])), /Quantos lembretes/);
    await page.reload();
    await followup.waitFor();
    await followup.getByText("Registrar combinado de acompanhamento", { exact: true }).click();
    assert.equal(await form.inputValue(), "", "recarregar não recupera um rascunho não registrado");
    console.log("Handoff: 503 inicial e na segunda página, 429 recuperável, espera além do TTL, 403, resposta inválida, troca de paciente/consulta e reload; sem registro, aceite, URL ou storage.");
  }
  assert.deepEqual(writes, [], "rascunho não grava no prontuário");

  assert.deepEqual(outbound, [], "nenhuma chamada externa");
  assert.deepEqual(errors, [], "sem erros de página");
  console.log("Resumo pré-consulta: histórico e evolução preservados; fontes literais separadas; pergunta editada, copiada e descartada; troca de paciente não expôs rascunho ou fonte anteriores; sem gravação clínica.");
} finally {
  await browser.close();
  await server.close();
}
