/**
 * _satisfaction.ts — pesquisa curta de satisfação pós-consulta (lacuna 21).
 *
 * Desligada por padrão: só age com SATISFACTION_SURVEY_ENABLED === "true".
 * Com a flag desligada nada aqui é chamado e a mensagem de conclusão da
 * consulta fica exatamente como antes.
 *
 * Regras:
 *   - o link nasce junto com a mensagem de conclusão (mesmo batch) e vale 14
 *     dias; responde uma única vez;
 *   - três perguntas fechadas e um comentário opcional; nenhuma pergunta sobre
 *     a criança, o diagnóstico ou o tratamento;
 *   - respostas são internas: nunca viram avaliação pública nem depoimento
 *     (a tabela é separada de appointment_reviews);
 *   - o resumo só aparece para quem configura a agenda (o profissional).
 */
import { publicAppBaseUrl, type MailTransportEnv } from "../auth/_mailTransport";
import { decryptText, randomAccessToken, sha256, type OperationsEnv } from "./_core";

export interface SatisfactionEnv extends MailTransportEnv {
  SATISFACTION_SURVEY_ENABLED?: string;
}

export const SATISFACTION_TTL_DAYS = 14;
export const SATISFACTION_COMMENT_MAX = 600;
export const SATISFACTION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function satisfactionSurveyEnabled(env: SatisfactionEnv): boolean {
  return env.SATISFACTION_SURVEY_ENABLED === "true";
}

export function satisfactionBaseUrl(env: SatisfactionEnv, requestUrl: string): string | null {
  const configured = publicAppBaseUrl(env);
  if (configured) return configured;
  try {
    const url = new URL(requestUrl);
    return url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

export function satisfactionUrl(base: string, token: string): string {
  return `${base}/pesquisa.html#${token}`;
}

export function newSatisfactionToken(): string {
  return randomAccessToken();
}

/** INSERT no mesmo batch da conclusão: só grava se a mensagem de conclusão existir. */
export async function prepareSatisfactionSurvey(
  db: D1Database,
  token: string,
  input: { appointmentId: string; providerUserId: string; clinicId: string; notificationId: string },
): Promise<D1PreparedStatement> {
  const now = new Date();
  return db
    .prepare(
      `INSERT INTO appointment_satisfaction_surveys
         (id, appointment_id, provider_user_id, clinic_id, notification_id, token_hash, created_at, expires_at)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?
        WHERE EXISTS (
          SELECT 1 FROM notification_outbox
           WHERE id = ? AND appointment_id = ? AND provider_user_id = ? AND clinic_id = ?
        )`,
    )
    .bind(
      `sat-${crypto.randomUUID()}`,
      input.appointmentId,
      input.providerUserId,
      input.clinicId,
      input.notificationId,
      await sha256(token),
      now.toISOString(),
      new Date(now.getTime() + SATISFACTION_TTL_DAYS * 86_400_000).toISOString(),
      input.notificationId,
      input.appointmentId,
      input.providerUserId,
      input.clinicId,
    );
}

export interface SatisfactionSummary {
  sent: number;
  answered: number;
  receptionAverage: number | null;
  clarityAverage: number | null;
  /** Distribuição bruta de 0 a 10 da pergunta de indicação, sem índice calculado. */
  recommendCounts: number[];
  recentComments: Array<{ answeredAt: string; comment: string }>;
}

const round1 = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);

export async function satisfactionSummary(
  db: D1Database,
  env: OperationsEnv,
  providerUserId: string,
  clinicId: string,
): Promise<SatisfactionSummary> {
  const totals = await db
    .prepare(
      `SELECT COUNT(*) AS sent,
              COALESCE(SUM(CASE WHEN answered_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS answered,
              AVG(reception_rating) AS reception_avg, AVG(clarity_rating) AS clarity_avg
         FROM appointment_satisfaction_surveys
        WHERE provider_user_id = ? AND clinic_id = ?`,
    )
    .bind(providerUserId, clinicId)
    .first<{ sent: number; answered: number; reception_avg: number | null; clarity_avg: number | null }>();
  const { results: scores } = await db
    .prepare(
      `SELECT recommend_score AS score, COUNT(*) AS n FROM appointment_satisfaction_surveys
        WHERE provider_user_id = ? AND clinic_id = ? AND recommend_score IS NOT NULL
        GROUP BY recommend_score`,
    )
    .bind(providerUserId, clinicId)
    .all<{ score: number; n: number }>();
  const recommendCounts = Array.from({ length: 11 }, () => 0);
  for (const row of scores ?? []) if (row.score >= 0 && row.score <= 10) recommendCounts[row.score] = Number(row.n);
  const { results: comments } = await db
    .prepare(
      `SELECT answered_at, comment_encrypted FROM appointment_satisfaction_surveys
        WHERE provider_user_id = ? AND clinic_id = ? AND comment_encrypted IS NOT NULL
        ORDER BY answered_at DESC LIMIT 10`,
    )
    .bind(providerUserId, clinicId)
    .all<{ answered_at: string; comment_encrypted: string }>();
  const recentComments: SatisfactionSummary["recentComments"] = [];
  for (const row of comments ?? []) {
    const comment = await decryptText(env, row.comment_encrypted, "comment");
    if (comment) recentComments.push({ answeredAt: row.answered_at, comment });
  }
  return {
    sent: Number(totals?.sent ?? 0),
    answered: Number(totals?.answered ?? 0),
    receptionAverage: round1(totals?.reception_avg ?? null),
    clarityAverage: round1(totals?.clarity_avg ?? null),
    recommendCounts,
    recentComments,
  };
}

export interface SatisfactionLinkRow {
  id: string;
  clinic_id: string;
  provider_user_id: string;
  expires_at: string;
  answered_at: string | null;
  clinic_name: string | null;
  professional_name: string | null;
}

export async function findSatisfactionLink(db: D1Database, token: string): Promise<SatisfactionLinkRow | null> {
  if (!SATISFACTION_TOKEN_PATTERN.test(token)) return null;
  return await db
    .prepare(
      `SELECT s.id, s.clinic_id, s.provider_user_id, s.expires_at, s.answered_at,
              cl.name AS clinic_name, p.display_name AS professional_name
         FROM appointment_satisfaction_surveys s
         JOIN appointments a ON a.id = s.appointment_id AND a.clinic_id = s.clinic_id
          AND a.provider_user_id = s.provider_user_id AND a.status = 'completed'
         JOIN clinics cl ON cl.id = s.clinic_id AND cl.status = 'active'
         LEFT JOIN booking_provider_profiles p ON p.user_id = s.provider_user_id
        WHERE s.token_hash = ?
        LIMIT 1`,
    )
    .bind(await sha256(token))
    .first<SatisfactionLinkRow>();
}

export interface SatisfactionAnswer {
  receptionRating: number;
  clarityRating: number;
  recommendScore: number;
  comment: string | null;
}

export function parseSatisfactionAnswer(body: unknown): SatisfactionAnswer | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const value = body as Record<string, unknown>;
  const inRange = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
  if (!inRange(value.receptionRating, 1, 5) || !inRange(value.clarityRating, 1, 5) || !inRange(value.recommendScore, 0, 10)) return null;
  let comment: string | null = null;
  if (value.comment !== undefined && value.comment !== null && value.comment !== "") {
    if (typeof value.comment !== "string" || value.comment.trim().length > SATISFACTION_COMMENT_MAX) return null;
    comment = value.comment.trim() || null;
  }
  return { receptionRating: value.receptionRating, clarityRating: value.clarityRating, recommendScore: value.recommendScore, comment };
}
