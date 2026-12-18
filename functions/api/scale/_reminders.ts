/**
 * _reminders.ts — lembrete por e-mail de questionário remoto ainda sem
 * resposta (lacuna 7 da matriz de 16/12/2026).
 *
 * Desligado por padrão: só age com SCALE_INVITE_REMINDER_ENABLED === "true".
 * Com a flag desligada nada aqui é chamado e o convite remoto funciona
 * exatamente como antes (link copiado pela equipe, sem e-mail).
 *
 * Regras:
 *   - no máximo UM lembrete por convite, só respondente "família", e só se a
 *     equipe digitou o e-mail ao criar o convite (guardado cifrado por clínica);
 *   - o e-mail não leva link, nome da criança, nome da escala nem resultado
 *     (família nunca recebe resultado automático): só avisa que há um
 *     questionário pendente e até quando vale o link já recebido;
 *   - vence na metade da validade do convite; convite respondido, revogado ou
 *     vencido nunca gera envio;
 *   - sem reenvio: a linha é reservada ANTES da chamada ao provedor; resultado
 *     incerto vira 'uncertain' e não se repete.
 *
 * Gatilho: o Cloudflare Pages não tem agendador. Os lembretes vencidos da
 * clínica saem quando alguém da equipe abre a lista de questionários remotos
 * ou a agenda (até REMINDER_SWEEP_LIMIT por vez).
 */
import { mailTransportConfigured, sendTransactionalEmailWithOutcome, type MailTransportEnv } from "../auth/_mailTransport";
import type { TenantEnv } from "../tenant/_core";
import { decryptClinicalJson, encryptClinicalJson } from "../tenant/_crypto";

export interface ScaleReminderEnv extends TenantEnv, MailTransportEnv {
  SCALE_INVITE_REMINDER_ENABLED?: string;
}

export const REMINDER_SWEEP_LIMIT = 5;
export const REMINDER_EMAIL_MAX = 254;

export function scaleReminderEnabled(env: ScaleReminderEnv): boolean {
  return env.SCALE_INVITE_REMINDER_ENABLED === "true";
}

export function validReminderEmail(value: unknown): value is string {
  return typeof value === "string"
    && value.trim().length <= REMINDER_EMAIL_MAX
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Vence na metade da validade: dá tempo de a família responder com o mesmo link. */
export function reminderDueAt(createdAt: Date, expiresAt: Date): string {
  return new Date(createdAt.getTime() + (expiresAt.getTime() - createdAt.getTime()) / 2).toISOString();
}

export async function prepareScaleReminder(
  db: D1Database,
  env: ScaleReminderEnv,
  input: { invitationId: string; clinicId: string; email: string; createdAt: Date; expiresAt: Date },
): Promise<D1PreparedStatement> {
  const encrypted = await encryptClinicalJson(
    env,
    input.clinicId,
    `scale-reminder-email:${input.invitationId}`,
    input.email.trim(),
  );
  return db
    .prepare(
      `INSERT INTO live_scale_invitation_reminders
         (invitation_id, clinic_id, email_encrypted, due_at, status, created_at)
       VALUES (?, ?, ?, ?, 'scheduled', ?)`,
    )
    .bind(
      input.invitationId,
      input.clinicId,
      encrypted,
      reminderDueAt(input.createdAt, input.expiresAt),
      input.createdAt.toISOString(),
    );
}

export interface ReminderView {
  status: "scheduled" | "sending" | "sent" | "failed" | "uncertain" | "cancelled";
  dueAt: string;
  sentAt: string | null;
}

export async function remindersFor(
  db: D1Database,
  clinicId: string,
  invitationIds: string[],
): Promise<Map<string, ReminderView>> {
  const out = new Map<string, ReminderView>();
  const ids = invitationIds.slice(0, 100);
  if (ids.length === 0) return out;
  const { results } = await db
    .prepare(
      `SELECT invitation_id, status, due_at, sent_at FROM live_scale_invitation_reminders
        WHERE clinic_id = ? AND invitation_id IN (${ids.map(() => "?").join(",")})`,
    )
    .bind(clinicId, ...ids)
    .all<{ invitation_id: string; status: ReminderView["status"]; due_at: string; sent_at: string | null }>();
  for (const row of results ?? []) {
    out.set(row.invitation_id, { status: row.status, dueAt: row.due_at, sentAt: row.sent_at });
  }
  return out;
}

export function formatReminderDeadline(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(new Date(iso)).replace(", ", " às ");
  } catch {
    return new Date(iso).toISOString().slice(0, 16).replace("T", " ");
  }
}

/** Texto mínimo (LGPD): sem link, sem nome da criança, sem nome da escala, sem resultado. */
export function reminderEmail(clinicName: string | null, deadline: string): { subject: string; text: string } {
  const clinic = clinicName?.trim() || "a clínica";
  return {
    subject: `Lembrete: questionário pendente — ${clinicName?.trim() || "sua clínica"}`,
    text:
      `Olá. Há um questionário enviado por ${clinic} que ainda não foi respondido.\n\n` +
      `O link que você recebeu vale até ${deadline}. Se não encontrar o link, peça um novo à recepção.\n\n` +
      `Este e-mail não contém resultados nem informações clínicas.\n\n` +
      `—\nMensagem automática enviada pela NeuroPed em nome de ${clinic}. Em caso de dúvida, fale diretamente com a clínica.`,
  };
}

