/**
 * _attendance.ts — confirmação de presença pela família a partir do lembrete.
 *
 * Desligado por padrão: só age com ATTENDANCE_CONFIRMATION_ENABLED === "true"
 * no ambiente do servidor. Com a flag desligada nada aqui é chamado, o texto
 * do lembrete é idêntico ao de antes e o painel da recepção não muda.
 *
 * Regras do titular preservadas:
 *   - a família só registra "confirmo que vou"; remarcar e cancelar seguem
 *     exclusivamente com a recepção (nenhuma ação além de confirmar existe);
 *   - só consulta já CONFIRMADA pela clínica recebe o link; pedido ainda não
 *     confirmado não é anunciado como confirmado;
 *   - o token vive só no link do lembrete (cifrado na caixa de saída) e como
 *     hash aqui; vale para aquele horário e até o início da consulta;
 *   - nenhum dado de paciente ou responsável é gravado ou devolvido.
 */
import { publicAppBaseUrl, type MailTransportEnv } from "../auth/_mailTransport";
import { nowInProviderTimezone, randomAccessToken, sha256 } from "./_core";

export interface AttendanceEnv extends MailTransportEnv {
  ATTENDANCE_CONFIRMATION_ENABLED?: string;
}

export function attendanceConfirmationEnabled(env: AttendanceEnv): boolean {
  return env.ATTENDANCE_CONFIRMATION_ENABLED === "true";
}

export const ATTENDANCE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Base pública do link: a configurada para e-mails ou a origem HTTPS da própria recepção. */
export function attendanceBaseUrl(env: AttendanceEnv, requestUrl: string): string | null {
  const configured = publicAppBaseUrl(env);
  if (configured) return configured;
  try {
    const url = new URL(requestUrl);
    return url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

export function attendanceUrl(base: string, token: string): string {
  return `${base}/presenca.html#${token}`;
}

/**
 * Prepara o token e o INSERT da confirmação para entrar no MESMO batch do
 * lembrete: o INSERT só grava se a linha da caixa de saída existir (o lembrete
 * pode ter sido barrado pela trava de duplicidade). Assim nunca há link sem
 * lembrete nem lembrete com link morto.
 */
export function newAttendanceToken(): string {
  return randomAccessToken();
}

export async function prepareAttendanceConfirmation(
  db: D1Database,
  token: string,
  input: { appointmentId: string; providerUserId: string; clinicId: string; notificationId: string; startsAtLocal: string },
): Promise<D1PreparedStatement> {
  const now = new Date().toISOString();
  return db
    .prepare(
      `INSERT INTO appointment_attendance_confirmations
         (id, appointment_id, provider_user_id, clinic_id, notification_id, token_hash, starts_at_local, created_at)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?
        WHERE EXISTS (
          SELECT 1 FROM notification_outbox
           WHERE id = ? AND appointment_id = ? AND provider_user_id = ? AND clinic_id = ?
        )`,
    )
    .bind(
      `att-${crypto.randomUUID()}`,
      input.appointmentId,
      input.providerUserId,
      input.clinicId,
      input.notificationId,
      await sha256(token),
      input.startsAtLocal,
      now,
      input.notificationId,
      input.appointmentId,
      input.providerUserId,
      input.clinicId,
    );
}

/** Última confirmação registrada por consulta (só as listadas; tenant no predicado). */
export async function attendanceConfirmationsFor(
  db: D1Database,
  providerUserId: string,
  clinicId: string,
  appointments: Array<{ id: string; startsAtLocal: string }>,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const ids = appointments.map((item) => item.id).slice(0, 250);
  if (ids.length === 0) return out;
  const placeholders = ids.map(() => "?").join(",");
  const { results } = await db
    .prepare(
      `SELECT appointment_id, starts_at_local, MAX(confirmed_at) AS confirmed_at
         FROM appointment_attendance_confirmations
        WHERE provider_user_id = ? AND clinic_id = ? AND confirmed_at IS NOT NULL
          AND appointment_id IN (${placeholders})
        GROUP BY appointment_id, starts_at_local`,
    )
    .bind(providerUserId, clinicId, ...ids)
    .all<{ appointment_id: string; starts_at_local: string; confirmed_at: string }>();
  const startsById = new Map(appointments.map((item) => [item.id, item.startsAtLocal]));
  for (const row of results ?? []) {
    // Confirmação de um horário anterior (antes de remarcar) não vale para o novo.
    if (startsById.get(row.appointment_id) === row.starts_at_local) out.set(row.appointment_id, row.confirmed_at);
  }
  return out;
}

export type AttendanceLinkState = "pending" | "confirmed" | "expired";

export interface AttendanceLinkRow {
  id: string;
  clinic_id: string;
  provider_user_id: string;
  starts_at_local: string;
  confirmed_at: string | null;
  appointment_status: string;
  appointment_starts_at_local: string;
  timezone: string;
  clinic_name: string | null;
  professional_name: string | null;
}

export async function findAttendanceLink(db: D1Database, token: string): Promise<AttendanceLinkRow | null> {
  if (!ATTENDANCE_TOKEN_PATTERN.test(token)) return null;
  return await db
    .prepare(
      `SELECT c.id, c.clinic_id, c.provider_user_id, c.starts_at_local, c.confirmed_at,
              a.status AS appointment_status, a.starts_at_local AS appointment_starts_at_local, a.timezone,
              cl.name AS clinic_name, p.display_name AS professional_name
         FROM appointment_attendance_confirmations c
         JOIN appointments a ON a.id = c.appointment_id
          AND a.provider_user_id = c.provider_user_id AND a.clinic_id = c.clinic_id
         JOIN clinics cl ON cl.id = c.clinic_id AND cl.status = 'active'
         LEFT JOIN booking_provider_profiles p ON p.user_id = c.provider_user_id
        WHERE c.token_hash = ?
        LIMIT 1`,
    )
    .bind(await sha256(token))
    .first<AttendanceLinkRow>();
}

/** Estado do link: vale só para aquele horário, com a consulta ainda confirmada e futura. */
export function attendanceLinkState(row: AttendanceLinkRow): AttendanceLinkState {
  if (row.appointment_starts_at_local !== row.starts_at_local) return "expired";
  if (row.confirmed_at && ["confirmed", "checked_in", "in_care", "completed"].includes(row.appointment_status)) {
    return "confirmed";
  }
  if (row.appointment_status !== "confirmed") return "expired";
  if (nowInProviderTimezone(row.timezone) >= row.starts_at_local) return "expired";
  return "pending";
}
