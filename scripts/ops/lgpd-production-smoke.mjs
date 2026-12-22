#!/usr/bin/env node
/**
 * Manual, authorized production smoke. No plaintext export is retrieved.
 * Only new, pre-provisioned RED/BLUE synthetic tenants with active test
 * entitlement are accepted. No checkout, deletion, key rotation or fallback.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const BASE = "https://neuroped.pages.dev";
const BUCKET = "neuroped-lgpd-exports";
const DB = "9b0919e5-93af-4b4f-851b-fc77dc1e5bae";
const PROOF_KEY = "lgpd/proofs/v1/latest.json";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BYTES = 1024 * 1024;
const env = process.env;
let stage = "preflight";
const sessions = [];
function requireCondition(ok, code) { if (!ok) throw new Error(code); }
function required(name) {
  const value = env[name]?.trim();
  requireCondition(value, "MISSING_" + name);
  return value;
}
async function fetchSafe(url, init = {}) {
  return fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(30000) });
}
async function app(method, path, { session, body, tenant } = {}) {
  const headers = { Accept: "application/json" };
  if (session) headers.Authorization = "Bearer " + session.token;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetchSafe(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: await response.json().catch(() => null) };
}
function expect(response, status, code) {
  requireCondition(response.status === status, code + "_HTTP_" + response.status);
  return response.data;
}
async function release(commit) {
  const r = await fetchSafe(BASE + "/deploy-check.json?smoke=" + Date.now());
  const data = await r.json();
  requireCondition(r.ok && data.provider === "cloudflare-pages" && data.commit === commit, "RELEASE_MISMATCH");
  const health = await fetchSafe(BASE + "/api/health?smoke=" + Date.now());
  const body = await health.json();
  requireCondition(health.ok && body.readiness?.lgpdExport?.configured === true, "EXPORT_NOT_CONFIGURED");
  return body;
}
async function main() {
  requireCondition(env.GITHUB_REF === "refs/heads/main" && env.LGPD_SMOKE_CONFIRM === "RUN_SYNTHETIC_R2", "EXPLICIT_MAIN_CONFIRMATION_REQUIRED");
  const commit = required("GITHUB_SHA");
  const nonce = required("LGPD_SMOKE_NONCE");
  const account = required("CLOUDFLARE_ACCOUNT_ID");
  const token = required("CLOUDFLARE_API_TOKEN");
  requireCondition(/^[a-f0-9]{40}$/.test(commit) && /^[a-z0-9]{8,24}$/.test(nonce) && /^[a-f0-9]{32}$/.test(account), "INVALID_SCOPE");
  const identities = ["red", "blue"].map(side => ({
    side, clinicId: required("LGPD_SMOKE_" + side.toUpperCase() + "_CLINIC_ID"),
    email: required("LGPD_SMOKE_" + side.toUpperCase() + "_EMAIL"),
    password: required("LGPD_SMOKE_" + side.toUpperCase() + "_PASSWORD"),
  }));
  requireCondition(identities.every(i => UUID.test(i.clinicId)) &&
    identities[0].clinicId !== identities[1].clinicId &&
    identities[0].email.toLowerCase() !== identities[1].email.toLowerCase(), "FIXTURE_PAIR_INVALID");
  const technical = env.NEUROPED_E2E_EMAIL?.trim().toLowerCase();
  requireCondition(!technical || identities.every(i => i.email.toLowerCase() !== technical), "TECHNICAL_IDENTITY_FORBIDDEN");
  const cfBase = "https://api.cloudflare.com/client/v4/accounts/" + account;
  const bucketPath = "/r2/buckets/" + BUCKET;
  async function cf(path, init = {}) {
    return fetchSafe(cfBase + path, { ...init, headers: { Authorization: "Bearer " + token, ...init.headers } });
  }
  async function cfJson(path, init) {
    const response = await cf(path, init);
    const body = await response.json().catch(() => null);
    requireCondition(response.ok && body?.success === true, "CF_METADATA_HTTP_" + response.status);
    return body.result;
  }
  async function select(sql, params = []) {
    // All calls below are fixed SELECTs or COUNTs over validated table names.
    requireCondition(/^SELECT\b/i.test(sql) && !sql.includes(";"), "READ_ONLY_SQL_REQUIRED");
    const result = await cfJson("/d1/database/" + DB + "/query", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sql, params }),
    });
    requireCondition(Array.isArray(result) && result.length === 1 && result[0].success === true &&
      Array.isArray(result[0].results), "D1_METADATA_UNAVAILABLE");
    return result[0].results;
  }
  async function privateBucket() {
    const managed = await cfJson(bucketPath + "/domains/managed");
    const custom = await cfJson(bucketPath + "/domains/custom");
    requireCondition(managed?.enabled === false && Array.isArray(custom?.domains) &&
      custom.domains.every(domain => domain.enabled === false), "PUBLIC_OR_UNVERIFIED_BUCKET");
  }
  await release(commit);
  const project = await cfJson("/pages/projects/neuroped");
  const cfg = project?.deployment_configs?.production;
  requireCondition(cfg?.r2_buckets?.LGPD_EXPORT_BUCKET?.name === BUCKET &&
    cfg?.d1_databases?.DB?.id === DB, "PRODUCTION_BINDING_MISMATCH");
  await privateBucket();
  stage = "authenticate-fixtures";
  for (const identity of identities) {
    const data = expect(await app("POST", "/api/auth/login", { body: { email: identity.email, password: identity.password } }), 200, "LOGIN");
    const user = data?.user;
    if (typeof data?.accessToken === "string" && typeof data?.refreshToken === "string") {
      identity.session = { token: data.accessToken, refreshToken: data.refreshToken };
      sessions.push(identity.session);
    }
    requireCondition(identity.session && user?.role === "professional" && user?.isAppOwner === false &&
      user?.mustChangePassword === false && UUID.test(user.id), "NON_SYNTHETIC_OWNER");
    identity.actorId = user.id;
    const list = expect(await app("GET", "/api/tenants", { session: identity.session }), 200, "TENANTS")?.data;
    const slug = "lgpd-smoke-" + identity.side + "-" + nonce;
    requireCondition(Array.isArray(list) && list.length === 1 &&
      list[0].id === identity.clinicId && list[0].slug === slug &&
      list[0].name === "LGPD Smoke " + identity.side.toUpperCase() + " " + nonce &&
      list[0].role === "owner" && list[0].status === "active", "FIXTURE_TENANT_MISMATCH");
    const rows = await select("SELECT COUNT(*) AS n FROM clinic_memberships WHERE clinic_id = ?", [identity.clinicId]);
    requireCondition(rows[0]?.n === 1, "FIXTURE_MEMBERSHIP_NOT_EXCLUSIVE");
    const creator = await select("SELECT COUNT(*) AS n FROM clinics WHERE id = ? AND slug = ? AND created_by_user_id = ? AND status = 'active'", [identity.clinicId, slug, identity.actorId]);
    requireCondition(creator[0]?.n === 1, "FIXTURE_CREATOR_MISMATCH");
  }
  requireCondition(identities[0].actorId !== identities[1].actorId, "SAME_ACTOR");
  stage = "empty-fixtures";
  // New test tenants may have only administrative membership/billing/lifecycle
  // records. Inspect counts, never rows or encrypted profiles. Unknown tenant
  // domains with rows block instead of being silently ignored.
  const permitted = new Set(["clinic_memberships", "saas_audit_log", "billing_customers", "billing_subscriptions", "tenant_lifecycle"]);
  // Transporte D1 REST: a API HTTP de consulta rejeita (HTTP 400) as duas
  // construções que esta etapa usava — o JOIN sobre a função de tabela
  // pragma_table_info() e o UNION ALL com parâmetros numerados reutilizados
  // (?1/?2) — enquanto SELECTs simples com parâmetros ? sequenciais passam
  // contra o mesmo banco/token (provado nas etapas anteriores desta mesma
  // execução). A descoberta, então, lê o DDL de sqlite_master e detecta a
  // coluna clinic_id localmente; a contagem roda uma consulta simples por
  // tabela. A semântica é idêntica — e a detecção erra para o lado da
  // INCLUSÃO: qualquer DDL que mencione a palavra clinic_id inclui a tabela
  // no conjunto contado. Incluir a mais é inofensivo aqui, porque toda
  // contagem é escopada aos dois IDs novos das fixtures; o risco seria
  // excluir uma tabela tenant-scoped de verdade.
  const master = await select("SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name");
  const tables = master
    .filter(t => typeof t.sql === "string" && /\bclinic_id\b/.test(t.sql))
    .map(t => ({ name: t.name }));
  requireCondition(tables.length > 0 && tables.length <= 200 && tables.some(t => t.name === "live_patients") &&
    tables.some(t => t.name === "live_clinical_events") && tables.some(t => t.name === "live_export_requests"), "TENANT_SCHEMA_UNVERIFIED");
  const checkTables = tables.filter(t => !permitted.has(t.name));
  requireCondition(checkTables.every(t => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(t.name)), "TABLE_NAME_INVALID");
  for (const t of checkTables) {
    const counts = await select('SELECT COUNT(*) AS n FROM "' + t.name + '" WHERE clinic_id IN (?, ?)', identities.map(i => i.clinicId));
    requireCondition(counts.length === 1 && counts[0].n === 0, "FIXTURE_NOT_EMPTY");
  }
  stage = "canonical-requests";
  for (const i of identities) {
    const canary = "LGPD-SMOKE-" + i.side.toUpperCase() + "-" + nonce;
    const patient = expect(await app("POST", "/api/live/patients", {
      session: i.session, tenant: i.clinicId, body: { clinicId: i.clinicId, name: canary },
    }), 201, "CREATE_SYNTHETIC_PATIENT");
    requireCondition(patient?.clinicId === i.clinicId && UUID.test(patient?.id) && patient?.profile?.name === canary, "PATIENT_PROOF_MISMATCH");
    const request = expect(await app("POST", "/api/live/governance", {
      session: i.session, tenant: i.clinicId, body: { clinicId: i.clinicId, requestType: "export", scope: "clinic" },
    }), 201, "REQUEST_EXPORT");
    requireCondition(request?.clinicId === i.clinicId && UUID.test(request?.id) && request?.status === "requested", "REQUEST_MISMATCH");
    i.requestId = request.id;
    // Real worker must refuse an unapproved request before any claim.
    expect(await app("POST", "/api/live/governance/run-export", {
      session: i.session, tenant: i.clinicId, body: { clinicId: i.clinicId, requestId: i.requestId },
    }), 409, "UNAPPROVED_REQUEST");
    const approved = expect(await app("PATCH", "/api/live/governance", {
      session: i.session, tenant: i.clinicId, body: { clinicId: i.clinicId, requestId: i.requestId, requestType: "export", status: "approved" },
    }), 200, "APPROVAL");
    requireCondition(approved?.status === "approved" && approved?.id === i.requestId, "APPROVAL_MISMATCH");
  }
  stage = "cross-tenant-negative";
  for (const [i, other] of [[identities[0], identities[1]], [identities[1], identities[0]]]) {
    expect(await app("POST", "/api/live/governance/run-export", {
      session: i.session, tenant: other.clinicId, body: { clinicId: other.clinicId, requestId: other.requestId },
    }), 403, "FOREIGN_TENANT");
    expect(await app("POST", "/api/live/governance/run-export", {
      session: i.session, tenant: i.clinicId, body: { clinicId: i.clinicId, requestId: other.requestId },
    }), 404, "FOREIGN_REQUEST");
    const claims = await select("SELECT COUNT(*) AS n FROM live_lgpd_worker_jobs WHERE request_type = 'export' AND request_id = ?", [other.requestId]);
    requireCondition(claims[0]?.n === 0, "NEGATIVE_CREATED_JOB");
  }
  stage = "real-r2-exports";
  const artifacts = [];
  for (const i of identities) {
    const proof = expect(await app("POST", "/api/live/governance/run-export", {
      session: i.session, tenant: i.clinicId, body: { clinicId: i.clinicId, requestId: i.requestId },
    }), 200, "RUN_EXPORT");
    requireCondition(proof?.ok === true && proof.requestId === i.requestId &&
      /^lgpd\/v1\/[0-9a-f-]{36}\.enc$/i.test(proof.artifactKey) &&
      /^[a-f0-9]{64}$/.test(proof.digestSha256) && Number.isSafeInteger(proof.byteLength) &&
      proof.byteLength > 0 && proof.byteLength <= MAX_BYTES, "EXPORT_METADATA_INVALID");
    const rows = await select("SELECT COUNT(*) AS n FROM live_export_requests r JOIN live_lgpd_worker_jobs j ON j.clinic_id = r.clinic_id AND j.request_id = r.id JOIN saas_audit_log a ON a.clinic_id = r.clinic_id AND a.target_id = r.id WHERE r.id = ? AND r.clinic_id = ? AND r.requested_by_user_id = ? AND r.scope = 'clinic' AND r.patient_id IS NULL AND r.status = 'completed' AND r.artifact_key = ? AND j.request_type = 'export' AND j.status = 'completed' AND j.artifact_key = r.artifact_key AND j.artifact_digest_sha256 = ? AND j.artifact_byte_length = ? AND a.action = 'lgpd_export_executed' AND a.target_type = 'export_request' AND a.actor_user_id = ? AND json_extract(a.metadata_json,'$.syntheticFixtureProof') = ? AND json_extract(a.metadata_json,'$.digestSha256') = j.artifact_digest_sha256 AND json_extract(a.metadata_json,'$.byteLength') = j.artifact_byte_length AND json_extract(a.metadata_json,'$.exportComplete') = 1 AND json_extract(a.metadata_json,'$.uncoveredDomainCount') = 0 AND json_extract(a.metadata_json,'$.patientCount') = 1 AND json_extract(a.metadata_json,'$.eventCount') = 0", [i.requestId, i.clinicId, i.actorId, proof.artifactKey, proof.digestSha256, String(proof.byteLength), i.actorId, i.side + ":" + nonce]);
    requireCondition(rows[0]?.n === 1, "LEDGER_OR_SYNTHETIC_PAYLOAD_NOT_PROVEN");
    // Independently reread only the exact opaque synthetic ciphertext from R2.
    const object = await cf(bucketPath + "/objects/" + proof.artifactKey);
    requireCondition(object.ok && object.headers.get("content-type")?.split(";")[0] === "application/octet-stream", "R2_READBACK_HTTP_" + object.status);
    const etag = object.headers.get("etag")?.replace(/^"|"$/g, "");
    const size = Number(object.headers.get("content-length"));
    requireCondition(size === proof.byteLength && size <= MAX_BYTES && /^[a-f0-9]{32}(?:-[0-9]+)?$/i.test(etag ?? ""), "R2_METADATA_MISMATCH");
    const bytes = Buffer.from(await object.arrayBuffer());
    requireCondition(bytes.length === proof.byteLength &&
      createHash("sha256").update(bytes).digest("hex") === proof.digestSha256, "R2_DIGEST_MISMATCH");
    const encrypted = bytes.toString("utf8");
    requireCondition(/^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9+/=]+\.[A-Za-z0-9+/=]+$/.test(encrypted) &&
      !encrypted.includes("LGPD-SMOKE-"), "CIPHERTEXT_ENVELOPE_INVALID");
    artifacts.push({ side: i.side, clinicId: i.clinicId, actorId: i.actorId,
      requestId: i.requestId, artifactKey: proof.artifactKey, digestSha256: proof.digestSha256,
      byteLength: proof.byteLength, etag });
  }
  requireCondition(artifacts[0].artifactKey !== artifacts[1].artifactKey &&
    artifacts[0].digestSha256 !== artifacts[1].digestSha256, "ARTIFACT_PAIR_NOT_DISTINCT");
  stage = "persist-private-receipt";
  await release(commit);
  await privateBucket();
  const receipt = { version: 1, nonce, commit, checkedAt: new Date().toISOString(),
    crossTenantDenied: true, bucketPrivate: true, artifacts };
  const saved = await cf(bucketPath + "/objects/" + PROOF_KEY, {
    method: "PUT", headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(receipt),
  });
  requireCondition(saved.ok, "RECEIPT_WRITE_HTTP_" + saved.status);
  stage = "verify-public-health";
  let executionVerified = false;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (attempt > 0) await delay(2_000);
    const health = await release(commit);
    executionVerified = health.readiness?.lgpdExport?.executionVerified === true;
    if (executionVerified) break;
  }
  requireCondition(executionVerified, "HEALTH_PROOF_NOT_VERIFIED");
  // Only summary booleans and release metadata are emitted to CI, never the
  // receipt's internal IDs, object keys, ciphertext or any credentials.
  writeFileSync("lgpd-production-smoke.json", JSON.stringify({
    verified: true, commit, checkedAt: receipt.checkedAt, fixtures: 2,
    negativeTenantChecks: true, realR2Readback: true, auditAndLedger: true,
    syntheticPayloadChecks: true, healthVerified: true,
  }, null, 2));
  console.log("LGPD production smoke: verified");
}
try {
  await main();
} catch (error) {
  const message = error instanceof Error && /^[A-Z0-9_]+$/.test(error.message) ? error.message : "UNEXPECTED_FAILURE";
  console.error("LGPD production smoke blocked at " + stage + ": " + message);
  process.exitCode = 1;
} finally {
  for (const session of sessions) {
    try {
      const result = await app("POST", "/api/auth/logout", { body: { refreshToken: session.refreshToken }, session });
      if (result.status !== 200) process.exitCode = 1;
    } catch { process.exitCode = 1; }
  }
}
