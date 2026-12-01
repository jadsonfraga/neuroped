import { getContextUser } from "../auth/_authorization";
import { requireBillingEntitlement } from "../billing/_guard";
import { prepareSaasAudit, tenantJson, tenantError } from "../tenant/_core";
import { resolveOperationsContext } from "./_context";
import { body, configuration, denied, invalid, isId, unavailable, type FollowupEnv } from "../followup/_shared";

type Context=Parameters<PagesFunction<FollowupEnv>>[0];
async function delegatedScope(ctx:Context) {
  const db=ctx.env.DB,user=getContextUser(ctx);
  if (!db) return unavailable();
  if (!user) return tenantError("Não autenticado.","UNAUTHENTICATED",401);
  const config=configuration(ctx.env);
  if (config) return config;
  const resolved=await resolveOperationsContext(db,user,ctx.request);
  if (!resolved.ok || !resolved.principal.delegated) return denied();
  const clinicId=resolved.clinicId, physicianId=resolved.principal.providerUserId;
  if (new URL(ctx.request.url).searchParams.get("clinicId")!==clinicId) return denied();
  const denial=await requireBillingEntitlement(db,physicianId,clinicId,"clinical");
  return denial??{db,user,clinicId,physicianId};
}
export const onRequestGet:PagesFunction<FollowupEnv>=async ctx=>{
  try{
    const s=await delegatedScope(ctx);
    if(s instanceof Response) return s;
    const records=await s.db.prepare(`SELECT a.id,a.appointment_id AS appointmentId,a.respondent,a.due_at AS dueAt,a.answered_at AS answeredAt
      FROM live_followup_agreements a JOIN live_patients p ON p.clinic_id=a.clinic_id AND p.id=a.patient_id AND p.status='active'
      WHERE a.clinic_id=? AND a.physician_id=? AND a.workflow_status IN ('awaiting_review','reviewed') AND a.received_at IS NULL
      ORDER BY a.answered_at DESC,a.id DESC LIMIT 50`).bind(s.clinicId,s.physicianId).all();
    return tenantJson({data:records.results??[]});
  }catch{return unavailable();}
};
export const onRequestPost:PagesFunction<FollowupEnv>=async ctx=>{
  const input=await body(ctx.request);
  if (!input || Object.keys(input).length!==1 || !isId(input.id)) return invalid();
  try{
    const s=await delegatedScope(ctx);
    if(s instanceof Response) return s;
    const now=new Date().toISOString();
    const saved=await s.db.batch([
      s.db.prepare(`UPDATE live_followup_agreements SET received_at=?,received_by=?
        WHERE id=? AND clinic_id=? AND physician_id=? AND workflow_status IN ('awaiting_review','reviewed') AND received_at IS NULL
        AND EXISTS (SELECT 1 FROM live_patients p WHERE p.clinic_id=live_followup_agreements.clinic_id AND p.id=live_followup_agreements.patient_id AND p.status='active')
        AND EXISTS (SELECT 1 FROM booking_staff_links l JOIN clinic_memberships m ON m.user_id=l.staff_user_id
          JOIN clinics c ON c.id=m.clinic_id
          WHERE l.staff_user_id=? AND l.active=1 AND l.provider_user_id=live_followup_agreements.physician_id
            AND m.clinic_id=live_followup_agreements.clinic_id AND m.active=1 AND m.role='assistant' AND c.status='active')`)
        .bind(now,s.user.id,input.id,s.clinicId,s.physicianId,s.user.id),
      prepareSaasAudit(s.db,{clinicId:s.clinicId,actorUserId:s.user.id,action:"followup.received",targetType:"followup_agreement",targetId:input.id},true),
    ]);
    if (saved[0]?.meta.changes!==1 || saved[1]?.meta.changes!==1) return tenantError("Nenhum recebimento pendente neste item.","FOLLOWUP_CONFLICT",409);
    return tenantJson({received:true});
  }catch{return unavailable();}
};
