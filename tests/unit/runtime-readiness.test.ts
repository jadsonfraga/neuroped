import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet } from "../../functions/api/health";
import { onRequestGet as healthDetail } from "../../functions/api/admin/health-detail";
import { onRequestGet as clinicalCryptoDiagnostic } from "../../functions/api/admin/clinical-crypto-readiness";
import { clinicalCryptoStatus } from "../../functions/api/tenant/_crypto";
import { resolvePrivateArtifactStore } from "../../functions/api/live/governance/_artifactStore";
import { LGPD_PROOF_KEY, syntheticFixtureProof, verifyLgpdProductionProof } from "../../functions/api/live/governance/_productionProof";
import { fixture } from "./_multiclinic-fixture";
// Ephemeral test-only key; never a committed application secret.
const secret = crypto.randomUUID() + crypto.randomUUID();
function db(mode = "ready") {
  return { prepare(sql: string) { return { async first() {
    if (mode === "error") throw new Error("PRIVATE_DETAIL_NOT_TO_BE_EXPOSED");
    if (mode === "auth-session-schema" && sql.includes("FROM auth_refresh_sessions WHERE 0")) throw new Error("AUTH_SESSION_SCHEMA_GAP");
    if (sql.includes("pragma_table_info('users')")) return { present: mode === "schema" ? 4 : 5 };
    if (sql.includes("pragma_table_info('auth_refresh_sessions')") && sql.includes("pk = 1")) return { present: mode === "auth-session-pk" ? 0 : 1 };
    if (sql.includes("pragma_index_list('auth_refresh_sessions')")) return { present: mode === "auth-session-unique" ? 0 : 1 };
    if (mode === "lgpd-schema" && sql.includes("FROM live_export_requests WHERE 0")) throw new Error("LGPD_SCHEMA_GAP");
    if (mode === "billing-schema" && sql.includes("FROM billing_customers WHERE 0") && sql.includes("grace_ends_at")) throw new Error("BILLING_SCHEMA_GAP");
    if (mode === "audit-schema" && sql.includes("FROM saas_audit_log WHERE 0") && sql.includes("metadata_json")) throw new Error("AUDIT_SCHEMA_GAP");
    if (mode === "worker-schema" && sql.includes("FROM live_lgpd_worker_jobs WHERE 0") && sql.includes("SELECT id,")) throw new Error("WORKER_SCHEMA_GAP");
    if (sql.includes("type = 'trigger'")) return { present: mode === "lgpd-trigger" ? 6 : 7 };
    if (sql.includes("pragma_table_info('live_lgpd_worker_jobs')") && sql.includes("pk = 1")) return { present: mode === "worker-pk" ? 0 : 1 };
    if (sql.includes("pragma_index_list('live_lgpd_worker_jobs')")) return { present: mode === "worker-unique" ? 0 : 1 };
    return { present: 1 };
  } }; } };
}
async function health(extra: Record<string, unknown> = {}) {
  const response = await onRequestGet({ env: {
    ENVIRONMENT: "production", DB: db(), NEUROPED_JWT_SECRET: secret, ...extra,
  } } as never);
  const body = await response.json() as { status: string;
    authentication: { required: boolean; configured: boolean };
    escuta: { enabled: boolean; configured: boolean };
    readiness: { coreReady: boolean; clinicalCryptoConfigured: boolean; lgpdSchemaReady: boolean | null; blockers: string[];
      lgpdExport: { configured: boolean; storageBindingPresent: boolean; executionVerified: boolean } } };
  return { response, body };
}
test("healthy core is not proof of clinical/export readiness", async () => {
  const { response, body } = await health();
  assert.equal(response.status, 200); assert.equal(body.status, "ok");
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.lgpdExport.configured, false);
  assert.equal(body.readiness.lgpdExport.executionVerified, false);
});
test("database failure returns 503 without releasing remote authentication", async () => {
  const { response, body } = await health({ DB: db("error") });
  assert.equal(response.status, 503); assert.equal(body.status, "degraded");
  assert.deepEqual(body.authentication, { required: true, configured: true });
  assert.equal(body.readiness.coreReady, false);
  assert.doesNotMatch(JSON.stringify(body), /PRIVATE_DETAIL/);
});
test("production with no DB cannot advertise local auth", async () => {
  for (const environment of ["production", "Production", "PRODUCTION"]) {
    const { response, body } = await health({ DB: undefined, ENVIRONMENT: environment });
    assert.equal(response.status, 503);
    assert.deepEqual(body.authentication, { required: true, configured: false });
  }
});
test("schema and signing-key failures are not healthy", async () => {
  for (const extra of [{ DB: db("schema") }, { NEUROPED_JWT_SECRET: secret.slice(0, 5) }]) {
    const { response, body } = await health(extra);
    assert.equal(response.status, 503); assert.equal(body.readiness.coreReady, false);
  }
});
test("refresh-session required columns fail closed", async () => {
  const { response, body } = await health({ DB: db("auth-session-schema") });
  assert.equal(response.status, 503);
  assert.equal(body.readiness.coreReady, false);
  assert.ok(body.readiness.blockers.includes("AUTH_SCHEMA_NOT_READY"));
});
test("refresh-session id must remain the primary key", async () => {
  const { response, body } = await health({ DB: db("auth-session-pk") });
  assert.equal(response.status, 503);
  assert.equal(body.readiness.coreReady, false);
  assert.ok(body.readiness.blockers.includes("AUTH_SCHEMA_NOT_READY"));
});
test("refresh-session token hash must remain unique", async () => {
  const { response, body } = await health({ DB: db("auth-session-unique") });
  assert.equal(response.status, 503);
  assert.equal(body.readiness.coreReady, false);
  assert.ok(body.readiness.blockers.includes("AUTH_SCHEMA_NOT_READY"));
});
test("enabled feature with absent encryption is explicitly blocked", async () => {
  const { body } = await health({ CLINICAL_LIVE_ENABLED: "true", ESCUTA_ENABLED: "true" });
  assert.ok(body.readiness.blockers.includes("CLINICAL_CRYPTO_NOT_READY"));
  // escuta saiu da superfície pública: só no detalhe admin/sentinela.
  assert.equal("escuta" in body, false);
  const detail = await healthDetail({
    env: { ENVIRONMENT: "production", DB: db(), NEUROPED_JWT_SECRET: secret,
      CLINICAL_LIVE_ENABLED: "true", ESCUTA_ENABLED: "true" },
    data: { authUser: { id: "u-admin", name: "Admin", email: "admin@example.test",
      role: "admin", mustChangePassword: false } },
  } as never);
  assert.equal(detail.status, 200);
  const detailBody = await detail.json() as { escuta: { enabled: boolean; configured: boolean } };
  assert.equal(detailBody.escuta.enabled, true);
  assert.equal(detailBody.escuta.configured, false);
});
test("partial R2 bindings fail closed and bucket alone is insufficient", async () => {
  for (const binding of [undefined, {}, { put() {} }, { put() {}, get() {} }]) {
    assert.equal(resolvePrivateArtifactStore({ LGPD_EXPORT_BUCKET: binding } as never), null);
  }
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  assert.notEqual(resolvePrivateArtifactStore({ LGPD_EXPORT_BUCKET: bucket } as never), null);
  const { body } = await health({ LGPD_EXPORT_BUCKET: bucket });
  assert.equal(body.readiness.lgpdExport.storageBindingPresent, true);
  assert.equal(body.readiness.lgpdExport.configured, false);
});

