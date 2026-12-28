import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TabletExamActivity } from "@/components/TabletExamCard";
import { AssistantAccess, ParticipantPace } from "@/components/AssistantAccess";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { participantTerm } from "@/lib/participantTerm";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { emptyAssistantObservation } from "@/lib/assistantObservation";
import { guardWorkspaceTransition } from "@/lib/temporaryWorkspaceGuard";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { EonSingleMission } from "@/features/eon-digital/EonDigital";
import { Direct5ChildView } from "@/features/direct5/Direct5";
import { AMANDA_VERSION, amandaCompatibleSwaps, amandaDomains, amandaElapsed, amandaFocusOptions, amandaSharedBandNote, amandaStageAccess, prepareAmandaPlan, amandaSwaps, focusAmandaPlan, swapAmandaStage, type AmandaFocus, type AmandaPlan, type AmandaProbe, type AmandaStep, type NeonatalBand } from "./plan";
import { Check, Compass, Flag, Map, Route, Sparkles } from "lucide-react";
import { itemFor } from "@/features/visual-recognition/model";
import { preloadSymbols, Stimulus as RecognitionPicture } from "@/features/visual-recognition/Stimulus";
import { amandaAttemptGaps, amandaFindings, amandaHabitualModes, amandaInitialIssues, amandaPreparationText, amandaResources, amandaRecordIssues, amandaRetryIssues, amandaReviewFacts, amandaRetryOutcomes, blankAmandaRetry, amandaRecordState, amandaSkippedOutcome, amandaTally, amandaTallyLabel, amandaUnderstandingConfirmed, blankAmandaObservation as blank, hasAmandaRecord as hasRecord, type AmandaObservation as Observation, type AmandaRetry } from "./observation";
import { AmandaFindingsPreview, emptyAmandaPreviewDraft } from "./FindingsPreview";
import { ChapterScene, ChildFrame, JourneyBar, OutcomeChips, StepBrief, StopIcon, type StopState } from "./AmandaUi";
import { brandAssets } from "@/components/BrandAssets";
import { ChoiceCards } from "./ChoiceCards";
import { amendInteraction, hasScreenResponse, sequenceDisplayOrder, type InteractionEvent, type StepInteraction } from "./interaction";
import { InteractionReview } from "./InteractionReview";
import { circuito60Enabled } from "./circuito60";
import "./amanda.css";

// Circuito Amanda 60: flag desligada por padrão (VITE_CIRCUITO_AMANDA_60=1 liga).
// Piloto suspenso em 2026-12-14 e REATIVADO no mesmo dia por ordem direta
// expressa do Dr. Jadson (ver CIRCUITO60_PILOT_SUSPENDED em circuito60.ts).
// Com o circuito desligado, a Amanda atual é renderizada sem nenhuma mudança.
const Circuito60 = lazy(() => import("./Circuito60"));

const formats = ["Toque da criança", "Escolha da criança registrada pela aplicadora", "Fala", "Gesto ou olhar", "CAA habitual", "Escrita", "Ação corporal", "Combinação de formas", "Sem resposta"] as const;
const understanding = [amandaUnderstandingConfirmed, "Precisou de demonstração ou reformulação", "Compreensão não confirmada", "Não foi possível verificar"] as const;
const supportTypes = ["Sem apoio adicional", "Repetição ou reformulação", "Demonstração", "Mediação de acesso à resposta", "Mais de um tipo de apoio"] as const;
const modes = { mediated: "Mediada · tablet só como guia", tablet: "Atividade no tablet", mixed: "Conversa ou atividade guiada" };
const phases = [{ label: "Montar roteiro", Icon: Map }, { label: "Apresentar e observar", Icon: Sparkles }, { label: "Revisar", Icon: Flag }];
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
  if (!circuito60Enabled(import.meta.env?.VITE_CIRCUITO_AMANDA_60)) {
    return <AmandaSession key={scope} clinicLoading={clinicLoading} />;
  }
  return <Suspense fallback={<p role="status" className="px-4 py-6">Carregando Amanda…</p>}>
    <Circuito60 key={scope} />
  </Suspense>;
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

