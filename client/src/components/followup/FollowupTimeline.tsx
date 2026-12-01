import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { buildFollowupTimeline, changeActions, followupToday, type ChangeDetails } from "@shared/followup-timeline";

type ChangeDraft=ChangeDetails & {id:string};
const empty={day:"",medication:"",action:"increase",source:"",note:""} satisfies ChangeDetails;
const showDay=(day:string)=>day.split("-").reverse().join("/");
const stamp=(date:string)=>new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Recife",dateStyle:"short",timeStyle:"short"}).format(new Date(date));
type Props={ changes:Parameters<typeof buildFollowupTimeline>[0]; replies:Parameters<typeof buildFollowupTimeline>[1];
  limited:boolean; busy:boolean; onSave:(value:ChangeDraft)=>Promise<void> };
export function FollowupTimeline({changes,replies,limited,busy,onSave}:Props) {
  const {days,undated,hasCloseChanges}=buildFollowupTimeline(changes,replies);
  const [draft,setDraft]=useState<ChangeDetails>(empty);
  const [message,setMessage]=useState("");
  const [saving,setSaving]=useState(false);
  const [attempted,setAttempted]=useState<ChangeDraft|null>(null);
  const savingLock=useRef(false);
  const uid=useId();
  const locked=saving||busy;
  async function save() {
    if(locked||savingLock.current) return;
    const input=attempted??{...draft,id:crypto.randomUUID()};
    savingLock.current=true;
    setAttempted(input);
    setSaving(true);setMessage("");
    try {
      await onSave(input);
      setAttempted(null);
      setDraft(empty);
      setMessage("Mudança registrada.");
    } catch {setMessage("Não consegui confirmar. Tente confirmar o mesmo registro; isso não cria uma cópia.");}
    finally {savingLock.current=false;setSaving(false);}
  }
  const onUpdate=(patch:Partial<ChangeDetails>)=>{
    if(attempted) return;
    setDraft({...draft,...patch});
  };
  const canSave=!locked && draft.day && draft.day<=followupToday() && draft.source.trim() && draft.medication.trim();
  const renderObservation=(o:typeof undated[number])=><li key={o.id} className="rounded-md border p-3">
    <p className="font-medium">{o.respondent==="teacher"?"Escola":"Família"} · {o.sourceLabel}</p>
    <p className="text-xs text-muted-foreground">Identidade declarada · resposta recebida em {stamp(o.answeredAt)}</p>
    {o.outcome==="no_opportunity"&&<p>Não houve oportunidade de observar.</p>}
    {o.note&&<p className="whitespace-pre-wrap break-words">{o.note}</p>}
  </li>;
  return <details className="rounded-lg border p-3 space-y-3" data-testid="followup-timeline">
    <summary className="cursor-pointer text-sm font-semibold">Linha do tempo de mudanças e relatos</summary>
    <p className="text-sm text-muted-foreground">Compare o dia da mudança com o dia observado, não com o envio da resposta. A sequência não define a causa nem muda o tratamento.</p>
    {hasCloseChanges&&<p className="rounded-md bg-muted p-2 text-sm">Há mudanças com até três dias de intervalo na lista. Uma observação próxima não permite distinguir o efeito de cada mudança.</p>}
    {limited&&<p className="text-sm">Visão parcial: até 60 mudanças e 60 combinados carregados. Datas ausentes desta lista não significam que nada aconteceu.</p>}
    {!days.length&&!undated.length&&<p className="text-sm">Ainda não há mudanças registradas nem respostas nesta lista.</p>}
    <ol className="space-y-3" aria-label="Dias com mudanças ou relatos">
      {days.map(g=><li key={g.day} className="space-y-2 border-l-2 border-primary/40 pl-3 text-sm" data-testid="followup-timeline-day">
        <h3 className="font-semibold"><time dateTime={g.day}>{showDay(g.day)}</time></h3>
        {g.changes.length+g.observations.length>1&&<p className="text-xs text-muted-foreground">Mesmo dia. A ordem dentro do dia não foi estabelecida.</p>}
        <ul className="space-y-2">
          {g.changes.map(c=><li key={c.id} className="rounded-md border p-3">
            <p className="font-medium">{changeActions[c.action]} · {c.medication}</p>
            <p>Informado por: {c.source}</p>
            <p className="text-xs text-muted-foreground">Registrado pela conta médica em {stamp(c.recordedAt)}</p>
            {c.note&&<p className="whitespace-pre-wrap break-words">{c.note}</p>}
          </li>)}
          {g.observations.map(renderObservation)}
        </ul>
      </li>)}
    </ol>
    {undated.length>0&&<section aria-labelledby={uid} className="space-y-2 text-sm">
      <h3 id={uid} className="font-semibold">Sem dia observado ou sem oportunidade</h3>
      <ul className="space-y-2">{undated.map(renderObservation)}</ul>
    </section>}
    <details className="rounded-md bg-muted/40 p-3">
      <summary className="cursor-pointer text-sm font-medium">Registrar mudança já realizada</summary>
      <p className="mt-2 text-xs text-muted-foreground">Registre o que foi feito ou relatado, não um plano. Nada é enviado e a prescrição não é alterada.</p>
      <fieldset disabled={locked||Boolean(attempted)} className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <label className="grid gap-1">Dia da mudança
          <Input type="date" min="1900-01-01" max={followupToday()} value={draft.day} onChange={e=>onUpdate({day:e.target.value})}/>
        </label>
        <label className="grid gap-1">Medicação ou produto
          <Input maxLength={160} value={draft.medication} onChange={e=>onUpdate({medication:e.target.value})}/>
        </label>
        <label className="grid gap-1">O que mudou
          <select className="rounded border bg-background px-2 py-1" value={draft.action} onChange={e=>onUpdate({action:e.target.value as ChangeDetails["action"]})}>
            {Object.entries(changeActions).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Quem informou a mudança
          <Input maxLength={120} value={draft.source} onChange={e=>onUpdate({source:e.target.value})}/>
        </label>
        <label className="grid gap-1 sm:col-span-2">Detalhe relatado (opcional)
          <Textarea maxLength={1000} rows={2} value={draft.note} onChange={e=>onUpdate({note:e.target.value})}/>
        </label>
      </fieldset>
      <Button className="mt-3" type="button" disabled={!canSave} onClick={()=>void save()}>
        {saving?"Confirmando…":attempted?"Confirmar o mesmo registro":"Salvar mudança"}
      </Button>
      {message&&<p role="status" className="mt-2 text-sm">{message}</p>}
    </details>
  </details>;
}
