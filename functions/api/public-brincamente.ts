import { eligibleBrincaActivities } from "../../shared/brincamente";
import { resolveFamilySession } from "./family-access/_shared";
import { tenantError, tenantJson } from "./tenant/_core";
import { absent, activeBrincaPatient, body, brincaConfig, invalid, readBrincaSubmission, unavailable, type BrincaEnv } from "./brincamente/_shared";
import { listFamilyBrinca, saveFamilyBrinca } from "./brincamente/_storage";

type Context = Parameters<PagesFunction<BrincaEnv>>[0];

async function scope(ctx: Context) {
  const problem = brincaConfig(ctx.env);
  if (problem) return problem;
  const db = ctx.env.DB!;
  const resolved = await resolveFamilySession(db, ctx.env, ctx.request);
  if (!resolved.ok) return absent();
  const {clinic_id, patient_id} = resolved.value.session;
  const patient = await activeBrincaPatient(db, ctx.env, clinic_id, patient_id);
  if (!patient) return absent();
  const eligibleIds = patient.ageMonths === null ? [] : eligibleBrincaActivities(patient.ageMonths).map(a => a.id);
  return { db, session: resolved.value, patient, eligibleIds };
}

export const onRequestGet: PagesFunction<BrincaEnv> = async ctx => {
  try {
    const s = await scope(ctx);
    if (s instanceof Response) return s;
    const released = (await listFamilyBrinca(s.db, s.session)).filter(a => s.eligibleIds.includes(a.activityId));
    return tenantJson({data:{ageMonths:s.patient.ageMonths,released}});
  } catch { return unavailable(); }
};

export const onRequestPost: PagesFunction<BrincaEnv> = async ctx => {
  try {
    const s = await scope(ctx);
    if (s instanceof Response) return s;
    const input = readBrincaSubmission(await body(ctx.request));
    if (!input) return invalid();
    const result = await saveFamilyBrinca(s.db, ctx.env, s.session, input, s.eligibleIds, s.patient.snapshot);
    if (result.status === "saved" || result.status === "replayed") {
      return tenantJson({data:{id:result.id}}, result.status === "saved" ? 201 : 200);
    }
    return result.status === "conflict" ? tenantError("Já existe um registro diferente neste envio.", "BRINCAMENTE_CONFLICT", 409) : absent();
  } catch { return unavailable(); }
};
