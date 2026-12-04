import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TabletExamActivity } from "@/components/TabletExamCard";
import { AssistantAccess, ParticipantPace } from "@/components/AssistantAccess";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { emptyAssistantObservation } from "@/lib/assistantObservation";
import { guardWorkspaceTransition } from "@/lib/temporaryWorkspaceGuard";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { EonSingleMission } from "@/features/eon-digital/EonDigital";
import { Direct5ChildView } from "@/features/direct5/Direct5";
import { AMANDA_VERSION, amandaDomains, amandaElapsed, amandaFocusOptions, prepareAmandaPlan, amandaSwaps, focusAmandaPlan, swapAmandaStage, type AmandaFocus, type AmandaPlan, type AmandaStep, type NeonatalBand } from "./plan";
import { ArrowRight, ClipboardList, Compass, Eye, Flag, Map, MessageCircle, Route, Sparkles } from "lucide-react";
import { preloadSymbols, Stimulus as RecognitionPicture } from "@/features/visual-recognition/Stimulus";
import { amandaOutcomes as outcomes, amandaRecordState, blankAmandaObservation as blank, hasAmandaRecord as hasRecord, type AmandaObservation as Observation } from "./observation";
import { ChoiceCards } from "./ChoiceCards";
import "./amanda.css";

const formats = ["Toque da criança", "Escolha da criança registrada pela aplicadora", "Fala", "Gesto ou olhar", "CAA habitual", "Escrita", "Ação corporal", "Combinação de formas", "Sem resposta"] as const;
const understanding = ["Compreensão suficiente nesta tarefa", "Precisou de demonstração ou reformulação", "Compreensão não confirmada", "Não foi possível verificar"] as const;
const supportTypes = ["Sem apoio adicional", "Repetição ou reformulação", "Demonstração", "Mediação de acesso à resposta", "Mais de um tipo de apoio"] as const;
const modes = { mediated: "Mediada · tablet só como guia", tablet: "Atividade no tablet", mixed: "Conversa ou atividade guiada" };
const field = "mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-foreground";
const noNote = () => undefined;
const quickOutcomes = [
  { label: "Após o convite", value: outcomes[0] },
  { label: "Com apoio", value: outcomes[2] },
  { label: "Sem oportunidade", value: outcomes[4] },
  { label: "Preferiu parar", value: outcomes[5] },
] as const;

const leaveAmanda = (href: string, active: string, sessionInvalid = false) => {
  if (sessionInvalid) return false;
  const target = new URL(href, active);
  return target.origin !== new URL(active).origin || (target.hash.startsWith("#/") ? target.hash.slice(1) : target.pathname).split("?")[0] !== "/amanda";
};

export default function Amanda() {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinicId, isLoading: clinicLoading } = useClinic();
  const scope = JSON.stringify([user?.id, user?.role, accessMode, isAuthenticated, activeClinicId, getAuthSessionEpoch()]);
  return <AmandaSession key={scope} clinicLoading={clinicLoading} />;
}


function VerifiedPictures({ trial }: { trial: NonNullable<AmandaStep["visualTrial"]> }) {
  const [state, setState] = useState<{ urls?: Record<string, string>; failed?: boolean }>({});
  const [choice, setChoice] = useState<number | null>(null);
  const style = trial.artStyle ?? "sobrio";
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let loaded: Record<string, string> = {};
    void preloadSymbols([trial.targetId, ...trial.optionIds], controller.signal, style).then(urls => {
      if (!active) { Object.values(urls).forEach(URL.revokeObjectURL); return; }
      loaded = urls;
      setState({ urls });
    }, () => { if (active) setState({ failed: true }); });
    return () => {
      active = false;
      controller.abort();
      Object.values(loaded).forEach(URL.revokeObjectURL);
    };
  }, [trial, style]);
  if (state.failed) return <p role="alert">Não foi possível verificar as figuras. Volte à aplicadora; não registre isto como resposta.</p>;
  if (!state.urls) return <p role="status">Preparando as figuras…</p>;
  const picture = (id: string) => <RecognitionPicture id={id} urls={state.urls} child artStyle={style} onError={() => setState({ failed: true })} />;
  return <div data-testid="amanda-native-visual" className="space-y-3">
    {trial.mode === "pareamento" && <div className="mx-auto w-fit text-center">
      <p className="text-sm">Modelo</p><div className="amanda-picture">{picture(trial.targetId)}</div>
    </div>}
    <div className="flex flex-wrap justify-center gap-3" role="group" aria-label="Figuras para apresentar">
      {trial.optionIds.map((id, i) => trial.mode === "nomeacao"
        ? <div key={id} className="amanda-picture">{picture(id)}</div>
        : <button key={id} type="button" className="amanda-picture" aria-label={`Figura ${i + 1}`}
            aria-pressed={choice === i} onClick={() => setChoice(i)}>{picture(id)}</button>)}
    </div>
  </div>;
}

