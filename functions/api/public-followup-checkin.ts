import { checkinDue, nextDueAt, validateCheckinAnswers, type CheckinFrequency } from "../../shared/followup-checkin";
import { encryptClinicalJson } from "./tenant/_crypto";
import { tenantError, tenantJson } from "./tenant/_core";
import { body, equal } from "./followup/_shared";
import { configuration, gone, invalid, parseCredential, proof, unavailable, type CheckinEnv } from "./followup-checkin/_shared";

type Context = Parameters<PagesFunction<CheckinEnv>>[0];
type Program = {
  id: string; clinic_id: string; patient_id: string; frequency: CheckinFrequency;
  seizure_diary: number; access_proof: string; status: string; next_due_at: string;
};

async function checked(ctx: Context) {
  const config = configuration(ctx.env);
  if (config) return config;
  const db = ctx.env.DB, input = parseCredential(ctx.request);
  if (!db) return unavailable();
  if (!input) return gone();
  const row = await db.prepare(`SELECT a.id,a.clinic_id,a.patient_id,a.frequency,a.seizure_diary,a.access_proof,a.status,a.next_due_at
    FROM live_followup_programs a
    JOIN clinics c ON c.id=a.clinic_id AND c.status='active'
    JOIN live_patients p ON p.id=a.patient_id AND p.clinic_id=a.clinic_id AND p.status='active'
    WHERE a.id=? AND a.status='active'`)
    .bind(input.id).first<Program>();
  if (!row || !equal(row.access_proof, await proof(ctx.env, row.clinic_id, row.id, input.secret, input.code))) return gone();
  return { db, row };
}

export const onRequestGet: PagesFunction<CheckinEnv> = async (ctx) => {
  try {
    const result = await checked(ctx);
    if (result instanceof Response) return result;
    const { db, row } = result;
    const last = await db.prepare("SELECT submitted_at FROM live_followup_checkins WHERE program_id=? ORDER BY submitted_at DESC LIMIT 1")
      .bind(row.id).first<{ submitted_at: string }>();
    const now = new Date().toISOString();
    return tenantJson({
      frequency: row.frequency,
      seizureDiary: row.seizure_diary === 1,
      nextDueAt: row.next_due_at,
      due: checkinDue(now, row.next_due_at),
      lastSubmittedAt: last?.submitted_at ?? null,
    });
  } catch { return unavailable(); }
};

export const onRequestPost: PagesFunction<CheckinEnv> = async (ctx) => {
  try {
    const result = await checked(ctx);
    if (result instanceof Response) return result;
    const { db, row } = result, b = await body(ctx.request);
    if (!b || b.consent !== true) return invalid();
    const answers = validateCheckinAnswers(b.answers, { seizureDiary: row.seizure_diary === 1 });
    if (!answers) return invalid();
    const now = new Date().toISOString();
    if (!checkinDue(now, row.next_due_at)) {
      return tenantError("O próximo check-in ainda não venceu. Volte na data combinada.", "CHECKIN_NOT_DUE", 409);
    }
    const periodKey = row.next_due_at;
    const id = crypto.randomUUID();
    const enc = await encryptClinicalJson(ctx.env, row.clinic_id, `followup-checkin:${row.id}:${id}`, answers);
    const advance = nextDueAt(periodKey, row.frequency);
    const results = await db.batch([
      db.prepare(`INSERT INTO live_followup_checkins (id,program_id,clinic_id,patient_id,period_key,answers_encrypted,submitted_at)
        SELECT ?,id,clinic_id,patient_id,?,?,? FROM live_followup_programs
        WHERE id=? AND clinic_id=? AND status='active' AND next_due_at=?`)
        .bind(id, periodKey, enc, now, row.id, row.clinic_id, periodKey),
      db.prepare(`UPDATE live_followup_programs SET next_due_at=?
        WHERE id=? AND clinic_id=? AND status='active' AND next_due_at=?`)
        .bind(advance, row.id, row.clinic_id, periodKey),
    ]);
    if (results[0]?.meta.changes !== 1 || results[1]?.meta.changes !== 1) {
      return tenantError("Este período já foi respondido. Obrigado!", "CHECKIN_ALREADY_SUBMITTED", 409);
    }
    // Leitura de confirmação: o envio precisa estar visível na linha do tempo.
    const saved = await db.prepare("SELECT submitted_at FROM live_followup_checkins WHERE id=? AND program_id=?")
      .bind(id, row.id).first<{ submitted_at: string }>();
    if (!saved) return unavailable();
    return tenantJson({ submitted: true, nextDueAt: advance }, 201);
  } catch { return unavailable(); }
};
