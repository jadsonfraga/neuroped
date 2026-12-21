/** Chromium + compiled Cloudflare Pages + isolated D1; no live records/network.
 * Portado na reconciliação da #1971 sobre o contrato vigente da #1969:
 * liberações em live_brincamente_releases (status), relatos em
 * live_brincamente_sessions (release_id + client_request_id), API de equipe
 * com activityIds/lista de releases/relatos e API da família com
 * {activityId, outcome, engagementSeconds, observation, clientRequestId}. */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { fixture, ALFA, BETA } from "../unit/_multiclinic-fixture.ts";
import { hashPassword } from "../../functions/api/auth/_crypto.ts";
import { encryptClinicalJson } from "../../functions/api/tenant/_crypto.ts";
import { followupToday } from "../../shared/followup-timeline.ts";

const { BRINCA_MINIFLARE, BRINCA_WORKER, BRINCA_E2E_ARTIFACTS = "/tmp/brinca-live-artifacts" } = process.env;
assert.ok(BRINCA_MINIFLARE && BRINCA_WORKER, "Use Miniflare e o worker Pages compilado.");
const { Miniflare, convertV4MiniflareOptions } = await import(pathToFileURL(BRINCA_MINIFLARE));
// Mesma opção do deploy para a entrada da recepção na Agenda.
process.env.VITE_BRINCAMENTE_ENABLED = "true";
ensureClientBuild(process.cwd(),"authenticated");
const password = randomBytes(24).toString("base64url");
const dataKey = randomBytes(48).toString("base64url");
const indexKey = randomBytes(48).toString("base64url");
const A = "paciente-alfa", B = "paciente-alfa-dois", C = "paciente-beta";
const store = await fixture();
const alpha = (patientId = A) => ({clinicId: ALFA,patientId});
const today = followupToday();
// Nascimento exatamente 48 meses antes de hoje (dia limitado a 28): a faixa
// etária do catálogo é revalidada no servidor e no componente.
const [ty, tm, td] = today.split("-").map(Number);
const birthDate = `${ty - 4}-${String(tm).padStart(2, "0")}-${String(Math.min(td, 28)).padStart(2, "0")}`;
const note = "Brincadeira sintética: pediu para ver a figura de novo.";
const activity = "iguais-da-sala";
const activityTitle = "Cadê o igual?";
const workers = [];
let server, browser;
let escaped = false;
let lost = 0;
let releaseResult;

