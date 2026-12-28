import { useState } from "react";
import { buildRoute, stationCard } from "@/features/amanda/circuito60";
import { bandFor, clinicalLines, compareContext, putReport, type FioBand, type FioReport, type FioSource, type FioState, type FioVisit } from "./core";

const cases: Record<FioBand, {name:string; months:number; task:string; priority:string; before:string; after:string; support:string}> = {
  primeiros: {name:"Primeiros anos · 1–5",months:48,task:"Pedir ajuda para abrir um pote",priority:"Comunicação durante a rotina",before:"Mostrou o pote depois de um convite",after:"Mostrou o pote antes do convite",support:"Um convite verbal"},
  escola: {name:"Escola e rotina · 6–11",months:96,task:"Começar a organizar a mochila",priority:"Organizar materiais",before:"Começou com a lista visual e dois lembretes",after:"Começou com a mesma lista, sem lembretes",support:"Lista visual e dois lembretes"},
  adolescente: {name:"Minha rotina, minha voz · 12–17",months:156,task:"Começar a tarefa planejada",priority:"Organizar a rotina de estudos",before:"Começou depois de um aviso combinado",after:"Consultou o horário e começou sem aviso",support:"Um aviso combinado"},
};
const dates = {inicial:"2026-12-08",retorno:"2026-12-12"};
const input = "mt-1 block w-full rounded-md border bg-background p-2";
const action = "rounded-md border px-3 py-2 focus-visible:outline focus-visible:outline-2";
const familyStates: readonly FioState[] = ["","sozinho","com ajuda","não observei","não se aplica","prefiro não responder"];
const clinicalStates: readonly FioState[] = ["","sozinho","com ajuda","não demonstrou nesta oportunidade","recusou","sem oportunidade"];

export default function FioClinicoPreview() {
  const [band,setBand] = useState<FioBand>("primeiros");
  return <main className="mx-auto max-w-3xl space-y-5 p-4 pb-20">
    <h1 className="text-2xl font-bold">Fio Clínico · prévia sintética</h1>
    <p>Observação autoral, sem validação psicométrica. Apenas simulação. Não insira dados de pacientes. Nada é enviado, gravado ou vinculado.</p>
    <label className="block">Experiência fictícia
      <select className={input} aria-label="Experiência fictícia" value={band} onChange={event => setBand(event.target.value as FioBand)}>
        {Object.entries(cases).map(([id,c]) => <option key={id} value={id}>{c.name}</option>)}
      </select>
    </label>
    <Journey key={band} band={band}/>
  </main>;
}