test("export readiness includes the same LIVE feature gate as run-export", async () => {
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  const configured = {
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "readiness-test",
  };
  for (const flag of [undefined, "false", "true"]) {
    const { body } = await health({ ...configured, CLINICAL_LIVE_ENABLED: flag });
    assert.equal(body.readiness.clinicalCryptoConfigured, true);
    assert.equal(body.readiness.lgpdExport.storageBindingPresent, true);
    assert.equal(body.readiness.lgpdExport.configured, flag === "true");
    assert.equal(body.readiness.blockers.includes("CLINICAL_LIVE_DISABLED"), flag !== "true");
    assert.equal(body.readiness.lgpdExport.executionVerified, false);
  }
});

test("export readiness fails closed when LGPD/LIVE schema is incomplete", async () => {
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  const { body } = await health({
    DB: db("lgpd-schema"),
    CLINICAL_LIVE_ENABLED: "true",
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "schema-test",
  });
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.clinicalCryptoConfigured, true);
  assert.equal(body.readiness.lgpdSchemaReady, false);
  assert.equal(body.readiness.lgpdExport.storageBindingPresent, true);
  assert.equal(body.readiness.lgpdExport.configured, false);
  assert.ok(body.readiness.blockers.includes("LGPD_SCHEMA_NOT_READY"));
});

