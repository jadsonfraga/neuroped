import { brincamenteEnabled } from "../../../shared/brincamente";
import { requireRemoteIntakeConfiguration } from "../intake/_shared";
import { tenantError, type TenantEnv } from "../tenant/_core";

export interface BrincamenteEnv extends TenantEnv {
  BRINCAMENTE_ENABLED?: string;
}

export const brincamenteInvalid = (message = "Confira os campos do registro.") =>
  tenantError(message, "BRINCAMENTE_VALIDATION", 400);
export const brincamenteDenied = () =>
  tenantError("Acesso não autorizado para o BrincaMente.", "BRINCAMENTE_FORBIDDEN", 403);
export const brincamenteAbsent = () =>
  tenantError("Paciente indisponível nesta clínica.", "BRINCAMENTE_NOT_FOUND", 404);
export const brincamenteUnavailable = () =>
  tenantError("Não foi possível concluir a operação do BrincaMente.", "BRINCAMENTE_STORAGE", 503);

/** Fail-closed: sem a flag explícita, nenhuma operação do BrincaMente roda. */
export function brincamenteConfiguration(env: BrincamenteEnv) {
  return brincamenteEnabled(env)
    ? requireRemoteIntakeConfiguration(env)
    : tenantError("BrincaMente ainda indisponível.", "BRINCAMENTE_DISABLED", 503);
}
