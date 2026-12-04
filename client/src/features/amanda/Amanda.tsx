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
import { AMANDA_VERSION, amandaDomains, amandaElapsed, amandaFocusOptions, prepareAmandaPlan, amandaSwaps, focusAmandaPlan, swapAmandaStage, type AmandaFocus, type AmandaPlan, type AmandaProbe, type AmandaStep, type NeonatalBand } from "./plan";
import { Compass, Flag, Map, Route, Sparkles } from "lucide-react";
import { presentEonMission } from "@/features/eon-digital/singleMission";
import { itemFor } from "@/features/visual-recognition/model";
import { preloadSymbols, Stimulus as RecognitionPicture } from "@/features/visual-recognition/Stimulus";
import { amandaOutcomes as outcomes, amandaRecordState, blankAmandaObservation as blank, hasAmandaRecord as hasRecord, addAmandaDirectTap, addAmandaEonEvent, showAmandaSecondCondition,
  type AmandaAttempt, type AmandaNoteField, type AmandaObservation as Observation } from "./observation";
import { AttemptRecords } from "./AttemptRecords";
import "./amanda.css";

const formats = ["Toque da criança", "Escolha da criança registrada pela aplicadora", "Fala", "Gesto ou olhar", "CAA habitual", "Escrita", "Ação corporal", "Combinação de formas", "Sem resposta"] as const;
const understanding = ["Compreensão suficiente nesta tarefa", "Precisou de demonstração ou reformulação", "Compreensão não confirmada", "Não foi possível verificar"] as const;
const supportTypes = ["Sem apoio adicional", "Repetição ou reformulação", "Demonstração", "Mediação de acesso à resposta", "Mais de um tipo de apoio"] as const;
const modes = { mediated: "Mediada · tablet só como guia", tablet: "Atividade no tablet", mixed: "Conversa ou atividade guiada" };
const field = "mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-foreground";
const noNote = () => undefined;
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


function VerifiedPictures({ trial, onChoose, onReady }: {
  trial: NonNullable<AmandaStep["visualTrial"]>; onChoose: (label: string) => void; onReady: () => void;
}) {
  const [state, setState] = useState<{ urls?: Record<string, string>; failed?: boolean }>({});
  const [choice, setChoice] = useState<number | null>(null);
  const style = trial.artStyle ?? "sobrio";
  const didLoad = useRef(onReady);
  didLoad.current = onReady;
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let loaded: Record<string, string> = {};
    void preloadSymbols([trial.targetId, ...trial.optionIds], controller.signal, style).then(urls => {
      if (!active) { Object.values(urls).forEach(URL.revokeObjectURL); return; }
      loaded = urls;
      setState({ urls });
      didLoad.current();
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
            aria-pressed={choice === i} onClick={() => { setChoice(i); onChoose(itemFor(id).label); }}>{picture(id)}</button>)}
    </div>
  </div>;
}

function CircuitMap({ plan, index, furthest, records }: { plan: AmandaPlan; index: number; furthest: number; records: Record<string, Observation> }) {
  return <div className="amanda-map rounded-2xl border p-3" role="region" aria-label="Mapa do circuito">
    <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Route aria-hidden="true" size={17} /> Mapa da aplicação</p>
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
type AttemptControl = {
  attempts: readonly AmandaAttempt[];
  startAttempt: (attempt: AmandaAttempt) => number | null;
  changeAttempt: (index: number, change: (attempt: AmandaAttempt) => AmandaAttempt) => void;
};

function Stimulus({ station, onPauseChange, onParticipantClose, attempts, startAttempt, changeAttempt }: {
  station: AmandaStep;
} & ParticipantControl & AttemptControl) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const attempt = active === null ? undefined : attempts[active];
  if (!station.stimulus && !station.mission && !station.visualTrial) return null;
  function openStimulus() {
    if (station.mission) {
      const index = startAttempt({ kind: "eon", mission: presentEonMission(station.mission), events: [] });
      if (index === null) return;
      setActive(index);
    } else if (station.visualTrial) {
      const index = startAttempt({ kind: "visual", order: station.visualTrial.optionIds.map(id => itemFor(id).label), choices: [] });
      if (index === null) return;
      setActive(index);
    }
    setOpen(true);
    dialog.current?.showModal();
  }
  return <>
    <Button ref={trigger} variant="outline" onClick={openStimulus}>Mostrar estímulo à criança</Button>
    <dialog ref={dialog} aria-label="Tela da criança" className="m-auto max-h-[92dvh] w-11/12 max-w-3xl overflow-auto rounded-2xl bg-background p-4 text-foreground backdrop:bg-slate-900"
      onClose={() => { setOpen(false); setActive(null); onParticipantClose(); trigger.current?.focus(); }}>
      {open && <ParticipantPace onPauseChange={onPauseChange} closeLabel="Voltar à aplicadora" onClose={() => dialog.current?.close()}>
        {active !== null && attempt?.kind === "eon" && <EonSingleMission mission={attempt.mission} events={attempt.events}
          onEvent={event => changeAttempt(active, previous => addAmandaEonEvent(previous, event))} />}
        {station.visualTrial && active !== null && attempt?.kind === "visual" && <VerifiedPictures trial={station.visualTrial}
          onReady={() => changeAttempt(active, previous => previous.kind === "visual" ? { ...previous, ready: true } : previous)}
          onChoose={label => changeAttempt(active, previous => previous.kind === "visual"
            ? { ...previous, ready: true, choices: [...previous.choices, label] } : previous)} />}
        {station.model && <div className="mx-auto mt-4 w-fit rounded-xl border p-4 text-center">
          <p className="text-sm">Modelo</p><span className="text-4xl">{station.model}</span>
        </div>}
        {station.stimulus && <div className="flex flex-wrap justify-center gap-4 py-6">
          {station.stimulus.map((item, i) => <span key={i} className="rounded-xl border bg-card p-4 text-2xl font-semibold sm:text-4xl">{item}</span>)}
        </div>}
      </ParticipantPace>}
    </dialog>
  </>;
}