test("export readiness fails closed when 0017 completion triggers are incomplete", async () => {
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  const { body } = await health({
    DB: db("lgpd-trigger"),
    CLINICAL_LIVE_ENABLED: "true",
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "trigger-test",
  });
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.clinicalCryptoConfigured, true);
  assert.equal(body.readiness.lgpdSchemaReady, false);
  assert.equal(body.readiness.lgpdExport.storageBindingPresent, true);
  assert.equal(body.readiness.lgpdExport.configured, false);
  assert.ok(body.readiness.blockers.includes("LGPD_SCHEMA_NOT_READY"));
});

test("export readiness fails closed when billing export columns from 0013 are missing", async () => {
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  const { body } = await health({
    DB: db("billing-schema"),
    CLINICAL_LIVE_ENABLED: "true",
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "billing-schema-test",
  });
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.clinicalCryptoConfigured, true);
  assert.equal(body.readiness.lgpdSchemaReady, false);
  assert.equal(body.readiness.lgpdExport.storageBindingPresent, true);
  assert.equal(body.readiness.lgpdExport.configured, false);
  assert.ok(body.readiness.blockers.includes("LGPD_SCHEMA_NOT_READY"));
});

test("export readiness fails closed when the SaaS audit schema is incomplete", async () => {
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  const { body } = await health({
    DB: db("audit-schema"),
    CLINICAL_LIVE_ENABLED: "true",
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "audit-schema-test",
  });
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.clinicalCryptoConfigured, true);
  assert.equal(body.readiness.lgpdSchemaReady, false);
  assert.equal(body.readiness.lgpdExport.storageBindingPresent, true);
  assert.equal(body.readiness.lgpdExport.configured, false);
  assert.ok(body.readiness.blockers.includes("LGPD_SCHEMA_NOT_READY"));
});

test("export readiness fails closed when the worker ledger id column is missing", async () => {
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  const { body } = await health({
    DB: db("worker-schema"),
    CLINICAL_LIVE_ENABLED: "true",
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "worker-schema-test",
  });
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.clinicalCryptoConfigured, true);
  assert.equal(body.readiness.lgpdSchemaReady, false);
  assert.equal(body.readiness.lgpdExport.storageBindingPresent, true);
  assert.equal(body.readiness.lgpdExport.configured, false);
  assert.ok(body.readiness.blockers.includes("LGPD_SCHEMA_NOT_READY"));
});

test("export readiness requires worker id primary-key integrity", async () => {
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  const { body } = await health({
    DB: db("worker-pk"),
    CLINICAL_LIVE_ENABLED: "true",
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "worker-pk-test",
  });
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.lgpdSchemaReady, false);
  assert.equal(body.readiness.lgpdExport.configured, false);
  assert.ok(body.readiness.blockers.includes("LGPD_SCHEMA_NOT_READY"));
});

test("export readiness requires one job per request", async () => {
  const bucket = { async put() {}, async get() { return null; }, async delete() {} };
  const { body } = await health({
    DB: db("worker-unique"),
    CLINICAL_LIVE_ENABLED: "true",
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "worker-unique-test",
  });
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.lgpdSchemaReady, false);
  assert.equal(body.readiness.lgpdExport.configured, false);
  assert.ok(body.readiness.blockers.includes("LGPD_SCHEMA_NOT_READY"));
});