function CircuitMap({ plan, index, furthest, records, interactions }: {
  plan: AmandaPlan; index: number; furthest: number; records: Record<string, Observation>;
  interactions: Record<string, StepInteraction>;
}) {
  const tally = amandaTally(plan.steps.map(item => item.id), records, furthest, interactions);
  return <div className="amanda-map rounded-2xl border p-3" role="region" aria-label="Mapa do circuito">
    <p className="mb-1 flex items-center gap-2 text-sm font-semibold"><Route aria-hidden="true" size={17} /> Mapa da aplicação</p>
    <p className="mb-2 text-xs" data-testid="amanda-tally">{amandaTallyLabel(tally)}</p>
    <ol className="amanda-map-grid grid gap-2">
      {plan.steps.map((item, i) => {
        const entry = records[item.id];
        const hasDetails = hasRecord(entry) || hasScreenResponse(interactions[item.id]);
        const state = entry?.outcome === amandaSkippedOutcome ? "Pulada"
          : entry?.outcome ? entry.outcome
          : hasDetails ? "Anotação parcial" : i <= furthest ? "Sem anotação" : "A seguir";
        const kind: StopState = index === i ? "current" : entry?.outcome === amandaSkippedOutcome ? "skipped" : entry?.outcome ? "recorded"
          : hasDetails ? "partial" : i <= furthest ? "missing" : "ahead";
        return <li key={item.id} aria-current={index === i ? "step" : undefined} data-state={kind} className="amanda-stop flex min-w-0 items-start gap-2 rounded-xl border p-2 text-sm">
          <span className="amanda-number" aria-hidden="true">{i + 1}</span>
          <span className="min-w-0 break-words"><strong className="block">{item.title}</strong><span className="text-xs"><StopIcon state={kind} />{index === i ? (hasDetails ? `Agora · ${state}` : "Agora") : state}</span></span>
        </li>;
      })}
    </ol>
  </div>;
}

type ParticipantControl = { onPauseChange: (paused: boolean) => void; onParticipantClose: () => void; adultHold?: boolean };

function Stimulus({ station, calm, months, onPauseChange, onParticipantClose, adultHold, data, dispatch }: { station: AmandaStep; calm: boolean; months: number; data?: StepInteraction; dispatch: (event: InteractionEvent) => void } & ParticipantControl) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!station.stimulus && !station.mission && !station.visualTrial) return null;
  function openStimulus() {
    const mission = station.mission;
    if (mission?.kind === "sequence") {
      const order = data?.sequence?.order ?? sequenceDisplayOrder(mission.options.map(option => option.label), Math.floor(Math.random() * 2 ** 32));
      dispatch({ type: "open-sequence", order });
    }
    if (mission?.kind === "wrong" || mission?.kind === "switch") dispatch({ type: "open-challenge", kind: mission.kind });
    if (station.visualTrial) dispatch({ type: "open-visual", order: station.visualTrial.optionIds.map(id => itemFor(id).label) });
    setOpen(true);
    dialog.current?.showModal();
  }
  return <>
    <Button ref={trigger} className="amanda-launch min-h-12" onClick={openStimulus}>{participantTerm(months).showStimulus}</Button>
    <dialog ref={dialog} aria-label={participantTerm(months).screen} className="m-auto max-h-[92dvh] w-11/12 max-w-3xl overflow-auto overscroll-contain rounded-2xl bg-background p-4 text-foreground backdrop:bg-slate-900"
      onCancel={event => { if (adultHold) event.preventDefault(); }}
      onClose={() => { setOpen(false); onParticipantClose(); trigger.current?.focus(); }}>
      {open && <ParticipantPace onPauseChange={onPauseChange} adultHold={adultHold} closeLabel="Voltar à aplicadora" onClose={() => dialog.current?.close()}>
        <ChildFrame calm={calm} neutral={Boolean(station.choiceMode) || Boolean(station.adult)}>
        {station.mission && <EonSingleMission mission={station.mission} sequence={data?.sequence && {
          order: data.sequence.order,
          values: data.sequence.final,
          onAdd: value => dispatch({ type: "add", value }),
          onRemove: () => dispatch({ type: "remove" }),
        }} challenge={data?.challenge && {
          round: data.challenge.round,
          selected: data.challenge.choices.findLast(choice => choice.round === data.challenge?.round)?.value,
          revealed: data.challenge.revealed,
          onChoose: value => dispatch({ type: "choose-challenge", value }),
          onAdvance: () => dispatch({ type: "next-challenge" }),
          onReveal: () => dispatch({ type: "reveal-challenge" }),
        }} />}
        {station.visualTrial && <VerifiedPictures trial={station.visualTrial}
          onReady={() => dispatch({ type: "visual-ready" })}
          onChoose={value => dispatch({ type: "choose-visual", value })} />}
        {station.model && <div className="mx-auto mt-4 w-fit rounded-xl border p-4 text-center">
          <p className="text-sm">Modelo</p><span className="text-4xl">{station.model}</span>
        </div>}
        {station.stimulus && (station.choiceMode
          ? <ChoiceCards items={station.stimulus} mode={station.choiceMode} />
          : <div className="flex flex-wrap justify-center gap-4 py-6">
            {station.stimulus.map((item, i) => <span key={i} className="rounded-xl border bg-card p-4 text-2xl font-semibold sm:text-4xl">{item}</span>)}
          </div>)}
        </ChildFrame>
      </ParticipantPace>}
    </dialog>
  </>;
}

