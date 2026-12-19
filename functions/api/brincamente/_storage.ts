import type { BrincaOutcome } from "../../../shared/brincamente";
import type { ResolvedFamilySession } from "../family-access/_shared";
import { prepareSaasAudit, type TenantEnv } from "../tenant/_core";
import { decryptClinicalJson, encryptClinicalJson } from "../tenant/_crypto";

export type BrincaStaffScope = { clinicId: string; patientId: string; userId: string };

type AssignmentRow = { id: string; activity_id: string; created_at: string; revoked_at: string | null };
type SessionRow = {
  id: string;
  activity_id: string;
  outcome: BrincaOutcome;
  engagement_seconds: number | null;
  observation_encrypted: string | null;
  created_at: string;
};

export type BrincaSubmission = {
  assignmentId: string;
  requestId: string;
  outcome: BrincaOutcome;
  engagementSeconds: number | null;
  observation: string | null;
};

export type BrincaReceipt =
  | { status: "saved" | "replayed"; id: string }
  | { status: "missing" | "conflict" };

const scopePatientActive = `EXISTS (
  SELECT 1 FROM live_patients p JOIN clinics cl ON cl.id=p.clinic_id
   WHERE p.id=a.patient_id AND p.clinic_id=a.clinic_id AND p.status='active' AND cl.status='active'
)`;

const scopeProfileUnchanged = `EXISTS (
  SELECT 1 FROM live_patients p WHERE p.id=a.patient_id AND p.clinic_id=a.clinic_id AND p.profile_encrypted=?
)`;

const scopeFamilyCurrent = `EXISTS (
  SELECT 1 FROM family_access_sessions fs
  JOIN family_access_credentials fc
    ON fc.id=fs.credential_id AND fc.clinic_id=fs.clinic_id AND fc.patient_id=fs.patient_id
  WHERE fs.id=? AND fs.credential_id=? AND fs.token_hash=?
    AND fs.clinic_id=a.clinic_id AND fs.patient_id=a.patient_id
    AND fc.status='active' AND julianday(fc.expires_at)>julianday('now')
    AND julianday(fs.expires_at)>julianday('now')
)`;

function familyKeys(f: ResolvedFamilySession) {
  return [f.session.id, f.session.credential_id, f.session.token_hash];
}
function observationPurpose(assignmentId: string, sessionId: string) {
  return `brincamente-observation:${assignmentId}:${sessionId}`;
}

export async function listStaffBrinca(db: D1Database, env: TenantEnv, scope: BrincaStaffScope) {
  const [assignments, sessions] = await Promise.all([
    db.prepare(`SELECT a.id,a.activity_id,a.created_at,a.revoked_at
      FROM live_brincamente_assignments a WHERE a.clinic_id=? AND a.patient_id=? AND ${scopePatientActive}
      ORDER BY a.revoked_at IS NOT NULL,a.created_at DESC,a.id DESC LIMIT 100`)
      .bind(scope.clinicId, scope.patientId).all<AssignmentRow>(),
    db.prepare(`SELECT s.id,s.assignment_id,a.activity_id,s.outcome,s.engagement_seconds,s.observation_encrypted,s.created_at
      FROM live_brincamente_sessions s JOIN live_brincamente_assignments a
        ON a.id=s.assignment_id AND a.clinic_id=s.clinic_id AND a.patient_id=s.patient_id
     WHERE s.clinic_id=? AND s.patient_id=? AND ${scopePatientActive}
     ORDER BY s.created_at DESC,s.id DESC LIMIT 100`)
      .bind(scope.clinicId, scope.patientId).all<SessionRow & { assignment_id: string }>(),
  ]);
  return {
    assignments: (assignments.results ?? []).map(a => ({
      id: a.id, activityId: a.activity_id, createdAt: a.created_at, revokedAt: a.revoked_at,
    })),
    sessions: await Promise.all((sessions.results ?? []).map(async s => ({
      id: s.id, activityId: s.activity_id, outcome: s.outcome, engagementSeconds: s.engagement_seconds,
      observation: s.observation_encrypted === null ? null : await decryptClinicalJson<string>(
        env, scope.clinicId, observationPurpose(s.assignment_id, s.id), s.observation_encrypted,
      ),
      createdAt: s.created_at,
    }))),
  };
}

export async function releaseBrinca(
  db: D1Database, scope: BrincaStaffScope, activityId: string, expectedProfileEncrypted: string,
) {
  const id = crypto.randomUUID();
  const [mutation, audit, readback] = await db.batch<{ id: string }>([
    db.prepare(`INSERT INTO live_brincamente_assignments
      (id,clinic_id,patient_id,activity_id,released_by_user_id,created_at)
      SELECT ?,p.clinic_id,p.id,?,?,? FROM live_patients p JOIN clinics cl ON cl.id=p.clinic_id
       WHERE p.clinic_id=? AND p.id=? AND p.status='active' AND cl.status='active' AND p.profile_encrypted=?
      ON CONFLICT(clinic_id,patient_id,activity_id) WHERE revoked_at IS NULL DO NOTHING`)
      .bind(id, activityId, scope.userId, new Date().toISOString(), scope.clinicId, scope.patientId, expectedProfileEncrypted),
    prepareSaasAudit(db, {
      clinicId: scope.clinicId, actorUserId: scope.userId,
      action: "brincamente.release", targetType: "brincamente_assignment", targetId: id,
    }, true),
    db.prepare(`SELECT a.id FROM live_brincamente_assignments a
      WHERE a.clinic_id=? AND a.patient_id=? AND a.activity_id=? AND a.revoked_at IS NULL
        AND ${scopePatientActive} AND ${scopeProfileUnchanged}`)
      .bind(scope.clinicId, scope.patientId, activityId, expectedProfileEncrypted),
  ]);
  if (!mutation.success || !audit.success || !readback.success || mutation.meta.changes !== audit.meta.changes) {
    throw new Error("BRINCAMENTE_ASSIGNMENT_NOT_CONFIRMED");
  }
  const row = readback.results?.[0] ?? null;
  if (mutation.meta.changes === 1 && row?.id !== id) throw new Error("BRINCAMENTE_ASSIGNMENT_NOT_CONFIRMED");
  return row;
}