test("clinical keyring status returns only allowlisted failure codes", () => {
  const dataKey = crypto.randomUUID() + crypto.randomUUID();
  const indexKey = crypto.randomUUID() + crypto.randomUUID();
  const previousKey = crypto.randomUUID() + crypto.randomUUID();
  const cases: Array<[Record<string, unknown>, string]> = [
    [{}, "CLINICAL_CRYPTO_NOT_CONFIGURED"],
    [{ CLINICAL_DATA_KEY: dataKey }, "CLINICAL_INDEX_KEY_NOT_CONFIGURED"],
    [{
      CLINICAL_DATA_KEY: dataKey,
      CLINICAL_DATA_KEY_ID: "id invalido",
      CLINICAL_INDEX_KEY: indexKey,
    }, "CLINICAL_KEY_ID_INVALID"],
    [{
      CLINICAL_DATA_KEY: dataKey,
      CLINICAL_DATA_KEY_ID: "k1",
      CLINICAL_DATA_KEY_PREVIOUS: previousKey,
      CLINICAL_DATA_KEY_PREVIOUS_ID: "k1",
      CLINICAL_INDEX_KEY: indexKey,
    }, "CLINICAL_KEY_ID_COLLISION"],
    [{
      CLINICAL_DATA_KEY: dataKey,
      CLINICAL_DATA_KEY_ID: "k1",
      CLINICAL_INDEX_KEY: dataKey,
    }, "CLINICAL_KEY_SEPARATION_REQUIRED"],
  ];

  for (const [env, expectedCode] of cases) {
    const status = clinicalCryptoStatus(env as never);
    assert.equal(status.configured, false);
    assert.equal(status.configured ? null : status.code, expectedCode);
    const serialized = JSON.stringify(status);
    for (const secretValue of [dataKey, indexKey, previousKey]) {
      assert.equal(serialized.includes(secretValue), false);
      assert.equal(serialized.includes(secretValue.slice(0, 12)), false);
      assert.equal(serialized.includes(secretValue.slice(-12)), false);
    }
  }

  assert.deepEqual(
    clinicalCryptoStatus({
      CLINICAL_DATA_KEY: dataKey,
      CLINICAL_DATA_KEY_ID: "k-current",
      CLINICAL_INDEX_KEY: indexKey,
    } as never),
    { configured: true },
  );
});

test("clinical crypto diagnostic is restricted to admin or reserved technical sentinel", async () => {
  const dataKey = crypto.randomUUID() + crypto.randomUUID();
  const indexKey = crypto.randomUUID() + crypto.randomUUID();
  const env = {
    CLINICAL_DATA_KEY: dataKey,
    CLINICAL_DATA_KEY_ID: "k-current",
    CLINICAL_INDEX_KEY: indexKey,
    NEUROPED_E2E_EMAIL: "sentinela@example.test",
  };
  const user = (email: string, role: string) => ({
    id: "u-test",
    name: "Teste",
    email,
    role,
    mustChangePassword: false,
  });

  const unauthenticated = await clinicalCryptoDiagnostic({ env, data: {} } as never);
  assert.equal(unauthenticated.status, 401);

  const professional = await clinicalCryptoDiagnostic({
    env,
    data: { authUser: user("medico@example.test", "professional") },
  } as never);
  assert.equal(professional.status, 403);

  const unrelatedReader = await clinicalCryptoDiagnostic({
    env,
    data: { authUser: user("reader@example.test", "reader") },
  } as never);
  assert.equal(unrelatedReader.status, 403);

  const sentinel = await clinicalCryptoDiagnostic({
    env,
    data: { authUser: user("sentinela@example.test", "reader") },
  } as never);
  assert.equal(sentinel.status, 200);
  assert.deepEqual(await sentinel.json(), { configured: true });

  const admin = await clinicalCryptoDiagnostic({
    env,
    data: { authUser: user("admin@example.test", "admin") },
  } as never);
  assert.equal(admin.status, 200);
});

test("clinical crypto diagnostic never returns key material on failure", async () => {
  const sharedSecret = crypto.randomUUID() + crypto.randomUUID();
  const response = await clinicalCryptoDiagnostic({
    env: {
      CLINICAL_DATA_KEY: sharedSecret,
      CLINICAL_DATA_KEY_ID: "k-current",
      CLINICAL_INDEX_KEY: sharedSecret,
      NEUROPED_E2E_EMAIL: "sentinela@example.test",
    },
    data: {
      authUser: {
        id: "e2e",
        name: "Sentinela",
        email: "sentinela@example.test",
        role: "reader",
        mustChangePassword: false,
      },
    },
  } as never);
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /CLINICAL_KEY_SEPARATION_REQUIRED/);
  assert.equal(body.includes(sharedSecret), false);
  assert.equal(body.includes(sharedSecret.slice(0, 12)), false);
  assert.equal(body.includes(sharedSecret.slice(-12)), false);
});


