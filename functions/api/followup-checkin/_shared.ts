import { requireRemoteIntakeConfiguration } from "../intake/_shared";
import { clinicalBlindIndex } from "../tenant/_crypto";
import { tenantError, type TenantEnv } from "../tenant/_core";
import { credentials } from "../followup/_shared";

export interface CheckinEnv extends TenantEnv { FOLLOWUP_CHECKIN_ENABLED?: string }
export const notice = "followup-checkin-v1";
export const invalid = () => tenantError("Confira os campos do seguimento.", "CHECKIN_VALIDATION", 400);
export const gone = () => tenantError("Este acesso não está disponível. Fale com a clínica se precisar de um novo.", "CHECKIN_UNAVAILABLE", 410);
export const unavailable = () => tenantError("Não foi possível acessar o seguimento online.", "CHECKIN_STORAGE", 503);
export const denied = () => tenantError("Acesso não autorizado para este seguimento.", "CHECKIN_FORBIDDEN", 403);
export const absent = () => tenantError("Paciente ou atendimento indisponível nesta clínica.", "CHECKIN_NOT_FOUND", 404);
export { credentials };

export function configuration(env: CheckinEnv) {
  return env.FOLLOWUP_CHECKIN_ENABLED === "true" ? requireRemoteIntakeConfiguration(env)
    : tenantError("Seguimento online ainda indisponível.", "CHECKIN_DISABLED", 503);
}
export function proof(env: CheckinEnv, clinic: string, id: string, secret: string, code: string) {
  return clinicalBlindIndex(env, clinic, "followup-checkin-access", id + ":" + secret + ":" + code.toLowerCase());
}
const SECRET = /^[A-Za-z0-9_-]{43}$/;
const CODE = /^[0-9a-f]{16}$/i;
const OPAQUE_ID = /^[a-z0-9][a-z0-9_-]{0,119}$/i;
export function parseCredential(request: Request) {
  const match = /^FollowupCheckin ([\w-]+)\.([\w-]+)\.([0-9a-f]+)$/i.exec(request.headers.get("Authorization") ?? "");
  return match && OPAQUE_ID.test(match[1]) && SECRET.test(match[2]) && CODE.test(match[3])
    ? { id: match[1], secret: match[2], code: match[3] } : null;
}