function DirectStimulus({ task, onPauseChange, onParticipantClose, adultHold, data, dispatch }: { task: NonNullable<AmandaStep["directTask"]>; data?: StepInteraction; dispatch: (event: InteractionEvent) => void } & ParticipantControl) {
  const [open, setOpen] = useState(false);
  const direct = data?.direct;
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <Button ref={trigger} className="amanda-launch min-h-12" onClick={() => { dispatch({ type: "open-direct" }); setOpen(true); }}>Abrir tarefa DIRECT-5</Button>
    {open && <Direct5ChildView onPauseChange={onPauseChange} adultHold={adultHold} task={task} taps={direct?.taps.map(t => t.valor) ?? []}
      rule={task.id === "d5-48-06" && direct ? { current: direct.round, onNext: () => dispatch({ type: "second-rule" }) } : undefined}
      onTap={value => dispatch({ type: "tap", value })}
      onBack={() => { setOpen(false); onParticipantClose(); requestAnimationFrame(() => trigger.current?.focus()); }} />}
  </>;
}

function RecordIssues({ entry }: { entry?: Observation }) {
  const attempts = [
    { label: "Tentativa inicial", issues: amandaInitialIssues(entry) },
    { label: "Nova tentativa, com apoio", issues: amandaRetryIssues(entry) },
  ].filter(attempt => attempt.issues.length);
  if (!attempts.length) return null;
  return <div className="amanda-field-wide rounded-lg border border-dashed p-2 text-sm" role="status" data-testid="amanda-record-issues">
    <p className="font-medium">Para este registro entrar na prévia do laudo:</p>
    {attempts.map(attempt => <div key={attempt.label}>
      <p>{attempt.label}</p>
      <ul className="list-disc pl-5">{attempt.issues.map(issue => <li key={issue}>{issue}</li>)}</ul>
    </div>)}
  </div>;
}

type ObservationField = Exclude<keyof Observation, "retry" | "probes">;
type ObservationUpdate = (fieldName: ObservationField, value: string) => void;
type RetryUpdate = (fieldName: keyof AmandaRetry, value: string) => void;

