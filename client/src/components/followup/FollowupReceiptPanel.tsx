import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { authFetch } from "@/lib/authClient";

type Item = { id:string;appointmentId:string|null;respondent:string;dueAt:string;answeredAt:string };
export function FollowupReceiptPanel({clinicId}:{clinicId:string}) {
  const [items,setItems]=useState<Item[]|null>(null);
  const [status,setStatus]=useState("");
  const [working,setWorking]=useState(false);
  const [provider,setProvider]=useState("");
  const [choices,setChoices]=useState<Array<{id:string;name:string}>>([]);
  const busy=useRef(false);
  const path="/api/operations/followup-receipts?"+new URLSearchParams({clinicId,...(provider ? {provider}: {})});
  async function run(id?:string) {
    if(busy.current) return;
    busy.current=true; setWorking(true);setStatus("");
    try {
      if(id) {
        const saved=await authFetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
        if (!saved.ok) throw new Error("RECEIPT_UNCONFIRMED");
        setStatus("Recebimento registrado. A revisão médica continua pendente quando ainda não foi realizada.");
      }
      const response=await authFetch(path);
      const record=await response.json();
      if (response.status===409 && record.code==="PROVIDER_SELECTION_REQUIRED" && Array.isArray(record.providers)) {
        setItems(null);setChoices(record.providers);setStatus("Selecione o profissional antes de consultar.");return;
      }
      if (!response.ok) throw new Error("RECEIPTS_UNAVAILABLE");
      setItems(record.data);
    }catch {setItems(null);setStatus("Não foi possível confirmar. Atualize a lista para conferir o estado.");}
    finally{busy.current=false;setWorking(false);}
  }
  return <section className="rounded-xl border bg-card p-4 space-y-3" aria-label="Recepção de combinados" data-testid="followup-receipts">
    <h2 className="font-semibold">Recebimentos pós-consulta</h2>
    <p className="text-sm text-muted-foreground">Confirme a chegada da resposta. O conteúdo e a decisão clínica ficam com o médico.</p>
    {choices.length>0&&<label className="text-sm grid gap-1">Profissional
      <select className="rounded border bg-background p-2" value={provider} onChange={e=>{setProvider(e.target.value);setItems(null);setStatus("");}}>
        <option value="">Selecione</option>
        {choices.map(choice=><option key={choice.id} value={choice.id}>{choice.name}</option>)}
      </select>
    </label>}
    <Button type="button" variant="outline" disabled={working||(choices.length>0&&!provider)} onClick={()=>void run()}>Consultar recebimentos</Button>
    {status&&<p role="status" className="text-sm">{status}</p>}
    {items?.length===0&&<p className="text-sm">Não há recebimentos para confirmar neste momento.</p>}
    {items?.map(item=><p className="flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm" key={item.id}>
      <span>Retorno de {item.respondent==="teacher"?"professor(a)":"responsável"} em {new Date(item.answeredAt).toLocaleString("pt-BR")} · {item.id.slice(0,8)}</span>
      <Button type="button" disabled={working} variant="outline" size="sm" onClick={()=>void run(item.id)}>Confirmar recebimento</Button>
    </p>)}
  </section>;
}
