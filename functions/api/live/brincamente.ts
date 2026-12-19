import { eligibleBrincaActivities } from "../../../shared/brincamente";
import { getContextUser } from "../auth/_authorization";
import { requireBillingEntitlement } from "../billing/_guard";
import { getClinicMembership, membershipCanWriteClinical, tenantError, tenantJson } from "../tenant/_core";
import { absent, activeBrincaPatient, body, brincaConfig, invalid, isId, unavailable, type BrincaEnv } from "../brincamente/_shared";
import { listStaffBrinca, releaseBrinca, revokeBrinca } from "../brincamente/_storage";

type Context = Parameters<PagesFunction<BrincaEnv>>[0];

async function scope(ctx: Context, clinicId: unknown, patientId: unknown) {
  const problem = brincaConfig(ctx.env);
  if (problem) return problem;
  if (!isId(clinicId) || !isId(patientId)) return invalid();
  const db = ctx.env.DB!, user = getContextUser(ctx);
  if (!user) return absent();
  const membership = await getClinicMembership(db, clinicId, user);
  // Same clinical permission used by Followup Check-in. Administrative
  // membership by itself never grants read access to family observations.
  if (!membership || !membershipCanWriteClinical(membership)) return absent();
  const billing = await requireBillingEntitlement(db, user.id, clinicId, "clinical");
  if (billing) return billing;
  const patient = await activeBrincaPatient(db, ctx.env, clinicId, patientId);
  if (!patient) return absent();
  return { db, patient, staff:{clinicId,patientId,userId:user.id} };
}

export const onRequestGet: PagesFunction<BrincaEnv> = async ctx => {
  try {
    const q = new URL(ctx.request.url).searchParams;
    const s = await scope(ctx, q.get("clinicId"), q.get("patientId"));
    if (s instanceof Response) return s;
    return tenantJson({data:{ageMonths:s.patient.ageMonths,...await listStaffBrinca(s.db,ctx.env,s.staff)}});
  } catch { return unavailable(); }
};

export const onRequestPost: PagesFunction<BrincaEnv> = async ctx => {
  try {
    const b = await body(ctx.request);
    const s = await scope(ctx,b?.clinicId,b?.patientId);
    if (s instanceof Response) return s;
    if (!b || Object.keys(b).some(k=>!["clinicId","patientId","activityId"].includes(k)) || !isId(b.activityId)) return invalid();
    if (s.patient.ageMonths === null || !eligibleBrincaActivities(s.patient.ageMonths).some(a=>a.id===b.activityId)) {
      return tenantError("Atividade indisponível para a faixa etária cadastrada.", "BRINCAMENTE_AGE_INELIGIBLE", 422);
    }
    const assignment = await releaseBrinca(s.db,s.staff,b.activityId,s.patient.snapshot);
    return assignment ? tenantJson({data:assignment},201) : absent();
  } catch { return unavailable(); }
};

export const onRequestPatch: PagesFunction<BrincaEnv> = async ctx => {
  try {
    const b = await body(ctx.request);
    const s = await scope(ctx,b?.clinicId,b?.patientId);
    if (s instanceof Response) return s;
    if (!b || Object.keys(b).some(k=>!["clinicId","patientId","assignmentId"].includes(k)) || !isId(b.assignmentId)) return invalid();
    return await revokeBrinca(s.db,s.staff,b.assignmentId)
      ? tenantJson({data:{id:b.assignmentId,revoked:true}}) : absent();
  } catch { return unavailable(); }
};
