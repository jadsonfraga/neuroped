/**
 * _receptionAgenda.ts — somas da "Agenda da recepção" (chave por clínica
 * `reception_agenda`, desligada por padrão) no lugar do BoaConsulta.
 *
 * Tudo aqui opera no par (profissional, clínica) já resolvido pelo contexto da
 * agenda (`resolveOperationsContext`) e repete a clínica no predicado SQL. A
 * chave é conferida no servidor em cada chamada: desligada = 403, nada lido.
 *
 * - cadastro da marcação: data de nascimento, particular/convênio e cidade,
 *   cifrados (migração 0050, espelhada no bootstrap abaixo);
 * - histórico da consulta: quem mudou o quê e quando, da trilha operacional;
 * - retornos sem próxima consulta: crianças atendidas sem consulta futura.
 */
import { isClinicFeatureEnabled } from "../tenant/_features";
import { decryptText, encryptText, type OperationsEnv } from "./_core";
import { isValidLocalDate } from "../../../shared/operations";
import {
  normalizePersonKey,
  type AppointmentHistoryEntry,
  type AppointmentRegistration,
  type ReturnDueItem,
} from "../../../shared/receptionAgenda";

export const RECEPTION_AGENDA_DISABLED = {
  error: "Agenda da recepção desligada nesta clínica.",
  code: "RECEPTION_AGENDA_DISABLED",
} as const;

export function receptionAgendaEnabled(db: D1Database, clinicId: string): Promise<boolean> {
  return isClinicFeatureEnabled(db, clinicId, "reception_agenda");
}

/** Mesmo SQL da 0050: as rotas funcionam antes de a migração rodar. */
const REGISTRATION_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS appointment_registrations (
  appointment_id TEXT PRIMARY KEY REFERENCES appointments(id) ON DELETE CASCADE,
  clinic_id TEXT NOT NULL,
  provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  birth_date_encrypted TEXT,
  payer_kind TEXT CHECK (payer_kind IS NULL OR payer_kind IN ('particular','convenio')),
  payer_name_encrypted TEXT,
  city_encrypted TEXT,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,
  `CREATE INDEX IF NOT EXISTS idx_appointment_registrations_scope
  ON appointment_registrations(provider_user_id, clinic_id)`,
];

export async function ensureRegistrationSchema(db: D1Database): Promise<void> {
  await db.batch(REGISTRATION_SCHEMA.map((sql) => db.prepare(sql)));
}

export type RegistrationInput =
  | { ok: true; birthDate: string | null; payerKind: "particular" | "convenio" | null; payerName: string | null; city: string | null }
  | { ok: false; error: string };

function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? undefined : text;
}

/**
 * Valida o cadastro. Data de nascimento: AAAA-MM-DD real, não futura (no fuso
 * da clínica) e não anterior a 1900. Convênio exige o nome; particular não
 * guarda nome de convênio. Texto longo demais é recusado, nunca cortado.
 */
export function parseRegistrationInput(body: Record<string, unknown>, todayLocal: string): RegistrationInput {
  const birthDate = optionalText(body.birthDate, 10);
  if (birthDate === undefined) return { ok: false, error: "Data de nascimento inválida." };
  if (birthDate !== null) {
    if (!isValidLocalDate(birthDate)) return { ok: false, error: "Data de nascimento inválida. Use AAAA-MM-DD." };
    if (birthDate > todayLocal) return { ok: false, error: "A data de nascimento não pode estar no futuro." };
    if (birthDate < "1900-01-01") return { ok: false, error: "Data de nascimento inválida." };
  }
  const kindRaw = body.payerKind;
  const payerKind = kindRaw === null || kindRaw === undefined || kindRaw === ""
    ? null
    : kindRaw === "particular" || kindRaw === "convenio" ? kindRaw : undefined;
  if (payerKind === undefined) return { ok: false, error: "Informe particular ou convênio." };
  const payerName = optionalText(body.payerName, 80);
  if (payerName === undefined) return { ok: false, error: "Nome do convênio inválido (até 80 caracteres)." };
  if (payerKind === "convenio" && !payerName) return { ok: false, error: "Informe o nome do convênio." };
  const city = optionalText(body.city, 80);
  if (city === undefined) return { ok: false, error: "Cidade inválida (até 80 caracteres)." };
  return { ok: true, birthDate, payerKind, payerName: payerKind === "convenio" ? payerName : null, city };
}

