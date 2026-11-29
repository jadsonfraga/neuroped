import { changeActions, followupToday, validFollowupDay, type ChangeAction, type ChangeDetails } from "../../../shared/followup-timeline";
import { getContextUser } from "../auth/_authorization";
import { requireBillingEntitlement } from "../billing/_guard";
import { decryptClinicalJson, encryptClinicalJson } from "../tenant/_crypto";
import { getClinicMembership, membershipCanWriteClinical, prepareSaasAudit, tenantError, tenantJson } from "../tenant/_core";
import { absent, body, configuration, credentials, DAY_MS, denied, invalid, isId, notice, proof, text, unavailable, type Answer, type FollowupEnv } from "../followup/_shared";
type Context = Parameters<PagesFunction<FollowupEnv>>[0];
type Row = {
  id:string; appointment_id:string|null; respondent:string; question_encrypted:string; created_at:string;
  due_at:string; workflow_status:string; delivery_status:string; delivery_at:string|null;
  answer_encrypted:string|null; answered_at:string|null; received_at:string|null; review_encrypted:string|null; reviewed_at:string|null;
};
async function scope(ctx:Context, clinicId:unknown, patientId:unknown) {
  if (!isId(clinicId) || !isId(patientId)) return invalid();
  const db=ctx.env.DB, user=getContextUser(ctx);
  if (!db) return unavailable();
  if (!user) return tenantError("Não autenticado.","UNAUTHENTICATED",401);
  const member=await getClinicMembership(db,clinicId,user);
  if (!member || !membershipCanWriteClinical(member)) return denied();
  const billing=await requireBillingEntitlement(db,user.id,clinicId,"clinical");
  if (billing) return billing;
  const config=configuration(ctx.env);
  if (config) return config;
  const patient=await db.prepare("SELECT 1 AS ok FROM live_patients WHERE clinic_id=? AND id=? AND status='active'").bind(clinicId,patientId).first();
  if (!patient) return absent();
  return { db,user,clinicId,patientId };
}

