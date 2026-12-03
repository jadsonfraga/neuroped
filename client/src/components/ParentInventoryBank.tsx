import { useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { faixasEtarias, queixas } from "@/data/scaleFilter";
import { readFilterUrlState } from "@/lib/filterUrlState";
import { PARENT_REVIEW_SEARCH_LIMIT, parentInventoryBank, parentInventoryAgeLabel, resolveParentInventoryAge, recommendParentReview, selectParentInventories, type ParentInventory } from "@/lib/parentInventorySelector";

const fieldClass = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";
const buttonClass = "min-h-11 rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50";

function signalLabel(id: string) {
  return parentInventoryBank.inventories.find(item => item.filterSignal.id === id)?.filterSignal.label ?? "sinal indisponível";
}

export default function ParentInventoryBank() {
  const [profile] = useState(() => readFilterUrlState({
    queixaIds: new Set(queixas.map(q => q.id)), ageBandIds: new Set(faixasEtarias.map(b => b.id)),
  }));
  const [fields, setFields] = useState(profile.exactAge ?? {years:"", months:""});
  const [band, setBand] = useState("");
  const [complaints, setComplaints] = useState<string[]>(profile.queixas ?? []);
  const [search, setSearch] = useState("");
  const [signals, setSignals] = useState<string[]>([]);
  const [setting, setSetting] = useState("");
  const [confirmedRespondent, setConfirmedRespondent] = useState(!profile.respondente || profile.respondente === "pais");
  const [view, setView] = useState<ParentInventory | null>(null);
  const previewButtons = useRef(new Map<string, HTMLButtonElement>());
  const returnFocusTo = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (view || !returnFocusTo.current) return;
    previewButtons.current.get(returnFocusTo.current)?.focus();
    returnFocusTo.current = null;
  }, [view]);
  const age = resolveParentInventoryAge(fields, band);
  const signalSet = selectParentInventories({age, complaints, setting});
  const activeSignals = signalSet.filter(x => signals.includes(x.filterSignal.id));
  const remainingSignals = signalSet.filter(x => !signals.includes(x.filterSignal.id));
  const reviewResult = recommendParentReview({age, complaints, signals, search, setting, respondent:confirmedRespondent ? "pais" : "incompatível", purpose:"revisao"});
  const rows = reviewResult.matched;
  const knownComplaints = useMemo(() => new Set(parentInventoryBank.inventories.map(i => i.filterSignal.complaintId)), []);
  const mismatchedComplaint = complaints.some(q => !knownComplaints.has(q));
  function resetForm() { setView(null); }
  function updateAge(part: "years" | "months", value: string) {
    setFields(previous => ({...previous,[part]:value}));
    setBand(""); setSignals([]); resetForm();
  }
  return <section data-testid="parent-inventory-bank" className="min-w-0 space-y-4">
    <div className="rounded-2xl border border-primary/30 bg-card p-4">
      <h2 className="text-lg font-bold">Banco de questionários para os pais</h2>
      <p className="mt-1 text-sm text-muted-foreground">{parentInventoryBank.inventories.length} questionários autorais para revisão, dos 12 meses aos 19 anos completos. Não validados e separados do pódio clínico. A prévia não salva, envia nem analisa respostas.</p>
    </div>
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="min-w-0 text-sm font-semibold">Anos completos
          <input className={fieldClass} inputMode="numeric" value={fields.years === "?" ? "" : fields.years} maxLength={3} aria-invalid={age.kind==="invalid"} onChange={e=>updateAge("years",e.target.value)} />
        </label>
        <label className="min-w-0 text-sm font-semibold">Meses adicionais
          <input className={fieldClass} inputMode="numeric" value={fields.months === "?" ? "" : fields.months} maxLength={3} aria-invalid={age.kind==="invalid"} onChange={e=>updateAge("months",e.target.value)} />
        </label>
        <label className="min-w-0 text-sm font-semibold">Ou escolha uma das 11 faixas
          <select className={fieldClass} value={band} onChange={e=>{setBand(e.target.value);setFields({years:"",months:""});setSignals([]);resetForm();}}>
            <option value="">Selecione uma faixa</option>
            {parentInventoryBank.ageGroups.map(b=><option key={b.minMonths} value={String(b.minMonths)}>{b.label}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">Queixa principal
          <select className={fieldClass} value={complaints.length===1?complaints[0]:complaints.length?"multiple":""} onChange={e=>{setComplaints(e.target.value ? [e.target.value] : []);setSignals([]);resetForm();}}>
            <option value="">Todos os temas deste banco</option>
            {complaints.length>1&&<option value="multiple" disabled>{complaints.length} queixas trazidas do Filtro Geral</option>}
            {queixas.filter(q=>knownComplaints.has(q.id)||complaints.includes(q.id)).map(q=><option key={q.id} value={q.id}>{q.label}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">Contexto observado
          <select className={fieldClass} value={setting} onChange={e=>{setSetting(e.target.value);setSignals([]);resetForm();}}>
            <option value="">Qualquer contexto</option>
            <option value="casa">Em casa</option>
            <option value="escola">Na escola, com o responsável presente</option>
            <option value="comunidade">Na comunidade</option>
            <option value="saude">Em atendimento ou preparo de saúde</option>
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">Sinal ou situação
          <select className={fieldClass} value="" disabled={!confirmedRespondent||!remainingSignals.length} onChange={e=>{
            const next = e.target.value;
            if (!next) return;
            setSignals(previous => previous.includes(next) ? previous : [...previous, next]);
            resetForm();
          }}>
            <option value="">Adicionar um sinal compatível</option>
            {remainingSignals.map(item=><option key={item.filterSignal.id} value={item.filterSignal.id}>{item.filterSignal.label}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">Buscar nas perguntas
          <input className={fieldClass} value={search} maxLength={PARENT_REVIEW_SEARCH_LIMIT} placeholder="Ex.: lancheira" onChange={e=>{setSearch(e.target.value);resetForm();}} />
        </label>
      </div>
      {confirmedRespondent && activeSignals.length > 0 && <ul aria-label="Sinais selecionados" className="flex flex-wrap gap-2">
        {activeSignals.map(item => <li key={item.filterSignal.id}>
          <button type="button" className={buttonClass} aria-label={`Remover ${item.filterSignal.label}`} onClick={()=>{
            setSignals(previous => previous.filter(id => id !== item.filterSignal.id));
            resetForm();
          }}>{item.filterSignal.label} ×</button>
        </li>)}
      </ul>}
      {!confirmedRespondent&&<p className="text-sm">O perfil original usa outro respondente. <button type="button" className={buttonClass} onClick={()=>setConfirmedRespondent(true)}>Ver questionários para os pais</button></p>}
      <p role="status" className="text-sm text-muted-foreground">
        {age.kind==="invalid" ? "Confira a idade: informe anos completos e meses de 0 a 11, até 19 anos e 11 meses." :
         age.kind==="unspecified" ? (profile.ageBand ? "A faixa ampla do Filtro Geral não é usada como idade exata. Escolha uma das 11 faixas ou informe a idade." : "Informe a idade ou escolha uma faixa para listar os questionários.") :
         age.kind==="exact"&&age.months<12 ? "Este lote começa aos 12 meses. Não há questionários sugeridos para essa idade." :
         !confirmedRespondent ? "Nenhuma sugestão enquanto o respondente não for confirmado." :
         rows.length ? `${rows.length} questionário(s) para revisão · ${parentInventoryAgeLabel(age)}.` :
           "Nenhum questionário corresponde a este perfil. Os critérios não foram ampliados automaticamente."}
      </p>
      {reviewResult.targeted && confirmedRespondent && <div data-testid="parent-review-choice" className="space-y-1 text-sm">
        <p className="font-semibold">Seleção para revisão descritiva</p>
        {reviewResult.choices.length > 0 ? <ul className="list-disc pl-5">
          {reviewResult.choices.map(item=><li key={item.id}><strong>{item.title}</strong>: {item.filterSignal.label}; idade em {item.age.label}{setting ? ", contexto compatível" : ""}.</li>)}
        </ul> : <p>{rows.length && age.kind === "band" ? "Informe a idade exata ou selecione um sinal antes de indicar uma prévia." : reviewResult.needsSpecificSignal ? "Qual situação você quer esclarecer? Selecione um ou mais sinais compatíveis acima." : "Nenhum questionário adequado a este recorte."}</p>}
        {reviewResult.conflictingSignals.length > 0 && <p role="status">Confirme os sinais com informações contraditórias. {reviewResult.conflictingSignals.map(signalLabel).join(", ")}.</p>}
        {reviewResult.uncoveredSignals.length > 0 && <p>Sinais sem cobertura nesta seleção: {reviewResult.uncoveredSignals.map(signalLabel).join(", ")}.</p>}
        <p>{reviewResult.questionCount} perguntas na seleção. Fora da seleção: {reviewResult.uncovered.map(q=>queixas.find(x=>x.id===q)?.label ?? q).join(", ") || "nenhuma queixa selecionada sem cobertura"}. O banco não apresenta resultado clínico.</p>
      </div>}
      {mismatchedComplaint&&<p className="text-sm text-muted-foreground">Pelo menos uma queixa selecionada não tem cobertura neste lote autoral.</p>}
    </div>
    {view ? <InventoryPreview key={view.id} item={view} dismiss={() => { returnFocusTo.current = view.id; resetForm(); }} /> :
      <ul className="grid min-w-0 gap-3 sm:grid-cols-2">
        {rows.map(item=><li data-testid="parent-inventory-card" key={item.id} className="min-w-0 break-words rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-semibold text-muted-foreground">{item.domain} · {item.age.label} · {item.questions.length} perguntas</p>
          <h3 className="mt-1 font-bold">{item.title}</h3>
          <p className="my-2 text-sm text-muted-foreground">{item.filterSignal.label}</p>
          <button type="button" ref={button => {
            if (button) previewButtons.current.set(item.id, button);
            else previewButtons.current.delete(item.id);
          }} className={buttonClass} aria-label={`Prévia: ${item.title}`} onClick={()=>setView(item)}>Abrir prévia</button>
        </li>)}
      </ul>}
  </section>;
}

function InventoryPreview({item,dismiss}:{item:ParentInventory;dismiss:()=>void}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { titleRef.current?.focus(); }, []);
  const [responses, setResponses] = useState<Record<number,string>>({});
  const [review, setReview] = useState(false);
  const complete = item.questions.every((_,i)=>Boolean(responses[i]));
  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); if (complete) setReview(true); }
  return <div className="space-y-3 rounded-2xl border border-primary/30 bg-card p-4">
    <h3 ref={titleRef} tabIndex={-1} className="font-bold">{item.title}</h3>
    <p className="text-sm text-muted-foreground">Pense nos últimos {item.recallDays} dias. Não provoque situações para testar. {item.contextNote} Use respostas fictícias nesta prévia.</p>
    <p className="text-sm text-muted-foreground">Sem pontuação, sem envio e sem monitoramento de urgências.</p>
    {review ? <div data-testid="parent-inventory-summary" className="space-y-3">
      <h4 className="font-semibold">Respostas da prévia</h4>
      <dl className="space-y-2">{item.questions.map((q,i)=><div key={q}><dt className="text-sm font-semibold">{q}</dt><dd className="text-sm">{responses[i]}</dd></div>)}</dl>
      <button type="button" className={buttonClass} onClick={()=>setReview(false)}>Editar respostas</button>
    </div> : <form data-testid="parent-inventory-form" className="space-y-3" onSubmit={submit}>
      {item.questions.map((q,i)=><fieldset key={q} className="space-y-1 rounded-xl border border-border p-3">
        <legend className="font-semibold">{q}</legend>
        {parentInventoryBank.responseOptions.map(option=><label key={option} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
          <input type="radio" name={`${item.id}-${i}`} value={option} checked={responses[i]===option} onChange={()=>setResponses(previous=>({...previous,[i]:option}))} />
          <span>{option}</span>
        </label>)}
      </fieldset>)}
      <button type="submit" className={buttonClass} disabled={!complete}>Revisar respostas</button>
    </form>}
    <button type="button" className={buttonClass} onClick={dismiss}>Fechar prévia</button>
  </div>;
}