function DirectStimulus({ task, onPauseChange, onParticipantClose, attempts, startAttempt, changeAttempt }: {
  task: NonNullable<AmandaStep["directTask"]>;
} & ParticipantControl & AttemptControl) {
  const [active, setActive] = useState<number | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const attempt = active === null ? undefined : attempts[active];
  const twoConditions = task.id === "d5-48-06";
  const second = attempt?.kind === "direct" && attempt.conditions.length === 2;
  return <>
    <Button ref={trigger} variant="outline" onClick={() => setActive(startAttempt({ kind: "direct", conditions: [[]], twoConditions }))}>Abrir tarefa DIRECT-5</Button>
    {active !== null && attempt?.kind === "direct" && <Direct5ChildView onPauseChange={onPauseChange} task={task}
      taps={[...(attempt.conditions.at(-1) ?? [])]}
      condition={twoConditions ? {
        label: second ? "Condição 2 de 2" : "Condição 1 de 2",
        cue: second ? "Agora toque no azul, mesmo se o vermelho aparecer." : "Nesta vez, toque no vermelho.",
        onNext: second ? undefined : () => changeAttempt(active, showAmandaSecondCondition),
      } : undefined}
      onTap={value => changeAttempt(active, previous => addAmandaDirectTap(previous, value))}
      onBack={() => { setActive(null); onParticipantClose(); requestAnimationFrame(() => trigger.current?.focus()); }} />}
  </>;
}

function ProbeFields({ probes, record, onNote }: {
  probes: readonly AmandaProbe[]; record: Observation; onNote: (probe: string, value: string) => void;
}) {
  return <div className="space-y-2" aria-label="Oportunidades de observação">
    {probes.map(probe => <label key={probe.id} className="block rounded-lg border p-2 text-sm font-medium">{probe.label}
      <span className="mt-1 block font-normal text-muted-foreground">{probe.invite}</span>
      <textarea aria-label={probe.label} className={field} rows={2} maxLength={300}
        value={record.probes?.[probe.id] ?? ""} onChange={event => onNote(probe.id, event.target.value)} />
    </label>)}
  </div>;
}

