import { checkinHighlights, CHECKIN_FREQUENCIES, type CheckinAnswers, type CheckinFrequency } from "../../../shared/followup-checkin";
import { getContextUser } from "../auth/_authorization";
import { requireBillingEntitlement } from "../billing/_guard";
import { decryptClinicalJson } from "../tenant/_crypto";
import { getClinicMembership, membershipCanWriteClinical, prepareSaasAudit, tenantError, tenantJson } from "../tenant/_core";
import { body, isId } from "../followup/_shared";
import { absent, configuration, credentials, denied, invalid, proof, unavailable, type CheckinEnv } from "../followup-checkin/_shared";

type Context = Parameters<PagesFunction<CheckinEnv>>[0];
type ProgramRow = {
  id: string; frequency: CheckinFrequency; seizure_diary: number; status: string;
  created_at: string; next_due_at: string;
};
type CheckinRow = {
  id: string; program_id: string; answers_encrypted: string; submitted_at: string; reviewed_at: string | null;
};

async function scope(ctx: Context, clinicId: unknown, patientId: unknown) {
  if (!isId(clinicId) || !isId(patientId)) return invalid();
  const db = ctx.env.DB, user = getContextUser(ctx);
  if (!db) return unavailable();
  if (!user) return tenantError("Não autenticado.", "UNAUTHENTICATED", 401);
  const member = await getClinicMembership(db, clinicId, user);
  if (!member || !membershipCanWriteClinical(member)) return denied();
  const billing = await requireBillingEntitlement(db, user.id, clinicId, "clinical");
  if (billing) return billing;
  const config = configuration(ctx.env);
  if (config) return config;
  const patient = await db.prepare("SELECT 1 AS ok FROM live_patients WHERE clinic_id=? AND id=? AND status='active'").bind(clinicId, patientId).first();
  if (!patient) return absent();
  return { db, user, clinicId, patientId };
}

export const onRequestGet: PagesFunction<CheckinEnv> = async (ctx) => {
  const query = new URL(ctx.request.url).searchParams;
  try {
    const s = await scope(ctx, query.get("clinicId"), query.get("patientId"));
    if (s instanceof Response) return s;
    const programs = await s.db.prepare(`SELECT id,frequency,seizure_diary,status,created_at,next_due_at
      FROM live_followup_programs WHERE clinic_id=? AND patient_id=? AND physician_id=?
      ORDER BY created_at DESC,id DESC LIMIT 20`)
      .bind(s.clinicId, s.patientId, s.user.id).all<ProgramRow>();
    const programRows = programs.results ?? [];
    let checkins: unknown[] = [];
    if (programRows.length) {
      const rows = await s.db.prepare(`SELECT id,program_id,answers_encrypted,submitted_at,reviewed_at
        FROM live_followup_checkins WHERE clinic_id=? AND patient_id=? AND program_id IN (
          SELECT id FROM live_followup_programs WHERE clinic_id=? AND patient_id=? AND physician_id=?)
        ORDER BY submitted_at DESC,id DESC LIMIT 60`)
        .bind(s.clinicId, s.patientId, s.clinicId, s.patientId, s.user.id).all<CheckinRow>();
      checkins = await Promise.all((rows.results ?? []).map(async (row) => {
        const answers = await decryptClinicalJson<CheckinAnswers>(ctx.env, s.clinicId, `followup-checkin:${row.program_id}:${row.id}`, row.answers_encrypted);
        return {
          id: row.id, programId: row.program_id, submittedAt: row.submitted_at, reviewedAt: row.reviewed_at,
          answers, highlights: checkinHighlights(answers),
        };
      }));
    }
    return tenantJson({
      data: {
        programs: programRows.map((p) => ({
          id: p.id, frequency: p.frequency, seizureDiary: p.seizure_diary === 1, status: p.status,
          createdAt: p.created_at, nextDueAt: p.next_due_at,
        })),
        checkins,
      },
    });
  } catch { return unavailable(); }
};

