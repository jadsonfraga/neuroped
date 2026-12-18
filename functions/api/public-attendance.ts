/**
 * public-attendance.ts — página pública "Confirmo que vou" (lacuna 8).
 *
 * Desligada por padrão: sem ATTENDANCE_CONFIRMATION_ENABLED === "true" responde
 * 404 sem tocar no banco. Credencial no cabeçalho `Authorization: Presenca
 * <token>` (o token vem do fragmento do link, nunca da URL do pedido).
 *
 * Só existe uma ação: registrar que a família vai comparecer. Não há remarcar,
 * cancelar nem qualquer dado do paciente ou do responsável na resposta; para
 * mudar algo a página manda falar com a recepção.
 */
import {
  ATTENDANCE_TOKEN_PATTERN,
  attendanceConfirmationEnabled,
  attendanceLinkState,
  findAttendanceLink,
  type AttendanceEnv,
} from "./operations/_attendance";
import { formatPatientDateTime } from "./operations/_notificationDelivery";

interface Env extends AttendanceEnv {
  DB?: D1Database;
}

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}
const notFound = () => json({ error: "Link indisponível.", code: "NOT_FOUND" }, 404);
const gone = () => json({ error: "Este link não está mais válido. Fale com a recepção.", code: "LINK_EXPIRED" }, 410);
const unavailable = () => json({ error: "Não foi possível consultar agora.", code: "UNAVAILABLE" }, 503);

function credential(request: Request): string | null {
  const header = request.headers.get("Authorization") ?? "";
  const match = /^Presenca ([A-Za-z0-9_-]{43})$/.exec(header.trim());
  return match && ATTENDANCE_TOKEN_PATTERN.test(match[1]) ? match[1] : null;
}

async function load(context: Parameters<PagesFunction<Env>>[0]) {
  if (!attendanceConfirmationEnabled(context.env)) return notFound();
  const db = context.env.DB;
  if (!db) return unavailable();
  const token = credential(context.request);
  if (!token) return gone();
  const row = await findAttendanceLink(db, token);
  if (!row) return gone();
  return { db, row };
}

function view(row: NonNullable<Awaited<ReturnType<typeof findAttendanceLink>>>) {
  return {
    state: attendanceLinkState(row),
    when: formatPatientDateTime(row.starts_at_local, row.timezone),
    clinic: row.clinic_name?.trim() || row.professional_name?.trim() || null,
  };
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const loaded = await load(context);
    if (loaded instanceof Response) return loaded;
    const data = view(loaded.row);
    return data.state === "expired" ? gone() : json(data);
  } catch {
    return unavailable();
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const loaded = await load(context);
    if (loaded instanceof Response) return loaded;
    const { db, row } = loaded;
    const state = attendanceLinkState(row);
    if (state === "confirmed") return json(view(row));
    if (state !== "pending") return gone();
    const now = new Date().toISOString();
    // Repete a checagem no próprio UPDATE: consulta ainda confirmada, mesmo
    // horário, clínica ativa e ainda sem confirmação (idempotente).
    const saved = await db
      .prepare(
        `UPDATE appointment_attendance_confirmations SET confirmed_at = ?
          WHERE id = ? AND clinic_id = ? AND provider_user_id = ? AND confirmed_at IS NULL
            AND EXISTS (
              SELECT 1 FROM appointments a JOIN clinics cl ON cl.id = a.clinic_id AND cl.status = 'active'
               WHERE a.id = appointment_attendance_confirmations.appointment_id
                 AND a.clinic_id = appointment_attendance_confirmations.clinic_id
                 AND a.provider_user_id = appointment_attendance_confirmations.provider_user_id
                 AND a.status = 'confirmed'
                 AND a.starts_at_local = appointment_attendance_confirmations.starts_at_local
            )`,
      )
      .bind(now, row.id, row.clinic_id, row.provider_user_id)
      .run();
    if ((saved.meta?.changes ?? 0) !== 1) return gone();
    return json({ ...view({ ...row, confirmed_at: now }), state: "confirmed" });
  } catch {
    return unavailable();
  }
};
