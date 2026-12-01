import { followupToday, validFollowupDay } from "../../shared/followup-timeline";
import { decryptClinicalJson, encryptClinicalJson } from "./tenant/_crypto";
import { tenantJson } from "./tenant/_core";
import { body, configuration, equal, gone, invalid, parseCredential, proof, text, unavailable, type Answer, type FollowupEnv } from "./followup/_shared";

type Context=Parameters<PagesFunction<FollowupEnv>>[0];
type Invite={id:string;clinic_id:string;patient_id:string;respondent:string;question_encrypted:string;access_proof:string;due_at:string};
async function checked(ctx:Context) {
  const config=configuration(ctx.env);
  if(config) return config;
  const db=ctx.env.DB, input=parseCredential(ctx.request);
  if (!db) return unavailable();
  if (!input) return gone();
  const row=await db.prepare(`SELECT a.id,a.clinic_id,a.patient_id,a.respondent,a.question_encrypted,a.access_proof,a.due_at
    FROM live_followup_agreements a
    JOIN clinics c ON c.id=a.clinic_id AND c.status='active'
    JOIN live_patients p ON p.id=a.patient_id AND p.clinic_id=a.clinic_id AND p.status='active'
    WHERE a.id=? AND a.workflow_status='pending' AND a.due_at>?`)
    .bind(input.id,new Date().toISOString()).first<Invite>();
  if (!row || !equal(row.access_proof,await proof(ctx.env,row.clinic_id,row.id,input.secret,input.code))) return gone();
  return {db,row};
}
export const onRequestGet:PagesFunction<FollowupEnv>=async ctx=>{
  try {
    const result=await checked(ctx);
    if(result instanceof Response) return result;
    const {row}=result;
    const question=await decryptClinicalJson<string>(ctx.env,row.clinic_id,`followup-question:${row.id}`,row.question_encrypted);
    if(!text(question,600)) return unavailable();
    return tenantJson({question,respondent:row.respondent,dueAt:row.due_at,
      ...(ctx.env.FOLLOWUP_TIMELINE_ENABLED==="true"?{observationDateEnabled:true}:{})});
  } catch { return unavailable(); }
};
export const onRequestPost:PagesFunction<FollowupEnv>=async ctx=>{
  try {
    const result=await checked(ctx);
    if(result instanceof Response) return result;
    const {db,row}=result, b=await body(ctx.request);
    if (!b || !(b.outcome==="observed" || b.outcome==="no_opportunity") ||
       !text(b.sourceLabel,100) || !text(b.note,2000,b.outcome==="no_opportunity") || b.consent!==true) return invalid();
    const day=b.observedOn;
    if(day!=null && (ctx.env.FOLLOWUP_TIMELINE_ENABLED!=="true" || b.outcome!=="observed" || !validFollowupDay(day) || day>followupToday())) return invalid();
    const answer:Answer={outcome:b.outcome,sourceLabel:b.sourceLabel.trim(),note:b.note.trim(),consent:true,
      ...(typeof day==="string"?{observedOn:day}:{})};
    const enc=await encryptClinicalJson(ctx.env,row.clinic_id,`followup-answer:${row.id}`,answer), now=new Date().toISOString();
    const saved=await db.prepare(`UPDATE live_followup_agreements SET workflow_status='awaiting_review',answer_encrypted=?,answered_at=?
      WHERE id=? AND clinic_id=? AND patient_id=? AND access_proof=? AND workflow_status='pending' AND due_at>?
      AND EXISTS (SELECT 1 FROM clinics c JOIN live_patients p ON p.clinic_id=c.id
          WHERE c.id=live_followup_agreements.clinic_id AND c.status='active' AND p.id=live_followup_agreements.patient_id AND p.status='active')`)
      .bind(enc,now,row.id,row.clinic_id,row.patient_id,row.access_proof,now).run();
    return saved.meta.changes===1?tenantJson({submitted:true},201):gone();
  } catch { return unavailable(); }
};