function CircuitMap({ plan, index, furthest, records }: { plan: AmandaPlan; index: number; furthest: number; records: Record<string, Observation> }) {
  return <div className="amanda-map rounded-2xl border p-3" role="region" aria-label="Mapa do circuito">
    <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Route aria-hidden="true" size={17} /> Mapa da aplicação</p>
    <ol className="amanda-map-grid grid gap-2">
      {plan.steps.map((item, i) => {
        const entry = records[item.id];
        const hasDetails = hasRecord(entry ?? blank);
        const state = entry?.outcome === "Não aplicado · etapa pulada" ? "Pulada"
          : entry?.outcome ? entry.outcome
          : hasDetails ? "Anotação parcial" : i <= furthest ? "Sem anotação" : "A seguir";
        return <li key={item.id} aria-current={index === i ? "step" : undefined} className="amanda-stop flex min-w-0 items-start gap-2 rounded-xl border p-2 text-sm">
          <span className="amanda-number" aria-hidden="true">{i + 1}</span>
          <span className="min-w-0 break-words"><strong className="block">{item.title}</strong><span className="text-xs">{index === i ? (hasDetails ? `Agora · ${state}` : "Agora") : state}</span></span>
        </li>;
      })}
    </ol>
  </div>;
}

type ParticipantControl = { onPauseChange: (paused: boolean) => void; onParticipantClose: () => void };

function Stimulus({ station, playful, onPauseChange, onParticipantClose }: { station: AmandaStep; playful: boolean } & ParticipantControl) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!station.stimulus && !station.mission && !station.visualTrial) return null;
  return <>
    <Button ref={trigger} className="amanda-launch min-h-12" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>Mostrar estímulo à criança</Button>
    <dialog ref={dialog} aria-label="Tela da criança" className="amanda-child m-auto max-h-[92dvh] w-11/12 max-w-3xl overflow-auto rounded-3xl bg-background p-4 text-foreground backdrop:bg-slate-900 sm:p-6"
      onClose={() => { setOpen(false); onParticipantClose(); trigger.current?.focus(); }}>
      {open && <ParticipantPace staffReturn onPauseChange={onPauseChange} closeLabel="Voltar à aplicadora" onClose={() => dialog.current?.close()}>
        <div className="amanda-child-banner mb-4 rounded-2xl px-4 py-3 text-center" data-child-style={playful ? "playful" : "plain"}>
          <h3 className="text-xl font-bold sm:text-2xl">{playful ? "Sua vez de explorar" : "Sua vez"}</h3>
          {!station.mission && <p className="mt-1 text-sm">A aplicadora vai mostrar ou explicar o convite. Responda do seu jeito.</p>}
        </div>
        {station.mission && <EonSingleMission mission={station.mission} />}
        {station.visualTrial && <VerifiedPictures trial={station.visualTrial} />}
        {station.model && <div className="mx-auto mt-4 w-fit rounded-xl border p-4 text-center">
          <p className="text-sm">Modelo</p><span className="text-4xl">{station.model}</span>
        </div>}
        {station.stimulus && (station.choiceMode
          ? <ChoiceCards items={station.stimulus} mode={station.choiceMode} />
          : <div className="flex flex-wrap justify-center gap-4 py-6">
            {station.stimulus.map((item, i) => <span key={i} className="rounded-xl border bg-card p-4 text-2xl font-semibold sm:text-4xl">{item}</span>)}
          </div>)}
      </ParticipantPace>}
    </dialog>
  </>;
}

function DirectStimulus({ task, onPauseChange, onParticipantClose }: { task: NonNullable<AmandaStep["directTask"]> } & ParticipantControl) {
  const [open, setOpen] = useState(false);
  const [taps, setTaps] = useState<string[]>([]);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <Button ref={trigger} className="amanda-launch min-h-12" onClick={() => { setTaps([]); setOpen(true); }}>Abrir tarefa DIRECT-5</Button>
    {open && <Direct5ChildView staffReturn onPauseChange={onPauseChange} task={task} taps={taps} onTap={value => setTaps(previous => previous.length < 24 ? [...previous, value] : previous)}
      onBack={() => { setOpen(false); setTaps([]); onParticipantClose(); requestAnimationFrame(() => trigger.current?.focus()); }} />}
  </>;
}