export const onRequestPost: PagesFunction<CheckinEnv> = async (ctx) => {
  const b = await body(ctx.request);
  if (!b || b.authorized !== true || typeof b.frequency !== "string" ||
      !CHECKIN_FREQUENCIES.includes(b.frequency as CheckinFrequency) || typeof b.seizureDiary !== "boolean") return invalid();
  try {
    const s = await scope(ctx, b.clinicId, b.patientId);
    if (s instanceof Response) return s;
    const open = await s.db.prepare(`SELECT id FROM live_followup_programs
      WHERE clinic_id=? AND patient_id=? AND physician_id=? AND status IN ('active','paused')`)
      .bind(s.clinicId, s.patientId, s.user.id).first();
    if (open) return tenantError("Já existe um seguimento aberto para esta criança. Encerre ou revogue o atual antes de criar outro.", "CHECKIN_PROGRAM_EXISTS", 409);
    const id = crypto.randomUUID(), { token, secret, code } = credentials(id);
    const hash = await proof(ctx.env, s.clinicId, id, secret, code);
    const now = new Date().toISOString();
    const added = await s.db.batch([
      s.db.prepare(`INSERT INTO live_followup_programs
        (id,clinic_id,patient_id,physician_id,frequency,seizure_diary,access_proof,status,created_at,next_due_at)
        SELECT ?,clinic_id,id,?,?,?,?, 'active',?,? FROM live_patients WHERE id=? AND clinic_id=? AND status='active'`)
        .bind(id, s.user.id, b.frequency, b.seizureDiary ? 1 : 0, hash, now, now, s.patientId, s.clinicId),
      prepareSaasAudit(s.db, { clinicId: s.clinicId, actorUserId: s.user.id, action: "followup_checkin.create", targetType: "followup_program", targetId: id }, true),
    ]);
    if (added[0]?.meta.changes !== 1 || added[1]?.meta.changes !== 1) return unavailable();
    return tenantJson({
      data: { id, frequency: b.frequency, seizureDiary: b.seizureDiary, status: "active", nextDueAt: now },
      token, code,
    }, 201);
  } catch { return unavailable(); }
};

const PATCH_ACTIONS = ["set_frequency", "set_seizure_diary", "pause", "resume", "revoke", "renew", "review_checkin"] as const;

export const onRequestPatch: PagesFunction<CheckinEnv> = async (ctx) => {
  const b = await body(ctx.request);
  if (!b || !PATCH_ACTIONS.includes(b.action as never)) return invalid();
  if (b.action === "set_frequency" && !CHECKIN_FREQUENCIES.includes(b.frequency as CheckinFrequency)) return invalid();
  if (b.action === "set_seizure_diary" && typeof b.seizureDiary !== "boolean") return invalid();
  if (b.action !== "review_checkin" && !isId(b.id)) return invalid();
  if (b.action === "review_checkin" && !isId(b.checkinId)) return invalid();
  try {
    const s = await scope(ctx, b.clinicId, b.patientId);
    if (s instanceof Response) return s;
    const now = new Date().toISOString();
    let invite: { token: string; code: string } | null = null;
    let write;
    if (b.action === "review_checkin") {
      write = s.db.prepare(`UPDATE live_followup_checkins SET reviewed_by=?,reviewed_at=?
        WHERE id=? AND clinic_id=? AND patient_id=? AND reviewed_at IS NULL
        AND program_id IN (SELECT id FROM live_followup_programs WHERE clinic_id=? AND patient_id=? AND physician_id=?)`)
        .bind(s.user.id, now, b.checkinId, s.clinicId, s.patientId, s.clinicId, s.patientId, s.user.id);
    } else if (b.action === "set_frequency") {
      write = s.db.prepare(`UPDATE live_followup_programs SET frequency=? WHERE id=? AND clinic_id=? AND patient_id=? AND physician_id=? AND status IN ('active','paused')`)
        .bind(b.frequency, b.id, s.clinicId, s.patientId, s.user.id);
    } else if (b.action === "set_seizure_diary") {
      write = s.db.prepare(`UPDATE live_followup_programs SET seizure_diary=? WHERE id=? AND clinic_id=? AND patient_id=? AND physician_id=? AND status IN ('active','paused')`)
        .bind(b.seizureDiary ? 1 : 0, b.id, s.clinicId, s.patientId, s.user.id);
    } else if (b.action === "pause" || b.action === "resume" || b.action === "revoke") {
      const from = b.action === "pause" ? "active" : b.action === "resume" ? "paused" : "active','paused";
      const to = b.action === "pause" ? "paused" : b.action === "resume" ? "active" : "revoked";
      write = s.db.prepare(`UPDATE live_followup_programs SET status=? WHERE id=? AND clinic_id=? AND patient_id=? AND physician_id=? AND status IN ('${from}')`)
        .bind(to, b.id, s.clinicId, s.patientId, s.user.id);
    } else {
      const next = credentials(String(b.id));
      const hash = await proof(ctx.env, s.clinicId, String(b.id), next.secret, next.code);
      write = s.db.prepare(`UPDATE live_followup_programs SET access_proof=? WHERE id=? AND clinic_id=? AND patient_id=? AND physician_id=? AND status IN ('active','paused')`)
        .bind(hash, b.id, s.clinicId, s.patientId, s.user.id);
      invite = { token: next.token, code: next.code };
    }
    const results = await s.db.batch([write, prepareSaasAudit(s.db, {
      clinicId: s.clinicId, actorUserId: s.user.id, action: "followup_checkin." + String(b.action),
      targetType: "followup_program", targetId: String(b.action === "review_checkin" ? b.checkinId : b.id),
    }, true)]);
    if (results[0]?.meta.changes !== 1 || results[1]?.meta.changes !== 1) {
      return tenantError("O seguimento não foi alterado. Atualize e tente de novo.", "CHECKIN_CONFLICT", 409);
    }
    return tenantJson({ updated: true, ...invite });
  } catch { return unavailable(); }
};