async function worker(flag) {
  const options = {
    modules: true, compatibilityDate: "2024-11-01", compatibilityFlags: ["nodejs_compat"],
    script: readFileSync(BRINCA_WORKER, "utf8"),
    d1Databases: { DB: "isolado-sem-dados-reais" },
    outboundService: async () => { escaped = true; return new Response(null, { status: 418 }); },
    bindings: {
      OPERATIONAL_DATA_KEY: randomBytes(48).toString("base64url"), ENVIRONMENT: "production", CLINICAL_LIVE_ENABLED: "true", FOLLOWUP_CHECKIN_ENABLED: "true",
      NEUROPED_JWT_SECRET: randomBytes(48).toString("base64url"),
      CLINICAL_DATA_KEY: dataKey, CLINICAL_DATA_KEY_ID: "k-mc-1", CLINICAL_INDEX_KEY: indexKey,
      ...(flag === undefined ? {} : {BRINCAMENTE_ENABLED:flag}),
    },
  };
  const mf = new Miniflare(convertV4MiniflareOptions ? convertV4MiniflareOptions(options) : options);
  workers.push(mf);
  const db = await mf.getD1Database("DB");
  const raw = store.raw;
  const kinds = new Map(raw.prepare("PRAGMA table_list").all().map(r=>[r.name,r.type]));
  const schema = raw.prepare("SELECT * FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all();
  const table = name => kinds.get(name)==="table" && !name.startsWith("live_brincamente_");
  const tables = schema.filter(x=>x.type==="table" && table(x.name));
  const quote = s => '"' + s.replaceAll('"','""') + '"';
  const statements = tables.flatMap(({name}) => {
    const cols = raw.prepare("PRAGMA table_info("+quote(name)+")").all().map(x=>quote(x.name));
    return raw.prepare("SELECT "+cols.map(col=>"quote("+col+")").join("||','||")+" AS vals FROM "+quote(name)).all()
      .map(({vals})=>"INSERT INTO "+quote(name)+" ("+cols.join(",")+") VALUES ("+vals+")");
  });
  const extras = schema.filter(x => ["index","trigger"].includes(x.type) && table(x.tbl_name)
    && !/notifications_fts|clinical_notes_fts|memory_fts/.test(x.sql));
  const parents = extras.filter(x=>x.name==="ux_live_patients_clinic_patient_scope");
  for (const statementsToRun of [
    [...tables,...parents].map(r=>r.sql),
    ["PRAGMA defer_foreign_keys=ON",...statements],
    extras.filter(x=>!parents.includes(x)).map(r=>r.sql),
  ]) if (statementsToRun.length) await db.batch(statementsToRun.map(sql=>db.prepare(sql)));

  // Execute the exact versioned SQL statements, without splitting trigger bodies.
  const migration = readFileSync("db/migrations/0056_brincamente.sql","utf8");
  const chunks = migration.split(/(?=^CREATE (?:TABLE|UNIQUE INDEX|INDEX|TRIGGER) )/m)
    .map(x=>x.replace(/^--[^\n]*$/gm,"").trim()).filter(Boolean);
  assert.ok(chunks.some(s=>s.startsWith("CREATE TABLE IF NOT EXISTS live_brincamente_releases")));
  assert.ok(chunks.some(s=>s.startsWith("CREATE TABLE IF NOT EXISTS live_brincamente_sessions")));
  await db.batch(chunks.map(sql=>db.prepare(sql)));
  return { mf, db };
}

try {
  const profileEnv = {...store.env, CLINICAL_DATA_KEY:dataKey};
  const hash = await hashPassword(password);
  store.raw.prepare("UPDATE users SET password_hash=?,email_verified_at=?").run(hash,new Date().toISOString());
  for (const [id,clinic,user] of [[A,ALFA,"owner-a"],[B,ALFA,"owner-a"],[C,BETA,"owner-b"]]) {
    const cipher = await encryptClinicalJson(profileEnv,clinic,"patient-profile:"+id,{name:"Criança fictícia "+id,birthDate});
    store.raw.prepare("INSERT INTO live_patients(id,clinic_id,created_by_user_id,profile_encrypted) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET profile_encrypted=excluded.profile_encrypted")
      .run(id,clinic,user,cipher);
  }

  store.raw.prepare("INSERT INTO booking_staff_links (provider_user_id,staff_user_id,active,created_by_user_id,created_at,updated_at) VALUES ('owner-a','sec-a',1,'owner-a',?,?)").run(new Date().toISOString(),new Date().toISOString());
  const {mf,db} = await worker("true");
  server = await startStaticServer("dist/public",{port:0,async apiHandler(req,res) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const url = new URL(req.url,server.origin);
    const response = await mf.dispatchFetch(url, {method:req.method,headers:req.headers,
      body:/^(GET|HEAD)$/.test(req.method)?undefined:Buffer.concat(chunks)});
    const headers = Object.fromEntries(response.headers);
    delete headers["content-length"]; delete headers["content-encoding"];
    // The real Worker and D1 commit; lose confirmation twice, before and after an in-page retry.
    if (lost < 2 && req.headers["x-synthetic-lose-confirmation"]==="1" && url.pathname==="/api/public-brincamente"
      && req.method==="POST" && (lost === 0 ? response.status === 201 : response.ok)) {
      lost++; await response.arrayBuffer();
      res.writeHead(503, {"Content-Type":"application/json","Cache-Control":"no-store"});
      res.end(JSON.stringify({error:"Confirmação perdida no transporte sintético."})); return true;
    }
    const payload = Buffer.from(await response.arrayBuffer());
    if (url.pathname === "/api/live/brincamente" && req.method === "POST" && response.status === 201) {
      releaseResult = JSON.parse(payload.toString("utf8"));
    }
    res.writeHead(response.status,headers);res.end(payload);return true;
  }});
  const origin=server.origin;
  assert.equal(new URL(origin).hostname,"127.0.0.1");
  browser=await chromium.launch(auditBrowserLaunchOptions());
  async function context(ip,lose=false) {
    const ctx=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844},extraHTTPHeaders:{
      "CF-Connecting-IP":ip,...(lose?{"X-Synthetic-Lose-Confirmation":"1"}:{}),
    }});
    await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await ctx.addInitScript(st=>{ for (const[k,v] of Object.entries(st)) localStorage.setItem(k,v); },ACCEPTED_FIRST_VISIT_STORAGE);
    return ctx;
  }
  const staff=await context("203.0.113.10");
  const loginOwner=await staff.request.post(origin+"/api/auth/login",{data:{email:"owner-a@example.test",password}});
  assert.equal(loginOwner.status(),200);
  const auth={Authorization:"Bearer "+(await loginOwner.json()).accessToken};
  const target="/api/live/brincamente";
  const endpoint="/api/public-brincamente";
  const q=(scope,view)=>target+"?"+new URLSearchParams({...scope,view});

  // A equipe rejeita uma atividade inválida antes da liberação pela recepção.
  const invalidRelease=await staff.request.post(origin+target,{headers:auth,data:{...alpha(),activityIds:["nao-existe"]}});
  assert.equal(invalidRelease.status(),400);
  // A recepção opera na consulta vinculada, sem abrir prontuário ou buscar relatos.
  const operations = async data => {
    const r = await staff.request.post(origin+"/api/operations",{ headers:auth, data });
    assert.equal(r.status(),200,await r.text());
  };
  await operations({action:"create_service",name:"Consulta sintética",durationMinutes:30,priceCents:50000});
  const serviceId = await db.prepare("SELECT id FROM booking_services WHERE provider_user_id='owner-a' LIMIT 1").first("id");
  const startsAtLocal = new Date(Date.now()+7*86400000).toISOString().slice(0,10)+"T09:00";
  await operations({action:"create_appointment",serviceId,startsAtLocal,patientId:A,patientName:"Criança fictícia Alfa",guardianName:"Responsável fictício",guardianPhone:"+55 (81) 99000-0001"});
  const reception = await context("203.0.113.20");
  const agenda = await reception.newPage();
  const reportsRequested = [];
  agenda.on("request", req => {
    const u = new URL(req.url());
    if (u.pathname === target && u.searchParams.get("view")==="reports") reportsRequested.push(req.method());
  });
  await agenda.goto(origin+"/?next=%2Fagenda#/login");
  await agenda.locator("#login-email").fill("sec-a@example.test");
  await agenda.locator("#login-password").fill(password);
  await agenda.getByTestId("login-form").locator("button[type=submit]").click();
  await agenda.waitForURL(/#\/agenda/);
  await agenda.getByText("Criança fictícia Alfa",{exact:true}).first().waitFor();
  const open = agenda.getByRole("button",{name:"BrincaMente",exact:true});
  assert.equal(await open.count(),1,"A consulta vinculada precisa permitir liberação pela recepção");
  await open.click();
  const catalog = agenda.getByTestId("brincamente-panel");
  const row = catalog.getByRole("listitem").filter({hasText:activityTitle});
  const savedRelease = agenda.waitForResponse(r=>r.url().endsWith(target)&&r.request().method()==="POST");
  await row.getByRole("button",{name:"Liberar",exact:true}).click();
  const releasing = await savedRelease;
  await row.getByRole("button",{name:"Revogar",exact:true}).waitFor();
  assert.deepEqual(reportsRequested,[]);
  assert.equal(await catalog.getByText("Registros da família").count(),0);
  await row.scrollIntoViewIfNeeded();
  mkdirSync(BRINCA_E2E_ARTIFACTS,{recursive:true});
  await agenda.screenshot({path:BRINCA_E2E_ARTIFACTS+"/02-recepcao.png"});

  assert.equal(releasing.status(),201);
  assert.deepEqual(releaseResult.data.created,[activity]);
  await reception.close();
  const releasesList=await staff.request.get(origin+q(alpha(),"releases"),{headers:auth});
  assert.equal(releasesList.status(),200);
  const release=(await releasesList.json()).data.releases.find(r=>r.activityId===activity&&r.status==="active");
  assert.ok(release,"liberação ativa não encontrada");
  const releaseId=release.id;
  assert.equal(release.releasedByUserId,"sec-a");
  assert.equal(await db.prepare("SELECT patient_id FROM live_brincamente_releases WHERE id=?").bind(releaseId).first("patient_id"),A);

  async function credentials(scope, headers=auth) {
    const r=await staff.request.post(origin+"/api/live/family-access",{headers,data:{...scope,consultationDate:today}});
    assert.equal(r.status(),201,await r.text());
    return r.json();
  }
  const a=await credentials(alpha()), b=await credentials(alpha(B));
  const other=await staff.request.post(origin+"/api/auth/login",{data:{email:"owner-b@example.test",password}});
  assert.equal(other.status(),200);
  const c=await credentials({clinicId:BETA,patientId:C},{Authorization:"Bearer "+(await other.json()).accessToken});
  async function familyApi(creds,ip) {
    const ctx=await context(ip);
    const login=await ctx.request.post(origin+"/api/public-family-access",{data:{login:creds.login,code:creds.code}});
    assert.equal(login.status(),200);
    return {ctx,headers:{Authorization:"Family "+(await login.json()).sessionToken}};
  }
  for (const [credentialsToTest,ip] of [[b,"203.0.113.11"],[c,"203.0.113.12"]]) {
    const f=await familyApi(credentialsToTest,ip);
    const list=await f.ctx.request.get(origin+endpoint,{headers:f.headers});
    assert.equal(list.status(),200);
    assert.deepEqual((await list.json()).releasedIds,[]);
  }

  // Fluxo real da família no navegador: login, aba, jogo, registro.
  const fam=await context("203.0.113.13",true);
  const play=await fam.newPage();
  play.setDefaultTimeout(15000);
  await play.goto(origin+"/#/area-familia");
  await play.getByLabel("Login",{exact:true}).fill(a.login);
  await play.getByLabel("Código de acesso").fill(a.code);
  await play.getByRole("button",{name:"Entrar",exact:true}).click();
  await play.getByRole("button",{name:"Sair",exact:true}).first().waitFor();
  await play.goto(origin+"/#/portal-familia/brincamente");
  async function repeatActivity() {
    await play.getByRole("button",{name:activityTitle,exact:true}).click();
    await play.getByRole("button",{name:"Começar a brincar"}).click();
    await play.getByRole("group",{name:"Escolhas da brincadeira"}).locator("button").first().click();
    await play.getByRole("button",{name:"Parar e registrar"}).click();
    await play.getByRole("radio",{name:"fez com apoio",exact:true}).check();
    await play.getByLabel("Observação livre do adulto (opcional)").fill(note);
  }
  await repeatActivity();
  await play.getByRole("button",{name:"Enviar registro"}).click();
  await play.getByRole("alert").waitFor();
  assert.equal(lost,1);
  const pendingCount = () => play.evaluate(() =>
    Object.keys(sessionStorage).filter(k => k.startsWith("brincamente-pending:")).length);
  assert.equal(await pendingCount(), 1);
  assert.equal(await play.evaluate(value => JSON.stringify(sessionStorage).includes(value), note), false);
  const secondLoss = play.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === "POST" && r.status() === 503);
  assert.equal(await db.prepare("SELECT COUNT(*) n FROM live_brincamente_sessions WHERE release_id=?").bind(releaseId).first("n"),1);
  await play.getByRole("button",{name:"Enviar registro"}).click();
  await secondLoss;
  assert.equal(lost,2);
  assert.equal(await db.prepare("SELECT COUNT(*) n FROM live_brincamente_sessions WHERE release_id=?").bind(releaseId).first("n"),1);
  await play.reload();
  await repeatActivity();
  await play.getByRole("button",{name:"Enviar registro"}).click();
  await play.getByRole("heading",{name:"Registro recebido"}).waitFor();
  assert.equal(await pendingCount(), 0);
  const saved=await db.prepare("SELECT outcome,engagement_seconds,observation_encrypted FROM live_brincamente_sessions WHERE release_id=?")
    .bind(releaseId).all();
  assert.equal(saved.results.length,1);
  assert.equal(saved.results[0].outcome,"fez com apoio");
  assert.equal(saved.results[0].engagement_seconds,null);
  assert.ok(saved.results[0].observation_encrypted && !saved.results[0].observation_encrypted.includes(note));
  mkdirSync(BRINCA_E2E_ARTIFACTS,{recursive:true});
  await play.getByRole("region",{name:"BrincaMente",exact:true}).screenshot({path:BRINCA_E2E_ARTIFACTS+"/01-familia-sintetica.png"});

  // Releitura profissional: relato descriptografado, fonte identificada.
  const reports=await staff.request.get(origin+q(alpha(),"reports"),{headers:auth});
  assert.equal(reports.status(),200);
  const reportList=(await reports.json()).data.reports;
  assert.equal(reportList.length,1);
  assert.equal(reportList[0].observation,note);
  assert.equal(reportList[0].source,"registro da família");
  assert.equal(reportList[0].activityTitle,activityTitle);

  // Sessão profissional independente. Localizar A entre dois nomes semelhantes.
  const doctor = await context("203.0.113.15");
  const chart = await doctor.newPage();
  chart.setDefaultTimeout(12000);
  await chart.goto(origin + "/?next=%2Fpacientes#/login");
  await chart.locator("#login-email").fill("prof-a@example.test");
  await chart.locator("#login-password").fill(password);
  await chart.getByTestId("login-form").locator("button[type=submit]").click();
  const patientName = "Criança fictícia " + A;
  const searched = chart.waitForResponse(r => r.url().includes("/api/live/patients/search"));
  await chart.getByTestId("input-search-patients").fill(patientName);
  assert.equal((await searched).status(), 200);
  await chart.getByRole("heading", {name:patientName, exact:true}).click();
  await chart.waitForURL(url => url.hash === "#/paciente/" + A);
  await chart.getByTestId("button-open-prontuario").click();
  const teamNote = chart.getByTestId("brincamente-panel").getByText(note, {exact:true});
  await teamNote.waitFor();
  const fresh = chart.waitForResponse(r => {
    const u = new URL(r.url());
    return u.pathname === target && u.searchParams.get("view") === "reports"
      && u.searchParams.get("patientId") === A && u.searchParams.get("clinicId") === ALFA;
  });
  await chart.reload();
  assert.deepEqual((await (await fresh).json()).data.reports, reportList);
  await teamNote.waitFor();
  assert.equal(await teamNote.count(), 1);

  // B autenticada após a gravação de A, inclusive contra a rota de equipe.
  const familyB = await familyApi(b,"203.0.113.16");
  const visible = await familyB.ctx.request.get(origin+endpoint,{headers:familyB.headers});
  assert.deepEqual((await visible.json()).releasedIds, []);
  assert.ok(!(await visible.text()).includes(note));
  const forbidden = await familyB.ctx.request.get(origin+q(alpha(),"reports"),{headers:familyB.headers});
  assert.ok([401,403,404].includes(forbidden.status()));
  assert.ok(!(await forbidden.text()).includes(note));
  const reportsB = await staff.request.get(origin+q(alpha(B),"reports"),{headers:auth});
  assert.deepEqual((await reportsB.json()).data.reports, []);
  console.log("Prontuário A após recarga: 1 relato. B sem relato e sem leitura profissional.");

  // Isolamento: irmão sem liberação, outra clínica, recepção sem leitura.
  const sibling=await staff.request.get(origin+q(alpha(B),"releases"),{headers:auth});
  assert.deepEqual((await sibling.json()).data.releases,[]);
  const notTenant=await staff.request.get(origin+q({clinicId:BETA,patientId:C},"releases"),{headers:auth});
  assert.ok([403,404].includes(notTenant.status()));
  const assistant=await staff.request.post(origin+"/api/auth/login",{data:{email:"sec-a@example.test",password}});
  assert.equal(assistant.status(),200);
  const secretaryAuth={Authorization:"Bearer "+(await assistant.json()).accessToken};
  const secretaryReports=await staff.request.get(origin+q(alpha(),"reports"),{headers:secretaryAuth});
  assert.equal(secretaryReports.status(),403);
  const secretaryReleases=await staff.request.get(origin+q(alpha(),"releases"),{headers:secretaryAuth});
  assert.equal(secretaryReleases.status(),200);

  // Revogação: a família perde a brincadeira na hora; reenvio tardio é negado.
  const revoking=await staff.request.patch(origin+target,{headers:auth,data:{...alpha(),action:"revoke_release",releaseId}});
  assert.equal(revoking.status(),200,await revoking.text());
  const liveFamily=await familyApi(a,"203.0.113.14");
  const stale = await liveFamily.ctx.request.post(origin+endpoint,{headers:liveFamily.headers,data:{
    activityId: activity,clientRequestId:randomUUID(),outcome:"não observado",engagementSeconds:0,observation:"",
  }});
  assert.equal(stale.status(),403);
  assert.equal(await db.prepare("SELECT COUNT(*) n FROM live_brincamente_sessions WHERE release_id=?").bind(releaseId).first("n"),1);
  const noLonger=await liveFamily.ctx.request.get(origin+endpoint,{headers:liveFamily.headers});
  assert.deepEqual((await noLonger.json()).releasedIds,[]);
  const noSession=await liveFamily.ctx.request.get(origin+endpoint);
  assert.equal(noSession.status(),401);
  await db.prepare("UPDATE family_access_sessions SET expires_at=? WHERE patient_id=? AND clinic_id=?").bind("2000-01-01T00:00:00.000Z",A,ALFA).run();
  const expired=await liveFamily.ctx.request.get(origin+endpoint,{headers:liveFamily.headers});
  assert.equal(expired.status(),410);
  for (const flag of [undefined,"false","TRUE"]) {
    const off=await worker(flag);
    const get=await off.mf.dispatchFetch("http://localhost"+endpoint,{headers:liveFamily.headers});
    const post=await off.mf.dispatchFetch("http://localhost"+endpoint,{method:"POST",headers:{
      ...liveFamily.headers,"Content-Type":"application/json",
    },body:JSON.stringify({activityId: activity,clientRequestId:"req-flag-off-0001",outcome:"não observado",engagementSeconds:0,observation:""})});
    assert.equal(get.status,503); assert.equal(post.status,503);
    assert.equal(await off.db.prepare("SELECT COUNT(*) n FROM live_brincamente_sessions").first("n"),0);
  }
  assert.equal(escaped,false);
  console.log("BrincaMente real: 3 crianças, 2 clínicas, liberação, jogo no navegador, registro único após perda de resposta, releitura profissional, revogação, expiração e flags.");
} finally {
  await browser?.close();
  await server?.close();
  for (const mf of workers) await mf.dispose();
  store.raw.close();
}