export const onRequestGet: PagesFunction<FollowupEnv> = async ctx => {
  const query=new URL(ctx.request.url).searchParams;
  try {
    const s=await scope(ctx,query.get("clinicId"),query.get("patientId"));
    if (s instanceof Response) return s;
    const rows=await s.db.prepare(`SELECT id,appointment_id,respondent,question_encrypted,created_at,due_at,workflow_status,delivery_status,delivery_at,
      answer_encrypted,answered_at,received_at,review_encrypted,reviewed_at FROM live_followup_agreements
      WHERE clinic_id=? AND patient_id=? AND physician_id=?
      ORDER BY CASE WHEN workflow_status='awaiting_review' THEN 0 ELSE 1 END,created_at DESC,id DESC LIMIT 60`)
      .bind(s.clinicId,s.patientId,s.user.id).all<Row>();
    const data=await Promise.all((rows.results??[]).map(async row=>({
      id:row.id, appointmentId:row.appointment_id, respondent:row.respondent,
      question:await decryptClinicalJson<string>(ctx.env,s.clinicId,`followup-question:${row.id}`,row.question_encrypted),
      createdAt:row.created_at, dueAt:row.due_at, workflowStatus:row.workflow_status==="pending" && Date.parse(row.due_at)<=Date.now()?"expired":row.workflow_status,
      deliveryStatus:row.delivery_status, deliveryAt:row.delivery_at,
      answer:row.answer_encrypted ? await decryptClinicalJson<Answer>(ctx.env,s.clinicId,`followup-answer:${row.id}`,row.answer_encrypted) : null,
      answeredAt:row.answered_at, receivedAt:row.received_at,
      review:row.review_encrypted ? await decryptClinicalJson<{orientation:string}>(ctx.env,s.clinicId,`followup-review:${row.id}`,row.review_encrypted) : null, reviewedAt:row.reviewed_at,
      noticeVersion:row.answer_encrypted?notice:null,
    })));
    if(ctx.env.FOLLOWUP_TIMELINE_ENABLED!=="true") return tenantJson({data});
    try {
      const timeline=s.db.prepare(`SELECT id,change_encrypted,recorded_at FROM live_followup_timeline_changes
        WHERE clinic_id=? AND patient_id=? AND physician_id=? ORDER BY recorded_at DESC,id DESC LIMIT 61`);
      const changes=await timeline.bind(s.clinicId,s.patientId,s.user.id).all<{id:string;change_encrypted:string;recorded_at:string}>();
      const result=changes.results??[];
      const timelineChanges=await Promise.all(result.slice(0,60).map(async row=>({
        ...await decryptClinicalJson<ChangeDetails>(ctx.env,s.clinicId,`followup-change:${s.patientId}:${s.user.id}:${row.id}`,row.change_encrypted),
        id:row.id,recordedAt:row.recorded_at,
      })));
      return tenantJson({data,timelineChanges,timelineLimited:result.length>60 || data.length===60});
    } catch {
      return tenantJson({data,timelineUnavailable:true});
    }
  } catch { return unavailable(); }
};
async function recordChange(ctx:Context,b:Record<string,unknown>) {
  if(ctx.env.FOLLOWUP_TIMELINE_ENABLED!=="true") return unavailable();
  if(typeof b.id!=="string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(b.id) ||
    !validFollowupDay(b.day) || b.day>followupToday() || !text(b.medication,160) ||
    !text(b.source,120) || !text(b.note,1000,true) || typeof b.changeAction!=="string" ||
    !Object.hasOwn(changeActions,b.changeAction)) return invalid();
  try {
    const s=await scope(ctx,b.clinicId,b.patientId);
    if(s instanceof Response) return s;
    const id=b.id;
    const details:ChangeDetails={day:b.day,medication:b.medication.trim(),source:b.source.trim(),
      note:b.note.trim(),action:b.changeAction as ChangeAction};
    const context=`followup-change:${s.patientId}:${s.user.id}:${id}`;
    const encrypted=await encryptClinicalJson(ctx.env,s.clinicId,context,details);
    const write=await s.db.prepare(`INSERT INTO live_followup_timeline_changes
      (clinic_id,patient_id,physician_id,id,change_encrypted,recorded_at)
      SELECT clinic_id,id,?,?,?,? FROM live_patients WHERE clinic_id=? AND id=? AND status='active'
      ON CONFLICT(clinic_id,patient_id,physician_id,id) DO NOTHING`)
      .bind(s.user.id,id,encrypted,new Date().toISOString(),s.clinicId,s.patientId).run();
    if(write.meta.changes===1) return tenantJson({saved:true},201);
    const prior=await s.db.prepare(`SELECT e.change_encrypted FROM live_followup_timeline_changes e
      JOIN live_patients p ON p.id=e.patient_id AND p.clinic_id=e.clinic_id AND p.status='active'
      WHERE e.id=? AND e.clinic_id=? AND e.patient_id=? AND e.physician_id=?`)
      .bind(id,s.clinicId,s.patientId,s.user.id).first<{change_encrypted:string}>();
    if(!prior) return absent();
    const stored=await decryptClinicalJson<ChangeDetails>(ctx.env,s.clinicId,context,prior.change_encrypted);
    if(stored.day!==details.day || stored.medication!==details.medication || stored.action!==details.action ||
       stored.source!==details.source || stored.note!==details.note)
      return tenantError("Há outro registro com essa referência. Atualize antes de prosseguir.","FOLLOWUP_CHANGE_CONFLICT",409);
    return tenantJson({saved:true,replayed:true});
  } catch { return unavailable(); }
}
export const onRequestPost: PagesFunction<FollowupEnv> = async ctx => {
  const b=await body(ctx.request);
  if (b?.action==="record_change") return recordChange(ctx,b);
  if (!b || !text(b.question,600) || (b.respondent!=="teacher"&&b.respondent!=="family") ||
      b.authorized!==true || (b.appointmentId!=null && !isId(b.appointmentId)) || typeof b.dueAt!=="string") return invalid();
  const due=new Date(b.dueAt), now=new Date();
  if (!(due.getTime()>now.getTime() && due.getTime()<=now.getTime()+30*DAY_MS) || due.toISOString()!==b.dueAt) return invalid();
  try {
    const s=await scope(ctx,b.clinicId,b.patientId);
    if (s instanceof Response) return s;
    const appointment=b.appointmentId??null;
    if (appointment!==null && !(await s.db.prepare("SELECT 1 FROM appointments WHERE id=? AND clinic_id=? AND patient_id=? AND provider_user_id=? AND status IN ('in_care','completed')")
      .bind(appointment,s.clinicId,s.patientId,s.user.id).first())) return absent();
    const id=crypto.randomUUID(), {token,secret,code}=credentials(id);
    const encrypted=await encryptClinicalJson(ctx.env,s.clinicId,`followup-question:${id}`,b.question);
    const hash=await proof(ctx.env,s.clinicId,id,secret,code);
    const added=await s.db.batch([
      s.db.prepare(`INSERT INTO live_followup_agreements
        (id,clinic_id,patient_id,appointment_id,physician_id,respondent,question_encrypted,access_proof,created_at,due_at)
        SELECT ?,clinic_id,id,?,?,?,?,?,?,? FROM live_patients WHERE id=? AND clinic_id=? AND status='active'
        AND (? IS NULL OR EXISTS (SELECT 1 FROM appointments a WHERE a.id=? AND a.clinic_id=live_patients.clinic_id
          AND a.patient_id=live_patients.id AND a.provider_user_id=? AND a.status IN ('in_care','completed')))`)
        .bind(id,appointment,s.user.id,b.respondent,encrypted,hash,now.toISOString(),due.toISOString(),s.patientId,s.clinicId,appointment,appointment,s.user.id),
      prepareSaasAudit(s.db,{ clinicId:s.clinicId,actorUserId:s.user.id,action:"followup.authorized",targetType:"followup_agreement",targetId:id },true),
    ]);
    if (added[0]?.meta.changes!==1 || added[1]?.meta.changes!==1) return unavailable();
    return tenantJson({data:{id,deliveryStatus:"not_sent",workflowStatus:"pending"},token,code},201);
  } catch { return unavailable(); }
};
export const onRequestPatch: PagesFunction<FollowupEnv> = async ctx => {
  const b=await body(ctx.request);
  if (!b || !isId(b.id) || !["review","revoke","copy_confirmed","send_failed","delivery_uncertain","manual_send_reported","renew"].includes(String(b.action))) return invalid();
  if (b.action==="review" && !text(b.orientation,1200)) return invalid();
  try {
    const s=await scope(ctx,b.clinicId,b.patientId);
    if (s instanceof Response) return s;
    const now=new Date().toISOString(), where="WHERE id=? AND clinic_id=? AND patient_id=? AND physician_id=?",
      keys=[b.id,s.clinicId,s.patientId,s.user.id];
    let invite:{token:string;code:string}|null=null;
    let write:D1PreparedStatement;
    if (b.action==="review") {
      const enc=await encryptClinicalJson(ctx.env,s.clinicId,`followup-review:${b.id}`,{orientation:b.orientation});
      write=s.db.prepare(`UPDATE live_followup_agreements SET workflow_status='reviewed',review_encrypted=?,reviewed_at=?
        ${where} AND workflow_status='awaiting_review'`).bind(enc,now,...keys);
    } else if (b.action==="revoke") {
      write=s.db.prepare(`UPDATE live_followup_agreements SET workflow_status='revoked' ${where} AND workflow_status='pending'`).bind(...keys);
    } else if (b.action==="renew") {
      const next=credentials(b.id);
      const hash=await proof(ctx.env,s.clinicId,b.id,next.secret,next.code);
      write=s.db.prepare(`UPDATE live_followup_agreements SET access_proof=?,delivery_status='not_sent',delivery_at=NULL
        ${where} AND workflow_status='pending' AND due_at>?`).bind(hash,...keys,now);
      invite={token:next.token,code:next.code};
    } else {
      write=s.db.prepare(`UPDATE live_followup_agreements SET delivery_status=?,delivery_at=?
        ${where} AND workflow_status='pending' AND due_at>?
        AND (?<>'copy_confirmed' OR delivery_status IN ('not_sent','send_failed','copy_confirmed'))`).bind(b.action,now,...keys,now,b.action);
    }
    const results=await s.db.batch([write,prepareSaasAudit(s.db,{
      clinicId:s.clinicId,actorUserId:s.user.id,action:"followup."+b.action,targetType:"followup_agreement",targetId:b.id,
    },true)]);
    if (results[0]?.meta.changes!==1 || results[1]?.meta.changes!==1) {
      return tenantError("O combinado não foi alterado. Atualize ou confira o prazo.","FOLLOWUP_CONFLICT",409);
    }
    return tenantJson({ updated:true,...invite });
  } catch { return unavailable(); }
};