function ObservationFields({ record, update }: { record: Observation; update: (fieldName: AmandaNoteField, value: string) => void }) {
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
  function editRecord(edit: (current: Observation) => Observation) {
    if (!step) return;
    const id = step.id;
    setRecords(previous => ({ ...previous, [id]: edit(previous[id] ?? blank) }));
  }
  function update(fieldName: AmandaNoteField, value: string) {
    editRecord(current => ({ ...current, [fieldName]: value }));
  }
  function noteProbe(id: string, value: string) {
    editRecord(current => ({ ...current, probes: { ...current.probes, [id]: value } }));
  }
  function editAttempt(index: number, edit: (attempt: AmandaAttempt) => AmandaAttempt) {
    editRecord(current => ({ ...current, attempts: current.attempts?.map((attempt, i) => i === index ? edit(attempt) : attempt) }));
  }
  function noteAttempt(index: number, key: string, value: string) {
    editAttempt(index, attempt => ({ ...attempt, notes: { ...attempt.notes, [key]: value } }));
  }
  const attemptControl: AttemptControl = {
    attempts: record.attempts ?? [],
    startAttempt: attempt => {
      if (!withinTime()) return null;
      const index = record.attempts?.length ?? 0;
      editRecord(current => ({ ...current, attempts: [...(current.attempts ?? []), attempt] }));
      return index;
    },
    changeAttempt: (index, edit) => {
      if (withinTime()) editAttempt(index, edit);
    },
  };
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
        <p className="text-sm text-muted-foreground">O foco pode antecipar uma atividade após a preparação. A primeira etapa, a faixa e o tempo máximo permanecem.</p>
        <ol aria-label="Sequência do roteiro" className="list-decimal space-y-1 pl-5 text-sm">{preview.steps.map(item =>
          <li key={item.id}>{item.title} · {item.minutes} min · {modes[item.mode]}</li>)}</ol>
      </div>}
      <Button className="min-h-11" disabled={!preview || clinicLoading} onClick={begin}>Iniciar roteiro</Button>
    </div>}
    {plan && <div className="space-y-4 rounded-2xl border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium" role="timer" aria-label="Tempo ativo da aplicação">{plan.band} · {displayMinutes}:{displaySeconds} / {plan.minutes} min</p>
        <p className="basis-full text-sm text-muted-foreground">Os minutos por etapa são estimativas. O limite geral conta só o tempo ativo; pausas da equipe e da tela infantil não contam.</p>
        {!review && <div className="flex flex-wrap gap-2">
          {!reached && <Button ref={resumeButton} variant="outline" className="min-h-11" onClick={pausedBy === "team" ? resume : pause}>{pausedBy === "team" ? "Retomar roteiro" : "Pausar roteiro"}</Button>}
          <Button ref={finishButton} variant="outline" className="min-h-11" onClick={finish}>Encerrar e revisar</Button>
        </div>}
      </div>
      <span className="sr-only" role="status">{review ? "Revisão para o médico" : reached ? "Tempo ativo atingido" :
        pausedBy ? "Aplicação em pausa" : step ? `Etapa ${index + 1} de ${plan.steps.length}: ${step.title}` : ""}</span>
      {!review && !reached && <CircuitMap plan={plan} index={index} furthest={furthest} records={records} />}
      {reached && !review && <p role="status" className="rounded-lg border p-3 font-medium">Tempo planejado atingido. Encerre e revise; você ainda pode anotar a última observação.</p>}
      {step && !review && !reached && pausedBy === "team" && <p role="status">Roteiro em pausa. Retome só quando a criança estiver disponível.</p>}
      {step && !review && !reached && pausedBy !== "team" && <div key={step.id} className="amanda-stage space-y-4 rounded-2xl border p-3 sm:p-5" data-testid="amanda-step">
        <p className="text-sm text-muted-foreground">Etapa {index + 1} de {plan.steps.length} · {step.source} · {step.minutes} min previstos</p>
        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{step.title}</h2>
        <p className="text-sm">{modes[step.mode]}</p>
        <p><strong>Prepare: </strong>{step.setup}</p>
        <p className="amanda-invite rounded-xl border p-3"><strong>Proponha: </strong>{step.prompt}</p>
        {step.spokenPrompt && <p><strong>Segunda amostra, só oral: </strong>Feche o estímulo antes de ler em voz alta: “{step.spokenPrompt}”</p>}
        <p><strong>Observe: </strong>{step.observe}</p>
        <p className="rounded-lg bg-muted p-3 text-sm"><strong>Limite: </strong>{step.limit}</p>
        {step.card && <TabletExamActivity card={step.card} note={emptyAssistantObservation} onNote={noNote} showNotes={false}
          onCaptureDrawing={step.domain === "visuomotora" ? paths => attemptControl.startAttempt({ kind: "drawing", paths }) !== null : undefined}
          {...participant} />}
        {(step.stimulus || step.mission || step.visualTrial) && <Stimulus station={step} {...participant} {...attemptControl} />}
        {step.directTask && <DirectStimulus task={step.directTask} {...participant} {...attemptControl} />}
        <AssistantAccess tablet={step.mode === "tablet"} />
        <ObservationFields record={record} update={update} />
        {step.probes && <ProbeFields probes={step.probes} record={record} onNote={noteProbe} />}
        <AttemptRecords attempts={attemptControl.attempts} onNote={noteAttempt} />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-11" disabled={index === 0} onClick={() => { if (withinTime()) setIndex(index - 1); }}>Anterior</Button>
          <Button variant="outline" className="min-h-11" onClick={skip} disabled={hasRecord(record)}>Pular sem aplicar</Button>
          <Button className="min-h-11" onClick={advance}>
            {index === plan.steps.length - 1 ? "Revisar roteiro" : "Próxima etapa"}
          </Button>
        </div>
      </div>}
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
            {step.probes && <ProbeFields probes={step.probes} record={record} onNote={noteProbe} />}
            <AttemptRecords attempts={attemptControl.attempts} onNote={noteAttempt} />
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
            {item.probes?.map(probe => entry?.probes?.[probe.id] && <p key={probe.id} className="whitespace-pre-wrap">
              <strong>{probe.label}: </strong>{entry.probes[probe.id]}
            </p>)}
            <AttemptRecords attempts={entry?.attempts ?? []} />
          </li>;
        })}</ul>
        <Button className="min-h-11" variant="outline" onClick={reset}>Descartar e iniciar outro roteiro</Button>
      </div>}
    </div>}
  </section>;
}