function ObservationFields({ record, update }: { record: Observation; update: (fieldName: keyof Observation, value: string) => void }) {
  return (
    <div className="amanda-observation-fields grid gap-3">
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
      <label className="block text-sm font-medium amanda-field-wide">Compreensão da instrução
        <select className={field} value={record.access} onChange={e => update("access", e.target.value)}>
          <option value="">Não registrada</option>{understanding.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium amanda-field-wide">Apoio oferecido
        <select className={field} value={record.support} onChange={e => update("support", e.target.value)}>
          <option value="">Não registrado</option>{supportTypes.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium amanda-field-wide">Resposta observada e apoio
        <textarea className={field} rows={2} maxLength={600} value={record.note} onChange={e => update("note", e.target.value)} placeholder="Descreva o que ocorreu e o apoio efetivo, sem nomes." />
      </label>
    </div>
  );
}

function AmandaSession({ clinicLoading }: { clinicLoading: boolean }) {
  const [age, setAge] = useState("");
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  const [calm, setCalm] = useState(false);
  const [focus, setFocus] = useState<AmandaFocus | "">("");
  const [neonatal, setNeonatal] = useState<NeonatalBand>("");
  const [plan, setPlan] = useState<AmandaPlan | null>(null);
  const [index, setIndex] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [review, setReview] = useState(false);
  const [pausedBy, setPausedBy] = useState<"team" | "participant" | null>(null);
  const [timedNoteComplete, setTimedNoteComplete] = useState(false);
  const [records, setRecords] = useState<Record<string, Observation>>({});
  const [accumulated, setAccumulated] = useState(0);
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const heading = useRef<HTMLHeadingElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const finishButton = useRef<HTMLButtonElement>(null);
  const ageInput = useRef<HTMLInputElement>(null);
  const { plan: agePlan, issue } = prepareAmandaPlan(age, neonatal);
  useEffect(() => { if (issue) console.warn(`[Amanda] ${issue}`); }, [issue]);
  const offered = agePlan ? amandaSwaps(agePlan) : [];
  const chosen = agePlan ? Object.entries(swaps).reduce((p, [slot, choice]) => swapAmandaStage(p, slot, choice), agePlan) : null;
  const focusOptions = chosen ? amandaFocusOptions(chosen) : [];
  const preview = chosen ? focusAmandaPlan(chosen, focus) : null;
  const elapsed = amandaElapsed(accumulated, since, now, (plan?.minutes ?? 45) * 60);
  const reached = Boolean(plan && elapsed >= plan.minutes * 60_000);
  const canReturnFromReview = review && !reached;
  const step = plan?.steps[index];
  const next = plan?.steps[index + 1];
  const record = step ? records[step.id] ?? blank : blank;
  useSondaExitGuard(Boolean(plan), "Sair descarta o roteiro e suas anotações nesta aba. Deseja sair?", leaveAmanda);
  useLayoutEffect(() => {
    if (!plan) return;
    return guardWorkspaceTransition(kind => window.confirm(
      (kind === "clinic" ? "Trocar de clínica" : "Encerrar a sessão") +
      " descarta o roteiro e as anotações temporárias da Amanda. Deseja continuar?",
    ));
  }, [plan]);
  useEffect(() => {
    if (since === null || reached || review) return;
    const limit = (plan?.minutes ?? 45) * 60_000;
    const remaining = Math.max(0, limit - accumulated - (Date.now() - since));
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    const expiry = window.setTimeout(() => setNow(Date.now()), remaining);
    return () => { window.clearInterval(id); window.clearTimeout(expiry); };
  }, [since, reached, review, plan, accumulated]);
  useEffect(() => {
    if (!plan || (pausedBy === "participant" && !reached && !review)) return;
    const target = review ? heading.current : reached ? finishButton.current : pausedBy === "team" ? resumeButton.current : heading.current;
    target?.focus({ preventScroll: true });
    const rect = target?.getBoundingClientRect();
    if (rect && (rect.top < 0 || rect.bottom > window.innerHeight)) target?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [plan, index, review, reached, pausedBy]);
  function begin() {
    if (!preview || clinicLoading) return;
    const t = Date.now();
    setNow(t);
    setSince(t);
    setPlan(preview);
  }
  function freeze() {
    const t = Date.now();
    setAccumulated(amandaElapsed(accumulated, since, t, (plan?.minutes ?? 45) * 60));
    setNow(t);
    setSince(null);
  }
  function pause() { freeze(); setPausedBy("team"); }
  function resume() {
    setPausedBy(null);
    const t = Date.now();
    setNow(t);
    setSince(t);
  }
  const participant: ParticipantControl = {
    onPauseChange: paused => {
      if (!paused) { resume(); return; }
      if (since !== null) freeze();
      setPausedBy("participant");
    },
    onParticipantClose: () => { if (pausedBy === "participant") setPausedBy("team"); },
  };
  function finish() { freeze(); setPausedBy(null); setReview(true); }
  function returnFromReview() {
    if (!canReturnFromReview) return;
    setPausedBy("team");
    setReview(false);
  }
  function withinTime() {
    if (!plan || since === null) return false;
    const t = Date.now();
    if (amandaElapsed(accumulated, since, t, plan.minutes * 60) < plan.minutes * 60_000) return true;
    setNow(t);
    return false;
  }
  function update(fieldName: keyof Observation, value: string) {
    if (!step) return;
    setRecords(prev => ({ ...prev, [step.id]: { ...(prev[step.id] ?? blank), [fieldName]: value } }));
  }
  function advance() {
    if (!plan || !withinTime()) return;
    if (index === plan.steps.length - 1) finish();
    else { setIndex(index + 1); setFurthest(previous => Math.max(previous, index + 1)); }
  }
  function skip() {
    if (hasRecord(record) || !withinTime()) return;
    update("outcome", "Não aplicado · etapa pulada");
    advance();
  }
  function reset() {
    if (!window.confirm("Descartar as anotações e iniciar outro roteiro?")) return;
    setPlan(null); setAge(""); setFocus(""); setSwaps({}); setNeonatal(""); setReview(false); setTimedNoteComplete(false); setIndex(0); setFurthest(0);
    setRecords({}); setSince(null); setPausedBy(null); setAccumulated(0);
    requestAnimationFrame(() => ageInput.current?.focus());
  }
  const displayMinutes = Math.floor(elapsed / 60_000);
  const displaySeconds = String(Math.floor((elapsed % 60_000) / 1000)).padStart(2, "0");
  return <section data-testid="amanda-workspace" data-palette={calm ? "calm" : "circuit"} className="amanda-workspace mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
    <header className="amanda-hero space-y-2 rounded-3xl border p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold"><Compass aria-hidden="true" size={19} /> Avaliação direta · roteiro da equipe</p>
        <Button variant="outline" className="min-h-11" aria-pressed={calm} onClick={() => setCalm(!calm)}>Visual tranquilo</Button>
      </div>
      <h1 className="text-3xl font-bold">Amanda</h1>
      <p>Uma seleção de atividades por idade, sem repetir baterias. Até 45 minutos, com pausa e encerramento antecipado. Apresente o convite, espere e só então ofereça apoio. Respeite a recusa.</p>
      <div className="flex flex-wrap gap-2 text-xs font-semibold" role="group" aria-label="Como aplicar">
        <span className="amanda-tag"><Map aria-hidden="true" size={15} /> 1. Montar roteiro</span>
        <span className="amanda-tag"><Sparkles aria-hidden="true" size={15} /> 2. Apresentar e observar</span>
        <span className="amanda-tag"><Flag aria-hidden="true" size={15} /> 3. Revisar</span>
      </div>
      <p className="text-sm text-muted-foreground">{AMANDA_VERSION}. Sem escore, diagnóstico ou substituição de exame presencial.</p>
    </header>
    <p role="note" className="rounded-xl border p-3 text-sm">Registro temporário: fica apenas nesta aba. Não use identificadores; nada é enviado ou salvo no prontuário. Trocar conta, clínica ou sair apaga as anotações.</p>
    {!plan && <div className="space-y-4 rounded-2xl border p-4">
      <label className="block max-w-xs font-medium">Idade em meses completos
        <input ref={ageInput} className={field} value={age} onChange={e => { setAge(e.target.value); setNeonatal(""); setFocus(""); setSwaps({}); }} inputMode="numeric" maxLength={3} autoComplete="off" />
      </label>
      {age !== "" && Number(age) === 0 && /^\d{1,3}$/.test(age) && <label className="block max-w-xs font-medium">Faixa nos primeiros dias
        <select className={field} value={neonatal} onChange={e => { setNeonatal(e.target.value as NeonatalBand); setFocus(""); }}>
          <option value="">Escolha a faixa</option><option value="early">Nascimento a 27 dias</option><option value="later">28 dias ou mais, ainda sem um mês completo</option>
        </select>
      </label>}
      {issue && <p role="alert" className="rounded-xl border p-3">Uma atividade necessária não está disponível para esta faixa. Não inicie este roteiro; avise a equipe técnica. Código: {issue}.</p>}
      {age && !preview && !issue && !/^0{1,3}$/.test(age) && <p role="status">Informe de 0 a 239 meses completos. Aos 20 anos, o dossiê não demonstra cobertura dedicada.</p>}
      {preview && <div className="space-y-2">
        <h2 className="font-semibold">{preview.band} · até {preview.minutes} min</h2>
        {preview.months < 24 && <p className="text-sm">Observação breve com cuidador. A tela é para a equipe, não para a criança; não prolongue para completar um tempo.</p>}
        {offered.length > 0 && <details className="rounded-xl border p-3">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Trocar atividades, sem aumentar o tempo</summary>
          <div className="space-y-3">
            {offered.map(({ slot, alternative }) => {
              const original = agePlan?.steps.find(s => s.id === slot);
              return <label key={slot} className="block text-sm font-medium">Alternativa para {original?.title}
                <select className={field} value={swaps[slot] ?? ""} onChange={e => {
                  setSwaps(prev => ({ ...prev, [slot]: e.target.value }));
                  setFocus("");
                }}>
                  <option value="">Manter · {original?.title}</option>
                  <option value={alternative.title}>{alternative.title} · {alternative.source}</option>
                </select>
              </label>;
            })}
          </div>
        </details>}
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
      <Button className="min-h-11" disabled={!preview || clinicLoading} onClick={begin}>Iniciar roteiro</Button>
    </div>}
    {plan && <div className="space-y-4 rounded-2xl border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium" role="timer" aria-label="Tempo ativo da aplicação">{plan.band} · {displayMinutes}:{displaySeconds} / {plan.minutes} min</p>
        <progress aria-hidden="true" className="amanda-time-track h-2 w-full" max={plan.minutes * 60_000} value={elapsed} />
        <p className="basis-full text-sm text-muted-foreground">Os minutos por etapa são estimativas. O limite geral conta só o tempo ativo; pausas da equipe e da tela infantil não contam.</p>
        {!review && <div className="flex flex-wrap gap-2">
          {!reached && pausedBy === "team" && <Button ref={resumeButton} variant="outline" className="min-h-11" onClick={resume}>Retomar roteiro</Button>}
          <Button ref={finishButton} variant="outline" className="min-h-11" onClick={finish}>Encerrar e revisar</Button>
        </div>}
      </div>
      <span className="sr-only" role="status">{review ? "Revisão para o médico" : reached ? "Tempo ativo atingido" :
        pausedBy ? "Aplicação em pausa" : step ? `Etapa ${index + 1} de ${plan.steps.length}: ${step.title}` : ""}</span>
      {reached && !review && <p role="status" className="rounded-lg border p-3 font-medium">Tempo planejado atingido. Encerre e revise; você ainda pode anotar a última observação.</p>}
      {step && !review && !reached && pausedBy === "team" && <p role="status">Roteiro em pausa. Retome só quando a criança estiver disponível.</p>}
      {step && !review && !reached && pausedBy !== "team" && <div key={step.id} className="amanda-stage space-y-4 rounded-2xl border p-3 sm:p-5" data-testid="amanda-step">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="amanda-tag text-xs font-semibold">Etapa {index + 1} de {plan.steps.length}</span>
            <span className="text-sm text-muted-foreground">{step.source} · {step.minutes} min previstos</span>
          </div>
          <h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold">{step.title}</h2>
          <ol className="amanda-track" aria-label="Posição no roteiro, não desempenho">
            {plan.steps.map((item, position) => <li key={item.id} aria-current={index === position ? "step" : undefined}>
              <span className="sr-only">Etapa {position + 1}: {item.title}</span>
            </li>)}
          </ol>
          <p className="text-sm">{next ? <>A seguir: <strong>{next.title}</strong></> : "Ao terminar, revise as anotações com o médico."}</p>
        </div>
        <nav className="amanda-step-controls flex flex-wrap items-center gap-2 rounded-xl border p-2" aria-label="Controles da etapa">
          <Button variant="outline" className="min-h-11" disabled={index === 0} onClick={() => { if (withinTime()) setIndex(index - 1); }}>Anterior</Button>
          <Button variant="outline" className="min-h-11" onClick={pause}>Pausar roteiro</Button>
          <Button variant="outline" className="min-h-11" onClick={skip} disabled={hasRecord(record)}>Pular sem aplicar</Button>
          <Button className="min-h-11" onClick={advance}>
            {index === plan.steps.length - 1 ? "Revisar roteiro" : "Próxima etapa"} <ArrowRight aria-hidden="true" size={16} />
          </Button>
        </nav>
        <div className="amanda-guide space-y-2 rounded-2xl border p-3 sm:p-4">
          <h3 className="amanda-guide-title"><MessageCircle aria-hidden="true" />1. Prepare e convide</h3>
          <p><strong>Prepare: </strong>{step.setup}</p>
          <p className="amanda-invite rounded-xl border p-3"><strong>Proponha: </strong>{step.prompt}</p>
        </div>
        <div className="amanda-guide space-y-3 rounded-2xl border p-3 sm:p-4">
          <h3 className="amanda-guide-title"><Eye aria-hidden="true" />2. Apresente e observe</h3>
          <p className="text-sm font-medium">{plan.months < 24 ? "Só a equipe usa a tela" : modes[step.mode]}</p>
          {step.card && <TabletExamActivity card={step.card} note={emptyAssistantObservation} onNote={noNote} showNotes={false} initiallyExpanded staffReturn {...participant} />}
          {(step.stimulus || step.mission || step.visualTrial) && <Stimulus station={step} playful={plan.months < 60 && !calm} {...participant} />}
          {step.directTask && <DirectStimulus task={step.directTask} {...participant} />}
          {step.spokenPrompt && <p><strong>Segunda amostra, só oral: </strong>Feche o estímulo antes de ler em voz alta: “{step.spokenPrompt}”</p>}
          <p><strong>Observe: </strong>{step.observe}</p>
          <p className="text-sm text-muted-foreground">Dê tempo para responder. Se houver ajuda, não antecipe a resposta e anote o apoio que usou.</p>
          <AssistantAccess tablet={step.mode === "tablet"} />
          <p className="rounded-lg bg-muted p-3 text-sm"><strong>Limite: </strong>{step.limit}</p>
        </div>
        <div className="amanda-guide space-y-3 rounded-2xl border p-3 sm:p-4">
          <h3 className="amanda-guide-title"><ClipboardList aria-hidden="true" />3. Registre o que viu</h3>
          <p className="text-sm text-muted-foreground">Use um atalho ou escolha na lista abaixo. A atividade não marca nenhuma resposta sozinha.</p>
          <div role="group" aria-label="Atalhos de observação" className="amanda-quick-grid grid gap-2">
            {quickOutcomes.map(({ label, value }) => <Button key={value} type="button" variant="outline" aria-pressed={record.outcome === value}
              className="amanda-quick min-h-12 whitespace-normal" onClick={() => update("outcome", value)}>{label}</Button>)}
          </div>
          <ObservationFields record={record} update={update} />
        </div>
      </div>}
      {!review && !reached && <details className="rounded-xl border px-3 pb-2">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Ver mapa completo</summary>
        <CircuitMap plan={plan} index={index} furthest={furthest} records={records} />
      </details>}
      {review && <div className="space-y-4" data-testid="amanda-review">
        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Revisão para o médico</h2>
        <p>Resumo temporário, não salvo. Sem classificação global.</p>
        {canReturnFromReview && <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
          <p className="text-sm">Revisão parcial. Você pode voltar à mesma etapa sem perder anotações. O tempo só volta a contar ao retomar.</p>
          <Button variant="outline" className="min-h-11" onClick={returnFromReview}>Voltar ao roteiro sem descartar</Button>
        </div>}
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
        <ul className="space-y-3">{plan.steps.map((item, position) => {
          const entry = records[item.id];
          return <li key={item.id} className="break-words rounded-lg border p-3">
            <strong>{item.title}</strong> <span className="text-sm">· {item.source}</span>
            <p>{amandaRecordState(entry, position <= furthest)}</p>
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
