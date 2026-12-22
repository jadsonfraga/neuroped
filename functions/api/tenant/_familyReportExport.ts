import { TENANT_SYNC_EXPORT_LIMITS } from "../../../shared/tenantLifecycle";
import type { TenantEnv } from "./_core";
import { decryptClinicalJson } from "./_crypto";

// Só colunas de portabilidade. Credenciais, provas de acesso e chaves de
// reenvio não saem do banco. Os aliases são os campos públicos do arquivo.
export const familyTables = [
  "live_brincamente_releases", "live_brincamente_sessions",
  "live_followup_programs", "live_followup_checkins",
] as const;

export function familyCount(db: D1Database, table: string, clinicId: string) {
  const size = table === "live_followup_checkins" ? "length(answers_encrypted)"
    : table === "live_brincamente_sessions" ? "length(observation_encrypted)" : "0";
  return db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(${size}),0) AS bytes
    FROM ${table} WHERE clinic_id = ?`).bind(clinicId);
}

export function familyQueries(db: D1Database, present: Set<string>, clinicId: string, sync: boolean) {
  const limit = sync ? ` LIMIT ${TENANT_SYNC_EXPORT_LIMITS.otherRows + 1}` : "";
  const columns = {
    live_brincamente_releases: "activity_id AS activityId, released_by_user_id AS releasedByUserId, status, created_at AS createdAt, revoked_at AS revokedAt",
    live_brincamente_sessions: "release_id AS releaseId, activity_id AS activityId, outcome, engagement_seconds AS engagementSeconds, observation_encrypted, created_at AS createdAt",
    live_followup_programs: "physician_id AS physicianId, frequency, seizure_diary AS seizureDiary, status, created_at AS createdAt, next_due_at AS nextDueAt",
    live_followup_checkins: "program_id AS programId, period_key AS periodKey, answers_encrypted, submitted_at AS submittedAt, reviewed_by AS reviewedBy, reviewed_at AS reviewedAt",
  };
  return familyTables.map(table => present.has(table)
    ? db.prepare(`SELECT id, patient_id AS patientId, ${columns[table]}
        FROM ${table} WHERE clinic_id = ? ORDER BY id${limit}`).bind(clinicId)
    : db.prepare("SELECT NULL WHERE 0"));
}

type Entry = { id: string; patientId: string };
type Release = Entry & { activityId: string };
type Session = Release & { releaseId: string; observation_encrypted: string | null };
type Program = Entry & { seizureDiary: number };
type Checkin = Entry & { programId: string; answers_encrypted: string };

export async function familyPayload(env: TenantEnv, clinicId: string, results: D1Result[]) {
  const rows = <T>(i: number) => (results[i]?.results ?? []) as T[];
  const brincamenteReleases = rows<Release>(0);
  const releases = new Map(brincamenteReleases.map(r => [r.id, r]));
  const followupPrograms = rows<Program>(2).map(r => ({ ...r, seizureDiary: r.seizureDiary === 1 }));
  const programs = new Map(followupPrograms.map(r => [r.id, r.patientId]));
  const brincamenteSessions = await Promise.all(rows<Session>(1).map(async ({ observation_encrypted, ...row }) => {
    const release = releases.get(row.releaseId);
    if (!release || release.patientId !== row.patientId || release.activityId !== row.activityId)
      throw new Error("INVALID_FAMILY_RELEASE");
    const observation = observation_encrypted === null ? null :
      await decryptClinicalJson<string>(env, clinicId, `brincamente-session:${row.id}`, observation_encrypted);
    return { ...row, observation };
  }));
  const followupCheckins = await Promise.all(rows<Checkin>(3).map(async ({ answers_encrypted, ...row }) => {
    if (programs.get(row.programId) !== row.patientId) throw new Error("INVALID_FAMILY_PROGRAM");
    const answers = await decryptClinicalJson<unknown>(env, clinicId, `followup-checkin:${row.programId}:${row.id}`, answers_encrypted);
    return { ...row, answers };
  }));
  return { brincamenteReleases, brincamenteSessions, followupPrograms, followupCheckins };
}
