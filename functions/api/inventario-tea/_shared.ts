import { inventarioTeaEnabled } from "../../../shared/inventario-tea";
import { requireRemoteIntakeConfiguration } from "../intake/_shared";
import { tenantError, type TenantEnv } from "../tenant/_core";

export interface InventarioTeaEnv extends TenantEnv {
  INVENTARIO_TEA_ENABLED?: string;
}

export const inventarioTeaInvalid = (message = "Confira os campos do registro.") =>
  tenantError(message, "INVENTARIO_TEA_VALIDATION", 400);
export const inventarioTeaDenied = () =>
  tenantError("Acesso não autorizado para o Inventário TEA.", "INVENTARIO_TEA_FORBIDDEN", 403);
export const inventarioTeaAbsent = () =>
  tenantError("Paciente ou aplicação indisponível nesta clínica.", "INVENTARIO_TEA_NOT_FOUND", 404);
export const inventarioTeaConflict = () =>
  tenantError(
    "Esta aplicação foi alterada em outra sessão. Recarregue antes de salvar de novo.",
    "INVENTARIO_TEA_CONFLICT",
    409,
  );
export const inventarioTeaUnavailable = () =>
  tenantError("Não foi possível concluir a operação do Inventário TEA.", "INVENTARIO_TEA_STORAGE", 503);

/** Fail-closed: sem a flag explícita, nenhuma operação do Inventário TEA roda. */
export function inventarioTeaConfiguration(env: InventarioTeaEnv) {
  return inventarioTeaEnabled(env)
    ? requireRemoteIntakeConfiguration(env)
    : tenantError("Inventário TEA ainda indisponível.", "INVENTARIO_TEA_DISABLED", 503);
}
