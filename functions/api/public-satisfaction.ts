/**
 * public-satisfaction.ts — pesquisa curta pós-consulta (lacuna 21).
 *
 * Desligada por padrão: sem SATISFACTION_SURVEY_ENABLED === "true" responde
 * 404 sem tocar no banco. Credencial no cabeçalho `Authorization: Pesquisa
 * <token>` (o token vem do fragmento do link). Responde uma única vez; a
 * resposta é interna e nunca vira avaliação pública. Nenhum dado de paciente
 * ou responsável entra ou sai por aqui.
 */
import { encryptText, type OperationsEnv } from "./operations/_core";
import {
  findSatisfactionLink,
  parseSatisfactionAnswer,
  SATISFACTION_TOKEN_PATTERN,
  satisfactionSurveyEnabled,
  type SatisfactionEnv,
} from "./operations/_satisfaction";

type Env = SatisfactionEnv & OperationsEnv;

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: HEADERS });
const notFound = () => json({ error: "Link indisponível.", code: "NOT_FOUND" }, 404);
const gone = () => json({ error: "Este link não está mais válido.", code: "LINK_EXPIRED" }, 410);
const unavailable = () => json({ error: "Não foi possível consultar agora.", code: "UNAVAILABLE" }, 503);

function credential(request: Request): string | null {
  const match = /^Pesquisa ([A-Za-z0-9_-]{43})$/.exec((request.headers.get("Authorization") ?? "").trim());
  return match && SATISFACTION_TOKEN_PATTERN.test(match[1]) ? match[1] : null;
}

async function load(context: Parameters<PagesFunction<Env>>[0]) {
  if (!satisfactionSurveyEnabled(context.env)) return notFound();
  const db = context.env.DB;
  if (!db) return unavailable();
  const token = credential(context.request);
  if (!token) return gone();
  const row = await findSatisfactionLink(db, token);
  if (!row || row.expires_at <= new Date().toISOString()) return gone();
  return { db, row };
}

const clinicOf = (row: { clinic_name: string | null; professional_name: string | null }) =>
  row.clinic_name?.trim() || row.professional_name?.trim() || null;

export const onRequestGet: PagesFunction<Env> = async (context) => {
  try {
    const loaded = await load(context);
    if (loaded instanceof Response) return loaded;
    return json({ state: loaded.row.answered_at ? "answered" : "open", clinic: clinicOf(loaded.row) });
  } catch {
    return unavailable();
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const loaded = await load(context);
    if (loaded instanceof Response) return loaded;
    const { db, row } = loaded;
    if (row.answered_at) return json({ state: "answered", clinic: clinicOf(row) }, 409);
    let body: unknown;
    try {
      body = await context.request.json();
    } catch {
      return json({ error: "Resposta inválida.", code: "VALIDATION_ERROR" }, 400);
    }
    const answer = parseSatisfactionAnswer(body);
    if (!answer) return json({ error: "Resposta inválida.", code: "VALIDATION_ERROR" }, 400);
    const now = new Date().toISOString();
    const saved = await db
      .prepare(
        `UPDATE appointment_satisfaction_surveys
            SET answered_at = ?, reception_rating = ?, clarity_rating = ?, recommend_score = ?, comment_encrypted = ?
          WHERE id = ? AND clinic_id = ? AND provider_user_id = ? AND answered_at IS NULL AND expires_at > ?`,
      )
      .bind(
        now, answer.receptionRating, answer.clarityRating, answer.recommendScore,
        answer.comment ? await encryptText(context.env, answer.comment, "comment") : null,
        row.id, row.clinic_id, row.provider_user_id, now,
      )
      .run();
    if ((saved.meta?.changes ?? 0) !== 1) return json({ state: "answered", clinic: clinicOf(row) }, 409);
    return json({ state: "answered", clinic: clinicOf(row) }, 201);
  } catch {
    return unavailable();
  }
};
