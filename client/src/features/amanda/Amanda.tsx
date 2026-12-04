import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TabletExamActivity } from "@/components/TabletExamCard";
import { ParticipantPace } from "@/components/AssistantAccess";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { emptyAssistantObservation } from "@/lib/assistantObservation";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { EonSingleMission } from "@/features/eon-digital/EonDigital";
import { Direct5ChildView } from "@/features/direct5/Direct5";
import { AMANDA_VERSION, amandaDomains, amandaElapsed, amandaFocusOptions, amandaPlan, focusAmandaPlan, type AmandaFocus, type AmandaPlan, type AmandaStep, type NeonatalBand } from "./plan";

const outcomes = ["Observado após convite", "Observado espontaneamente", "Observado com apoio", "Não demonstrou nesta oportunidade", "Sem oportunidade de observar", "Preferiu parar ou não realizar", "Não aplicado · etapa pulada"] as const;
const formats = ["Toque da criança", "Escolha da criança registrada pela aplicadora", "Fala", "Gesto ou olhar", "CAA habitual", "Escrita", "Ação corporal", "Combinação de formas", "Sem resposta"] as const;
const understanding = ["Compreensão suficiente nesta tarefa", "Precisou de demonstração ou reformulação", "Compreensão não confirmada", "Não foi possível verificar"] as const;
const supportTypes = ["Sem apoio adicional", "Repetição ou reformulação", "Demonstração", "Mediação de acesso à resposta", "Mais de um tipo de apoio"] as const;
const modes = { mediated: "Mediada · tablet só como guia", tablet: "Atividade no tablet", mixed: "Conversa ou atividade guiada" };
type Observation = { outcome: string; format: string; access: string; support: string; note: string };
const blank: Observation = { outcome: "", format: "", access: "", support: "", note: "" };
const hasRecord = (entry: Observation) => Object.values(entry).some(value => value.trim() !== "");
const field = "mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-foreground";
const noNote = () => undefined;
const leaveAmanda = (href: string, active: string, sessionInvalid = false) => {
  if (sessionInvalid) return false;
  const target = new URL(href, active);
  return target.origin !== new URL(active).origin || (target.hash.startsWith("#/") ? target.hash.slice(1) : target.pathname).split("?")[0] !== "/amanda";
};

export default function Amanda() {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinicId } = useClinic();
  const scope = JSON.stringify([user?.id, user?.role, accessMode, isAuthenticated, activeClinicId, getAuthSessionEpoch()]);
  return <AmandaSession key={scope} />;
}

function Stimulus({ station }: { station: AmandaStep }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!station.stimulus && !station.mission) return null;
  return <>
    <Button ref={trigger} variant="outline" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>Mostrar estímulo à criança</Button>
    <dialog ref={dialog} aria-label="Tela da criança" className="m-auto max-h-[92dvh] w-11/12 max-w-3xl overflow-auto rounded-2xl bg-background p-4 text-foreground backdrop:bg-slate-900"
      onClose={() => { setOpen(false); trigger.current?.focus(); }}>
      {open && <ParticipantPace closeLabel="Voltar à aplicadora" onClose={() => dialog.current?.close()}>
        {station.mission && <EonSingleMission mission={station.mission} />}
        {station.model && <div className="mx-auto mt-4 w-fit rounded-xl border p-4 text-center">
          <p className="text-sm">Modelo</p><span className="text-4xl">{station.model}</span>
        </div>}
        <div className="flex flex-wrap justify-center gap-4 py-6">
          {station.stimulus?.map((item, i) => <span key={i} className="rounded-xl border bg-card p-4 text-2xl font-semibold sm:text-4xl">{item}</span>)}
        </div>
      </ParticipantPace>}
    </dialog>
  </>;
}

