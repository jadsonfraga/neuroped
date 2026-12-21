import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

assert.ok(process.env.FOLLOWUP_MINIFLARE && process.env.FOLLOWUP_WORKER);
const { Miniflare, convertV4MiniflareOptions } = await import(pathToFileURL(process.env.FOLLOWUP_MINIFLARE));
const d = mkdtempSync(join(tmpdir(),"np-followup-"));
const dbPath = join(d,"fixture.sqlite");
const password = randomBytes(24).toString("base64url");
const key = randomBytes(48).toString("base64url");
const patientId = "paciente-alfa";
let worker, server, browser;
try {
  execFileSync(process.execPath, ["--import","tsx","tests/e2e/fixtures/followup.mts",dbPath], {
    env:{...process.env,FOLLOWUP_PASSWORD:password,FOLLOWUP_FIXTURE_KEY:key},
  });
  const workerOpts = {
    modules:true, script:readFileSync(process.env.FOLLOWUP_WORKER,"utf8"), compatibilityDate:"2024-11-01",
    compatibilityFlags:["nodejs_compat"], d1Databases:{DB:"followup-fixture"},
    bindings:{ ENVIRONMENT:"production", CLINICAL_LIVE_ENABLED:"true", FOLLOWUP_AGREEMENTS_ENABLED:"true", FOLLOWUP_TIMELINE_ENABLED:"true",
      NEUROPED_JWT_SECRET:randomBytes(48).toString("base64url"),CLINICAL_DATA_KEY:key,CLINICAL_DATA_KEY_ID:"k-mc-1",
      OPERATIONAL_DATA_KEY:randomBytes(48).toString("base64url"),CLINICAL_INDEX_KEY:randomBytes(48).toString("base64url") },
  };
  worker = new Miniflare(convertV4MiniflareOptions ? convertV4MiniflareOptions(workerOpts) : workerOpts);
  const db = await worker.getD1Database("DB");
  const raw = new DatabaseSync(dbPath,{readOnly:true});
  try {
    const types = new Map(raw.prepare("PRAGMA table_list").all().map(row=>[row.name,row.type]));
    const schema = raw.prepare("SELECT * FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all();
    const tables = schema.filter(row=>row.type==="table" && types.get(row.name)==="table");
    const q = n=>'"'+n.replaceAll('"','""')+'"';
    const inserts = [];
    for (const tab of tables) {
      const columns = raw.prepare("PRAGMA table_info("+q(tab.name)+")").all().map(row=>q(row.name));
      for (const row of raw.prepare("SELECT "+columns.map(c=>"quote("+c+")").join("||','||")+" AS vals FROM "+q(tab.name)).all()) {
        inserts.push("INSERT INTO "+q(tab.name)+" ("+columns.join(",")+") VALUES ("+row.vals+")");
      }
    }
    const extra = schema.filter(row=>["trigger","index"].includes(row.type) && types.get(row.tbl_name)==="table" &&
      !/notifications_fts|clinical_notes_fts|memory_fts/.test(row.sql));
    const compositeKey = extra.find(row=>row.name==="ux_live_patients_clinic_patient_scope");
    assert.ok(compositeKey);
    for (const statements of [
      [...tables.map(t=>t.sql),compositeKey.sql],
      ["PRAGMA defer_foreign_keys=ON",...inserts],
      extra.filter(t=>t!==compositeKey).map(t=>t.sql),
    ]) {
      await db.batch(statements.map(sql=>db.prepare(sql)));
    }
  } finally { raw.close(); }
  server = await startStaticServer("dist/public",{port:0, async apiHandler(req,res) {
    const chunks = [];
    for await (const piece of req) chunks.push(piece);
    const endpoint = new URL(req.url,server.origin);
    // Local fixture models the edge assigning one stable IP per simulated device.
    const fixtureIps={doctor:"192.0.2.10",school:"192.0.2.20",reception:"192.0.2.30"};
    const headersIn={...req.headers,"CF-Connecting-IP":fixtureIps[req.headers["x-fixture-persona"]]??"192.0.2.40"};
    delete headersIn["x-fixture-persona"];
    const reply = await worker.dispatchFetch(endpoint.href,{method:req.method,headers:headersIn,
      body:/^(GET|HEAD)$/.test(req.method)?undefined:Buffer.concat(chunks)});
    const headers = Object.fromEntries(reply.headers);
    delete headers["content-length"];
    delete headers["content-encoding"];
    res.writeHead(reply.status,headers);
    res.end(Buffer.from(await reply.arrayBuffer()));
    return true;
  }});
  const base=new URL(server.origin);
  assert.equal(base.hostname,"127.0.0.1");
  browser=await chromium.launch(auditBrowserLaunchOptions());
  const doctor=await browser.newContext({serviceWorkers:"block",extraHTTPHeaders:{"x-fixture-persona":"doctor"}});
  const school=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844},extraHTTPHeaders:{"x-fixture-persona":"school"}});
  const reception=await browser.newContext({serviceWorkers:"block",extraHTTPHeaders:{"x-fixture-persona":"reception"}});
  for (const context of [doctor,school,reception]) {
    await context.route("**/*",route=>new URL(route.request().url()).origin===base.origin ? route.continue() : route.abort());
    await context.addInitScript(items=>{for(const [key,value] of Object.entries(items)) localStorage.setItem(key,value);},ACCEPTED_FIRST_VISIT_STORAGE);
  }
  await doctor.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{value:{
      writeText:async()=>{if(window.failSyntheticClipboard) throw new Error("clipboard denied in test");}
    }});
  });
  async function login(page,user,next) {
    await page.goto(new URL("/?next="+encodeURIComponent(next)+"#/login",base).href);
    await page.locator("#login-email").fill(user+"@example.test");
    await page.locator("#login-password").fill(password);
    const ok=page.waitForResponse(resp=>new URL(resp.url()).pathname==="/api/auth/login");
    await page.getByTestId("login-form").locator('button[type="submit"]').click();
    const session=await ok;
    assert.equal(session.status(),200);
    const {accessToken}=await session.json();
    return accessToken;
  }
  const page=await doctor.newPage();
  const route="/prontuario?"+new URLSearchParams({patientId,appointmentId:"appointment-a"});
  const accessToken=await login(page,"owner-a",route);
  const opening=page.getByRole("region",{name:"Primeira palavra da criança"});
  await opening.getByRole("button",{name:"Convidar a criança"}).click();
  await opening.getByRole("button",{name:"Escolher símbolos"}).click();
  const upload=opening.getByLabel("Abrir prancha familiar em JSON");
  const board={Rotina:{icon:"🏠",hint:"",items:[["🔊","BARULHO","BARULHO"],["⏸️","PAUSA","PAUSA"]]}};
  await upload.setInputFiles({name:"prancha-ficticia.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({board,hist:["NÃO IMPORTAR HISTÓRICO"]}))});
  const cards=opening.getByRole("group",{name:"Símbolos da categoria"});
  await cards.getByRole("button",{name:"BARULHO",exact:true}).waitFor();
  assert.deepEqual(await cards.getByRole("button").allTextContents(),["🔊BARULHO","⏸️PAUSA"]);
  assert.equal(await opening.getByText("NÃO IMPORTAR HISTÓRICO").count(),0);
  await upload.setInputFiles({name:"invalida.json",mimeType:"application/json",buffer:Buffer.from("{}")});
  await opening.getByRole("alert").getByText(/A prancha atual não mudou/).waitFor();
  assert.deepEqual(await cards.getByRole("button").allTextContents(),["🔊BARULHO","⏸️PAUSA"]);
  await cards.getByRole("button",{name:"BARULHO",exact:true}).click();
  await cards.getByRole("button",{name:"PAUSA",exact:true}).click();
  await opening.getByLabel("Quem ofereceu o apoio, se houve").selectOption("caregiver");
  await opening.getByLabel("Qual apoio foi oferecido").fill("Segurou o dispositivo sem apontar.");
  await opening.getByLabel("O que o acompanhante acha que a criança quis dizer").fill("Acho que é no recreio.");
  await opening.getByRole("button",{name:"Revisar as três fontes"}).click();
  await opening.getByText("BARULHO · PAUSA",{exact:true}).waitFor();
  await opening.getByText("Acompanhante: Segurou o dispositivo sem apontar.",{exact:true}).waitFor();
  await opening.getByText("Acho que é no recreio.",{exact:true}).waitFor();
  await opening.getByRole("button",{name:"Aprovar e incorporar ao prontuário"}).click();
  await opening.getByText("Incorporado ao prontuário.",{exact:true}).waitFor();

  await page.goto(new URL("/#/resumo-pre-consulta?"+new URLSearchParams({patientId,appointmentId:"appointment-a"}),base).href);
  const source=page.getByRole("region",{name:"Primeira palavra registrada neste atendimento"});
  await source.getByText("BARULHO · PAUSA",{exact:true}).waitFor();
  await source.getByText("Acompanhante: Segurou o dispositivo sem apontar.",{exact:true}).waitFor();
  await source.getByText("Acho que é no recreio.",{exact:true}).waitFor();
  const descobrir=page.getByTestId("resumo-descoberta");
  await descobrir.getByTestId("resumo-descoberta-faltam").waitFor();
  const question="Na próxima atividade em grupo com barulho, como mostrou que queria parar? O que veio antes e qual apoio recebeu? Se não ocorreu, marque sem oportunidade.";
  const localInput = new Date(Date.now()+2*86400000-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
  await descobrir.getByLabel("Uma pergunta para observar na próxima consulta").fill(question);
  await descobrir.getByText("Preparar como combinado",{exact:true}).click();
  await descobrir.getByLabel("Quem vai observar?").selectOption("teacher");
  await descobrir.getByLabel("Prazo de resposta",{exact:true}).fill(localInput);
  await descobrir.getByRole("button",{name:"Revisar no prontuário"}).click();
  const panel=page.getByTestId("followup-agreements");
  const input=panel.getByLabel("Pergunta objetiva");
  await input.waitFor();
  assert.equal(await input.inputValue(),question);
  assert.equal(await panel.getByLabel("Quem está autorizado a responder").inputValue(),"teacher");
  assert.equal(await panel.getByLabel("Prazo para resposta").inputValue(),localInput);
  const create=panel.getByRole("button",{name:"Registrar e gerar acesso"});
  assert.equal(await create.isDisabled(),true);
  await panel.getByRole("checkbox").check();
  await create.click();
  await panel.getByText("Combinado registrado. Nada foi enviado.",{exact:true}).waitFor();
  const target=await panel.getByLabel("Link privado",{exact:true}).inputValue();
  const code=await panel.getByLabel("Código separado",{exact:true}).inputValue();
  const token=new URL(target).hash.slice(1);
  const entry=panel.getByTestId("followup-entry").filter({hasText:question});
  await entry.getByText(/Não enviado/).waitFor();
  await page.evaluate(()=>{window.failSyntheticClipboard=true;});
  await panel.getByRole("button",{name:"Copiar link",exact:true}).click();
  await panel.getByText(/Não consegui copiar o link/).waitFor();
  await entry.getByText(/Não enviado/).waitFor();
  await page.evaluate(()=>{window.failSyntheticClipboard=false;});
  await panel.getByRole("button",{name:"Copiar link",exact:true}).click();
  await entry.getByText(/Link copiado; envio não confirmado/).waitFor();
  await entry.getByRole("button",{name:"Registrar tentativa de envio falha"}).click();
  await entry.getByText(/Falha de envio informada; não enviado/).waitFor();
  await entry.getByRole("button",{name:"Registrar envio não confirmado"}).click();
  await entry.getByText(/Envio não confirmado; verifique/).waitFor();

  const reqPath="/api/live/followup-agreements";
  const timeline=panel.getByTestId("followup-timeline");
  await timeline.getByText("Linha do tempo de mudanças e relatos",{exact:true}).click();
  await timeline.getByText("Registrar mudança já realizada",{exact:true}).click();
  async function fillChange(day,name,action,source) {
    await timeline.getByLabel("Dia da mudança").fill(day);
    await timeline.getByLabel("Medicação ou produto").fill(name);
    await timeline.getByLabel("O que mudou").selectOption(action);
    await timeline.getByLabel("Quem informou a mudança").fill(source);
  }
  await fillChange("2021-11-15","Formulação fictícia A","decrease","Responsável fictício");
  let dropped=0;
  const loseReply=async route=>{
    if(route.request().method()==="POST" && route.request().postDataJSON().action==="record_change" && dropped===0) {
      const upstream=await route.fetch();
      assert.equal(upstream.status(),201);
      dropped++;
      return route.abort("failed");
    }
    return route.continue();
  };
  await page.route("**/api/live/followup-agreements",loseReply);
  await timeline.getByRole("button",{name:"Salvar mudança",exact:true}).click();
  await timeline.getByText(/Não consegui confirmar/).waitFor();
  await timeline.getByRole("button",{name:"Confirmar o mesmo registro",exact:true}).click();
  await timeline.getByText("Redução · Formulação fictícia A",{exact:true}).waitFor();
  assert.equal(dropped,1);
  await page.unroute("**/api/live/followup-agreements",loseReply);
  await fillChange("2021-11-17","Formulação fictícia B","increase","Cuidador fictício");
  await timeline.getByRole("button",{name:"Salvar mudança",exact:true}).click();
  await timeline.getByText("Aumento · Formulação fictícia B",{exact:true}).waitFor();
  await timeline.getByText(/^Há mudanças com até três dias/).waitFor();
  const familyApi="/api/public-followup";
  async function publicCheck(value,pin=code) {
    return school.request.get(new URL(familyApi,base).href,{headers:{Authorization:"Followup "+value+"."+pin}});
  }
  const expires=await doctor.request.post(new URL(reqPath,base).href,{headers:{
    Authorization:"Bearer "+accessToken,
  },data:{clinicId:"clinica-alfa-sintetica",patientId,question:"Outro combinado fictício",respondent:"family",dueAt:new Date(Date.now()+86400000).toISOString(),authorized:true}});
  assert.equal(expires.status(),201);
  const expired=await expires.json();
  await db.prepare("UPDATE live_followup_agreements SET due_at=? WHERE id=?").bind("2020-01-01T00:00:00.000Z",expired.data.id).run();
  assert.equal((await publicCheck(expired.token,expired.code)).status(),410);
  // The secret and code cannot be reused by swapping the encounter/child token.
  assert.equal((await publicCheck(expired.token.split(".")[0]+"."+token.split(".")[1])).status(),410);
  assert.equal((await publicCheck(token,"0".repeat(16))).status(),410);
  const other=await doctor.request.get(new URL(reqPath+"?"+new URLSearchParams({clinicId:"clinica-alfa-sintetica",patientId:"paciente-beta"}),base).href,{headers:{Authorization:"Bearer "+accessToken}});
  assert.equal(other.status(),404);
  const thirdParty=await school.newPage();
  await thirdParty.goto(target);
  assert.equal(new URL(thirdParty.url()).hash,"");
  assert.equal(await thirdParty.getByText(question,{exact:true}).count(),0);
  await thirdParty.getByLabel("Código de acesso").fill(code);
  await thirdParty.getByRole("button",{name:"Ver pergunta"}).click();
  await thirdParty.getByText(question,{exact:true}).waitFor();
  await thirdParty.getByText("Professor(a) indicado(a) · acesso por convite",{exact:true}).waitFor();
  assert.equal(await thirdParty.getByText("Criança fictícia",{exact:false}).count(),0);
  await thirdParty.getByLabel("Seu nome e vínculo (informação declarada)").fill("Professora fictícia · 2º ano");
  await thirdParty.getByLabel("Houve oportunidade de observar?").selectOption("no_opportunity");
  await thirdParty.getByLabel("O que observou?",{exact:false}).fill("Não teve aula regular nesta semana.");
  await thirdParty.getByRole("checkbox").check();
  await thirdParty.getByRole("button",{name:"Enviar resposta"}).click();
  await thirdParty.getByText("Resposta recebida pela clínica. Obrigado.",{exact:true}).waitFor();
  const replay=await school.request.post(new URL(familyApi,base).href,{headers:{Authorization:"Followup "+token+"."+code},data:{sourceLabel:"Tentativa duplicada",outcome:"no_opportunity",note:"",consent:true}});
  assert.equal(replay.status(),410);

  async function datedReply(role,day,source,note) {
    const created=await doctor.request.post(new URL(reqPath,base).href,{headers:{Authorization:"Bearer "+accessToken},
      data:{clinicId:"clinica-alfa-sintetica",patientId,question:"Relato curto de "+role,respondent:role,
        dueAt:new Date(Date.now()+86400000).toISOString(),authorized:true}});
    assert.equal(created.status(),201);
    const {token,code}=await created.json();
    const publicPage=await school.newPage();
    await publicPage.goto(new URL("/combinado.html#"+token,base).href);
    await publicPage.getByLabel("Código de acesso").fill(code);
    await publicPage.getByRole("button",{name:"Ver pergunta"}).click();
    await publicPage.getByLabel("Seu nome e vínculo").fill(source);
    await publicPage.getByLabel("Houve oportunidade de observar?").selectOption("observed");
    if(day) await publicPage.getByLabel("Em que dia aconteceu?").fill(day);
    await publicPage.getByLabel("O que observou?",{exact:false}).fill(note);
    await publicPage.getByRole("checkbox").check();
    await publicPage.getByRole("button",{name:"Enviar resposta"}).click();
    await publicPage.getByText("Resposta recebida pela clínica. Obrigado.",{exact:true}).waitFor();
    await publicPage.close();
  }

  const staff=await reception.newPage();
  const staffToken=await login(staff,"sec-a","/recepcao");
  const queue=staff.getByTestId("followup-receipts");
  await queue.waitFor();
  await queue.getByRole("button",{name:"Consultar recebimentos"}).click();
  await queue.getByText(/Retorno de professor/).waitFor();
  assert.equal(await queue.getByText(question,{exact:true}).count(),0);
  await queue.getByRole("button",{name:"Confirmar recebimento"}).click();
  await queue.getByText(/Recebimento registrado/).waitFor();
  const forbidden=await reception.request.patch(new URL(reqPath,base).href,{headers:{Authorization:"Bearer "+staffToken},
    data:{clinicId:"clinica-alfa-sintetica",patientId,id:token.split(".")[0],action:"review",orientation:"Não autorizado."}});
  assert.equal(forbidden.status(),403);

  await datedReply("teacher","2021-11-14","Professora fictícia B","Conseguiu terminar a tarefa em sala.");
  await datedReply("family","2021-11-17","Responsável fictício B","Em casa pediu ajuda no fim da tarefa.");
  await datedReply("family",null,"Outro responsável fictício","Não lembro o dia.");
  const signout=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/auth/logout");
  await page.getByRole("button",{name:"Sair — encerrar sessão",exact:true}).click();
  assert.ok((await signout).status()<400);
  const returnRoute="/prontuario?"+new URLSearchParams({patientId,appointmentId:"appointment-return"});
  await login(page,"owner-a",returnRoute);
  await page.getByRole("button",{name:"Sair — encerrar sessão",exact:true}).waitFor();
  await page.goto(new URL("/#"+returnRoute,base).href);
  await opening.getByRole("button",{name:"Convidar a criança"}).waitFor();
  assert.equal(await opening.getByText("BARULHO · PAUSA",{exact:true}).count(),0);
  await panel.waitFor();
  assert.equal(await panel.getByLabel("Link privado",{exact:true}).count(),0);
  await panel.getByRole("button",{name:"Consultar combinados"}).click();
  await entry.getByText(/Pendente de revisão médica/).waitFor();
  await entry.getByText(/Recepção confirmou o recebimento/).waitFor();
  await entry.getByText(/Fonte declarada.*Professora fictícia/).waitFor();
  await entry.getByText(/Não houve oportunidade de observar/).waitFor();
  await entry.getByRole("button",{name:"Revisar resposta"}).click();
  await entry.getByLabel("Minha orientação").fill("Confirmar oportunidades na próxima aula regular.");
  const reviewResponse=page.waitForResponse(r=>new URL(r.url()).pathname===reqPath&&r.request().method()==="PATCH");
  await entry.getByRole("button",{name:"Gravar revisão médica"}).click();
  const reviewed=await reviewResponse;
  assert.equal(reviewed.status(),200,await reviewed.text());
  await entry.getByText(/Revisado pelo médico/).waitFor();
  await entry.getByText(/Orientação médica registrada.*Confirmar oportunidades/).waitFor();
  await timeline.getByText("Linha do tempo de mudanças e relatos",{exact:true}).click();
  const dayGroups=timeline.getByTestId("followup-timeline-day");
  assert.deepEqual(await dayGroups.locator("time").allTextContents(),["14/11/2021","15/11/2021","17/11/2021"]);
  await dayGroups.nth(0).getByText("Escola · Professora fictícia B",{exact:true}).waitFor();
  await dayGroups.nth(2).getByText("Família · Responsável fictício B",{exact:true}).waitFor();
  await dayGroups.nth(2).getByText("Mesmo dia. A ordem dentro do dia não foi estabelecida.",{exact:true}).waitFor();
  const undated=timeline.getByRole("region",{name:"Sem dia observado ou sem oportunidade"});
  await undated.getByText("Não lembro o dia.",{exact:true}).waitFor();
  await undated.getByText("Não houve oportunidade de observar.",{exact:true}).waitFor();
  const changes=await db.prepare("SELECT change_encrypted FROM live_followup_timeline_changes").all();
  assert.equal(changes.results.length,2);
  assert.doesNotMatch(JSON.stringify(changes),/Formulação fictícia|2021-11-17|Cuidador fictício/);
  const row=await db.prepare("SELECT * FROM live_followup_agreements WHERE id=?").bind(token.split(".")[0]).first();
  assert.equal(row.appointment_id,"appointment-a");
  assert.doesNotMatch(JSON.stringify(row),/Segurou o dispositivo|Acho que é no recreio/);
  assert.equal(row.workflow_status,"reviewed");
  assert.equal(row.received_by,"sec-a");
  assert.doesNotMatch(JSON.stringify(row),/Criança fictícia|Professora fictícia|Confirmar oportunidades/);
  console.log("Combinados: Chromium → Pages → D1, médico/professora/recepção, prazo, criança, resposta única, cópia/falha/incerteza, logout e reabertura. Linha do tempo: duas mudanças, escola/família em dias diferentes, empate sem ordenação, data ausente e perda da resposta sem duplicação.");
} finally {
  await browser?.close();await server?.close();await worker?.dispose();rmSync(d,{recursive:true,force:true});
}