export async function revokeBrinca(db: D1Database, scope: BrincaStaffScope, assignmentId: string) {
  const [mutation, audit] = await db.batch([
    db.prepare(`UPDATE live_brincamente_assignments AS a SET revoked_at=?
      WHERE a.id=? AND a.clinic_id=? AND a.patient_id=? AND a.revoked_at IS NULL AND ${scopePatientActive}`)
      .bind(new Date().toISOString(), assignmentId, scope.clinicId, scope.patientId),
    prepareSaasAudit(db, {
      clinicId: scope.clinicId, actorUserId: scope.userId,
      action: "brincamente.revoke", targetType: "brincamente_assignment", targetId: assignmentId,
    }, true),
  ]);
  if (!mutation.success || !audit.success || mutation.meta.changes !== audit.meta.changes) {
    throw new Error("BRINCAMENTE_REVOCATION_NOT_CONFIRMED");
  }
  return mutation.meta.changes === 1;
}

export async function listFamilyBrinca(db: D1Database, family: ResolvedFamilySession) {
  const { clinic_id: clinicId, patient_id: patientId } = family.session;
  const rows = await db.prepare(`SELECT a.id,a.activity_id FROM live_brincamente_assignments a
    WHERE a.clinic_id=? AND a.patient_id=? AND a.revoked_at IS NULL
      AND ${scopePatientActive} AND ${scopeFamilyCurrent}
    ORDER BY a.created_at,a.id`)
    .bind(clinicId, patientId, ...familyKeys(family)).all<{ id: string; activity_id: string }>();
  return (rows.results ?? []).map(a => ({ id: a.id, activityId: a.activity_id }));
}

export async function saveFamilyBrinca(
  db: D1Database, env: TenantEnv, family: ResolvedFamilySession,
  input: BrincaSubmission, eligibleActivityIds: readonly string[], expectedProfileEncrypted: string,
): Promise<BrincaReceipt> {
  if (eligibleActivityIds.length === 0) return { status: "missing" };
  const { clinic_id: clinicId, patient_id: patientId } = family.session;
  const id = crypto.randomUUID();
  const observation = input.observation === "" ? null : input.observation;
  const ciphertext = observation === null ? null : await encryptClinicalJson(
    env, clinicId, observationPurpose(input.assignmentId, id), observation,
  );
  // The handler obtains the eligible IDs from canonical age plus the activity catalog.
  const candidates = eligibleActivityIds.map(() => "?").join(",");
  const applicable = `a.id=? AND a.clinic_id=? AND a.patient_id=? AND a.revoked_at IS NULL
    AND a.activity_id IN (${candidates}) AND ${scopePatientActive} AND ${scopeProfileUnchanged} AND ${scopeFamilyCurrent}`;
  const scopeParams = [input.assignmentId, clinicId, patientId, ...eligibleActivityIds, expectedProfileEncrypted, ...familyKeys(family)];
  const [insert, confirmation] = await db.batch<SessionRow>([
    db.prepare(`INSERT INTO live_brincamente_sessions
      (id,assignment_id,clinic_id,patient_id,request_id,outcome,engagement_seconds,observation_encrypted,created_at)
      SELECT ?,a.id,a.clinic_id,a.patient_id,?,?,?,?,? FROM live_brincamente_assignments a
       WHERE ${applicable}
      ON CONFLICT(assignment_id,request_id) DO NOTHING`)
      .bind(id, input.requestId, input.outcome, input.engagementSeconds, ciphertext, new Date().toISOString(), ...scopeParams),
    db.prepare(`SELECT s.id,a.activity_id,s.outcome,s.engagement_seconds,s.observation_encrypted,s.created_at
      FROM live_brincamente_sessions s JOIN live_brincamente_assignments a
        ON a.id=s.assignment_id AND a.clinic_id=s.clinic_id AND a.patient_id=s.patient_id
      JOIN live_brincamente_family_audit receipt ON receipt.session_id=s.id AND receipt.clinic_id=s.clinic_id
     WHERE s.request_id=? AND ${applicable}`)
      .bind(input.requestId, ...scopeParams),
  ]);
  if (!insert.success || !confirmation.success) throw new Error("BRINCAMENTE_SESSION_NOT_CONFIRMED");
  const persisted = confirmation.results?.[0];
  // D1 includes the transactional receipt trigger in its change count;
  // the batch readback (joined to that receipt) proves the exact new row.
  if (insert.meta.changes > 0 && persisted?.id === id) return { status: "saved", id };
  if (insert.meta.changes !== 0) throw new Error("BRINCAMENTE_SESSION_NOT_CONFIRMED");
  if (!persisted) return { status: "missing" };

  const persistedNote = persisted.observation_encrypted === null ? null : await decryptClinicalJson<string>(
    env, clinicId, observationPurpose(input.assignmentId, persisted.id), persisted.observation_encrypted,
  );
  if (persisted.outcome !== input.outcome || persisted.engagement_seconds !== input.engagementSeconds
    || persistedNote !== observation) return { status: "conflict" };
  return { status: "replayed", id: persisted.id };
}