/** Grava (ou substitui) o cadastro da consulta do par (profissional, clínica). */
export async function saveRegistration(
  db: D1Database,
  env: OperationsEnv,
  scope: { providerUserId: string; clinicId: string; actorUserId: string },
  appointmentId: string,
  input: Extract<RegistrationInput, { ok: true }>,
): Promise<"saved" | "not_found"> {
  await ensureRegistrationSchema(db);
  const owned = await db
    .prepare(`SELECT id FROM appointments WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`)
    .bind(appointmentId, scope.providerUserId, scope.clinicId)
    .first<{ id: string }>();
  if (!owned) return "not_found";
  const result = await db
    .prepare(
      `INSERT INTO appointment_registrations
         (appointment_id, clinic_id, provider_user_id, birth_date_encrypted, payer_kind,
          payer_name_encrypted, city_encrypted, updated_by_user_id, updated_at)
       SELECT a.id, a.clinic_id, a.provider_user_id, ?, ?, ?, ?, ?, ?
         FROM appointments a
        WHERE a.id = ? AND a.provider_user_id = ? AND a.clinic_id = ?
       ON CONFLICT(appointment_id) DO UPDATE SET
         birth_date_encrypted = excluded.birth_date_encrypted,
         payer_kind = excluded.payer_kind,
         payer_name_encrypted = excluded.payer_name_encrypted,
         city_encrypted = excluded.city_encrypted,
         updated_by_user_id = excluded.updated_by_user_id,
         updated_at = excluded.updated_at
       WHERE appointment_registrations.clinic_id = excluded.clinic_id
         AND appointment_registrations.provider_user_id = excluded.provider_user_id`,
    )
    .bind(
      await encryptText(env, input.birthDate, "patient_birth_date"),
      input.payerKind,
      await encryptText(env, input.payerName, "payer_name"),
      await encryptText(env, input.city, "city"),
      scope.actorUserId,
      new Date().toISOString(),
      appointmentId,
      scope.providerUserId,
      scope.clinicId,
    )
    .run();
  if ((result.meta?.changes ?? 0) !== 1) throw new Error("REGISTRATION_WRITE_NOT_APPLIED");
  return "saved";
}

interface RegistrationRow {
  appointment_id: string;
  birth_date_encrypted: string | null;
  payer_kind: "particular" | "convenio" | null;
  payer_name_encrypted: string | null;
  city_encrypted: string | null;
  updated_at: string;
}

/** Cadastros das consultas pedidas, só do par (profissional, clínica). */
export async function readRegistrations(
  db: D1Database,
  env: OperationsEnv,
  providerUserId: string,
  clinicId: string,
  appointmentIds: ReadonlyArray<string>,
): Promise<Record<string, AppointmentRegistration>> {
  if (appointmentIds.length === 0) return {};
  await ensureRegistrationSchema(db);
  const out: Record<string, AppointmentRegistration> = {};
  // D1 limita parâmetros por consulta: lotes de 80 ids.
  for (let index = 0; index < appointmentIds.length; index += 80) {
    const chunk = appointmentIds.slice(index, index + 80);
    const { results } = await db
      .prepare(
        `SELECT appointment_id, birth_date_encrypted, payer_kind, payer_name_encrypted, city_encrypted, updated_at
           FROM appointment_registrations
          WHERE provider_user_id = ? AND clinic_id = ?
            AND appointment_id IN (${chunk.map(() => "?").join(",")})`,
      )
      .bind(providerUserId, clinicId, ...chunk)
      .all<RegistrationRow>();
    for (const row of results ?? []) {
      out[row.appointment_id] = {
        appointmentId: row.appointment_id,
        birthDate: await decryptText(env, row.birth_date_encrypted, "patient_birth_date"),
        payerKind: row.payer_kind,
        payerName: await decryptText(env, row.payer_name_encrypted, "payer_name"),
        city: await decryptText(env, row.city_encrypted, "city"),
        updatedAt: row.updated_at,
      };
    }
  }
  return out;
}

/**
 * Quem mudou a consulta e quando, a partir da trilha operacional do mesmo par.
 * Consulta de outra clínica/profissional = 404 (sem revelar existência).
 */
export async function readAppointmentHistory(
  db: D1Database,
  providerUserId: string,
  clinicId: string,
  appointmentId: string,
): Promise<AppointmentHistoryEntry[] | null> {
  const owned = await db
    .prepare(`SELECT created_at FROM appointments WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`)
    .bind(appointmentId, providerUserId, clinicId)
    .first<{ created_at: string }>();
  if (!owned) return null;
  const { results } = await db
    .prepare(
      `SELECT a.action, a.metadata_json, a.created_at, u.name AS actor_name
         FROM operations_audit_log a
         LEFT JOIN users u ON u.id = a.actor_user_id
        WHERE a.provider_user_id = ? AND a.clinic_id = ?
          AND a.target_type = 'appointment' AND a.target_id = ?
        ORDER BY a.created_at ASC
        LIMIT 200`,
    )
    .bind(providerUserId, clinicId, appointmentId)
    .all<{ action: string; metadata_json: string | null; created_at: string; actor_name: string | null }>();
  return (results ?? []).map((row) => {
    const metadata = parseMetadata(row.metadata_json);
    return {
      actorName: row.actor_name ?? "Usuário",
      action: row.action,
      status: typeof metadata.status === "string" ? metadata.status : null,
      previousStatus: typeof metadata.previousStatus === "string" ? metadata.previousStatus : null,
      createdAt: row.created_at,
    };
  });
}

