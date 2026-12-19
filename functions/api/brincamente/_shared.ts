import { BRINCAMENTE_OUTCOMES, MAX_BRINCA_NOTE, MAX_BRINCA_SECONDS, brincamenteEnabled, type BrincaOutcome } from "../../../shared/brincamente";
import { completedMonthsBetween } from "../../../shared/correctedAge";
import { followupToday, validFollowupDay } from "../../../shared/followup-timeline";
import { body, isId, text } from "../followup/_shared";
import { requireRemoteIntakeConfiguration } from "../intake/_shared";
import { tenantError, type TenantEnv } from "../tenant/_core";
import { decryptClinicalJson } from "../tenant/_crypto";

export interface BrincaEnv extends TenantEnv { BRINCAMENTE_ENABLED?: string }
export const absent = () => tenantError("Brincadeira ou acesso indisponível.", "BRINCAMENTE_NOT_FOUND", 404);
export const invalid = () => tenantError("Confira os dados do registro.", "BRINCAMENTE_VALIDATION", 400);
export const unavailable = () => tenantError("Não foi possível consultar ou confirmar o registro.", "BRINCAMENTE_STORAGE", 503);

export function brincaConfig(env: BrincaEnv) {
  return !brincamenteEnabled(env) ? absent() : !env.DB ? unavailable() : requireRemoteIntakeConfiguration(env);
}

export function ageMonthsForBrinca(birthDate: unknown, today = followupToday()): number | null {
  return validFollowupDay(birthDate) && validFollowupDay(today) && birthDate <= today
    ? completedMonthsBetween(birthDate, today)
    : null;
}

export async function activeBrincaPatient(db: D1Database, env: BrincaEnv, clinicId: string, patientId: string) {
  const row = await db.prepare("SELECT profile_encrypted FROM live_patients WHERE clinic_id=? AND id=? AND status='active'")
    .bind(clinicId, patientId).first<{profile_encrypted:string}>();
  if (!row) return null;
  const data = await decryptClinicalJson<{birthDate?:unknown}>(env, clinicId, "patient-profile:" + patientId, row.profile_encrypted);
  return { ageMonths: ageMonthsForBrinca(data.birthDate), snapshot: row.profile_encrypted };
}

export function readBrincaSubmission(b: Record<string, unknown> | null) {
  if (!b || Object.keys(b).some(k => !["assignmentId", "requestId", "outcome", "engagementSeconds", "observation"].includes(k))) return null;
  const {assignmentId, requestId, outcome, engagementSeconds, observation} = b;
  if (!isId(assignmentId) || !isId(requestId) || requestId.length < 16 ||
    !BRINCAMENTE_OUTCOMES.includes(outcome as BrincaOutcome)) return null;
  if (engagementSeconds != null && (typeof engagementSeconds !== "number" || !Number.isInteger(engagementSeconds)
    || engagementSeconds < 0 || engagementSeconds > MAX_BRINCA_SECONDS)) return null;
  if (observation != null && !text(observation, MAX_BRINCA_NOTE, true)) return null;
  return { assignmentId, requestId, outcome: outcome as BrincaOutcome,
    engagementSeconds: engagementSeconds ?? null, observation: typeof observation === "string" ? observation.trim() || null : null };
}

export { body, isId };
