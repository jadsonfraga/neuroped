import {
  allBrincaActivities,
  brincaActivityById,
  brincaAgeMonths,
  releasedBrincaActivities,
  type BrincaOutcome,
} from "../../../shared/brincamente";
import { getContextUser } from "../auth/_authorization";
import { requireBillingEntitlement } from "../billing/_guard";
import {
  brincamenteAbsent,
  brincamenteConfiguration,
  brincamenteDenied,
  brincamenteInvalid,
  brincamenteUnavailable,
  type BrincamenteEnv,
} from "../brincamente/_shared";
import { body, isId } from "../followup/_shared";
import {
  getClinicMembership,
  membershipCanReadClinical,
  membershipHas,
  prepareSaasAudit,
  tenantError,
  tenantJson,
  type ClinicMembership,
} from "../tenant/_core";
import { decryptClinicalJson } from "../tenant/_crypto";

type Context = Parameters<PagesFunction<BrincamenteEnv>>[0];

/**
 * BrincaMente — lado da equipe.
 * Liberar/revogar é ato operacional (permissão brincamente.release: recepção
 * e equipe clínica). Ler os relatos da família é ato clínico (clinical.read)
 * e a recepção NÃO recebe essa leitura. Tenant sempre no predicado final.
 */
async function scope(
  ctx: Context,
  clinicId: unknown,
  patientId: unknown,
  mode: "release" | "reports",
) {
  if (!isId(clinicId) || !isId(patientId)) return brincamenteInvalid("clinicId e patientId válidos são obrigatórios.");
  const db = ctx.env.DB;
  const user = getContextUser(ctx);
  if (!db) return brincamenteUnavailable();
  if (!user) return tenantError("Não autenticado.", "UNAUTHENTICATED", 401);
  const member = await getClinicMembership(db, clinicId, user);
  const allowed =
    member &&
    (mode === "release"
      ? membershipHas(member as ClinicMembership, "brincamente.release")
      : membershipCanReadClinical(member));
  if (!allowed) return brincamenteDenied();
  // Entitlement clínico (assinatura + papel clínico) só na leitura dos
  // relatos. A liberação é ato operacional da recepção: o escopo "clinical"
  // do entitlement exclui o papel assistant por desenho, e o gate de tenant
  // acima (membershipHas) já falha fechado para clínica suspensa/encerrada.
  if (mode === "reports") {
    const billing = await requireBillingEntitlement(db, user.id, clinicId, "clinical");
    if (billing) return billing;
  }
  const config = brincamenteConfiguration(ctx.env);
  if (config) return config;
  const patient = await db
    .prepare("SELECT 1 AS ok FROM live_patients WHERE clinic_id = ? AND id = ? AND status = 'active'")
    .bind(clinicId, patientId)
    .first();
  if (!patient) return brincamenteAbsent();
  return { db, user, clinicId, patientId };
}

/**
 * Idade da criança em meses completos, do perfil do prontuário — a mesma
 * fonte que o lado da família usa para filtrar as brincadeiras liberadas.
 * Sem data de nascimento legível, devolve null (a família não veria nada).
 */