function RetryFields({ record, updateRetry }: { record: Observation; updateRetry: RetryUpdate }) {
  const retry = record.retry ?? blankAmandaRetry;
  return <details className="amanda-field-wide rounded-lg border p-2" open={Boolean(record.retry)} data-testid="amanda-retry">
    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Nova tentativa, com apoio (opcional)</summary>
    <div className="grid gap-3 pt-2">
      <p className="text-sm">Use só se a atividade foi reapresentada com apoio. A tentativa inicial acima não é alterada.</p>
      <label className="block text-sm font-medium">Desfecho da reapresentação
        <select className={field} value={retry.outcome} onChange={e => updateRetry("outcome", e.target.value)}>
          <option value="">Não registrado</option>{amandaRetryOutcomes.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">Apoio usado na reapresentação
        <select className={field} value={retry.support} onChange={e => updateRetry("support", e.target.value)}>
          <option value="">Não registrado</option>{supportTypes.map(x => <option key={x}>{x}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">O que ocorreu na reapresentação
        <textarea className={field} rows={2} maxLength={600} value={retry.note} onChange={e => updateRetry("note", e.target.value)} placeholder="Descreva o que ocorreu, sem nomes." />
      </label>
    </div>
  </details>;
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

function ObservationFields({ record, update, updateRetry, months }: { record: Observation; update: ObservationUpdate; updateRetry: RetryUpdate; months?: number }) {
  return (
    <div className="amanda-observation-fields grid gap-3">
      <OutcomeChips value={record.outcome} onChange={value => update("outcome", value)} />
      <label className="block text-sm font-medium">Forma de resposta observada
        <select className={field} value={record.format} onChange={e => update("format", e.target.value)}>
          <option value="">Não registrada</option>{formats.map(x => <option key={x} value={x}>{x.replace("da criança", participantTerm(months).genitive)}</option>)}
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
      <label className="block text-sm font-medium amanda-field-wide">Momento da resposta em relação ao apoio
        <select className={field} value={record.responseTiming ?? ""} onChange={e => update("responseTiming", e.target.value)}>
          <option value="">Não registrado</option><option>Antes do apoio</option><option>Depois do apoio</option><option>Não foi possível determinar</option>
        </select>
      </label>
      <label className="block text-sm font-medium amanda-field-wide">Resposta observada e apoio
        <textarea className={field} rows={2} maxLength={600} value={record.note} onChange={e => update("note", e.target.value)} placeholder="Descreva o que ocorreu e o apoio efetivo, sem nomes." />
      </label>
      <RetryFields record={record} updateRetry={updateRetry} />
      <RecordIssues entry={record} />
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
  const [reviewEditStep, setReviewEditStep] = useState<string | null>(null);
  const [habitual, setHabitual] = useState("");
  const [resources, setResources] = useState<string[]>([]);
  const [unavailableResources, setUnavailableResources] = useState<string[]>([]);
  const [plannedSkips, setPlannedSkips] = useState<string[]>([]);
  const [pausedBy, setPausedBy] = useState<"team" | "participant" | null>(null);
  const [timedNoteComplete, setTimedNoteComplete] = useState(false);
  const [records, setRecords] = useState<Record<string, Observation>>({});
  const [previewDraft, setPreviewDraft] = useState(emptyAmandaPreviewDraft);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [interactions, setInteractions] = useState<Record<string, StepInteraction>>({});
  const [accumulated, setAccumulated] = useState(0);
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const [exitBlocked, setExitBlocked] = useState(false);
  const showExitBlocked = useCallback(() => setExitBlocked(true), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const reviewEditor = useRef<HTMLFieldSetElement>(null);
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
  const digital = step ? interactions[step.id] : undefined;
  function dispatch(event: InteractionEvent) {
    if (step && withinTime()) setInteractions(previous => amendInteraction(previous, step.id, event));
  }
  useSondaExitGuard(
    Boolean(plan),
    "Sair descarta o roteiro e suas anotações nesta aba. Deseja sair?",
    leaveAmanda,
    showExitBlocked,
  );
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
  useLayoutEffect(() => {
    if (reviewEditStep) reviewEditor.current?.focus();
  }, [reviewEditStep]);
  function begin() {
    if (!preview || clinicLoading) return;
    const t = Date.now();
    setNow(t);
    setSince(t);
    setPlan(preview);
    setRecords(Object.fromEntries(preview.steps.filter(item => plannedSkips.includes(item.id) &&
      amandaStageAccess(item, resources, unavailableResources, habitual).state === "barrier")
      .map(item => [item.id, { ...blank, outcome: amandaSkippedOutcome }])));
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
    adultHold: true,
  };
  function finish() { freeze(); setPausedBy(null); setReview(true); }
  function returnFromReview() {
    if (!canReturnFromReview) return;
    setReviewEditStep(null);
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
  function updateObservation(stepId: string, fieldName: ObservationField, value: string) {
    setRecords(prev => ({ ...prev, [stepId]: { ...(prev[stepId] ?? blank), [fieldName]: value } }));
  }
  function updateRetry(stepId: string, fieldName: keyof AmandaRetry, value: string) {
    setRecords(prev => {
      const current = prev[stepId] ?? blank;
      return { ...prev, [stepId]: { ...current, retry: { ...(current.retry ?? blankAmandaRetry), [fieldName]: value } } };
    });
  }
  function noteProbe(stepId: string, probe: string, value: string) {
    setRecords(prev => ({ ...prev, [stepId]: { ...(prev[stepId] ?? blank), probes: { ...prev[stepId]?.probes, [probe]: value } } }));
  }
  function observationFields(stepId: string) {
    const probes = plan?.steps.find(item => item.id === stepId)?.probes;
    return <>
      <ObservationFields key={stepId} months={plan?.months} record={records[stepId] ?? blank}
        update={(fieldName, value) => updateObservation(stepId, fieldName, value)}
        updateRetry={(fieldName, value) => updateRetry(stepId, fieldName, value)} />
      {probes && <ProbeFields probes={probes} record={records[stepId] ?? blank} onNote={(probe, value) => noteProbe(stepId, probe, value)} />}
    </>;
  }
  function captureDrawing(paths: readonly string[]): boolean {
    if (!step || !withinTime()) return false;
    const next = amendInteraction(interactions, step.id, { type: "capture-drawing", paths });
    if (next === interactions) return false;
    setInteractions(next);
    return true;
  }
  function advance() {
    if (!plan || !withinTime()) return;
    if (index === plan.steps.length - 1) finish();
    else { setIndex(index + 1); setFurthest(previous => Math.max(previous, index + 1)); }
  }
  function skip() {
    if (!step || hasRecord(record) || digital || !withinTime()) return;
    updateObservation(step.id, "outcome", amandaSkippedOutcome);
    advance();
  }
  // Confirmação na própria página (item 11): window.confirm pode ser suprimido
  // pelo navegador e o clique parecia não fazer nada, sem confirmação nem erro.
  function reset() {
    setConfirmingDiscard(false);
    setPlan(null); setAge(""); setFocus(""); setSwaps({}); setNeonatal(""); setReview(false); setTimedNoteComplete(false); setIndex(0); setFurthest(0);
    setReviewEditStep(null);
    setRecords({}); setInteractions({}); setHabitual(""); setResources([]); setUnavailableResources([]); setPlannedSkips([]); setPreviewDraft(emptyAmandaPreviewDraft); setSince(null); setPausedBy(null); setAccumulated(0);
    requestAnimationFrame(() => ageInput.current?.focus());
  }
  const phase = !plan ? 0 : review ? 2 : 1;
  const displayMinutes = Math.floor(elapsed / 60_000);
  const displaySeconds = String(Math.floor((elapsed % 60_000) / 1000)).padStart(2, "0");
  return <section data-testid="amanda-workspace" data-palette={calm ? "calm" : "circuit"} className="amanda-workspace mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
    <header className={`amanda-hero space-y-2 rounded-3xl border ${plan ? "p-3 sm:p-4" : "p-5 sm:p-6"}`} data-compact={plan ? "true" : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold"><Compass aria-hidden="true" size={19} /> Avaliação direta · roteiro da equipe</p>
        <Button variant="outline" className="min-h-11" aria-pressed={calm} onClick={() => setCalm(!calm)}>Visual tranquilo</Button>
      </div>
      <div className="flex items-center gap-4">
        <h1 className={plan ? "text-2xl font-bold" : "text-3xl font-bold"}>Amanda</h1>
        {!plan && <img src={brandAssets.photography.selfieBrinquedos} alt="Dr. Jadson Fraga sorrindo junto à mesa com brinquedos" loading="lazy" decoding="async" className="h-20 w-16 shrink-0 rounded-2xl object-cover object-top shadow-sm sm:h-24 sm:w-20" />}
        {!plan && <img src={brandAssets.photography.scrubMarinho} alt="Dr. Jadson Fraga de scrub marinho gesticulando no consultório" loading="lazy" decoding="async" className="h-20 w-16 shrink-0 rounded-2xl object-cover object-top shadow-sm sm:h-24 sm:w-20" />}
      </div>
      {!plan && <p>Uma seleção de atividades por idade, sem repetir baterias. Até 45 minutos, com pausa e encerramento antecipado. Apresente o convite, espere e só então ofereça apoio. Respeite a recusa.</p>}
      <div className="flex flex-wrap gap-2 text-xs font-semibold" role="group" aria-label="Como aplicar">
        {phases.map(({ label, Icon }, i) => <span key={label} className="amanda-tag" aria-current={i === phase ? "step" : undefined} data-done={i < phase ? "true" : undefined}>
          {i < phase ? <Check aria-hidden="true" size={15} /> : <Icon aria-hidden="true" size={15} />} {i + 1}. {label}
        </span>)}
      </div>
      <p className="text-sm text-muted-foreground">{AMANDA_VERSION}. Sem escore, diagnóstico ou substituição de exame presencial.</p>
    </header>
    {exitBlocked && plan && (
      <div role="alert" aria-live="polite" data-testid="amanda-exit-blocked" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
        <p className="min-w-0 flex-1">
          Você continua no roteiro: sair agora descarta as anotações desta aba,
          que não são salvas. Para sair, confirme na janela de aviso ao clicar
          no destino; para manter o registro, termine e revise o roteiro antes.
        </p>
        <button type="button" className="min-h-11 shrink-0 rounded-lg border px-3 font-semibold" onClick={() => setExitBlocked(false)}>
          Entendi, continuar
        </button>
      </div>
    )}
    <p role="note" className="rounded-xl border p-3 text-sm">Registro temporário: fica apenas nesta aba. Não use identificadores; nada é enviado ou salvo no prontuário. Trocar conta, clínica ou sair apaga as anotações.</p>
    {!plan && <div className="space-y-4 rounded-2xl border p-4">
      <label className="block max-w-xs font-medium">Idade em meses completos
        <input ref={ageInput} className={field} value={age} onChange={e => { setAge(e.target.value); setNeonatal(""); setFocus(""); setSwaps({}); setPlannedSkips([]); }} inputMode="numeric" maxLength={3} autoComplete="off" />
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
        <ChapterScene months={preview.months} phase="welcome" calm={calm} />
        {amandaSharedBandNote(preview) && <p className="text-sm" data-testid="amanda-shared-band">{amandaSharedBandNote(preview)}</p>}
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
        <fieldset className="space-y-2 rounded-xl border p-3" data-testid="amanda-prep-context">
          <legend className="px-1 text-sm font-semibold">Acesso e recursos (opcional)</legend>
          <label className="block max-w-sm text-sm font-medium">{participantTerm(preview.months).howResponds}
            <select className={field} value={habitual} onChange={e => setHabitual(e.target.value)}>
              <option value="">Não informado</option>{amandaHabitualModes.map(mode => <option key={mode}>{mode}</option>)}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">Contexto de acesso, não de desempenho. Registrar a via usada não a torna equivalente às outras.</p>
          {amandaResources.map(resource => <div key={resource} className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={resources.includes(resource)} onChange={e => {
                setResources(prev => e.target.checked ? [...prev, resource] : prev.filter(x => x !== resource));
                if (e.target.checked) setUnavailableResources(prev => prev.filter(x => x !== resource));
              }} />{resource.replace("da criança", participantTerm(preview.months).genitive)}
            </label>
            <Button type="button" variant="outline" className="min-h-11 text-xs" aria-pressed={unavailableResources.includes(resource)}
              onClick={() => { setUnavailableResources(prev => prev.includes(resource) ? prev.filter(x => x !== resource) : [...prev, resource]); setResources(prev => prev.filter(x => x !== resource)); }}>
              {unavailableResources.includes(resource) ? "Indisponível · desfazer" : "Marcar indisponível"}
            </Button>
          </div>)}
          <p className="text-sm text-muted-foreground">Sem marcação significa disponibilidade desconhecida.</p>
        </fieldset>
        <label className="block max-w-sm text-sm font-medium">O que você quer observar primeiro?
          <select className={field} value={focus} onChange={e => setFocus(e.target.value as AmandaFocus | "")}>
            <option value="">Sequência sugerida para a idade</option>
            {focusOptions.map(domain => <option key={domain} value={domain}>{amandaDomains[domain]}</option>)}
          </select>
        </label>
        <p className="text-sm text-muted-foreground">O foco muda a ordem, não a idade indicada nem o tempo máximo. A primeira etapa é mantida.</p>
        <ol aria-label="Sequência do roteiro" className="list-decimal space-y-3 pl-5 text-sm">{preview.steps.map(item => {
          const access = amandaStageAccess(item, resources, unavailableResources, habitual);
          const alternatives = amandaCompatibleSwaps(preview).filter(choice => choice.slot === item.id &&
            amandaStageAccess(choice.alternative, resources, unavailableResources, habitual).state !== "barrier");
          return <li key={item.id} className="rounded-lg border p-2">
            <strong>{item.title}</strong> · {item.minutes} min · {modes[item.mode]}
            <p className="break-words">Objetivo: {item.purpose} · Material indispensável: {item.material} · Via de resposta: {item.response} · <span role={access.state === "barrier" ? "alert" : undefined}>Acesso: {access.reason}</span></p>
            {access.state === "barrier" && <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="min-h-11" aria-pressed={!plannedSkips.includes(item.id)} onClick={() => setPlannedSkips(prev => prev.filter(id => id !== item.id))}>Manter e conferir na aplicação</Button>
              <Button type="button" variant="outline" className="min-h-11" aria-pressed={plannedSkips.includes(item.id)}
                onClick={() => setPlannedSkips(prev => prev.includes(item.id) ? prev.filter(id => id !== item.id) : [...prev, item.id])}>Pular sem aplicar</Button>
              {alternatives.map(choice => <Button type="button" variant="outline" className="min-h-11" key={choice.alternative.title}
                onClick={() => { setSwaps(prev => ({ ...prev, [item.id]: choice.alternative.title })); setPlannedSkips(prev => prev.filter(id => id !== item.id)); }}>
                Trocar por {choice.alternative.title}
              </Button>)}
            </div>}
          </li>;
        })}</ol>
      </div>}
      <Button className="min-h-11" disabled={!preview || clinicLoading} onClick={begin}>Iniciar roteiro</Button>
    </div>}
    {plan && <div className="space-y-4 rounded-2xl border p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium" role="timer" aria-label="Tempo ativo da aplicação">{plan.band} · {displayMinutes}:{displaySeconds} / {plan.minutes} min</p>
        <progress aria-hidden="true" className="amanda-time-track h-2 w-full" max={plan.minutes * 60_000} value={elapsed} />
        <p className="basis-full text-sm text-muted-foreground">Os minutos por etapa são estimativas. O limite geral conta só o tempo ativo; pausas da equipe e da tela infantil não contam.</p>
        {!review && <div className="flex flex-wrap gap-2">
          {!reached && <Button ref={resumeButton} variant="outline" className="min-h-11" onClick={pausedBy === "team" ? resume : pause}>{pausedBy === "team" ? "Retomar roteiro" : "Pausar roteiro"}</Button>}
          <Button ref={finishButton} variant="outline" className="min-h-11" onClick={finish}>Encerrar e revisar</Button>
        </div>}
      </div>
      <span className="sr-only" role="status">{review ? "Revisão para o médico" : reached ? "Tempo ativo atingido" :
        pausedBy ? "Aplicação em pausa" : step ? `Etapa ${index + 1} de ${plan.steps.length}: ${step.title}` : ""}</span>

      {reached && !review && <p role="status" className="rounded-lg border p-3 font-medium">Tempo planejado atingido. Encerre e revise; você ainda pode anotar a última observação.</p>}
      {step && !review && !reached && pausedBy === "team" && <p role="status">Roteiro em pausa. Retome só quando {participantTerm(plan.months).subject} estiver disponível.</p>}
      {step && !review && !reached && pausedBy !== "team" && <div key={step.id} className="amanda-stage space-y-4 rounded-2xl border p-3 sm:p-5" data-testid="amanda-step">
        <JourneyBar position={index} total={plan.steps.length} />
        <p className="text-sm text-muted-foreground">Etapa {index + 1} de {plan.steps.length} · {step.source} · {step.minutes} min previstos</p>
        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{step.title}</h2>
        {record.outcome !== amandaSkippedOutcome && amandaStageAccess(step, resources, unavailableResources, habitual).state === "barrier" && <p role="alert" className="rounded-lg border p-2 text-sm">Barreira informada na preparação: {amandaStageAccess(step, resources, unavailableResources, habitual).reason} Mantenha apenas se a condição for resolvida; caso contrário, pule sem aplicar.</p>}
        <div className="amanda-actions amanda-step-controls" role="group" aria-label="Navegar pelo roteiro">
          <p className="amanda-actions-note text-sm" aria-live="polite">{record.outcome ? `Registro: ${record.outcome}` : hasRecord(record) || hasScreenResponse(digital) ? "Anotação parcial, sem desfecho" : "Sem registro nesta etapa ainda"}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" disabled={index === 0} onClick={() => { if (withinTime()) setIndex(index - 1); }}>Anterior</Button>
            <Button variant="outline" className="min-h-11" onClick={skip} disabled={hasRecord(record) || Boolean(digital)}>Pular sem aplicar</Button>
            <Button className="min-h-11" onClick={advance}>
              {index === plan.steps.length - 1 ? "Revisar roteiro" : "Próxima etapa"}
            </Button>
          </div>
        </div>
        <StepBrief step={step} modeLabel={modes[step.mode]} />
        {index > 0 && <ChapterScene months={plan.months} phase="transition" calm={calm} />}
        {record.outcome === amandaSkippedOutcome && <p role="status">Etapa marcada para pular sem aplicar. Continue para a próxima etapa.</p>}
        {record.outcome !== amandaSkippedOutcome && step.card && <TabletExamActivity card={step.card} note={emptyAssistantObservation} onNote={noNote} showNotes={false} initiallyExpanded
          onCaptureDrawing={step.recordsDrawing ? captureDrawing : undefined} {...participant} />}
        {record.outcome !== amandaSkippedOutcome && (step.stimulus || step.mission || step.visualTrial) && <Stimulus station={step} calm={calm} months={plan.months} data={digital} dispatch={dispatch} {...participant} />}
        {record.outcome !== amandaSkippedOutcome && step.directTask && <DirectStimulus task={step.directTask} data={digital} dispatch={dispatch} {...participant} />}
        <AssistantAccess tablet={step.mode === "tablet"} months={plan.months} />
        {observationFields(step.id)}

      </div>}
      {!review && !reached && <details className="rounded-xl border px-3 pb-2">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Ver mapa completo</summary>
        <CircuitMap plan={plan} index={index} furthest={furthest} records={records} interactions={interactions} />
      </details>}
      {review && <div className="space-y-4" data-testid="amanda-review">
        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Revisão para o médico</h2>
        <p>Resumo temporário, não salvo. Sem classificação global.</p>
        {canReturnFromReview && <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
          <p className="text-sm">Revisão parcial. Você pode voltar à mesma etapa sem perder anotações. O tempo só volta a contar ao retomar.</p>
          <Button variant="outline" className="min-h-11" onClick={returnFromReview}>Voltar ao roteiro sem descartar</Button>
        </div>}
        <p className="text-sm">{plan.months} meses completos · {focus ? amandaDomains[focus] : "Sequência sugerida para a idade"}</p>
        <p className="text-sm" data-testid="amanda-prep-review">Preparação: {amandaPreparationText(habitual, resources, unavailableResources)}</p>
        <p className="text-sm" data-testid="amanda-tally">Preenchimento do registro: {amandaTallyLabel(amandaTally(plan.steps.map(item => item.id), records, furthest, interactions))}. É só contagem de registro, não avalia {participantTerm(plan.months).subject}.</p>
        {reached && step && !timedNoteComplete && (
          <fieldset className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 font-semibold">Completar o registro da última atividade</legend>
            <p><strong>{step.title}</strong></p>
            <p className="text-sm">A aplicação terminou. Anote só o que já observou ou deixe sem registro. Não reapresente o estímulo.</p>
            {observationFields(step.id)}
            <Button variant="outline" className="min-h-11" onClick={() => {
              setTimedNoteComplete(true);
              heading.current?.focus();
            }}>Concluir anotação</Button>
          </fieldset>
        )}
        <ul className="space-y-3">{plan.steps.map((item, position) => {
          const entry = records[item.id];
          const editing = canReturnFromReview && reviewEditStep === item.id;
          const needsCorrection = amandaRecordIssues(entry).length > 0 || (hasRecord(entry) && !entry?.outcome);
          const pending = position <= furthest && (!entry?.outcome || amandaRecordIssues(entry).length > 0);
          const titleId = `amanda-review-step-${position}`;
          return <li key={item.id} data-pending={pending ? "true" : undefined} className="break-words rounded-lg border p-3">
            <h3 id={titleId} tabIndex={-1} className="inline font-semibold">{item.title}</h3> <span className="text-sm">· {item.source}</span>
            <p>{amandaRecordState(entry, position <= furthest, interactions[item.id])}</p>
            {pending && !hasRecord(entry) && !hasScreenResponse(interactions[item.id]) && <p className="text-sm font-medium">Pendente: nenhuma observação ou desfecho foi registrado nesta etapa.</p>}
            {pending && (hasRecord(entry) || hasScreenResponse(interactions[item.id])) && !entry?.outcome && <p className="text-sm font-medium">Pendente: anotação parcial sem desfecho; mantenha distinta de não demonstrado, recusa e barreira.</p>}
            {hasRecord(entry) && <dl className="grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]" data-testid="amanda-review-facts">
              {amandaReviewFacts(entry, hasScreenResponse(interactions[item.id])).filter(fact => fact.label !== "O que aconteceu").flatMap(fact => [
                <dt key={`${fact.label}-t`} className="font-medium">{fact.label}</dt>,
                <dd key={`${fact.label}-d`} className="whitespace-pre-wrap">{fact.text}</dd>,
              ])}
            </dl>}
            {item.probes?.map(probe => entry?.probes?.[probe.id] && <p key={probe.id} className="whitespace-pre-wrap">
              <strong>{probe.label}: </strong>{entry.probes?.[probe.id]}
            </p>)}
            {!editing && <RecordIssues entry={entry} />}
            {canReturnFromReview && needsCorrection && !editing && <Button variant="outline" className="my-2 min-h-11" aria-describedby={titleId}
              onClick={() => setReviewEditStep(item.id)}>Corrigir anotação</Button>}
            {editing && <fieldset ref={reviewEditor} tabIndex={-1} aria-describedby={titleId} className="my-2 min-w-0 space-y-3 rounded-lg border p-3">
              <legend className="px-1 font-semibold">Corrigir anotação da etapa</legend>
              <p className="text-sm">Ajuste o que já foi observado. O tempo da aplicação fica em pausa.</p>
              {observationFields(item.id)}
              <Button variant="outline" className="min-h-11" onClick={event => {
                event.currentTarget.closest("li")?.querySelector("h3")?.focus();
                setReviewEditStep(null);
              }}>Concluir ajuste</Button>
            </fieldset>}
            {interactions[item.id] && <InteractionReview data={interactions[item.id]} />}
          </li>;
        })}</ul>
        <AmandaFindingsPreview draft={previewDraft} setDraft={setPreviewDraft} findings={plan.steps.flatMap(item =>
          amandaFindings(item, records[item.id], hasScreenResponse(interactions[item.id]))
        )} gaps={plan.steps.flatMap((item, position) => amandaAttemptGaps(item, records[item.id], position <= furthest, interactions[item.id]))} />
        <Button className="min-h-11" variant="outline" onClick={() => setConfirmingDiscard(true)}>Descartar e iniciar outro roteiro</Button>
      </div>}
    </div>}
    <ConfirmDialog open={confirmingDiscard} onClose={() => setConfirmingDiscard(false)} onConfirm={reset}
      title="Descartar e iniciar outro roteiro?"
      description="As anotações temporárias deste roteiro serão apagadas desta aba e não poderão ser recuperadas. Nada foi salvo no prontuário."
      confirmLabel="Descartar e iniciar outro" cancelLabel="Manter roteiro" variant="destructive" />
  </section>;
}