interface DueRow {
  invitation_id: string;
  clinic_id: string;
  email_encrypted: string;
  expires_at: string;
  clinic_name: string | null;
  clinic_timezone: string | null;
}

export type SweepOutcome = { sent: number; failed: number; uncertain: number; cancelled: number };

/**
 * Envia os lembretes vencidos de UMA clínica. Nunca lança. Cada linha é
 * reservada ('scheduled' → 'sending') antes de qualquer chamada externa, então
 * duas abas ou dois pedidos simultâneos nunca enviam duas vezes.
 */
export async function sweepDueScaleReminders(
  db: D1Database,
  env: ScaleReminderEnv,
  clinicId: string,
  now = new Date(),
): Promise<SweepOutcome> {
  const outcome: SweepOutcome = { sent: 0, failed: 0, uncertain: 0, cancelled: 0 };
  if (!scaleReminderEnabled(env)) return outcome;
  const nowIso = now.toISOString();
  try {
    // Convite que deixou de estar pendente (respondido, revogado ou vencido) nunca envia.
    const cancelled = await db
      .prepare(
        `UPDATE live_scale_invitation_reminders SET status = 'cancelled', last_error = 'invitation_closed'
          WHERE clinic_id = ? AND status = 'scheduled'
            AND NOT EXISTS (
              SELECT 1 FROM live_scale_invitations i
               WHERE i.id = live_scale_invitation_reminders.invitation_id
                 AND i.clinic_id = live_scale_invitation_reminders.clinic_id
                 AND i.status = 'pending' AND i.expires_at > ?
            )`,
      )
      .bind(clinicId, nowIso)
      .run();
    outcome.cancelled = Number(cancelled.meta?.changes ?? 0);
    // Sem transporte de e-mail configurado nada é reservado: o lembrete fica
    // 'scheduled' (sem tentativa gasta) e é cancelado quando o convite fecha.
    if (!mailTransportConfigured(env)) return outcome;

    const { results } = await db
      .prepare(
        `SELECT r.invitation_id, r.clinic_id, r.email_encrypted, i.expires_at,
                c.name AS clinic_name, c.timezone AS clinic_timezone
           FROM live_scale_invitation_reminders r
           JOIN live_scale_invitations i ON i.id = r.invitation_id AND i.clinic_id = r.clinic_id
           JOIN clinics c ON c.id = r.clinic_id AND c.status = 'active'
          WHERE r.clinic_id = ? AND r.status = 'scheduled' AND r.due_at <= ?
            AND i.status = 'pending' AND i.respondent_kind = 'family' AND i.expires_at > ?
          ORDER BY r.due_at ASC
          LIMIT ${REMINDER_SWEEP_LIMIT}`,
      )
      .bind(clinicId, nowIso, nowIso)
      .all<DueRow>();

    for (const row of results ?? []) {
      const claim = await db
        .prepare(
          `UPDATE live_scale_invitation_reminders SET status = 'sending', attempted_at = ?
            WHERE invitation_id = ? AND clinic_id = ? AND status = 'scheduled'`,
        )
        .bind(nowIso, row.invitation_id, row.clinic_id)
        .run();
      if (Number(claim.meta?.changes ?? 0) !== 1) continue;

      let result: "sent" | "failed" | "uncertain" = "uncertain";
      let error: string | null = null;
      try {
        const email = await decryptClinicalJson<string>(
          env, row.clinic_id, `scale-reminder-email:${row.invitation_id}`, row.email_encrypted,
        );
        if (!validReminderEmail(email)) {
          result = "failed";
          error = "invalid_email";
        } else {
          const message = reminderEmail(
            row.clinic_name,
            formatReminderDeadline(row.expires_at, row.clinic_timezone || "America/Sao_Paulo"),
          );
          const sent = await sendTransactionalEmailWithOutcome(env, { to: email.trim(), subject: message.subject, text: message.text });
          result = sent === "accepted" ? "sent" : sent === "rejected" ? "failed" : "uncertain";
          error = result === "sent" ? null : result === "failed" ? "provider_rejected" : "provider_outcome_unknown";
        }
      } catch (failure) {
        console.error("[scale.reminder]", failure instanceof Error ? failure.name : "unknown");
        result = "uncertain";
        error = "provider_outcome_unknown";
      }
      await db
        .prepare(
          `UPDATE live_scale_invitation_reminders SET status = ?, sent_at = ?, last_error = ?
            WHERE invitation_id = ? AND clinic_id = ? AND status = 'sending'`,
        )
        .bind(result, result === "sent" ? new Date().toISOString() : null, error, row.invitation_id, row.clinic_id)
        .run();
      outcome[result] += 1;
    }
  } catch (failure) {
    // Ex.: migração 0050 ainda não aplicada. A lista de convites segue normal.
    console.error("[scale.reminder.sweep]", failure instanceof Error ? failure.name : "unknown");
  }
  return outcome;
}
