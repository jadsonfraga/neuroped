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
import { startStaticServer } from "../../../scripts/lib/browser-audit-runtime.mjs";

const portalOpeningSuite = process.argv[2] === "--portal-opening";
const portalSuite = process.argv[2] === "--portal-picker" || portalOpeningSuite;
const openingMode = process.env.PORTAL_OPENING_SCENARIO ?? "concurrent";
assert.ok(portalOpeningSuite ? ["concurrent", "exhausted", "remaining", "unknown"].includes(openingMode) : !process.env.PORTAL_OPENING_SCENARIO);
const dropOpening = portalOpeningSuite && openingMode !== "concurrent";
const opens = [];
const examSuite = process.argv[2] === "--exam";
const scaleProvenanceSuite = process.argv[2] === "--scale-provenance";
const scaleSafetySuite = process.argv[2] === "--scale-safety-partial";
const archiveSuite = process.argv[2] === "--archive-audit";
const c1Suite = process.argv[2] === "--c1-safety" || archiveSuite;
const archivePosts=[];
let archiveReadbacks=0;
let archiveLostResponses=0;
let archiveReadbackOutages=0;
const archiveLost = process.env.ARCHIVE_AUDIT_LOST === "1";
const archiveReadbackDown = process.env.ARCHIVE_AUDIT_READBACK_DOWN === "1";
let archiveVersionUpdates=0;
const archiveRepeat = process.env.ARCHIVE_AUDIT_REPEAT === "1";
const archiveSwitch = process.env.ARCHIVE_AUDIT_SWITCH === "1";
const archiveVersion = process.env.ARCHIVE_AUDIT_VERSION === "1";
assert.ok(Number(archiveRepeat)+Number(archiveSwitch)+Number(archiveVersion)<=1);
const operatorSuite = process.argv[2] === "--agenda-operator";
const agendaSuite = process.argv[2] === "--agenda" || operatorSuite;
const loseAgendaResponse = process.env.AGENDA_FAULT_LOST_RESPONSE === "1";
assert.ok(!loseAgendaResponse || (agendaSuite && !operatorSuite));
let agendaCreateCount = 0;
const childOpeningSuite = process.argv[2] === "--child-opening";
const doseSuite = process.argv[2] === "--prontuario-dose";
const consultorioSuite = process.argv[2] === "--consultorio";
const todayVisitSuite = process.argv[2] === "--consulta-hoje";
const socialMindSuite = process.argv[2] === "--social-mind";
const idiomsSuite = process.argv[2] === "--expressoes-idiomaticas";
const guidedActivitiesSuite = process.argv[2] === "--guided-activities";
const direct5Suite = process.argv[2] === "--direct5";
const toolProntuarioSuite = process.argv[2] === "--tool-prontuario";
const prontuarioSuite = consultorioSuite || todayVisitSuite || process.argv[2] === "--prontuario" || doseSuite || childOpeningSuite;
assert.ok(process.argv.length === 2 || (process.argv.length === 3 && (agendaSuite || prontuarioSuite || examSuite || c1Suite || portalSuite || scaleSafetySuite || scaleProvenanceSuite || socialMindSuite || direct5Suite || toolProntuarioSuite || idiomsSuite || guidedActivitiesSuite)));
const fault = process.env.SCALE_RETRY_FAULT;
assert.ok(!(agendaSuite || prontuarioSuite || examSuite || c1Suite || portalSuite || scaleSafetySuite || scaleProvenanceSuite || socialMindSuite || direct5Suite || toolProntuarioSuite || idiomsSuite || guidedActivitiesSuite) || !fault, "Não combine outros fluxos com falhas de escalas");
let nextFault = fault;
const prontuarioFault = process.env.PRONTUARIO_FAULT_LOST_RESPONSE;
assert.ok([undefined, "create", "correct"].includes(prontuarioFault));
let loseChildOpeningResponse = childOpeningSuite;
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
    ...((operatorSuite || examSuite || childOpeningSuite || direct5Suite || idiomsSuite || guidedActivitiesSuite) ? { LIVE_AGENDA_OPERATOR_FIXTURE: "1" } : {}),
    ...(prontuarioSuite && !consultorioSuite ? { LIVE_DISCOVERY_PRONTUARIO_LEGACY: "1" } : {}),
    ...(consultorioSuite ? { LIVE_CONSULTORIO_FIXTURE: "1" } : {}),
    ...(archiveSuite ? { ARCHIVE_AUDIT_SCOPE_FIXTURE: "1" } : {}),
  }), 0);
  const operationsKey = randomBytes(48).toString("base64url");
  let outboundAttempted = false;
  const options = {
    modules: true,
    script: readFileSync(process.env.SCALE_RETRY_WORKER, "utf8"),
    compatibilityDate: "2024-11-01",
    compatibilityFlags: ["nodejs_compat"],
    d1Databases: { DB: "scale-retry-synthetic" },
    ...((prontuarioSuite || operatorSuite || loseAgendaResponse || portalSuite || archiveSuite || scaleSafetySuite || scaleProvenanceSuite || socialMindSuite || direct5Suite || toolProntuarioSuite || idiomsSuite || guidedActivitiesSuite || fault === "assessment-response") ? { outboundService: async () => { outboundAttempted = true; return new Response(null, { status: 418 }); } } : {}),
    bindings: {
      ENVIRONMENT: "production",
      CLINICAL_LIVE_ENABLED: "true",
      ...((agendaSuite || prontuarioSuite) ? { OPERATIONAL_DATA_KEY: operationsKey } : {}),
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

  let documentFailurePending = consultorioSuite;
  if (documentFailurePending) {
    await d1.prepare(`CREATE TRIGGER test_consultorio_document_failure
      BEFORE INSERT ON live_documents WHEN NEW.document_type = 'report'
      BEGIN SELECT RAISE(ABORT, 'synthetic document write failure'); END`).run();
  }
  if (fault === "db") {
    await d1.prepare("CREATE TRIGGER test_scale_document_failure BEFORE INSERT ON live_documents WHEN NEW.document_type = 'scale' BEGIN SELECT RAISE(ABORT, 'synthetic document write failure'); END").run();
  }
  server = await startStaticServer("dist/public", { port: 0, emulateHeaders: guidedActivitiesSuite, async apiHandler(req, res) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const url = new URL(req.url, server.origin);
    if (loseAgendaResponse && req.method === "POST" && url.pathname === "/api/operations"
      && JSON.parse(Buffer.concat(chunks).toString()).action === "create_appointment") agendaCreateCount += 1;
    const response = await mf.dispatchFetch(url.href, {
      method: req.method, headers: req.headers,
      body: /^(GET|HEAD)$/.test(req.method) ? undefined : Buffer.concat(chunks),
    });
    if (documentFailurePending && req.method === "POST" && url.pathname === "/api/live/documents") {
      assert.equal(response.status, 500);
      const result = await response.json();
      assert.equal(result.code, "DB_ERROR");
      assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_documents").first("n"), 0);
      assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_document_versions").first("n"), 0);
      await d1.prepare("DROP TRIGGER test_consultorio_document_failure").run();
      documentFailurePending = false;
      const headers = Object.fromEntries(response.headers);
      delete headers["content-length"];
      delete headers["content-encoding"];
      res.writeHead(response.status, headers);
      res.end(JSON.stringify(result));
      return true;
    }
    if (portalOpeningSuite && req.method === "POST" && url.pathname === "/api/public-family-portal") {
      opens.push(response.status);
      if (dropOpening && opens.length === 1) {
        assert.equal(response.status, 200);
        assert.equal(await d1.prepare("SELECT view_count FROM family_portal_shares").first("view_count"), 1);
        const bytes = Buffer.from(await response.arrayBuffer());
        assert.ok(bytes.length > 1);
        res.writeHead(200, {"Content-Type": "application/json", "Content-Length": bytes.length, Connection: "close"});
        res.end(bytes.subarray(0, 1));
        return true;
      }
    }
    if (portalOpeningSuite && openingMode === "unknown" && opens.length === 1 && req.method === "GET" && url.pathname === "/api/public-family-portal") {
      // The worker is unchanged. Simulate a gateway outage on the metadata response.
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end("{}");
      return true;
    }
    if (archiveSuite && req.method==="POST" && url.pathname==="/api/live/documents") {
      const sent=JSON.parse(Buffer.concat(chunks).toString());
      assert.equal(sent.patientId,"audit-patient-155");
      assert.equal(sent.status,"draft");
      assert.equal(sent.familyVisibility,false);
      assert.equal(sent.content.signature.status,"unsigned");
      assert.equal(response.status,201);
      if (sent.documentId) {
        assert.ok(archiveVersion);
        assert.equal((await response.clone().json()).currentVersion,2);
        archiveVersionUpdates++;
      } else {
        archivePosts.push(response.status);
      }
      const n=await d1.prepare("SELECT COUNT(*) AS n FROM live_documents WHERE patient_id=? AND status='draft' AND family_visibility=0").bind(sent.patientId).first("n");
      assert.equal(n,archivePosts.length);
      if (archiveLost && (archivePosts.length === 1 || archiveRepeat)) {
        const data = Buffer.from(await response.arrayBuffer());
        assert.ok(data.length > 1, "a resposta deve ser efetivamente truncada depois de o Worker aprovar");
        archiveLostResponses++;
        res.writeHead(201,{"Content-Type":"application/json","Content-Length":data.length,Connection:"close"});
        res.end(data.subarray(0,1));
        return true;
      }
    }
    if(archiveSuite && req.method==="GET" && url.pathname==="/api/live/documents" && url.searchParams.has("draftArchivedAt")) {
      assert.equal(response.status,200);
      const read=await response.clone().json();
      assert.ok(read.data.length<=4);
      assert.ok(read.data.every(row=>row.status==="draft" && row.version.status==="draft"));
      archiveReadbacks++;
      if (archiveReadbackDown && archiveReadbacks === 1) {
        archiveReadbackOutages++;
        res.writeHead(503,{"Content-Type":"application/json"});
        res.end("{}");
        return true;
      }
    }
    const isScaleFault = req.method === "POST" && (nextFault === "assessment-response"
      ? url.pathname === "/api/live/assessments"
      : url.pathname === "/api/live/documents");
    if (isScaleFault && nextFault) {
      const event = nextFault;
      nextFault = undefined;
      if (event === "db") {
        assert.equal(response.status, 500);
        await d1.prepare("DROP TRIGGER test_scale_document_failure").run();
      } else {
        assert.equal(response.status, 201);
        // Deliver the real status and only the start of its body. A reset
        // before headers could cause transport-level replay by Chromium.
        const body = Buffer.from(await response.arrayBuffer());
        assert.ok(body.length > 1);
        res.writeHead(response.status, {
          "Content-Type": response.headers.get("content-type") ?? "application/json",
          "Content-Length": body.length,
          Connection: "close",
        });
        res.end(body.subarray(0, 1));
        return true;
      }
    }
    if (loseChildOpeningResponse && req.method === "POST" && url.pathname === "/api/live/events"
      && JSON.parse(Buffer.concat(chunks).toString()).payload?.childOpening) {
      assert.equal(response.status, 201, "a abertura já foi gravada no D1");
      loseChildOpeningResponse = false;
      const body = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, { "Content-Type": "application/json", "Content-Length": body.length, Connection: "close" });
      res.end(body.subarray(0, 1));
      return true;
    }
    const posted = loseProntuarioResponse && url.pathname === "/api/live/events" && req.method === "POST"
      ? JSON.parse(Buffer.concat(chunks).toString()) : null;
    if (posted?.encounterId === "nppr-v1-anamnese-queixaPrincipal"
      && Boolean(posted.supersedesEventId) === (prontuarioFault === "correct")) {
      assert.equal(response.status, 201, "evento já foi gravado no D1");
      loseProntuarioResponse = false;
      const body = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, { "Content-Type": "application/json", "Content-Length": body.length, Connection: "close" });
      res.end(body.subarray(0, 1));
      return true;
    }
    const headers = Object.fromEntries(response.headers);
    delete headers["content-length"];
    delete headers["content-encoding"];
    res.writeHead(response.status, headers);
    res.end(Buffer.from(await response.arrayBuffer()));
    return true;
  }});
  const test = idiomsSuite ? "tests/e2e/expressoes-idiomaticas.mjs" : guidedActivitiesSuite ? "tests/e2e/atividades-guiadas.mjs" : consultorioSuite ? "tests/e2e/live-consultorio.mjs" : direct5Suite ? "tests/e2e/live-direct5.mjs" : toolProntuarioSuite ? "tests/e2e/live-tool-prontuario.mjs" : socialMindSuite ? "tests/e2e/live-social-mind.mjs" : todayVisitSuite ? "tests/e2e/live-consulta-hoje.mjs" : childOpeningSuite ? "tests/e2e/live-child-encounter-opening.mjs" : scaleProvenanceSuite ? "tests/e2e/live-scale-provenance.mjs" : scaleSafetySuite ? "tests/e2e/live-scale-safety-partial.mjs" : archiveSuite ? "tests/e2e/audit-archive-pdf.mjs" : portalOpeningSuite ? "tests/e2e/live-portal-opening.mjs" : portalSuite ? "tests/e2e/live-portal-picker.mjs" : c1Suite ? "tests/e2e/live-c1-unverified-block.mjs" : examSuite ? "tests/e2e/exame-via-assistente.mjs" : operatorSuite ? "tests/e2e/live-agenda-operator-draft.mjs" : agendaSuite ? "tests/e2e/live-agenda.mjs" : doseSuite ? "tests/e2e/live-prontuario-dose-unit.mjs" : prontuarioSuite ? "tests/e2e/live-prontuario-save.mjs" : "tests/e2e/live-scale-save-retry.mjs";
  process.exitCode = await run([test], {
    ...env,
    LIVE_DISCOVERY_URL: server.origin,
    ...(guidedActivitiesSuite ? { LIVE_GUIDED_ACTIVITIES_OPERATOR_EMAIL: "sec-a@example.test" } : {}),
    ...(direct5Suite ? { LIVE_DIRECT5_ASSISTANT_EMAIL: "sec-a@example.test" } : {}),
    ...(examSuite ? {
      NEUROPED_ASSISTANT_D1_URL: server.origin,
      NEUROPED_ASSISTANT_OPERATOR_EMAIL: "sec-a@example.test",
      NEUROPED_ASSISTANT_PROFESSIONAL_EMAIL: env.LIVE_DISCOVERY_EMAIL,
      NEUROPED_ASSISTANT_PASSWORD: password,
    } : {}),
  });
  if (process.env.PRONTUARIO_CONCURRENT_TABS === "1") {
    assert.equal(outboundAttempted,false);
    const count = await d1.prepare("SELECT COUNT(*) AS n FROM live_clinical_events WHERE clinic_id=? AND patient_id=? AND encounter_id=? AND status='active'")
      .bind("clinica-alfa-sintetica","audit-patient-000","nppr-v1-anamnese-queixaPrincipal").first("n");
    console.log("D1: versões ativas no mesmo paciente, clínica e campo",count,"rede externa",outboundAttempted);
    if (process.exitCode === 0) assert.equal(count,1);
  }
  if (prontuarioSuite) assert.equal(outboundAttempted, false, "o Worker de prontuário não pode tentar tráfego externo no ensaio");
  if (scaleSafetySuite) assert.equal(outboundAttempted, false, "o Worker de escalas não pode tentar tráfego externo no ensaio");
  if (scaleProvenanceSuite) {
    assert.equal(outboundAttempted, false, "o Worker de escalas não pode tentar tráfego externo no ensaio");
    if (process.exitCode === 0) {
      const states = await d1.prepare("SELECT status, COUNT(*) AS n FROM live_assessments GROUP BY status ORDER BY status").all();
      assert.deepEqual(states.results, [{ status: "active", n: 2 }, { status: "corrected", n: 1 }]);
      assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_documents").first("n"), 0);
    }
  }
  if (socialMindSuite) assert.equal(outboundAttempted, false, "o Worker não pode tentar tráfego externo no ensaio Social Mind");
  if (idiomsSuite) assert.equal(outboundAttempted, false, "expressões idiomáticas não devem acessar serviços externos");
  if (direct5Suite) assert.equal(outboundAttempted, false, "o Worker não pode tentar tráfego externo no ensaio DIRECT-5");
  if (toolProntuarioSuite) {
    assert.equal(outboundAttempted, false, "o Worker não pode tentar tráfego externo no ensaio das ferramentas");
    if (process.exitCode === 0) {
      assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_assessments WHERE instrument_id=? AND patient_id=?").bind("exame-por-idade", "audit-patient-155").first("n"), 1);
      console.log("D1: uma avaliação do exame por idade no paciente fictício, sem tráfego externo.");
    }
  }
  if (process.exitCode === 0) {
    assert.equal(loseChildOpeningResponse, false, "a falha local da abertura deve ser exercitada");
    assert.equal(nextFault, undefined, "a falha solicitada não foi exercitada");
    assert.equal(loseProntuarioResponse, false, "a interrupção planejada deveria ter sido exercitada");
  }
  if (process.exitCode === 0 && guidedActivitiesSuite) {
    assert.equal(outboundAttempted, false);
    assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_patients").first("n"), 156);
    assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_documents").first("n"), 0);
    console.log("D1: 156 cadastros fictícios durante o ensaio, sem criar documento ou realizar tráfego externo.");
  }
  if (process.exitCode === 0 && childOpeningSuite) {
    const events = await d1.prepare("SELECT payload_encrypted, source_record_hash FROM live_clinical_events WHERE encounter_id LIKE 'np-voz-crianca-v1-%'").all();
    assert.equal(events.results.length, 1);
    assert.ok(events.results[0].source_record_hash);
    assert.ok(!events.results[0].payload_encrypted.includes("recreio"));
    assert.ok(!events.results[0].payload_encrypted.includes("Menos barulho"));
  }
  if (process.exitCode === 0 && fault === "assessment-response") {
    assert.equal(outboundAttempted, false);
    assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_assessments WHERE clinic_id=?").bind("clinica-alfa-sintetica").first("n"), 1);
    assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_documents WHERE clinic_id=? AND document_type='scale'").bind("clinica-alfa-sintetica").first("n"), 1);
  }
  if (process.exitCode === 0 && consultorioSuite) {
    assert.equal(documentFailurePending, false, "o erro real de escrita deve ter sido exercitado");
    assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_documents").first("n"), 1);
    const stored = await d1.prepare("SELECT clinic_id, patient_id, status, family_visibility FROM live_document_versions").all();
    assert.deepEqual(stored.results, [{
      clinic_id: "clinica-alfa-sintetica", patient_id: "audit-patient-000", status: "draft", family_visibility: 0,
    }]);
  }
  if (process.exitCode === 0 && archiveSuite) {
    assert.equal(outboundAttempted, false);
    assert.equal(archiveLostResponses, archiveLost ? (archiveRepeat ? 2 : 1) : 0, "a perda prevista precisa ser exercitada");
    assert.equal(archiveReadbackOutages, archiveReadbackDown ? 1 : 0, "o 503 previsto precisa ser exercitado");
    const versions=await d1.prepare("SELECT COUNT(*) AS n FROM live_document_versions WHERE patient_id=? AND status='draft' AND family_visibility=0").bind("audit-patient-155").first("n");
    assert.equal(archiveVersionUpdates,archiveVersion?1:0);
    assert.equal(versions,(archiveRepeat?2:1)+archiveVersionUpdates);
    assert.equal(archivePosts.length+archiveVersionUpdates,versions);
    const login = await mf.dispatchFetch("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: env.LIVE_DISCOVERY_EMAIL, password }),
    });
    assert.equal(login.status, 200);
    const { accessToken } = await login.json();
    assert.ok(accessToken);
    const clinicId = "clinica-alfa-sintetica";
    for (const [status, familyVisibility, signatureStatus] of [
      ["draft", false, "verified"],
      ["published", false, "unsigned"],
      ["draft", true, "unsigned"],
    ]) {
      const rejected = await mf.dispatchFetch("http://localhost/api/live/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}`, "X-Tenant-Id": clinicId },
        body: JSON.stringify({
          clinicId, patientId: "audit-patient-155", documentType: "report", origin: "clinician",
          status, familyVisibility, issuedAt: new Date().toISOString(),
          content: { mimeType: "application/pdf", signature: { status: signatureStatus } },
        }),
      });
      assert.equal(rejected.status, 503);
      assert.equal((await rejected.json()).code, "SIGNATURE_VERIFIER_UNAVAILABLE");
    }
    console.log(JSON.stringify({ worker: archivePosts, privateDraftVersions: versions, archiveLostResponses, archiveReadbackOutages, externalTraffic: false }));
  }
  if (process.exitCode === 0 && portalOpeningSuite) {
    assert.equal(outboundAttempted, false);
    assert.deepEqual(opens, !dropOpening ? [200, 429] : openingMode === "remaining" ? [200, 200] : [200]);
    const count = openingMode === "remaining" ? 2 : 1;
    assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM family_portal_shares WHERE status='active' AND view_count=? AND max_views=?").bind(count,count).first("n"), 1);
    const audit = {};
    for (const action of ["consent_accepted", "content_viewed", "denied_exhausted"]) {
      audit[action] = await d1.prepare("SELECT COUNT(*) AS n FROM family_portal_audit_log WHERE action=?").bind(action).first("n");
      assert.equal(audit[action], action === "denied_exhausted" ? Number(openingMode !== "remaining") : count);
    }
    console.log(JSON.stringify({ worker: opens, persisted: count, audit, droppedAfterCommit: dropOpening, externalTraffic: false }));
  }
  if (process.exitCode === 0 && portalSuite && !portalOpeningSuite) {
    assert.equal(outboundAttempted, false);
    assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM family_portal_shares WHERE status='revoked' AND view_count=1").first("n"), 1);
  }
  if (process.exitCode === 0 && loseAgendaResponse) {
    assert.equal(agendaCreateCount, 1, "não reenvie a mutação automaticamente");
    assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM appointments").first("n"), 1);
    assert.equal(outboundAttempted, false, "nenhuma entrega a provedor externo");
  }
  if (process.exitCode === 0 && operatorSuite) {
    assert.equal(outboundAttempted, false, "nenhuma tentativa de rede para provedor externo");
    const { decryptText } = await import("../../../functions/api/operations/_core.ts");
    const keys = { OPERATIONAL_DATA_KEY: operationsKey, ENVIRONMENT: "production" };
    const results = await d1.prepare(
      `SELECT a.patient_id, a.guardian_email_encrypted, a.guardian_phone_encrypted,
              n.recipient_encrypted, n.status, n.attempts
         FROM appointments a
         JOIN notification_outbox n ON n.appointment_id = a.id AND n.clinic_id = a.clinic_id
        WHERE a.clinic_id = ? AND a.provider_user_id = ? AND n.template = 'appointment_created'
        ORDER BY a.starts_at_local`,
    ).bind("clinica-alfa-sintetica", "owner-a").all();
    assert.equal(results.results.length, 2);
    const [first, second] = results.results;
    assert.equal(await decryptText(keys, first.guardian_email_encrypted, "guardian_email"), "primeiro@example.test");
    assert.equal(await decryptText(keys, first.guardian_phone_encrypted, "guardian_phone"), "87999990031");
    assert.equal(await decryptText(keys, first.recipient_encrypted, "recipient"), "87999990031");
    assert.equal(await decryptText(keys, second.guardian_email_encrypted, "guardian_email"), "segundo@example.test");
    assert.equal(second.guardian_phone_encrypted, null);
    assert.equal(await decryptText(keys, second.recipient_encrypted, "recipient"), "segundo@example.test");
    for (const row of [first, second]) {
      assert.equal(row.patient_id, null, "papel operador não vincula prontuário");
      assert.equal(row.status, "pending_provider");
      assert.equal(row.attempts, 0);
    }
    console.log("D1 local: contatos segregados e destinatários corretos na fila sem entrega.");
  }
} finally {
  await server?.close();
  await mf?.dispose();
  rmSync(temp, { recursive: true, force: true });
}
