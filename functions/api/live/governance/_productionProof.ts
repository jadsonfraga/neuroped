/**
 * Proof of a private R2 export. The public health endpoint reads only a small
 * operator-owned receipt, ledger/audit metadata and R2 HEAD metadata.
 * No public route writes the receipt or exposes its contents.
 */
export const LGPD_PROOF_KEY = "lgpd/proofs/v1/latest.json";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NONCE = /^[a-z0-9]{8,24}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MAX_ARTIFACT_BYTES = 1024 * 1024;
const MAX_RECEIPT_BYTES = 8192;
const HEALTH_PROOF_TIMEOUT_MS = 750;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

/**
 * Evaluated inside the existing authorized exporter, before encryption. A
 * positive receipt is possible only for the reserved, one-patient synthetic
 * fixture. Ordinary exports are unchanged; no payload or canary is logged.
 * The executor's exact ciphertext readback binds this check to its artifact.
 */
export function syntheticFixtureProof(
  data: Record<string, unknown>, clinicId: string, actorId: string,
): string | undefined {
  const clinic = record(data.clinic);
  const match = typeof clinic?.slug === "string"
    ? /^lgpd-smoke-(red|blue)-([a-z0-9]{8,24})$/.exec(clinic.slug) : null;
  if (!match || clinic?.id !== clinicId || clinic.status !== "active") return undefined;
  const [, side, nonce] = match;
  if (clinic.name !== `LGPD Smoke ${side.toUpperCase()} ${nonce}`) return undefined;
  const members = data.memberships;
  const patients = data.patients;
  if (!Array.isArray(members) || members.length !== 1 ||
      !Array.isArray(patients) || patients.length !== 1) return undefined;
  const owner = record(members[0]);
  const patient = record(patients[0]);
  const profile = record(patient?.profile);
  if (owner?.role !== "owner" || owner.active !== true || owner.userId !== actorId ||
      patient?.primaryProfessionalUserId !== actorId || patient.status !== "active" ||
      typeof patient.id !== "string" || !UUID.test(patient.id) ||
      profile?.name !== `LGPD-SMOKE-${side.toUpperCase()}-${nonce}`) return undefined;
  for (const field of ["birthDate", "guardianName", "guardianPhone", "diagnosisCode", "notes"]) {
    if (profile[field] !== null) return undefined;
  }
  for (const field of [
    "clinicalEvents", "assessments", "assessmentResponses", "documents",
    "documentVersions", "intakeInvitations", "intakeSubmissions",
    "scaleInvitations", "scaleResponses", "aiUseRecords", "retentionRules", "diaryEntries",
    "followupAgreements", "followupTimelineChanges",
    "brincamenteReleases", "brincamenteSessions", "followupPrograms", "followupCheckins",
  ]) {
    if (!Array.isArray(data[field]) || data[field].length !== 0) return undefined;
  }
  if (data.clinicSettings !== null || data.retentionPolicy !== null) return undefined;
  const opposite = side === "red" ? "blue" : "red";
  if (JSON.stringify(data).toLowerCase().includes(`${opposite}-${nonce}`)) return undefined;
  return `${side}:${nonce}`;
}

interface ArtifactProof {
  side: "red" | "blue";
  clinicId: string;
  actorId: string;
  requestId: string;
  artifactKey: string;
  digestSha256: string;
  byteLength: number;
  etag: string;
}
function isArtifactProof(value: unknown): value is ArtifactProof {
  const item = record(value);
  return !!item && (item.side === "red" || item.side === "blue") &&
    [item.clinicId, item.actorId, item.requestId].every(v => typeof v === "string" && UUID.test(v)) &&
    typeof item.artifactKey === "string" && item.artifactKey.startsWith("lgpd/v1/") &&
    item.artifactKey.endsWith(".enc") && UUID.test(item.artifactKey.slice(8, -4)) &&
    typeof item.digestSha256 === "string" && SHA256.test(item.digestSha256) &&
    typeof item.byteLength === "number" && Number.isSafeInteger(item.byteLength) &&
    item.byteLength > 0 && item.byteLength <= MAX_ARTIFACT_BYTES &&
    typeof item.etag === "string" && /^[a-f0-9]{32}(?:-[0-9]+)?$/i.test(item.etag);
}

