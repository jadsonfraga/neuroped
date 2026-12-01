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
  let captured, recovered, submittedProof, bookStatuses=[];
  server = await startStaticServer("dist/public",{port:0, async apiHandler(req,res) {
    const chunks=[]; for await (const c of req) chunks.push(c);
    const url = new URL(req.url,server.origin);
    const body = Buffer.concat(chunks);
    const response = await mf.dispatchFetch(url.href,{method:req.method,headers:req.headers,body:/^(GET|HEAD)$/.test(req.method)?undefined:body});
    const bytes=Buffer.from(await response.arrayBuffer());
    if(req.method==="POST" && url.pathname==="/api/public-booking" && JSON.parse(body.toString()).action==="book"){
      submittedProof=JSON.parse(body.toString()).attemptProof;
      bookStatuses.push(response.status); console.log("API book HTTP", response.status);
      if(process.env.LOSE_RESPONSE==="1" && bookStatuses.length===1) {
        assert.equal(response.status,201);
        captured=JSON.parse(bytes.toString());
        assert.equal(typeof captured.bookingToken,"string");
        res.writeHead(201,{"Content-Type":"application/json","Content-Length":bytes.length,Connection:"close"});
        res.end(bytes.subarray(0,1));
        return true;
      }
    }
    if (req.method==="POST" && url.pathname==="/api/public-booking" && JSON.parse(body.toString()).action==="recover_booking" && response.ok) {
      recovered=JSON.parse(bytes.toString());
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
  const appointment = (await list.json()).appointments.filter(a=>a.patientName==="Criança fictícia de auditoria");
  assert.equal(appointment.length,1);
  assert.equal(appointment[0].startsAtLocal, day.toISOString().slice(0,10)+"T09:00");
  assert.equal(appointment[0].source,"public");
  assert.deepEqual(bookStatuses,[201]);
  if(process.env.LOSE_RESPONSE==="1") {
    assert.equal(recovered.bookingToken,captured.bookingToken,"devolva o mesmo código, não um segundo");
    assert.equal(recovered.appointmentId,captured.appointmentId,"mesma reserva");
  }
  if (notificationAmbiguity) {
    assert.equal(providerRequests,1,"o pedido público chegou uma vez à fronteira do provedor simulado");
    const row = await d1.prepare("SELECT id, status, attempts, last_error FROM notification_outbox WHERE clinic_id=? AND appointment_id=? AND template='booking_requested'")
      .bind(clinic, appointment[0].id).first();
    assert.ok(row,"a emissão da notificação deve estar vinculada à reserva");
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
  const recover = async (attemptProof, clinicOverride=clinic) => post("/api/public-booking", {
    action:"recover_booking", provider:slug, clinic:clinicOverride, attemptProof,
  });
  // Give the same physician access to a legitimate second clinic. This makes the
  // negative exercise the proof's clinic binding, not a nonexistent profile.
  const secondClinic = await d1.prepare("SELECT id, slug FROM clinics WHERE id <> ? AND status = 'active'").bind(clinic).first();
  assert.ok(secondClinic);
  await d1.prepare("INSERT OR IGNORE INTO clinic_memberships (clinic_id,user_id,role) VALUES (?,?,'owner')")
    .bind(secondClinic.id,"owner-a").run();
  const fresh = await post("/api/public-booking", {action:"prepare_booking", ...scope, serviceId,
    startsAtLocal:day.toISOString().slice(0,10)+"T10:00"});
  assert.equal(fresh.status,200);
  assert.ok(fresh.headers.get("cache-control")?.split(",").map(v=>v.trim()).includes("no-store"));
  const unused = (await fresh.json()).attemptProof;
  const cipherIndex=submittedProof.lastIndexOf(".")+1;
  const tampered=submittedProof.slice(0,cipherIndex)+(submittedProof[cipherIndex]==="A"?"B":"A")+submittedProof.slice(cipherIndex+1);
  for (const [proof, clinicOverride] of [
    [undefined,clinic],[unused,clinic],[tampered,clinic],[submittedProof,secondClinic.slug],
  ]) {
    const response=await recover(proof,clinicOverride);
    assert.equal(response.status,404);
    assert.equal((await response.json()).code,"BOOKING_RECOVERY_UNCONFIRMED");
  }
  console.log("D1: 404 uniforme sem prova, prova sem gravação, adulterada e outra clínica.");
  // Re-envelope the already committed synthetic reservation with a past
  // expiry, under this disposable worker's actual test key; no clock sleep.
  const field = "public_booking_attempt_v1";
  const config = {OPERATIONAL_DATA_KEY:operationsKey};
  const old = JSON.parse(await decryptText(config,submittedProof,field));
  const expired = await encryptText(config,JSON.stringify({...old, expiresAt:Date.now()-1000}),field);
  assert.equal((await recover(expired)).status,404,"prova expirada não revela reserva existente");

  const request2 = {provider:slug,clinic,serviceId,startsAtLocal:day.toISOString().slice(0,10)+"T10:00"};
  const secondPrepare = await post("/api/public-booking",{action:"prepare_booking",...request2});
  assert.equal(secondPrepare.status,200);
  const other = (await secondPrepare.json()).attemptProof;
  const requestSlot = (attemptProof, label) => post("/api/public-booking", {
    action:"book",...request2,attemptProof,guardianName:"Responsável sintético",
    guardianEmail:"concorrencia@example.test",patientName:label,privacyAccepted:true,
  });
  assert.equal((await requestSlot(expired,"Tentativa expirada")).status,400);
  const requests = await Promise.all([requestSlot(unused,"Teste simultâneo A"),requestSlot(other,"Teste simultâneo B")]);
  assert.deepEqual(requests.map(r=>r.status).sort(),[201,409],"exatamente uma reserva no mesmo horário");
  const winIndex = requests.findIndex(r=>r.status===201);
  const winning = await requests[winIndex].json();
  const proofs = [unused,other];
  assert.deepEqual(await (await recover(proofs[winIndex])).json(), {
    appointmentId:winning.appointmentId,bookingToken:winning.bookingToken,
  });
  assert.equal((await recover(proofs[1-winIndex])).status,404);
  assert.equal(await d1.prepare("SELECT count(*) AS qty FROM appointments WHERE clinic_id=? AND starts_at_local=? AND source='public'")
    .bind(clinic, request2.startsAtLocal).first("qty"),1);
  console.log("D1: validade vencida recusada e duas solicitações concorrentes produziram uma única reserva.");
  assert.equal(outboundAttempted,false);
  console.log("Pages/D1: reservas no painel =",appointment.length,"HTTPs =",bookStatuses.join(","),"rede externa =",outboundAttempted);
  }
} finally {
  if (server) await server.close();
  if (mf) await mf.dispose();
  rmSync(temp,{recursive:true,force:true});
}