test("LGPD production receipt must match distinct completed synthetic jobs and actual private objects", async (t) => {
  const nonce = "fixture123";
  const artifacts = (["red", "blue"] as const).map(side => ({
    side, clinicId: crypto.randomUUID(), actorId: crypto.randomUUID(), requestId: crypto.randomUUID(),
    artifactKey: `lgpd/v1/${crypto.randomUUID()}.enc`,
    digestSha256: (side === "red" ? "a" : "b").repeat(64),
    byteLength: 256, etag: (side === "red" ? "c" : "d").repeat(32),
  }));
  const receipt = { version: 1, nonce, commit: "a".repeat(40),
    checkedAt: new Date().toISOString(), crossTenantDenied: true, bucketPrivate: true, artifacts };
  let stored: unknown = receipt;
  let headOk = true;
  const bucket = {
    async get(key: string) {
      assert.equal(key, LGPD_PROOF_KEY);
      if (!stored) return null;
      const body = JSON.stringify(stored);
      return { size: body.length, async text() { return body; } };
    },
    async head(key: string) {
      const item = artifacts.find(a => a.artifactKey === key);
      return headOk && item ? { size: item.byteLength, etag: item.etag,
        httpMetadata: { contentType: "application/octet-stream", cacheControl: "no-store" } } : null;
    },
  } as unknown as R2Bucket;
  const { raw, env: { DB: database } } = await fixture();
  t.after(() => raw.close());
  const auditMetadata = (item: typeof artifacts[number]) => JSON.stringify({
    syntheticFixtureProof: `${item.side}:${nonce}`, digestSha256: item.digestSha256,
    byteLength: item.byteLength, exportComplete: true, uncoveredDomainCount: 0,
    patientCount: 1, eventCount: 0,
  });
  for (const item of artifacts) {
    raw.prepare("INSERT INTO users (id, name, email, role, is_active) VALUES (?, ?, ?, 'professional', 1)")
      .run(item.actorId, item.side, `${item.actorId}@example.test`);
    raw.prepare("INSERT INTO clinics (id, slug, name, created_by_user_id) VALUES (?, ?, ?, ?)")
      .run(item.clinicId, `lgpd-smoke-${item.side}-${nonce}`, item.side, item.actorId);
    raw.prepare(`INSERT INTO live_export_requests (id, clinic_id, requested_by_user_id, scope, status)
      VALUES (?, ?, ?, 'clinic', 'approved')`).run(item.requestId, item.clinicId, item.actorId);
    raw.prepare(`INSERT INTO live_lgpd_worker_jobs (id, request_type, request_id, clinic_id)
      VALUES (?, 'export', ?, ?)`).run(item.requestId, item.requestId, item.clinicId);
    raw.prepare(`UPDATE live_lgpd_worker_jobs SET status = 'completed', artifact_key = ?,
      artifact_digest_sha256 = ?, artifact_byte_length = ? WHERE id = ?`)
      .run(item.artifactKey, item.digestSha256, item.byteLength, item.requestId);
    raw.prepare("UPDATE live_export_requests SET status = 'completed', artifact_key = ? WHERE id = ?")
      .run(item.artifactKey, item.requestId);
    raw.prepare(`INSERT INTO saas_audit_log (id, clinic_id, actor_user_id, action, target_type, target_id, metadata_json)
      VALUES (?, ?, ?, 'lgpd_export_executed', 'export_request', ?, ?)`)
      .run(item.requestId, item.clinicId, item.actorId, item.requestId, auditMetadata(item));
  }
  assert.equal(await verifyLgpdProductionProof(database, bucket), true);
  for (const invalid of [null, { ...receipt, version: 2 }, { ...receipt, crossTenantDenied: false },
    { ...receipt, artifacts: [artifacts[0], { ...artifacts[1], clinicId: artifacts[0].clinicId }] },
    { ...receipt, artifacts: [artifacts[0], { ...artifacts[1], artifactKey: "outside.enc" }] },
    { ...receipt, artifacts: [artifacts[0], { ...artifacts[1], digestSha256: "bad" }] }]) {
    stored = invalid;
    assert.equal(await verifyLgpdProductionProof(database, bucket), false);
  }
  stored = receipt;
  const [red] = artifacts;
  const updateMetadata = raw.prepare("UPDATE saas_audit_log SET metadata_json = ? WHERE id = ?");
  updateMetadata.run("{}", red.requestId);
  assert.equal(await verifyLgpdProductionProof(database, bucket), false);
  updateMetadata.run(auditMetadata(red), red.requestId);
  headOk = false;
  assert.equal(await verifyLgpdProductionProof(database, bucket), false);
});

