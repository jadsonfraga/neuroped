// Isolated local-only harness. Uses an actual compiled Pages Worker and D1,
// including for the two faults. No fixture DB from outside the repository.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { decryptText, encryptText } from "../../../functions/api/operations/_core.ts";
import { startStaticServer } from "../../../scripts/lib/browser-audit-runtime.mjs";

const notificationAmbiguity = process.env.NOTIFICATION_AMBIGUITY === "1";
const portalSuite = process.argv[2] === "--portal-picker";
const examSuite = process.argv[2] === "--exam";
const c1Suite = process.argv[2] === "--c1-safety";
const operatorSuite = process.argv[2] === "--agenda-operator";
const agendaSuite = process.argv[2] === "--agenda" || operatorSuite;
const loseAgendaResponse = process.env.AGENDA_FAULT_LOST_RESPONSE === "1";
assert.ok(!loseAgendaResponse || (agendaSuite && !operatorSuite));
let agendaCreateCount = 0;
const doseSuite = process.argv[2] === "--prontuario-dose";
const prontuarioSuite = process.argv[2] === "--prontuario" || doseSuite;
assert.ok(process.argv.length === 2 || (process.argv.length === 3 && (agendaSuite || prontuarioSuite || examSuite || c1Suite || portalSuite)));
const fault = process.env.SCALE_RETRY_FAULT;
assert.ok(!(agendaSuite || prontuarioSuite || examSuite || c1Suite || portalSuite) || !fault, "Não combine outros fluxos com falhas de escalas");
let nextFault = fault;
const prontuarioFault = process.env.PRONTUARIO_FAULT_LOST_RESPONSE;
assert.ok([undefined, "create", "correct"].includes(prontuarioFault));
let loseProntuarioResponse = prontuarioSuite && Boolean(prontuarioFault);
assert.ok([undefined, "db", "response", "assessment-response"].includes(fault));
assert.ok(process.env.SCALE_RETRY_MINIFLARE && process.env.SCALE_RETRY_WORKER, "Informe Miniflare e o Worker local compilado");
const { Miniflare, convertV4MiniflareOptions } = await import(pathToFileURL(process.env.SCALE_RETRY_MINIFLARE));
const password = randomBytes(24).toString("base64url");
const clinicalDataKey = randomBytes(48).toString("base64url");
const env = { ...process.env, LIVE_DISCOVERY_EMAIL: "owner-a@example.test", LIVE_DISCOVERY_PASSWORD: password };

function run(args, childEnv) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: "inherit", env: childEnv });
    child.on("error", reject);
    child.on("exit", code => resolve(code ?? 1));
  });
}

