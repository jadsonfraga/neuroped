import {
  BRINCAMENTE_NOTICE,
  brincaAgeMonths,
  brincaActivityById,
  releasedBrincaActivities,
  validateBrincaSessionInput,
  type BrincaSessionInput,
} from "../../shared/brincamente";
import { FAMILY_ACCESS_MESSAGES } from "../../shared/family-access";
import {
  brincamenteConfiguration,
  brincamenteDenied,
  brincamenteInvalid,
  brincamenteUnavailable,
  type BrincamenteEnv,
} from "./brincamente/_shared";
import { resolveFamilySession, type ResolvedFamilySession } from "./family-access/_shared";
import { tenantError, tenantJson } from "./tenant/_core";
import {
  currentClinicalEncryptionVersion,
  decryptClinicalJson,
  encryptClinicalJson,
} from "./tenant/_crypto";

/**
 * BrincaMente — lado da família. Sem sessão de equipe: a sessão familiar é o
 * acesso, e clinic_id + patient_id vêm SEMPRE dela — o corpo da requisição
 * nunca escolhe a criança. A brincadeira só é listada/gravada se houver
 * liberação ativa da equipe para esta criança, e a faixa etária do catálogo
 * é revalidada no servidor (o filtro visual do componente não é autorização).
 */

async function requireFamilySession(context: {
  env: BrincamenteEnv;
  request: Request;
}): Promise<
  { ok: true; value: ResolvedFamilySession } | { ok: false; response: Response }
> {
  const db = context.env.DB;
  if (!db)
    return {
      ok: false,
      response: tenantError("Serviço indisponível.", "SAAS_DB_NOT_CONFIGURED", 503),
    };
  const configError = brincamenteConfiguration(context.env);
  if (configError) return { ok: false, response: configError };
  const resolved = await resolveFamilySession(db, context.env, context.request);
  if (!resolved.ok) {
    if (resolved.reason === "expired")
      return { ok: false, response: tenantError(FAMILY_ACCESS_MESSAGES.expired, "FAMILY_ACCESS_EXPIRED", 410) };
    if (resolved.reason === "revoked")
      return { ok: false, response: tenantError(FAMILY_ACCESS_MESSAGES.revoked, "FAMILY_ACCESS_REVOKED", 410) };
    if (resolved.reason === "clinic_unavailable")
      return { ok: false, response: tenantError("Este conteúdo não está mais disponível.", "CLINIC_UNAVAILABLE", 410) };
    return {
      ok: false,
      response: tenantError(
        "Sessão inválida. Entre novamente com o login e o código entregues pela clínica.",
        "FAMILY_SESSION_INVALID",
        401,
      ),
    };
  }
  return { ok: true, value: resolved.value };
}

async function loadAgeMonths(
  db: D1Database,
  env: BrincamenteEnv,
  clinicId: string,
  patientId: string,
): Promise<number | null> {
  const patient = await db
    .prepare(`SELECT profile_encrypted FROM live_patients WHERE id = ? AND clinic_id = ? LIMIT 1`)
    .bind(patientId, clinicId)
    .first<{ profile_encrypted: string }>()
    .catch(() => null);
  if (!patient) return null;
  const profile = await decryptClinicalJson<{ birthDate?: string | null }>(
    env,
    clinicId,
    `patient-profile:${patientId}`,
    patient.profile_encrypted,
  ).catch(() => null);
  if (!profile?.birthDate) return null;
  return brincaAgeMonths(profile.birthDate, new Date());
}

async function activeReleaseIds(
  db: D1Database,
  clinicId: string,
  patientId: string,
): Promise<string[]> {
  const rows = await db
    .prepare(
      `SELECT activity_id FROM live_brincamente_releases
        WHERE clinic_id = ? AND patient_id = ? AND status = 'active'
        ORDER BY created_at ASC, activity_id ASC`,
    )
    .bind(clinicId, patientId)
    .all<{ activity_id: string }>();
  return (rows.results ?? []).map((r) => r.activity_id);
}

interface SessionRow {
  id: string;
  activity_id: string;
  outcome: string;
  engagement_seconds: number | null;
  created_at: string;
}

async function findByRequestId(
  db: D1Database,
  clinicId: string,
  patientId: string,
  clientRequestId: string,
): Promise<SessionRow | null> {
  return db
    .prepare(
      `SELECT id, activity_id, outcome, engagement_seconds, created_at
         FROM live_brincamente_sessions
        WHERE clinic_id = ? AND patient_id = ? AND client_request_id = ? LIMIT 1`,
    )
    .bind(clinicId, patientId, clientRequestId)
    .first<SessionRow>();
}