test("a stalled LGPD proof preserves core health and skips further work after the deadline", { timeout: 5_000 }, async () => {
  let resumeStorage: () => void = () => undefined;
  const storageDelay = new Promise<void>(resolve => { resumeStorage = resolve; });
  let receiptRequested = false;
  let bodyRead = false;
  const bucket = {
    async put() {},
    async delete() {},
    async get(key: string) {
      assert.equal(key, LGPD_PROOF_KEY);
      receiptRequested = true;
      await storageDelay;
      return { size: 2, async text() { bodyRead = true; return "{}"; } };
    },
  };
  const { body } = await health({
    DB: db(),
    LGPD_EXPORT_BUCKET: bucket,
    CLINICAL_LIVE_ENABLED: "true",
    CLINICAL_DATA_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_INDEX_KEY: crypto.randomUUID() + crypto.randomUUID(),
    CLINICAL_DATA_KEY_ID: "proof-deadline-test",
  });
  assert.equal(receiptRequested, true);
  assert.equal(body.readiness.coreReady, true);
  assert.equal(body.readiness.lgpdExport.configured, true);
  assert.equal(body.readiness.lgpdExport.executionVerified, false);
  resumeStorage();
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(bodyRead, false);
});

test("synthetic fixture receipt is never produced for ordinary or mixed clinical payloads", () => {
  const actor = crypto.randomUUID(), clinicId = crypto.randomUUID();
  const data: Record<string, unknown> = {
    clinic: { id: clinicId, slug: "lgpd-smoke-red-fixture123", name: "LGPD Smoke RED fixture123", status: "active" },
    memberships: [{ role: "owner", active: true, userId: actor }],
    patients: [{ id: crypto.randomUUID(), primaryProfessionalUserId: actor, status: "active",
      profile: { name: "LGPD-SMOKE-RED-fixture123", birthDate: null, guardianName: null,
        guardianPhone: null, diagnosisCode: null, notes: null } }],
    clinicalEvents: [], assessments: [], assessmentResponses: [], documents: [],
    documentVersions: [], intakeInvitations: [], intakeSubmissions: [],
    scaleInvitations: [], scaleResponses: [], aiUseRecords: [], retentionRules: [],
    diaryEntries: [], followupAgreements: [], followupTimelineChanges: [],
    brincamenteReleases: [], brincamenteSessions: [], followupPrograms: [], followupCheckins: [],
    clinicSettings: null, retentionPolicy: null,
  };
  assert.equal(syntheticFixtureProof(data, clinicId, actor), "red:fixture123");
  assert.equal(syntheticFixtureProof(data, crypto.randomUUID(), actor), undefined);
  assert.equal(syntheticFixtureProof({ ...data, clinicalEvents: [{}] }, clinicId, actor), undefined);
  assert.equal(syntheticFixtureProof({ ...data, followupAgreements: [{}] }, clinicId, actor), undefined);
  for (const field of ["brincamenteReleases", "brincamenteSessions", "followupPrograms", "followupCheckins"]) {
    assert.equal(syntheticFixtureProof({ ...data, [field]: [{}] }, clinicId, actor), undefined);
  }
  assert.equal(syntheticFixtureProof({ ...data, followupTimelineChanges: [{}] }, clinicId, actor), undefined);
  assert.equal(syntheticFixtureProof({ ...data, extra: "LGPD-SMOKE-BLUE-fixture123" }, clinicId, actor), undefined);
  assert.equal(syntheticFixtureProof({ ...data, clinic: { id: clinicId, slug: "real" } }, clinicId, actor), undefined);
});