const temp = mkdtempSync(join(tmpdir(), "neuroped-scale-retry-"));
const dbPath = join(temp, "fixture.sqlite");
let mf, server;
try {
  assert.equal(await run(["--import", "tsx", "tests/e2e/fixtures/live-patient-discovery.mts", dbPath], {
    ...env, ...(portalSuite ? { LIVE_PORTAL_PICKER_FIXTURE: "1" } : {}), LIVE_DISCOVERY_FIXTURE_DATA_KEY: clinicalDataKey,
    ...((operatorSuite || examSuite) ? { LIVE_AGENDA_OPERATOR_FIXTURE: "1" } : {}),
    ...(prontuarioSuite ? { LIVE_DISCOVERY_PRONTUARIO_LEGACY: "1" } : {}),
  }), 0);
  const operationsKey = randomBytes(48).toString("base64url");
  let outboundAttempted = false;
  let providerRequests = 0;
  const options = {
    modules: true,
    script: readFileSync(process.env.SCALE_RETRY_WORKER, "utf8"),
    compatibilityDate: "2024-11-01",
    compatibilityFlags: ["nodejs_compat"],
    d1Databases: { DB: "scale-retry-synthetic" },
    outboundService: async request => {
      outboundAttempted = true;
      if (!notificationAmbiguity) return new Response(null, { status: 418 });
      assert.equal(request.url, "https://api.resend.com/emails");
      assert.equal(request.method, "POST");
      const data = await request.json();
      assert.ok([data.to].flat().every(address => address.endsWith("@example.test")));
      providerRequests++;
      // The first request was observed at the provider boundary, but no
      // conclusive receipt came back. Do not treat this as a rejection.
      return providerRequests === 1
        ? new Response(JSON.stringify({message:"simulated ambiguous upstream"}), {status:503})
        : new Response(JSON.stringify({id:"synthetic-second-request"}), {
          status:200, headers:{"content-type":"application/json"}
        });
    },
    bindings: {
      ENVIRONMENT: "production",
      ...(notificationAmbiguity ? {
        AUTH_RESEND_API_KEY:"re_fixture_no_network",
        AUTH_PUBLIC_APP_URL:"https://app.example.test",
        AUTH_EMAIL_FROM:"NeuroPed <agenda@example.test>",
      } : {}),
      CLINICAL_LIVE_ENABLED: "true",
      OPERATIONAL_DATA_KEY: operationsKey,
      NEUROPED_JWT_SECRET: randomBytes(48).toString("base64url"),
      CLINICAL_DATA_KEY: clinicalDataKey,
      CLINICAL_DATA_KEY_ID: "k-mc-1",
      CLINICAL_INDEX_KEY: randomBytes(48).toString("base64url"),
    },
  };
  mf = new Miniflare(convertV4MiniflareOptions ? convertV4MiniflareOptions(options) : options);
  const d1 = await mf.getD1Database("DB");
  const raw = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const types = new Map(raw.prepare("PRAGMA table_list").all().map(row => [row.name, row.type]));
    const schema = raw.prepare("SELECT * FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all();
    const tables = schema.filter(row => row.type === "table" && types.get(row.name) === "table");
    const quote = name => '"' + name.replaceAll('"', '""') + '"';
    const insert = [];
    for (const table of tables) {
      const cols = raw.prepare("PRAGMA table_info(" + quote(table.name) + ")").all().map(row => quote(row.name));
      for (const { vals } of raw.prepare("SELECT " + cols.map(col => "quote(" + col + ")").join("||','||") + " AS vals FROM " + quote(table.name)).all()) {
        insert.push("INSERT INTO " + quote(table.name) + " (" + cols.join(",") + ") VALUES (" + vals + ")");
      }
    }
    const extra = schema.filter(row => ["trigger", "index"].includes(row.type) && types.get(row.tbl_name) === "table" &&
      !/notifications_fts|clinical_notes_fts|memory_fts/.test(row.sql));
    // SQLite resolves the composite parent key before importing any fixture rows.
    const parentKeys = extra.filter(row => row.name === "ux_live_patients_clinic_patient_scope");
    for (const statements of [
      [...tables, ...parentKeys].map(row => row.sql),
      ["PRAGMA defer_foreign_keys=ON", ...insert],
      extra.filter(row => !parentKeys.includes(row)).map(row => row.sql),
    ]) {
      await d1.batch(statements.map(sql => d1.prepare(sql)));
    }
  } finally {
    raw.close();
  }

  const clinic = "clinica-alfa-sintetica";
  const day = new Date(Date.now() + 7*86400_000);
  const post = async (path, payload, headers = {}) => mf.dispatchFetch("http://local.test" + path, {
    method: "POST", headers: {"content-type":"application/json", ...headers}, body: JSON.stringify(payload),
  });
  const login = await post("/api/auth/login", { email: env.LIVE_DISCOVERY_EMAIL, password });
  assert.equal(login.status,200);
  const { accessToken } = await login.json();
  const headers = {Authorization:"Bearer " + accessToken, "X-Tenant-Id":clinic};
  const setup = async payload => {
    const response = await post("/api/operations",payload,headers);
    assert.equal(response.status,200, payload.action);
    return response.json();
  };
  await setup({action:"upsert_profile",displayName:"Agenda Fictícia",specialty:"Neuropediatria",timezone:"America/Recife",bookingEnabled:true});
  const service = await setup({action:"create_service",name:"Consulta Auditável",durationMinutes:60,priceCents:0});
  const serviceId = service.services.find(s=>s.name==="Consulta Auditável").id;
  await setup({action:"create_rule",weekday:day.getUTCDay(),startMinute:540,endMinute:660,slotMinutes:60});
  const slug = await d1.prepare("SELECT slug FROM booking_provider_profiles WHERE user_id=?").bind("owner-a").first("slug");
  // Decisão 2026-12-12: a página pública só pede contato (waitlist);
  // autoagendamento é impossível. A fixture prova o pedido gravado sem
  // consulta, as actions fechadas (403) e a conversão pela recepção.
  let captured, waitlistStatuses=[];
  server = await startStaticServer("dist/public",{port:0, async apiHandler(req,res) {
    const chunks=[]; for await (const c of req) chunks.push(c);
    const url = new URL(req.url,server.origin);
    const body = Buffer.concat(chunks);
    const response = await mf.dispatchFetch(url.href,{method:req.method,headers:req.headers,body:/^(GET|HEAD)$/.test(req.method)?undefined:body});
    const bytes=Buffer.from(await response.arrayBuffer());
    if(req.method==="POST" && url.pathname==="/api/public-booking" && JSON.parse(body.toString()).action==="waitlist"){
      waitlistStatuses.push(response.status); console.log("API waitlist HTTP", response.status);
      if(process.env.LOSE_RESPONSE==="1" && waitlistStatuses.length===1) {
        assert.equal(response.status,201);
        captured=JSON.parse(bytes.toString());
        assert.equal(captured.status,"waiting");
        res.writeHead(201,{"Content-Type":"application/json","Content-Length":bytes.length,Connection:"close"});
        res.end(bytes.subarray(0,1));
        return true;
      }
    }
    const responseHeaders=Object.fromEntries(response.headers);
    delete responseHeaders["content-length"];
    delete responseHeaders["content-encoding"];
    res.writeHead(response.status,responseHeaders);
    res.end(bytes);
    return true;
  }});
  const browserCode = await run(["tests/e2e/public-booking-audit.mjs"],{...env,LIVE_DISCOVERY_URL:server.origin,AUDIT_SLUG:slug,AUDIT_CLINIC:clinic,AUDIT_SERVICE:serviceId,AUDIT_DAY:day.toISOString().slice(0,10)});
  assert.equal(browserCode,0);
  const list = await mf.dispatchFetch("http://local.test/api/operations",{headers});
  assert.equal(list.status,200);
  const dashboard = await list.json();
  const entries = dashboard.waitlist.filter(a=>a.patientName==="Criança fictícia de auditoria");
  assert.equal(entries.length,1,"pedido de contato gravado uma única vez, mesmo com resposta perdida");
  assert.equal(entries[0].status,"waiting");
  assert.equal(dashboard.appointments.filter(a=>a.patientName==="Criança fictícia de auditoria").length,0,
    "lista de espera não cria consulta nem reserva horário");
  assert.deepEqual(waitlistStatuses,[201]);
  if(process.env.LOSE_RESPONSE==="1") {
    assert.equal(entries[0].id,captured.waitlistId,"a entrada gravada é a do 201 truncado, sem duplicar");
  }
  if (notificationAmbiguity) {
    // Conversão pela recepção autenticada: só ela cria a consulta, e é
    // essa criação que notifica (ambiguidade do provedor provada aqui).
    await setup({action:"create_appointment",serviceId,startsAtLocal:day.toISOString().slice(0,10)+"T09:00",
      guardianName:"Responsável fictício",guardianEmail:"responsavel@example.test",
      patientName:"Criança fictícia de auditoria"});
    assert.equal(providerRequests,1,"a criação pela recepção chegou uma vez à fronteira do provedor simulado");
    const appointment = await d1.prepare("SELECT id FROM appointments WHERE clinic_id=? AND starts_at_local=?")
      .bind(clinic, day.toISOString().slice(0,10)+"T09:00").first();
    assert.ok(appointment,"consulta criada pela recepção");
    const row = await d1.prepare("SELECT id, status, attempts, last_error FROM notification_outbox WHERE clinic_id=? AND appointment_id=? AND template='appointment_created'")
      .bind(clinic, appointment.id).first();
    assert.ok(row,"a emissão da notificação deve estar vinculada à consulta");
    // Age only the synthetic retry cooldown; use the unmodified API for retry.
    await d1.prepare("UPDATE notification_outbox SET last_attempt_at=? WHERE clinic_id=? AND id=?")
      .bind(new Date(Date.now()-120000).toISOString(),clinic,row.id).run();
    const retry = await post("/api/operations",{action:"notification_retry_email",id:row.id},headers);
    console.log("Borda e-mail sintética: estado anterior",row.status,"HTTP do retry",retry.status,"requisições",providerRequests);
    assert.equal(providerRequests,1,"resultado ambíguo no provedor não pode gerar um segundo envio");
    assert.equal(row.attempts,1);
    assert.equal(row.last_error,"provider_outcome_unknown");
    assert.equal(retry.status,409);
    assert.equal((await retry.json()).code,"EMAIL_OUTCOME_UNKNOWN");
    const manual = await post("/api/operations",{action:"notification_status",id:row.id,status:"manual_sent"},headers);
    assert.equal(manual.status,409);
    assert.equal((await manual.json()).code,"EMAIL_OUTCOME_UNKNOWN");
  } else {
  const scope = {provider:slug, clinic};
  // Actions de autoagendamento fechadas no Worker real, sem gravar nada.
  for (const action of ["book","prepare_booking","recover_booking","reschedule","review"]) {
    const response = await post("/api/public-booking", {action, ...scope, serviceId,
      startsAtLocal:day.toISOString().slice(0,10)+"T10:00", token:"sintetico", attemptProof:"sintetico",
      guardianName:"Responsável sintético", guardianEmail:"concorrencia@example.test",
      patientName:"Tentativa pública", privacyAccepted:true, rating:5});
    assert.equal(response.status,403,action);
    assert.equal((await response.json()).code,"PUBLIC_SELF_BOOKING_DISABLED",action);
  }
  const slots = await mf.dispatchFetch(`http://local.test/api/public-booking?action=slots&provider=${slug}&clinic=${clinic}&service=${serviceId}&date=${day.toISOString().slice(0,10)}`);
  assert.equal(slots.status,403,"slots fechados");
  assert.equal((await slots.json()).code,"PUBLIC_SELF_BOOKING_DISABLED");
  console.log("D1: book/prepare/recover/reschedule/review/slots 403 no Worker real.");
  // Pedidos de contato concorrentes: ambos entram na espera, nenhum
  // ocupa horário nem cria consulta.
  const requestContact = label => post("/api/public-booking", {
    action:"waitlist",...scope,serviceId,preferredDate:day.toISOString().slice(0,10),
    guardianName:"Responsável sintético",guardianEmail:"concorrencia@example.test",
    patientName:label,privacyAccepted:true,
  });
  const requests = await Promise.all([requestContact("Teste simultâneo A"),requestContact("Teste simultâneo B")]);
  assert.deepEqual(requests.map(r=>r.status),[201,201],"dois pedidos de contato entram na espera");
  const ids = [];
  for (const response of requests) ids.push((await response.json()).waitlistId);
  assert.notEqual(ids[0],ids[1],"entradas distintas, sem reserva de horário");
  assert.equal(await d1.prepare("SELECT count(*) AS qty FROM appointments WHERE clinic_id=? AND source='public'")
    .bind(clinic).first("qty"),0,"nenhuma consulta pública criada");
  console.log("D1: pedidos concorrentes na espera, zero consultas públicas.");
  assert.equal(outboundAttempted,false);
  console.log("Pages/D1: pedidos no painel =",entries.length,"HTTPs =",waitlistStatuses.join(","),"rede externa =",outboundAttempted);
  }
} finally {
  if (server) await server.close();
  if (mf) await mf.dispose();
  rmSync(temp,{recursive:true,force:true});
}