function DirectStimulus({ task }: { task: NonNullable<AmandaStep["directTask"]> }) {
  const [open, setOpen] = useState(false);
  const [taps, setTaps] = useState<string[]>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <Button ref={trigger} variant="outline" onClick={() => { setTaps([]); setOpen(true); }}>Abrir tarefa DIRECT-5</Button>
    {open && <Direct5ChildView task={task} taps={taps} onTap={value => setTaps(previous => previous.length < 24 ? [...previous, value] : previous)}
      onBack={() => { setOpen(false); setTaps([]); requestAnimationFrame(() => trigger.current?.focus()); }} />}
  </>;
}

function ObservationFields({ record, update }: { record: Observation; update: (fieldName: keyof Observation, value: string) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm font-medium">O que aconteceu
        <select className={field} value={record.outcome} onChange={e => update("outcome", e.target.value)}>
          <option value="">Sem registro nesta etapa</option>{outcomes.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">Forma de resposta observada
        <select className={field} value={record.format} onChange={e => update("format", e.target.value)}>
          <option value="">Não registrada</option>{formats.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium sm:col-span-2">Compreensão da instrução
        <select className={field} value={record.access} onChange={e => update("access", e.target.value)}>
          <option value="">Não registrada</option>{understanding.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium sm:col-span-2">Apoio oferecido
        <select className={field} value={record.support} onChange={e => update("support", e.target.value)}>
          <option value="">Não registrado</option>{supportTypes.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium sm:col-span-2">Resposta observada e apoio
        <textarea className={field} rows={2} maxLength={600} value={record.note} onChange={e => update("note", e.target.value)} placeholder="Descreva o que ocorreu e o apoio efetivo, sem nomes." />
      </label>
    </div>
  );
}

function AmandaSession() {
  const [age, setAge] = useState("");
  const [focus, setFocus] = useState<AmandaFocus | "">("");
  const [neonatal, setNeonatal] = useState<NeonatalBand>("");
  const [plan, setPlan] = useState<AmandaPlan | null>(null);
  const [index, setIndex] = useState(0);
  const [review, setReview] = useState(false);
  const [timedNoteComplete, setTimedNoteComplete] = useState(false);
  const [records, setRecords] = useState<Record<string, Observation>>({});
  const [accumulated, setAccumulated] = useState(0);
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const heading = useRef<HTMLHeadingElement>(null);
  const agePlan = amandaPlan(age, neonatal);
  const focusOptions = agePlan ? amandaFocusOptions(agePlan) : [];
  const preview = agePlan ? focusAmandaPlan(agePlan, focus) : null;
  const elapsed = amandaElapsed(accumulated, since, now, (plan?.minutes ?? 45) * 60);
  const reached = Boolean(plan && elapsed >= plan.minutes * 60_000);
  const step = plan?.steps[index];
  const record = step ? records[step.id] ?? blank : blank;
  useSondaExitGuard(Boolean(plan), "Sair descarta o roteiro e suas anotações nesta aba. Deseja sair?", leaveAmanda);
  useEffect(() => {
    if (since === null || reached || review) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [since, reached, review]);
  useEffect(() => { if (plan) heading.current?.focus({ preventScroll: true }); }, [plan, index, review]);
  function begin() {
    if (!preview) return;
    const t = Date.now();
    setNow(t);
    setSince(t);
    setPlan(preview);
  }
  function pause() {
    const t = Date.now();
    setAccumulated(amandaElapsed(accumulated, since, t, (plan?.minutes ?? 45) * 60));
    setNow(t);
    setSince(null);
  }
  function resume() {
    const t = Date.now();
    setNow(t);
    setSince(t);
  }
  function finish() { pause(); setReview(true); }
  function update(fieldName: keyof Observation, value: string) {
    if (!step) return;
    setRecords(prev => ({ ...prev, [step.id]: { ...(prev[step.id] ?? blank), [fieldName]: value } }));
  }
  function advance() {
    if (!plan) return;
    if (index === plan.steps.length - 1) finish();
    else setIndex(index + 1);
  }
  function skip() {
    if (hasRecord(record)) return;
    update("outcome", "Não aplicado · etapa pulada");
    advance();
  }
  function reset() {
    if (!window.confirm("Descartar as anotações e iniciar outro roteiro?")) return;
    setPlan(null); setAge(""); setFocus(""); setNeonatal(""); setReview(false); setTimedNoteComplete(false); setIndex(0);
    setRecords({}); setSince(null); setAccumulated(0);
  }
  const displayMinutes = Math.floor(elapsed / 60_000);
  const displaySeconds = String(Math.floor((elapsed % 60_000) / 1000)).padStart(2, "0");
  return <section data-testid="amanda-workspace" className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
    <header className="space-y-2 rounded-2xl border bg-card p-5 sm:p-6">
      <p className="text-sm font-semibold text-primary">Avaliação direta · roteiro da equipe</p>
      <h1 className="text-3xl font-bold">Amanda</h1>
      <p>Uma seleção de atividades por idade, sem repetir baterias. Até 45 minutos, com pausa e encerramento antecipado. Apresente o convite, espere e só então ofereça apoio. Respeite a recusa.</p>
      <p className="text-sm text-muted-foreground">{AMANDA_VERSION}. Sem escore, diagnóstico ou substituição de exame presencial.</p>
    </header>
    <p role="note" className="rounded-xl border p-3 text-sm">Registro temporário: fica apenas nesta aba. Não use identificadores; nada é enviado ou salvo no prontuário. Trocar conta, clínica ou sair apaga as anotações.</p>
    {!plan && <div className="space-y-4 rounded-2xl border p-4">
      <label className="block max-w-xs font-medium">Idade em meses completos
        <input className={field} value={age} onChange={e => { setAge(e.target.value); setNeonatal(""); setFocus(""); }} inputMode="numeric" maxLength={3} autoComplete="off" />
      </label>
      {age !== "" && Number(age) === 0 && /^\d{1,3}$/.test(age) && <label className="block max-w-xs font-medium">Faixa nos primeiros dias
        <select className={field} value={neonatal} onChange={e => { setNeonatal(e.target.value as NeonatalBand); setFocus(""); }}>
          <option value="">Escolha a faixa</option><option value="early">Nascimento a 27 dias</option><option value="later">28 dias ou mais, ainda sem um mês completo</option>
        </select>
      </label>}
      {age && !preview && !/^0{1,3}$/.test(age) && <p role="status">Informe de 0 a 239 meses completos. Aos 20 anos, o dossiê não demonstra cobertura dedicada.</p>}
      {preview && <div className="space-y-2">
        <h2 className="font-semibold">{preview.band} · até {preview.minutes} min</h2>
        {preview.months < 24 && <p className="text-sm">Observação breve com cuidador. A tela é para a equipe, não para a criança; não prolongue para completar um tempo.</p>}
        <label className="block max-w-sm text-sm font-medium">O que você quer observar primeiro?
          <select className={field} value={focus} onChange={e => setFocus(e.target.value as AmandaFocus | "")}>
            <option value="">Sequência sugerida para a idade</option>
            {focusOptions.map(domain => <option key={domain} value={domain}>{amandaDomains[domain]}</option>)}
          </select>
        </label>
        <p className="text-sm text-muted-foreground">O foco muda a ordem, não a idade indicada nem o tempo máximo. A primeira etapa é mantida.</p>
        <ol aria-label="Sequência do roteiro" className="list-decimal space-y-1 pl-5 text-sm">{preview.steps.map(item =>
          <li key={item.id}>{item.title} · {item.minutes} min · {modes[item.mode]}</li>)}</ol>
      </div>}
      <Button className="min-h-11" disabled={!preview} onClick={begin}>Iniciar roteiro</Button>
    </div>}
    {plan && <div className="space-y-4 rounded-2xl border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium">{plan.band} · {displayMinutes}:{displaySeconds} / {plan.minutes} min</p>
        {!review && <div className="flex flex-wrap gap-2">
          {!reached && <Button variant="outline" className="min-h-11" onClick={since === null ? resume : pause}>{since === null ? "Retomar roteiro" : "Pausar roteiro"}</Button>}
          <Button variant="outline" className="min-h-11" onClick={finish}>Encerrar e revisar</Button>
        </div>}
      </div>
      {reached && !review && <p role="status" className="rounded-lg border p-3 font-medium">Tempo planejado atingido. Encerre e revise; você ainda pode anotar a última observação.</p>}
      {step && !review && !reached && since === null && <p role="status">Roteiro em pausa. Retome só quando a criança estiver disponível.</p>}
      {step && !review && !reached && since !== null && <div key={step.id} className="space-y-4" data-testid="amanda-step">
        <p className="text-sm text-muted-foreground">Etapa {index + 1} de {plan.steps.length} · {step.source} · {step.minutes} min previstos</p>
        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{step.title}</h2>
        <p className="text-sm">{modes[step.mode]}</p>
        <p><strong>Prepare: </strong>{step.setup}</p>
        <p><strong>Proponha: </strong>{step.prompt}</p>
        {step.spokenPrompt && <p><strong>Segunda amostra, só oral: </strong>Feche o estímulo antes de ler em voz alta: “{step.spokenPrompt}”</p>}
        <p><strong>Observe: </strong>{step.observe}</p>
        <p className="rounded-lg bg-muted p-3 text-sm"><strong>Limite: </strong>{step.limit}</p>
        {step.card && <TabletExamActivity card={step.card} note={emptyAssistantObservation} onNote={noNote} showNotes={false} />}
        {(step.stimulus || step.mission) && <Stimulus station={step} />}
        {step.directTask && <DirectStimulus task={step.directTask} />}
        <ObservationFields record={record} update={update} />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-11" disabled={index === 0} onClick={() => setIndex(index - 1)}>Anterior</Button>
          <Button variant="outline" className="min-h-11" onClick={skip} disabled={hasRecord(record)}>Pular sem aplicar</Button>
          <Button className="min-h-11" onClick={advance}>
            {index === plan.steps.length - 1 ? "Revisar roteiro" : "Próxima etapa"}
          </Button>
        </div>
      </div>}
      {review && <div className="space-y-4" data-testid="amanda-review">
        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Revisão para o médico</h2>
        <p>Resumo temporário, não salvo. Sem classificação global.</p>
        <p className="text-sm">{plan.months} meses completos · {focus ? amandaDomains[focus] : "Sequência sugerida para a idade"}</p>
        {reached && step && !timedNoteComplete && (
          <fieldset className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 font-semibold">Completar o registro da última atividade</legend>
            <p><strong>{step.title}</strong></p>
            <p className="text-sm">A aplicação terminou. Anote só o que já observou ou deixe sem registro. Não reapresente o estímulo.</p>
            <ObservationFields record={record} update={update} />
            <Button variant="outline" className="min-h-11" onClick={() => {
              setTimedNoteComplete(true);
              heading.current?.focus();
            }}>Concluir anotação</Button>
          </fieldset>
        )}
        <ul className="space-y-3">{plan.steps.map(item => {
          const entry = records[item.id];
          return <li key={item.id} className="break-words rounded-lg border p-3">
            <strong>{item.title}</strong> <span className="text-sm">· {item.source}</span>
            <p>{entry?.outcome || (entry && hasRecord(entry) ? "Anotação parcial · desfecho não registrado" : "Sem registro nesta etapa")}</p>
            {entry?.format && <p>Forma de resposta: {entry.format}</p>}
            {entry?.support && <p>Apoio: {entry.support}</p>}
            {entry?.access && <p>Compreensão: {entry.access}</p>}
            {entry?.note && <p className="whitespace-pre-wrap">{entry.note}</p>}
          </li>;
        })}</ul>
        <Button className="min-h-11" variant="outline" onClick={reset}>Descartar e iniciar outro roteiro</Button>
      </div>}
    </div>}
  </section>;
}
