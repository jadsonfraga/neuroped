/**
 * Convites e acessos novos (anamnese remota, escala remota, área da família)
 * só nascem para paciente ATIVO. Paciente arquivado continua visível para a
 * equipe (histórico, convites antigos, revogação), mas não recebe convite
 * novo: os links públicos dele já não abrem, então um convite novo chegaria
 * à família quebrado. Reativar o cadastro libera de novo.
 */
import { tenantError } from "./_core";

export async function patientIsActiveInClinic(
  db: D1Database,
  clinicId: string,
  patientId: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT id FROM live_patients
        WHERE id = ? AND clinic_id = ? AND status = 'active'
        LIMIT 1`,
    )
    .bind(patientId, clinicId)
    .first<{ id: string }>();
  return Boolean(row);
}

export function archivedPatientInviteError(): Response {
  return tenantError(
    "Paciente arquivado. Reative o cadastro para enviar convite ou acesso novo.",
    "PATIENT_ARCHIVED",
    409,
  );
}