function Journey({band}:{band:FioBand}) {
  const c = cases[band];
  const [visit,setVisit] = useState<FioVisit>("inicial");
  const [view,setView] = useState<FioSource | "PRÉ">("responsável");
  const [reports,setReports] = useState<FioReport[]>([]);
  const [selected,setSelected] = useState("");
  const [withoutMaterial,setWithoutMaterial] = useState(false);
  const route = buildRoute({months:c.months,resources:{tablet:!withoutMaterial,materialBox:!withoutMaterial}});
  const choices = route?.stations.filter(s => s.status === "ativa" && s.domain !== null && !s.childScreen) ?? [];
  const station = choices.find(s => s.id === selected);
  const card = station && stationCard(station);
  const record = reports.find(r => r.source === view && r.visit === visit);
  const sources: (FioSource | "PRÉ")[] = band === "adolescente" ? ["responsável","adolescente","observação da assistente","PRÉ"] : ["responsável","observação da assistente","PRÉ"];
  if (bandFor(c.months) !== band) return null;
  return <section className="space-y-4">
    <label className="block">Momento da simulação
      <select className={input} aria-label="Momento da simulação" value={visit} onChange={e=>{setVisit(e.target.value as FioVisit);setSelected("");}}>
        <option value="inicial">Primeira consulta</option><option value="retorno">Retorno</option>
      </select>
    </label>
    <fieldset className="flex flex-wrap gap-2"><legend>Simular papel (não é autenticação)</legend>
      {sources.map(source=><button type="button" key={source} className={action} aria-pressed={view===source} onClick={()=>setView(source)}>{source}</button>)}
    </fieldset>
    {view==="PRÉ" ? <section aria-label="Resumo sintético para o médico" className="space-y-2 rounded-lg border p-3">
      <h2 className="font-semibold">Resumo PRÉ · somente simulação</h2>
      {clinicalLines(reports,visit).length ? <ul className="list-disc pl-5">{clinicalLines(reports,visit).map(line=><li key={line}>{line}</li>)}</ul> : <p>Sem fonte revisada neste momento.</p>}
      {visit==="retorno" && sources.filter(s=>s!=="PRÉ").map(source=><p key={source}><strong>{source}: </strong>{compareContext(reports.find(r=>r.source===source&&r.visit==="inicial"),reports.find(r=>r.source===source&&r.visit==="retorno"))}</p>)}
    </section> : <>
      {view==="observação da assistente" && <fieldset className="space-y-2 rounded-lg border p-3">
        <legend>Estação existente do Amanda</legend>
        <p>Sem associação clínica aprovada com a prioridade familiar; escolha manual, só para ensaio mediado.</p>
        <label className="block"><input type="checkbox" checked={withoutMaterial} onChange={event=>{setWithoutMaterial(event.target.checked);setSelected("");}} /> Sem tablet e caixa nesta simulação</label>
        <label className="block">Estação mediada disponível<select className={input} aria-label="Estação mediada disponível" value={selected} onChange={e=>setSelected(e.target.value)}>
          <option value="">Seguir sem estação</option>{choices.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
        </select></label>
        {card && <p><strong>Material:</strong> {card.material}. <strong>Diga:</strong> {card.script}. <strong>Pare:</strong> {card.stopSignals}</p>}
      </fieldset>}
      <ReportForm key={`${view}-${visit}-${selected}`} initial={record && (view !== "observação da assistente" || record.situation === station?.title) ? record : {
        source:view, visit, date:dates[visit], context:view==="observação da assistente"?"clínica":"casa",
        situation:view==="observação da assistente"?station?.title??"":c.task, priority:"", example:"", state:"", support:"",
      }} choices={c} disabled={view==="observação da assistente"&&!station} onReview={item=>setReports(prev=>putReport(prev,item))}/>
      {record && view!=="observação da assistente" && <section aria-label="Cartão desta fonte" className="space-y-2 rounded-lg border p-3">
        <h2 className="font-semibold">Seu cartão desta simulação</h2>
        <p><strong>O que queremos conversar:</strong> {record.priority||"Prioridade não informada."}</p>
        <p><strong>Exemplo do dia a dia:</strong> {record.example||"Nenhum exemplo informado."}</p>
        <p><strong>O que vale observar até o retorno:</strong> {record.example ? "Se essa mesma situação acontecer naturalmente, note se houve ajuda e de que tipo." : "Se quiser, traga um exemplo espontâneo do dia a dia. Não é tarefa obrigatória."}</p>
      </section>}
    </>}
  </section>;
}

function ReportForm({initial,choices,disabled,onReview}:{initial:FioReport;choices:typeof cases[FioBand];disabled:boolean;onReview:(r:FioReport)=>void}) {
  const [r,set] = useState(initial);
  const patch = (value: Partial<FioReport>)=>set(prev=>({...prev,...value}));
  const clinical = r.source==="observação da assistente";
  return <form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!disabled)onReview(r);}}>
    <fieldset disabled={disabled} className="space-y-3">
      {r.source!=="observação da assistente" && <>
        <label className="block">O que quer conversar?<select className={input} aria-label="O que quer conversar?" value={r.priority} onChange={e=>patch({priority:e.target.value})}><option value="">Pular</option><option>{choices.priority}</option></select></label>
        <label className="block">Onde ocorreu?<select className={input} aria-label="Onde ocorreu?" value={r.context} onChange={e=>patch({context:e.target.value})}><option>casa</option><option>escola</option><option value="">Não informado</option></select></label>
      </>}
      <p>Situação: {r.situation || "Sem estação escolhida"}</p>
      <label className="block">O que aconteceu?<select className={input} aria-label="O que aconteceu?" value={r.state} onChange={e=>patch({state:e.target.value as FioState,example:"",support:""})}>{(clinical?clinicalStates:familyStates).map(v=><option key={v} value={v}>{v||"Pular"}</option>)}</select></label>
      <label className="block">Exemplo fictício<select className={input} aria-label="Exemplo fictício" value={r.example} disabled={r.state!=="sozinho"&&r.state!=="com ajuda"} onChange={e=>patch({example:e.target.value})}><option value="">Sem exemplo</option><option>{clinical?"Fez parte da atividade na estação escolhida":r.visit==="inicial"?choices.before:choices.after}</option></select></label>
      <label className="block">Apoio observado<select className={input} aria-label="Apoio observado" value={r.support} disabled={r.state!=="sozinho"&&r.state!=="com ajuda"} onChange={e=>patch({support:e.target.value})}><option value="">Não informado</option><option>{clinical?"Modelo do adulto":choices.support}</option><option>Lista visual</option><option>Sem lembrete adicional</option></select></label>
      <button className={action} type="submit">Conferir e manter nesta simulação</button>
    </fieldset>
  </form>;
}