const RETURNS_SCAN_LIMIT = 3000;

/**
 * Crianças atendidas (consulta concluída) nos últimos 400 dias que não têm
 * nenhuma consulta futura ativa nesta agenda. A mesma criança é reconhecida
 * pelo vínculo de prontuário ou, sem vínculo, pelo nome + telefone do
 * responsável. Não presume intervalo de retorno: a tela filtra por tempo
 * desde a última consulta, e quem decide se é hora de retorno é a clínica.
 */
export async function readReturnsDue(
  db: D1Database,
  env: OperationsEnv,
  providerUserId: string,
  clinicId: string,
  nowLocal: string,
): Promise<{ items: ReturnDueItem[]; truncated: boolean }> {
  const since = `${shiftDays(nowLocal.slice(0, 10), -400)}T00:00`;
  const { results } = await db
    .prepare(
      `SELECT a.id, a.patient_id, a.status, a.starts_at_local, a.patient_name_encrypted,
              a.guardian_name_encrypted, a.guardian_phone_encrypted, s.name AS service_name
         FROM appointments a
         LEFT JOIN booking_services s ON s.id = a.service_id
        WHERE a.provider_user_id = ? AND a.clinic_id = ?
          AND (
            (a.status = 'completed' AND a.starts_at_local >= ? AND a.starts_at_local <= ?)
            OR (a.status IN ('requested','confirmed','checked_in','in_care') AND a.starts_at_local > ?)
          )
        ORDER BY a.starts_at_local DESC
        LIMIT ${RETURNS_SCAN_LIMIT + 1}`,
    )
    .bind(providerUserId, clinicId, since, nowLocal, nowLocal)
    .all<{
      id: string; patient_id: string | null; status: string; starts_at_local: string;
      patient_name_encrypted: string | null; guardian_name_encrypted: string | null;
      guardian_phone_encrypted: string | null; service_name: string | null;
    }>();
  const rows = (results ?? []).slice(0, RETURNS_SCAN_LIMIT);
  // Uma consulta futura reconhece a criança pelo vínculo OU pelo nome +
  // telefone: marcar sem vínculo não pode deixar a criança "sem retorno".
  const scheduled = new Set<string>();
  const last = new Map<string, ReturnDueItem & { nameKey: string }>();
  for (const row of rows) {
    const patientName = await decryptText(env, row.patient_name_encrypted, "patient_name");
    const guardianPhone = await decryptText(env, row.guardian_phone_encrypted, "guardian_phone");
    const nameKey = normalizePersonKey(patientName, guardianPhone);
    const patientKey = row.patient_id ? `p:${row.patient_id}` : "";
    if (row.status !== "completed") {
      if (patientKey) scheduled.add(patientKey);
      if (nameKey) scheduled.add(`n:${nameKey}`);
      continue;
    }
    const key = patientKey || (nameKey ? `n:${nameKey}` : "");
    if (!key) continue; // sem vínculo, nome e telefone: não dá para reconhecer a criança
    const existing = last.get(key);
    if (existing) {
      existing.visits += 1;
      continue;
    }
    // Linhas em ordem decrescente: a primeira concluída é a mais recente.
    last.set(key, {
      key,
      nameKey,
      patientId: row.patient_id,
      patientName,
      guardianName: await decryptText(env, row.guardian_name_encrypted, "guardian_name"),
      guardianPhone,
      lastVisitAt: row.starts_at_local,
      lastServiceName: row.service_name,
      visits: 1,
    });
  }
  const items: ReturnDueItem[] = [...last.values()]
    .filter((item) => !scheduled.has(item.key) && !(item.nameKey && scheduled.has(`n:${item.nameKey}`)))
    .sort((a, b) => a.lastVisitAt.localeCompare(b.lastVisitAt))
    .map(({ nameKey: _nameKey, ...item }) => item);
  return { items, truncated: (results ?? []).length > RETURNS_SCAN_LIMIT };
}

function shiftDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function parseMetadata(value: string | null): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}
