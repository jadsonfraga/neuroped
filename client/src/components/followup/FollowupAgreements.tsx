import { useId, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FollowupTimeline } from "./FollowupTimeline";
import type { TimelineChange } from "@shared/followup-timeline";
import { apiRequest } from "@/lib/queryClient";

export type FollowupDraft = { question: string; respondent: "family" | "teacher"; dueDate: string };
type Entry = {
  id:string; appointmentId:string|null; question:string; respondent:"family"|"teacher"; dueAt:string; createdAt:string;
  workflowStatus:string; deliveryStatus:string; deliveryAt:string|null; receivedAt:string|null; answeredAt:string|null;
  answer:{outcome:string;sourceLabel:string;note:string;observedOn?:string}|null;
  review:{orientation:string}|null; reviewedAt:string|null;
};
type Grant = { id:string; url:string; code:string };
const workflowLabels:Record<string,string> = {
  pending:"Aguardando resposta", awaiting_review:"Pendente de revisão médica", reviewed:"Revisado pelo médico", revoked:"Revogado", expired:"Prazo encerrado",
};
const deliveryLabels:Record<string,string> = {
  not_sent:"Não enviado", copy_confirmed:"Link copiado; envio não confirmado",
  send_failed:"Falha de envio informada; não enviado", delivery_uncertain:"Envio não confirmado; verifique antes de tentar de novo", manual_send_reported:"Envio manual informado; entrega sem confirmação automática",
};
function stamp(value:string) {
  return new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short"}).format(new Date(value));
}
export function FollowupAgreements({ clinicId,patientId,appointmentId,draft }: {
  clinicId:string;patientId:string;appointmentId?:string;draft?:FollowupDraft|null;
}) {
  const uid=useId(), alive=useRef(true), lock=useRef(false);
  const [question,setQuestion]=useState(draft?.question??"");
  const [respondent,setRespondent]=useState<"family"|"teacher">(draft?.respondent??"family");
  const [due,setDue]=useState(draft?.dueDate??"");
  const [authorized,setAuthorized]=useState(false);
  const [rows,setRows]=useState<Entry[]|null>(null);
  const [timeline,setTimeline]=useState<{changes:TimelineChange[];limited:boolean}|null>(null);
  const [timelineUnavailable,setTimelineUnavailable]=useState(false);
  const [grant,setGrant]=useState<Grant|null>(null);
  const [review,setReview]=useState<{id:string;orientation:string}|null>(null);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const loadRef=useRef(0);
  const scope={clinicId,patientId};
  const path="/api/live/followup-agreements";
  const query=new URLSearchParams(scope);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    if(!draft) return;
    // This prefill is in memory only and never constitutes authorization.
    setQuestion(draft.question); setRespondent(draft.respondent); setDue(draft.dueDate); setAuthorized(false);
  },[draft]);
  async function refresh() {
    const seq=++loadRef.current;
    try {
      const {data,timelineChanges,timelineLimited,timelineUnavailable}=await (await apiRequest("GET",path+"?"+query)).json();
      if(alive.current&&seq===loadRef.current) {
        setRows(data);
        setTimeline(Array.isArray(timelineChanges)?{changes:timelineChanges,limited:!!timelineLimited}:null);
        setTimelineUnavailable(timelineUnavailable===true);
      }
    } catch {
      if(alive.current&&seq===loadRef.current) {
        setRows(null); setTimeline(null); setTimelineUnavailable(false);
        setStatus("Não foi possível consultar os combinados. Confira a conexão e tente novamente.");
      }
    }
  }
  async function act(operation:()=>Promise<void>) {
    if(lock.current) return;
    lock.current=true; setBusy(true); setStatus("");
    try { await operation(); } catch {
      if(alive.current) setStatus("Não foi possível confirmar a operação. Atualize a lista antes de tentar novamente.");
    } finally {
      lock.current=false;
      if(alive.current) setBusy(false);
    }
  }
  function reveal(id:string,token:string,code:string) {
    const target=new URL("/combinado.html",window.location.origin);
    target.hash=token;
    if(alive.current) setGrant({ id,url:target.href,code });
  }
  async function create() {
    const dueAt=new Date(due).toISOString();
    const r=await apiRequest("POST",path,{...scope,appointmentId:appointmentId||null,question,respondent,dueAt,authorized});
    const value=await r.json();
    if(!alive.current) return;
    reveal(value.data.id,value.token,value.code); setQuestion(""); setDue(""); setAuthorized(false);
    setStatus("Combinado registrado. Nada foi enviado."); await refresh();
  }
  async function change(id:string,action:string,orientation?:string) {
    const r=await apiRequest("PATCH",path,{...scope,id,action,orientation});
    const result=await r.json();
    if(!alive.current) return;
    if(action==="renew") reveal(id,result.token,result.code);
    if(action==="revoke") setGrant(value=>value?.id===id?null:value);
    if(action==="review") {
      setReview(null);
      setStatus("Revisão médica gravada. A orientação não foi enviada.");
    }
    await refresh();
  }
  async function copyLink() {
    if(!grant) return;
    try { await navigator.clipboard.writeText(grant.url); }
    catch { if(alive.current) setStatus("Não consegui copiar o link. Nenhum envio foi realizado; selecione e copie manualmente."); return; }
    if(!alive.current) return;
    try { await change(grant.id,"copy_confirmed"); }
    catch { if(alive.current) setStatus("Link copiado, mas o registro falhou. Nenhum envio foi realizado."); return; }
    if(alive.current) setStatus("Link copiado; não enviado. Confirme o destinatário antes de compartilhar.");
  }
  const saveTimeline:Parameters<typeof FollowupTimeline>[0]["onSave"]=async draft=>{
    const {action,...input}=draft;
    await apiRequest("POST",path,{...scope,...input,action:"record_change",changeAction:action});
    await refresh();
  };
  const dueDate=Date.parse(due);
  const canCreate=question.trim() && authorized && Number.isFinite(dueDate) && dueDate>Date.now() && dueDate<=Date.now()+30*86400000;
  return <section aria-labelledby={uid} data-testid="followup-agreements" className="mt-8 rounded-xl border bg-card p-5 space-y-4">
    <div>
      <h2 id={uid} className="text-base font-bold">Combinados pós-consulta</h2>
      <p className="text-sm text-muted-foreground">Deixe uma pergunta breve, indique quem pode responder e defina o prazo. A resposta volta para revisão médica, sem mudar a conduta automaticamente.</p>
    </div>
    <details className="space-y-3">
      <summary className="cursor-pointer font-medium">Registrar combinado de acompanhamento</summary>
      <div className="grid gap-3 pt-3">
        <label className="grid gap-1 text-sm">Pergunta objetiva
          <Textarea maxLength={600} rows={3} value={question} onChange={e=>{setQuestion(e.target.value);setAuthorized(false);}} />
        </label>
        <p className="text-xs text-muted-foreground">Para escola, compartilhe só a pergunta necessária. Não inclua nome da criança, diagnóstico, laudo ou medicação.</p>
        <label className="text-sm grid gap-1">Quem está autorizado a responder
          <select className="rounded-md border bg-background p-2" value={respondent} onChange={e=>{setRespondent(e.target.value as typeof respondent);setAuthorized(false);}}>
            <option value="family">Responsável autorizado</option><option value="teacher">Professor(a) autorizado(a)</option>
          </select>
        </label>
        <label className="text-sm grid gap-1">Prazo para resposta
          <Input type="datetime-local" value={due} onChange={e=>{setDue(e.target.value);setAuthorized(false);}} />
        </label>
        <p className="text-xs text-muted-foreground">Prazo de até 30 dias, no horário deste dispositivo.</p>
        <label className="text-sm flex gap-2"><input type="checkbox" checked={authorized} onChange={e=>setAuthorized(e.target.checked)} /> Confirmei o destinatário autorizado e revisei a pergunta antes de compartilhar.</label>
        <Button type="button" disabled={busy||!canCreate} onClick={()=>void act(create)}>Registrar e gerar acesso</Button>
      </div>
    </details>
    {grant&&<div className="space-y-2 rounded-lg border p-3">
      <label className="text-sm grid gap-1">Link privado<input className="border rounded p-2 text-sm" readOnly value={grant.url} /></label>
      <Button type="button" variant="outline" disabled={busy} onClick={()=>void act(copyLink)}>Copiar link</Button>
      <label className="text-sm grid gap-1">Código separado<input className="border rounded p-2 text-sm" readOnly value={grant.code} /></label>
      <p className="text-sm">Compartilhe manualmente com o destinatário confirmado. Passe o código por outro canal já conhecido, ou por ligação. Não mande link e código juntos.</p>
      <Button type="button" size="sm" variant="ghost" onClick={()=>setGrant(null)}>Ocultar link e código</Button>
    </div>}
    <Button type="button" variant="outline" disabled={busy} onClick={()=>void act(refresh)}>Consultar combinados</Button>
    {status&&<p role="status" className="text-sm">{status}</p>}
    {timelineUnavailable&&<p className="text-sm">A linha do tempo está indisponível. Os combinados continuam acessíveis.</p>}
    {timeline&&rows&&<FollowupTimeline changes={timeline.changes} replies={rows} limited={timeline.limited} busy={busy} onSave={saveTimeline}/>}
    {rows?.length===0&&<p className="text-sm text-muted-foreground">Nenhum combinado registrado nesta ficha.</p>}
    {rows?.map(row=><article className="space-y-2 rounded-lg border p-3 text-sm" key={row.id} data-testid="followup-entry">
      <h3 className="font-medium whitespace-pre-wrap">{row.question}</h3>
      <p>{row.respondent==="teacher"?"Professor(a) indicado(a)":"Responsável indicado"} · até {stamp(row.dueAt)}</p>
      <p>{workflowLabels[row.workflowStatus]??row.workflowStatus} · {deliveryLabels[row.deliveryStatus]??row.deliveryStatus}</p>
      {row.receivedAt&&<p>Recepção confirmou o recebimento em {stamp(row.receivedAt)}.</p>}
      {row.answer&&row.answeredAt&&<div className="rounded bg-muted/40 p-2">
        <p><strong>Resposta recebida em {stamp(row.answeredAt)}</strong></p>
        <p>Fonte declarada (acesso por convite, identidade não verificada): {row.answer.sourceLabel}</p>
        <p>{row.answer.outcome==="no_opportunity"?"Não houve oportunidade de observar.":"Observação relatada."}</p>
        {row.answer.note&&<p className="whitespace-pre-wrap">{row.answer.note}</p>}
      </div>}
      {row.review&&row.reviewedAt&&<p className="whitespace-pre-wrap"><strong>Orientação médica registrada em {stamp(row.reviewedAt)}:</strong> {row.review.orientation}</p>}
      {row.workflowStatus==="awaiting_review"&&(review?.id===row.id?<div className="grid gap-2">
        <label className="grid gap-1">Minha orientação
          <Textarea value={review.orientation} onChange={e=>setReview({id:row.id,orientation:e.target.value})} rows={3} maxLength={1200} />
        </label>
        <Button type="button" disabled={!review.orientation.trim()||busy} onClick={()=>void act(()=>change(row.id,"review",review.orientation))}>Gravar revisão médica</Button>
      </div>:<Button type="button" size="sm" disabled={busy} onClick={()=>setReview({id:row.id,orientation:""})}>Revisar resposta</Button>)}
      {row.workflowStatus==="pending"&&<div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void act(()=>change(row.id,"send_failed"))}>Registrar tentativa de envio falha</Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void act(()=>change(row.id,"delivery_uncertain"))}>Registrar envio não confirmado</Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void act(()=>change(row.id,"manual_send_reported"))}>Confirmar que fiz envio manual</Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void act(()=>change(row.id,"renew"))}>Trocar link e invalidar o anterior</Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void act(()=>change(row.id,"revoke"))}>Revogar acesso</Button>
      </div>}
    </article>)}
  </section>;
}