async function loadPatientAgeMonths(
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

interface ReleaseRow {
  id: string;
  activity_id: string;
  status: string;
  released_by_user_id: string;
  created_at: string;
  revoked_at: string | null;
}

function catalogSummary() {
  return allBrincaActivities().map((a) => ({
    id: a.id,
    title: a.title,
    group: a.group,
    level: a.level,
    fromBand: a.fromBand,
    toBand: a.toBand,
  }));
}

export const onRequestGet: PagesFunction<BrincamenteEnv> = async (ctx) => {
  const query = new URL(ctx.request.url).searchParams;
  const view = query.get("view") ?? "releases";
  if (view !== "releases" && view !== "reports") return brincamenteInvalid("Visão inválida.");
  try {
    const s = await scope(ctx, query.get("clinicId"), query.get("patientId"), view === "reports" ? "reports" : "release");
    if (s instanceof Response) return s;

    if (view === "releases") {
      const rows = await s.db
        .prepare(
          `SELECT id, activity_id, status, released_by_user_id, created_at, revoked_at
             FROM live_brincamente_releases
            WHERE clinic_id = ? AND patient_id = ?
            ORDER BY created_at DESC, id DESC LIMIT 100`,
        )
        .bind(s.clinicId, s.patientId)
        .all<ReleaseRow>();
      const ageMonths = await loadPatientAgeMonths(s.db, ctx.env, s.clinicId, s.patientId);
      return tenantJson({
        data: {
          ageMonths,
          activities: catalogSummary(),
          releases: (rows.results ?? []).map((r) => ({
            id: r.id,
            activityId: r.activity_id,
            status: r.status,
            releasedByUserId: r.released_by_user_id,
            createdAt: r.created_at,
            revokedAt: r.revoked_at,
          })),
        },
      });
    }

    const rows = await s.db
      .prepare(
        `SELECT id, activity_id, outcome, engagement_seconds, observation_encrypted, created_at
           FROM live_brincamente_sessions
          WHERE clinic_id = ? AND patient_id = ?
          ORDER BY created_at DESC, id DESC LIMIT 100`,
      )
      .bind(s.clinicId, s.patientId)
      .all<{
        id: string;
        activity_id: string;
        outcome: string;
        engagement_seconds: number | null;
        observation_encrypted: string | null;
        created_at: string;
      }>();
    const reports = [];
    for (const row of rows.results ?? []) {
      let observation = "";
      if (row.observation_encrypted) {
        observation = await decryptClinicalJson<string>(
          ctx.env,
          s.clinicId,
          `brincamente-session:${row.id}`,
          row.observation_encrypted,
        ).catch(() => "");
      }
      reports.push({
        id: row.id,
        activityId: row.activity_id,
        activityTitle: brincaActivityById(row.activity_id)?.title ?? row.activity_id,
        outcome: row.outcome as BrincaOutcome,
        engagementSeconds: row.engagement_seconds,
        observation,
        createdAt: row.created_at,
        source: "registro da família",
      });
    }
    return tenantJson({ data: { reports } });
  } catch {
    return brincamenteUnavailable();
  }
};

/** POST: libera uma ou mais brincadeiras do catálogo para esta criança. */
export const onRequestPost: PagesFunction<BrincamenteEnv> = async (ctx) => {
  const b = await body(ctx.request);
  if (!b || !Array.isArray(b.activityIds) || b.activityIds.length === 0 || b.activityIds.length > 50) {
    return brincamenteInvalid("Selecione ao menos uma brincadeira do catálogo.");
  }
  const activityIds = [...new Set(b.activityIds)];
  if (activityIds.some((id) => typeof id !== "string" || !brincaActivityById(id))) {
    return brincamenteInvalid("Selecione ao menos uma brincadeira do catálogo.");
  }
  try {
    const s = await scope(ctx, b.clinicId, b.patientId, "release");
    if (s instanceof Response) return s;
    // Escrita e leitura concordam: o lado da família só mostra e aceita
    // relato das brincadeiras dentro da faixa etária da criança (predicado
    // único de shared/brincamente). Liberar fora da faixa criava uma
    // liberação morta — o painel confirmava "liberada" e a família via
    // "nenhuma brincadeira liberada" (reproduzido em produção, 21/12/2026).
    // A recusa é atômica: com qualquer item fora da faixa, nada é gravado.
    const ageMonths = await loadPatientAgeMonths(s.db, ctx.env, s.clinicId, s.patientId);
    if (ageMonths === null) {
      return brincamenteInvalid(
        "Cadastre a data de nascimento da criança no prontuário para liberar brincadeiras: sem a idade, a família não veria a liberação.",
      );
    }
    const visibleIds = new Set(
      releasedBrincaActivities(ageMonths, activityIds as string[]).map((a) => a.id),
    );
    const outOfBand = (activityIds as string[]).filter((id) => !visibleIds.has(id));
    if (outOfBand.length > 0) {
      const titles = outOfBand.map((id) => brincaActivityById(id)?.title ?? id).join(", ");
      return brincamenteInvalid(
        `Fora da faixa etária desta criança: ${titles}. A família não veria essa liberação; escolha brincadeiras da faixa dela.`,
      );
    }
    const now = new Date().toISOString();
    const existing = await s.db
      .prepare(
        `SELECT activity_id FROM live_brincamente_releases
          WHERE clinic_id = ? AND patient_id = ? AND status = 'active'`,
      )
      .bind(s.clinicId, s.patientId)
      .all<{ activity_id: string }>();
    const alreadyOpen = new Set((existing.results ?? []).map((r) => r.activity_id));
    const created: string[] = [];
    const already: string[] = [];
    const statements: D1PreparedStatement[] = [];
    for (const activityId of activityIds as string[]) {
      if (alreadyOpen.has(activityId)) {
        already.push(activityId);
        continue;
      }
      created.push(activityId);
      statements.push(
        s.db
          .prepare(
            `INSERT INTO live_brincamente_releases
               (id, clinic_id, patient_id, released_by_user_id, activity_id, status, created_at)
             VALUES (?, ?, ?, ?, ?, 'active', ?)`,
          )
          .bind(crypto.randomUUID(), s.clinicId, s.patientId, s.user.id, activityId, now),
      );
    }
    if (statements.length > 0) {
      statements.push(
        prepareSaasAudit(s.db, {
          clinicId: s.clinicId,
          actorUserId: s.user.id,
          action: "brincamente.release",
          targetType: "brincamente_release",
          targetId: s.patientId,
          metadata: { activityIds: created },
        }),
      );
      const results = await s.db.batch(statements);
      if (results.some((r) => (r.meta?.changes ?? 0) !== 1)) return brincamenteUnavailable();
    }
    return tenantJson({ data: { created, already } }, created.length > 0 ? 201 : 200);
  } catch {
    return brincamenteUnavailable();
  }
};

/** PATCH: revoga uma liberação ativa (a família perde a brincadeira na hora). */
export const onRequestPatch: PagesFunction<BrincamenteEnv> = async (ctx) => {
  const b = await body(ctx.request);
  if (!b || b.action !== "revoke_release" || !isId(b.releaseId)) return brincamenteInvalid();
  try {
    const s = await scope(ctx, b.clinicId, b.patientId, "release");
    if (s instanceof Response) return s;
    const now = new Date().toISOString();
    const results = await s.db.batch([
      s.db
        .prepare(
          `UPDATE live_brincamente_releases SET status = 'revoked', revoked_at = ?
            WHERE id = ? AND clinic_id = ? AND patient_id = ? AND status = 'active'`,
        )
        .bind(now, b.releaseId, s.clinicId, s.patientId),
      prepareSaasAudit(
        s.db,
        {
          clinicId: s.clinicId,
          actorUserId: s.user.id,
          action: "brincamente.revoke",
          targetType: "brincamente_release",
          targetId: String(b.releaseId),
        },
        true,
      ),
    ]);
    if ((results[0]?.meta?.changes ?? 0) !== 1 || (results[1]?.meta?.changes ?? 0) !== 1) {
      return tenantError("A liberação não foi alterada. Atualize e tente de novo.", "BRINCAMENTE_CONFLICT", 409);
    }
    return tenantJson({ updated: true });
  } catch {
    return brincamenteUnavailable();
  }
};
