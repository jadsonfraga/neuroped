import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const patient = "paciente-sintetico-alfa";
const appointment = "agendamento-sintetico-1";
const server = await startStaticServer("dist/public", {port: 0, apiHandler: createSyntheticClinicalApi({patients: "populated"})});
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const context = await browser.newContext({reducedMotion:"reduce", permissions:["clipboard-read","clipboard-write"], viewport:{width:1280,height:1000}});
  await context.addInitScript(s => {for (const [k,v] of Object.entries(s)) localStorage.setItem(k,v);},ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const writes = [];
  const steps = page.getByRole("group",{name:"Etapas do atendimento"});
  page.on("request", r => { if(r.method() !== "GET" && /\/api\/(live|operations)/.test(r.url())) writes.push(r.method()); });
  await page.route(/\/api\/live\/documents/, async route => {
    const params = new URL(route.request().url()).searchParams;
    assert.equal(params.get("patientId"),patient);
    assert.equal(params.get("view"),"latest-published-report");
    await route.fulfill({json:{data:[{id:"sintetico",documentType:"report",status:"published",currentVersion:1,updatedAt:"2026-09-01",version:{content:{title:"Laudo sintético do atendimento"}}}]}});
  });
  await page.route(/\/api\/live\/followup-agreements/, async route => {
    const params = new URL(route.request().url()).searchParams;
    assert.equal(params.get("patientId"),patient);
    await route.fulfill({json:{data:[{id:"sintetico",appointmentId:appointment,question:"Pergunta fictícia sobre a rotina",respondent:"family",dueAt:"2026-09-10T12:00:00Z",createdAt:"2026-09-01T12:00:00Z",workflowStatus:"awaiting_review",deliveryStatus:"manual_send_reported",receivedAt:"2026-09-03T12:00:00Z",answeredAt:"2026-09-02T12:00:00Z",answer:{outcome:"observed",sourceLabel:"Família",note:"Relato sintético"},review:null,reviewedAt:null}]}});
  });
  await page.goto(server.origin + "/#/agenda");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.locator("#agenda-date").fill("2026-09-01");
  await page.getByTestId("agenda-consulta-hoje").getByRole("link",{name:/Abrir consulta/}).click();
  await page.getByTestId("consulta-hoje").waitFor();
  assert.match(await page.getByTestId("resumo-identificacao").innerText(), /Paciente Sintético Alfa/);
  assert.doesNotMatch(page.url(),/patientId=/);
  await page.getByText("Consultar último laudo",{exact:true}).click();
  await page.getByText("Laudo sintético do atendimento",{exact:true}).waitFor();
  await steps.getByRole("button",{name:"Avaliar",exact:true}).click();
  assert.equal(await page.getByRole("link",{name:"Abrir Filtro de Escalas"}).getAttribute("target"),"_blank");
  await page.locator("#assistant-exam-age").selectOption("0");
  await page.getByRole("button",{name:/^Abrir:/}).first().click();
  const note = page.getByRole("textbox",{name:/O que aconteceu/}).filter({visible:true}).first();
  await note.fill("Observação fictícia deste atendimento.");
  await steps.getByRole("button",{name:"Preparar",exact:true}).click();
  await steps.getByRole("button",{name:"Avaliar",exact:true}).click();
  assert.equal(await page.locator("#assistant-exam-age").inputValue(),"0");
  assert.equal(await page.locator('[data-testid="assistant-exam-guide"] details[open]').count()>0,true);
  assert.equal(await note.inputValue(),"Observação fictícia deste atendimento.");
  const dashboard = url => url.pathname === "/api/operations" && url.searchParams.get("resource") === "dashboard";
  let releaseDashboard;
  const dashboardHold = new Promise(resolve => { releaseDashboard = resolve; });
  const holdRefresh = async route => {
    await dashboardHold;
    await route.continue();
  };
  await page.route(dashboard, holdRefresh, {times:1});
  const pendingRefresh = page.waitForRequest(r => dashboard(new URL(r.url())));
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await pendingRefresh;
  try {
    // Wait for browser paints while the actual dashboard response is still held.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await note.count(),1,"a atualização da agenda não pode desmontar o exame em andamento");
  } finally {
    releaseDashboard();
  }
  await page.waitForLoadState("networkidle");
  assert.equal(await note.inputValue(),"Observação fictícia deste atendimento.");
  await steps.getByRole("button",{name:"Encerrar",exact:true}).click();
  await page.getByRole("button",{name:"Consultar combinados",exact:true}).click();
  const pending = page.getByTestId("followup-entry").filter({hasText:"Pergunta fictícia"});
  await pending.waitFor();
  assert.match(await pending.innerText(), /Pendente de revisão médica/);
  assert.match(await pending.innerText(), /Recepção confirmou o recebimento/);
  await page.getByRole("button",{name:"Copiar rascunho para PRÉ/PANTY"}).click();
  await page.getByText("Rascunho copiado. Nenhum dado foi gravado no prontuário.",{exact:true}).waitFor();
  const reviewText=await page.evaluate(()=>navigator.clipboard.readText());
  assert.match(reviewText,/RASCUNHO PARA REVISÃO MÉDICA/);
  assert.match(reviewText,/Paciente Sintético Alfa/);
  assert.match(reviewText,/EXAME VIA ASSISTENTE.*ainda não revisada/);
  assert.match(reviewText,/Observação fictícia deste atendimento/);
  const href=await page.getByRole("link",{name:"Revisar no prontuário",exact:true}).getAttribute("href");
  assert.ok(href.includes("patientId="+patient)&&href.includes("appointmentId="+appointment));
  await page.route(dashboard, route => route.fulfill({json:{}}), {times:1});
  await page.evaluate(() => {
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
  });
  await page.getByTestId("consulta-hoje-indisponivel").waitFor();
  assert.equal(await page.getByTestId("consulta-hoje").count(),0,"vínculo revogado no refresh fecha o atendimento");
  assert.equal(await note.count(),0,"nota não pode ficar disponível após perder o vínculo");
  await page.goto(server.origin+"/#/resumo-pre-consulta?appointmentId=nao-vinculado&patientId="+patient);
  await page.getByTestId("consulta-hoje-indisponivel").waitFor();
  assert.equal(await page.getByTestId("resumo-identificacao").count(),0);
  const forwarded = [];
  page.on("request", r => {if(/\/api\/live\/(patients|events)/.test(r.url()))forwarded.push(r.url());});
  await page.goto(server.origin+"/#/resumo-pre-consulta?appointmentId="+appointment+"&patientId=paciente-sintetico-bravo");
  await page.getByTestId("consulta-hoje-indisponivel").waitFor();
  assert.deepEqual(forwarded,[],"o ID divergente não dispara leitura clínica");
  assert.deepEqual(writes,[]);
  console.log("Consulta de hoje: agenda, vínculo validado, exame inalterado na troca de etapa, revisão no prontuário, falha fechada, zero escritas.");
} finally {await browser.close();await server.close();}