/** The receipt is historical evidence for contract v1, not a claim that every
 * subsequent release or every real tenant export has been exercised. */
export async function verifyLgpdProductionProof(
  db: D1Database, bucket: R2Bucket, signal?: AbortSignal,
): Promise<boolean> {
  try {
    const object = await bucket.get(LGPD_PROOF_KEY);
    if (signal?.aborted || !object || object.size <= 0 || object.size > MAX_RECEIPT_BYTES) return false;
    const receipt = record(JSON.parse(await object.text()));
    if (!receipt || receipt.version !== 1 || receipt.crossTenantDenied !== true ||
        receipt.bucketPrivate !== true || typeof receipt.nonce !== "string" ||
        !NONCE.test(receipt.nonce) || typeof receipt.commit !== "string" ||
        !/^[a-f0-9]{40}$/.test(receipt.commit) || typeof receipt.checkedAt !== "string" ||
        !Number.isFinite(Date.parse(receipt.checkedAt)) ||
        Date.parse(receipt.checkedAt) > Date.now() + 60_000 ||
        !Array.isArray(receipt.artifacts) || receipt.artifacts.length !== 2 ||
        !receipt.artifacts.every(isArtifactProof)) return false;
    const artifacts = receipt.artifacts as ArtifactProof[];
    const [red, blue] = artifacts;
    if (red.side !== "red" || blue.side !== "blue" ||
        red.clinicId === blue.clinicId || red.actorId === blue.actorId ||
        red.requestId === blue.requestId || red.artifactKey === blue.artifactKey ||
        red.digestSha256 === blue.digestSha256) return false;
    for (const item of artifacts) {
      if (signal?.aborted) return false;
      const row = await db.prepare(`
        SELECT 1 AS verified
          FROM live_export_requests r
          JOIN live_lgpd_worker_jobs j ON j.request_id = r.id AND j.clinic_id = r.clinic_id
          JOIN clinics c ON c.id = r.clinic_id
          JOIN saas_audit_log a ON a.clinic_id = r.clinic_id AND a.target_id = r.id
         WHERE r.id = ? AND r.clinic_id = ? AND r.requested_by_user_id = ?
           AND c.slug = ? AND r.scope = 'clinic' AND r.patient_id IS NULL
           AND r.status = 'completed' AND r.artifact_key = ?
           AND j.request_type = 'export' AND j.status = 'completed'
           AND j.artifact_key = r.artifact_key AND j.artifact_digest_sha256 = ?
           AND j.artifact_byte_length = ?
           AND a.action = 'lgpd_export_executed' AND a.target_type = 'export_request'
           AND a.actor_user_id = ?
           AND json_extract(a.metadata_json, '$.syntheticFixtureProof') = ?
           AND json_extract(a.metadata_json, '$.digestSha256') = j.artifact_digest_sha256
           AND json_extract(a.metadata_json, '$.byteLength') = j.artifact_byte_length
           AND json_extract(a.metadata_json, '$.exportComplete') = 1
           AND json_extract(a.metadata_json, '$.uncoveredDomainCount') = 0
           AND json_extract(a.metadata_json, '$.patientCount') = 1
           AND json_extract(a.metadata_json, '$.eventCount') = 0
         LIMIT 1`).bind(item.requestId, item.clinicId, item.actorId,
          `lgpd-smoke-${item.side}-${receipt.nonce}`, item.artifactKey,
          item.digestSha256, item.byteLength, item.actorId,
          `${item.side}:${receipt.nonce}`).first<{ verified: number }>();
      if (signal?.aborted || row?.verified !== 1) return false;
      const head = await bucket.head(item.artifactKey);
      if (!head || head.size !== item.byteLength || head.etag !== item.etag ||
          head.httpMetadata?.contentType !== "application/octet-stream" ||
          head.httpMetadata?.cacheControl !== "no-store") return false;
    }
    return true;
  } catch {
    // No errors, identifiers, object keys or clinical content reach health.
    return false;
  }
}

/** Keep the optional export proof within the health response's latency budget. */
export async function verifyLgpdProductionHealth(db: D1Database, bucket: R2Bucket): Promise<boolean> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<boolean>(resolve => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(false);
    }, HEALTH_PROOF_TIMEOUT_MS);
  });
  try {
    return await Promise.race([verifyLgpdProductionProof(db, bucket, controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
