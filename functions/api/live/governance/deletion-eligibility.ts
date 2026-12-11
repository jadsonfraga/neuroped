/**
 * GET /api/live/governance/deletion-eligibility?clinicId=&patientId= — quando a
 * eliminação LGPD de um titular fica liberada.
 *
 * Só leitura. Mostra ao gestor a mesma conta que o purge faz (piso legal de
 * guarda do prontuário, Lei 13.787/2018, art. 6º: 20 anos do último registro,
 * ou o prazo maior configurado pela clínica) e se há legal hold. Não decide
 * nada: o purge reavalia tudo com dado fresco no momento da execução.
 * Nenhum dado clínico sai daqui, só datas e o status do cadastro.
 */
import { getContextUser } from "../../auth/_authorization";
import { requireBillingEntitlement } from "../../billing/_guard";
import {
  clinicalLiveEnabled,
  getClinicMembership,
  membershipCanManage,
  tenantError,
  tenantJson,
  type TenantEnv,
} from "../../tenant/_core";
import { readPatientRetentionRelease } from "./_purge";

const OPAQUE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

function cleanId(value: string | null): string {
  const text = (value ?? "").trim();
  return OPAQUE_ID.test(text) ? text : "";
}

export const onRequestGet: PagesFunction<TenantEnv> = async (context) => {
  const db = context.env.DB;
  if (!db) return tenantError("Banco LIVE não configurado.", "SAAS_DB_NOT_CONFIGURED", 503);
  if (!clinicalLiveEnabled(context.env)) {
    return tenantError("Clinical Core LIVE permanece bloqueado.", "CLINICAL_LIVE_DISABLED", 503);
  }
  const user = getContextUser(context);
  if (!user) return tenantError("Não autenticado.", "UNAUTHENTICATED", 401);

  const url = new URL(context.request.url);
  const clinicId = cleanId(url.searchParams.get("clinicId"));
  const patientId = cleanId(url.searchParams.get("patientId"));
  if (!clinicId || !patientId) {
    return tenantError("clinicId e patientId são obrigatórios.", "VALIDATION_ERROR", 400);
  }

  const membership = await getClinicMembership(db, clinicId, user);
  if (!membership || !membershipCanManage(membership)) {
    return tenantError("Somente gestores consultam a eliminação controlada.", "TENANT_FORBIDDEN", 403);
  }
  const billingError = await requireBillingEntitlement(db, user.id, clinicId, "admin");
  if (billingError) return billingError;

  const patient = await db
    .prepare(`SELECT id, status FROM live_patients WHERE id = ? AND clinic_id = ? LIMIT 1`)
    .bind(patientId, clinicId)
    .first<{ id: string; status: string }>();
  // Titular já eliminado (ou de outra clínica): nada a liberar, e não se diz qual dos dois.
  if (!patient) return tenantError("Paciente não encontrado nesta clínica.", "PATIENT_NOT_FOUND", 404);

  const lifecycle = await db
    .prepare(`SELECT legal_hold FROM tenant_lifecycle WHERE clinic_id = ? LIMIT 1`)
    .bind(clinicId)
    .first<{ legal_hold: number | null }>();
  const legalHold = Number(lifecycle?.legal_hold ?? 0) === 1;

  let release;
  try {
    release = await readPatientRetentionRelease(db, clinicId, patientId);
  } catch (error) {
    console.error("[governance/deletion-eligibility] leitura do piso falhou", error);
    return tenantError("Não foi possível calcular o prazo de guarda.", "RETENTION_READ_FAILED", 500);
  }
  const now = Date.now();
  const retentionPending = release.releaseAt !== null && new Date(release.releaseAt).getTime() > now;

  return tenantJson({
    patientId,
    patientStatus: patient.status,
    legalHold,
    lastRecordAt: release.lastRecordAt,
    releaseAt: release.releaseAt,
    floorDays: release.floorDays,
    blockedBy: legalHold ? "LEGAL_HOLD" : retentionPending ? "RETENTION_PENDING" : null,
    legalBasis: "Lei 13.787/2018, art. 6º; LGPD art. 16, I",
  });
};