/** GET: idade (meses) + brincadeiras liberadas para a criança DESTA sessão. */
export const onRequestGet: PagesFunction<BrincamenteEnv> = async (context) => {
  const sessionResult = await requireFamilySession(context);
  if (!sessionResult.ok) return sessionResult.response;
  const db = context.env.DB!;
  const { credential, clinicName } = sessionResult.value;
  const clinicId = credential.clinic_id;
  const patientId = credential.patient_id;
  const [ageMonths, releasedIds] = await Promise.all([
    loadAgeMonths(db, context.env, clinicId, patientId),
    activeReleaseIds(db, clinicId, patientId),
  ]);
  return tenantJson({
    clinicName,
    ageMonths,
    releasedIds,
    notice: BRINCAMENTE_NOTICE,
  });
};

/** POST: grava o relato descritivo da família, com deduplicação por clientRequestId. */
export const onRequestPost: PagesFunction<BrincamenteEnv> = async (context) => {
  const sessionResult = await requireFamilySession(context);
  if (!sessionResult.ok) return sessionResult.response;
  const db = context.env.DB!;
  const { credential } = sessionResult.value;
  const clinicId = credential.clinic_id;
  const patientId = credential.patient_id;

  const body = await context.request.json().catch(() => null);
  const validated = validateBrincaSessionInput(body);
  if (!validated.ok) return brincamenteInvalid(validated.message);
  const input: BrincaSessionInput = validated.value;

  // Reenvio após timeout: se este clientRequestId já foi gravado, devolve o
  // registro existente — nunca duplica.
  const existing = await findByRequestId(db, clinicId, patientId, input.clientRequestId);
  if (existing) {
    if (existing.activity_id !== input.activityId || existing.outcome !== input.outcome) {
      return brincamenteInvalid("Este envio já foi registrado com outro conteúdo. Recarregue a página e tente de novo.");
    }
    return tenantJson({ id: existing.id, createdAt: existing.created_at, deduplicated: true });
  }

  const release = await db
    .prepare(
      `SELECT id FROM live_brincamente_releases
        WHERE clinic_id = ? AND patient_id = ? AND activity_id = ? AND status = 'active' LIMIT 1`,
    )
    .bind(clinicId, patientId, input.activityId)
    .first<{ id: string }>();
  if (!release) return brincamenteDenied();

  const ageMonths = await loadAgeMonths(db, context.env, clinicId, patientId);
  if (ageMonths === null || !releasedBrincaActivities(ageMonths, [input.activityId]).some((a) => a.id === input.activityId)) {
    return brincamenteInvalid("Esta brincadeira não está na faixa sugerida para a sua criança. Fale com a equipe.");
  }
  if (!brincaActivityById(input.activityId)) return brincamenteInvalid();

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const observationEncrypted = input.observation
    ? await encryptClinicalJson(context.env, clinicId, `brincamente-session:${id}`, input.observation)
    : null;
  try {
    await db
      .prepare(
        `INSERT INTO live_brincamente_sessions
           (id, clinic_id, patient_id, credential_id, release_id, activity_id, client_request_id,
            outcome, engagement_seconds, observation_encrypted, encryption_version, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        clinicId,
        patientId,
        credential.id,
        release.id,
        input.activityId,
        input.clientRequestId,
        input.outcome,
        input.engagementSeconds,
        observationEncrypted,
        observationEncrypted ? currentClinicalEncryptionVersion(context.env) : null,
        now,
      )
      .run();
  } catch {
    // Corrida entre a checagem e a gravação: o índice único decidiu — relê e
    // devolve o registro vencedor em vez de duplicar ou falhar.
    const winner = await findByRequestId(db, clinicId, patientId, input.clientRequestId);
    if (winner) return tenantJson({ id: winner.id, createdAt: winner.created_at, deduplicated: true });
    return brincamenteUnavailable();
  }

  // Efeito provado antes de confirmar: relê a linha gravada e confere o conteúdo.
  const saved = await findByRequestId(db, clinicId, patientId, input.clientRequestId);
  if (!saved || saved.id !== id || saved.activity_id !== input.activityId || saved.outcome !== input.outcome) {
    return brincamenteUnavailable();
  }
  return tenantJson({ id: saved.id, createdAt: saved.created_at }, 201);
};
