import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { AdultHoldButton } from "@/components/AdultHoldButton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { guardWorkspaceTransition } from "@/lib/temporaryWorkspaceGuard";
import type { NeonatalBand } from "./plan";
import { EonSingleMission } from "@/features/eon-digital/EonDigital";
import type { InteractionEvent } from "./interaction";
import { snapshotCircuitoProtocol, type CircuitoProtocolSnapshot } from "./protocolSnapshot";
import {
  CIRCUITO_CONTEXT_OPTIONS, CIRCUITO_DOMAINS, CIRCUITO_LIMIT_MINUTES, CIRCUITO_OUTCOMES, CIRCUITO_VERSION,
  applySubstitution, buildRoute, childJourney, circuitoDomainLabels, circuitoOutcomeLabels,
  applyPresentationEvent, clearOutcome, confirmOffScreenPresentation, createSession, elapsedMs, markStationOpened, materialBox, pauseSession,
  presentStation, presentationBlockReason, recordOutcome, recordSceneOutcome, renderDomainMapText, renderDoctorReviewText, renderSessionSummaryText, nextActionHint,
  resumeSession, reviseOutcome, routeCoverage, stationCard,
  type CircuitoDomain, type CircuitoOutcome, type CircuitoResources, type CircuitoRoute,
  type CircuitoSession, type CircuitoStation,
} from "./circuito60";
import {
  comprehensionLabels, comprehensionReading, sceneStyleForAge, type Comprehension,
} from "../social-mind/pragmaticScenes";
import { PragmaticScenePlayer } from "../social-mind/PragmaticScenes";
import {
  ASSISTANT_TRAINING, PARTIAL_CRITERIA, PROTOCOL, auditTrail, calibrationFor, qualityControl,
} from "./circuito60Rigor";
import { renderCuradoriaText } from "./curadoria60";
import {
  CIRCUITO_OUTCOME_GROUPS, childTrail, circuitoDomainIcons, domainSupportProfile, monthsFromBirthDate,
  stationStepper, stepperStateLabels, supportKindLabels, type SupportKind,
} from "./circuito60Ludico";
import { Circuito60Compartilhavel } from "./Circuito60Compartilhavel";
import { circuitoCompartilhavelEnabled } from "./circuito60TextosEntrega";
import {
  EPISODE_INTENSITIES, EPISODE_RECOVERIES, EPISODE_TRIGGERS, completeEpisode,
  episodeComplete, episodeIntensityLabels, episodeRecoveryLabels, episodeTriggerLabels,
  readContextPairs, renderIdeiasText, stampEpisode, suggestParentQuestions,
  type CircuitoEpisode, type EpisodeIntensity, type EpisodeRecovery, type EpisodeTrigger,
} from "./circuito60Ideias";

const field = "mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-foreground";
const leavesAmanda = (href: string, active: string, invalid = false) => {
  if (invalid) return false;
  const target = new URL(href, active);
  return target.origin !== new URL(active).origin || (target.hash.startsWith("#/") ? target.hash.slice(1) : target.pathname).split("?")[0] !== "/amanda";
};
const resourceLabels: { key: keyof CircuitoResources; label: string }[] = [
  { key: "tablet", label: "Tablet disponível" },
  { key: "materialBox", label: "Caixa de material da faixa" },
  { key: "grossSpace", label: "Espaço para motricidade grossa" },
  { key: "caregiver", label: "Acompanhante pode participar" },
];

/**
 * Circuito Amanda 60 atrás de flag (desligada por padrão). Sessão temporária:
 * vive só na memória desta aba, sem identificador, sem envio e sem mídia.
 * A criança vê só a jornada; domínio, roteiro e registro ficam no painel da assistente.
 */
export default function Circuito60() {
  const [age, setAge] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [neonatal, setNeonatal] = useState<NeonatalBand>("");
  const [context, setContext] = useState<string[]>([]);
  const [resources, setResources] = useState<CircuitoResources>({
    tablet: true, materialBox: true, grossSpace: true, caregiver: true,
  });
  const [focus, setFocus] = useState<CircuitoDomain[]>([]);
  const [route, setRoute] = useState<CircuitoRoute | null>(null);
  const [session, setSession] = useState<CircuitoSession | null>(null);
  const [protocol, setProtocol] = useState<CircuitoProtocolSnapshot | null>(null);
  const [protocolPending, setProtocolPending] = useState(false);
  const [protocolIssue, setProtocolIssue] = useState(false);
  const [index, setIndex] = useState(0);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [sceneLiteral, setSceneLiteral] = useState<Record<string, string>>({});
  const [episodes, setEpisodes] = useState<CircuitoEpisode[]>([]);
  const [dismissedQuestions, setDismissedQuestions] = useState<string[]>([]);
  const [editedQuestions, setEditedQuestions] = useState<Record<string, string>>({});
  const [review, setReview] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [childOpen, setChildOpen] = useState(false);
  const [confirmingChildClose, setConfirmingChildClose] = useState(false);
  const [presentingStationId, setPresentingStationId] = useState<string | null>(null);
  const [confirmingPresentClose, setConfirmingPresentClose] = useState(false);
  const [assistantPresentationOpen, setAssistantPresentationOpen] = useState(false);
  const [now, setNow] = useState(Date.now);
  const heading = useRef<HTMLHeadingElement>(null);
  const childDialog = useRef<HTMLDialogElement>(null);
  const presentDialog = useRef<HTMLDialogElement>(null);

  const months = /^\d{1,3}$/.test(age) ? Number(age) : null;
  const preview = useMemo(
    () => (months === null ? null : buildRoute({ months, neonatal, context, resources, focus })),
    [months, neonatal, context, resources, focus],
  );
  // Fila de APLICAÇÃO: só estações ativas. Lacunas e indisponibilidades ficam
  // na preparação e na revisão, com o motivo — nunca como cartão a aplicar.
  const ordered: CircuitoStation[] = session
    ? session.order.map((id) => session.route.stations.find((s) => s.id === id))
      .filter((s): s is CircuitoStation => s?.status === "ativa")
    : [];
  const station = ordered[index];
  // Exibir o cartão da estação no painel adulto marca a visita (nunca a
  // apresentação): o mapa distingue "visitada sem registro" de "não visitada".
  const stationId = station?.id;
  const stationActive = station?.status === "ativa";
  useEffect(() => {
    if (!session || review || !stationId || !stationActive) return;
    setSession(previous => (previous ? markStationOpened(previous, stationId) : previous));
  }, [session, review, stationId, stationActive]);

  const paused = Boolean(session && session.runningSince === null && !review);
  const elapsed = session ? elapsedMs(session, now) : 0;

  useSondaExitGuard(Boolean(session), "Sair descarta os registros temporários do Circuito Amanda. Deseja continuar?", leavesAmanda);
  useLayoutEffect(() => {
    if (!session) return;
    return guardWorkspaceTransition(kind => window.confirm(
      `${kind === "clinic" ? "Trocar de clínica" : "Encerrar a sessão"} descarta o circuito temporário. Deseja continuar?`,
    ));
  }, [session]);
  useEffect(() => {
    if (!childOpen) return;
    const hold = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); }
      if (event.key === "Tab") {
        const controls = Array.from(childDialog.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
        if (!controls.length) return;
        event.preventDefault();
        const current = controls.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.shiftKey ? (current <= 0 ? controls.length - 1 : current - 1) : (current + 1) % controls.length;
        controls[next].focus();
      }
    };
    window.addEventListener("keydown", hold, true);
    return () => window.removeEventListener("keydown", hold, true);
  }, [childOpen]);
  useEffect(() => {
    if (!childOpen) return;
    const dialog = childDialog.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector("button")?.focus();
    }
    return () => { if (dialog?.open) dialog.close(); };
  }, [childOpen]);
  useEffect(() => {
    if (!presentingStationId) return;
    const hold = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); }
      if (event.key === "Tab") {
        const controls = Array.from(presentDialog.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
        if (!controls.length) return;
        event.preventDefault();
        const current = controls.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.shiftKey ? (current <= 0 ? controls.length - 1 : current - 1) : (current + 1) % controls.length;
        controls[next].focus();
      }
    };
    window.addEventListener("keydown", hold, true);
    return () => window.removeEventListener("keydown", hold, true);
  }, [presentingStationId]);
  useEffect(() => {
    if (!presentingStationId) return;
    const dialog = presentDialog.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector("button")?.focus();
    }
    return () => { if (dialog?.open) dialog.close(); };
  }, [presentingStationId]);

  useEffect(() => {
    if (!session || session.runningSince === null || review) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [session, review]);

  useEffect(() => {
    if (!session || review || session.runningSince === null || elapsed < CIRCUITO_LIMIT_MINUTES * 60_000) return;
    setSession(pauseSession(session, now));
    setReview(true);
  }, [session, review, elapsed, now]);

  async function begin() {
    if (!preview || protocolPending) return;
    setProtocolPending(true);
    setProtocolIssue(false);
    try {
      const selected = route ?? preview;
      const snapshot = await snapshotCircuitoProtocol(selected);
      const started = createSession(selected, Date.now());
      setProtocol(snapshot);
      setSession(started);
      setIndex(0);
      setReview(false);
      setNow(Date.now());
      requestAnimationFrame(() => heading.current?.focus());
    } catch {
      setProtocolIssue(true);
    } finally {
      setProtocolPending(false);
    }
  }

  function discard() {
    setConfirmingDiscard(false);
    setBirthDate("");
    setSession(null);
    setProtocol(null);
    setProtocolIssue(false);
    setRoute(null);
    setReview(false);
    setIndex(0);
    setNotes({});
    setSceneLiteral({});
    setEpisodes([]);
    setDismissedQuestions([]);
    setEditedQuestions({});
    setChildOpen(false);
    setPresentingStationId(null);
    setConfirmingPresentClose(false);
    setAssistantPresentationOpen(false);
  }

  const presentTrigger = useRef<HTMLButtonElement>(null);
  function closePresentation() {
    setConfirmingPresentClose(false);
    setAssistantPresentationOpen(false);
    setPresentingStationId(null);
    window.setTimeout(() => presentTrigger.current?.focus(), 0);
  }

  function openPresentation() {
    if (!session || !station || paused) return;
    const seeded = presentStation(session, station.id, Math.floor(Math.random() * 2 ** 32));
    if (seeded === session) return;
    setSession(seeded);
    setAssistantPresentationOpen(false);
    setPresentingStationId(station.id);
  }

  function dispatchPresentation(event: InteractionEvent) {
    if (!presentingStationId) return;
    setSession(previous => (previous ? applyPresentationEvent(previous, presentingStationId, event) : previous));
  }

  function choose(outcome: CircuitoOutcome) {
    if (!session || !station) return;
    const currentTime = Date.now();
    if (elapsedMs(session, currentTime) >= CIRCUITO_LIMIT_MINUTES * 60_000) return;
    setSession(recordOutcome(session, station.id, outcome, currentTime, notes[station.id]?.trim()));
    setNotes(previous => { const next = { ...previous }; delete next[station.id]; return next; });
  }

  // Registro da cena: a compreensão É o desfecho da estação de cena — flui
  // para revisão e mapa pelo recordSceneOutcome, com resposta literal e a
  // nota do painel como observação. Sem redigitação em outra bateria.
  function chooseScene(comprehension: Comprehension) {
    if (!session || !station) return;
    const currentTime = Date.now();
    if (elapsedMs(session, currentTime) >= CIRCUITO_LIMIT_MINUTES * 60_000) return;
    const literal = (sceneLiteral[station.id] ?? session.records[station.id]?.sceneDetail?.literal ?? "").trim();
    setSession(recordSceneOutcome(session, station.id, {
      comprehension, literal, observation: notes[station.id]?.trim(),
    }, currentTime));
    setNotes(previous => { const next = { ...previous }; delete next[station.id]; return next; });
  }

  const toggle = (list: string[], value: string, set: (next: string[]) => void) =>
    set(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

  // Renderização separada: durante a tela infantil, nenhum painel, roteiro,
  // domínio ou registro clínico é montado no DOM.
  if (childOpen && session) return <dialog ref={childDialog} onCancel={event => event.preventDefault()}
    className="fixed inset-0 m-0 h-screen max-h-none w-screen max-w-none overflow-auto bg-background p-4 text-foreground"
    aria-label="Mapa da jornada" data-testid="circuito60-child-only">
    <div className="flex min-h-full flex-col items-center justify-center gap-6">
      <ChildJourney route={session.route} index={index} />
      {confirmingChildClose ? <div className="space-y-3 rounded-xl border p-4 text-center" role="group" aria-label="Confirmar retorno à assistente">
        <p>Voltar ao painel da assistente?</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" className="min-h-12" onClick={() => setConfirmingChildClose(false)}>Continuar no mapa</Button>
          <AdultHoldButton className="min-h-12 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground" onHold={() => { setConfirmingChildClose(false); setChildOpen(false); }}>Voltar ao painel</AdultHoldButton>
        </div>
      </div> : <AdultHoldButton className="min-h-12 rounded-lg border bg-background px-4 py-2 font-semibold text-foreground" onHold={() => setConfirmingChildClose(true)}>Chamar a assistente</AdultHoldButton>}
    </div>
  </dialog>;

  // Apresentação da atividade de origem: durante a apresentação, só o
  // estímulo da missão é montado — nenhum painel, domínio ou registro.
  const presentingStation = presentingStationId && session
    ? session.route.stations.find((s) => s.id === presentingStationId) : undefined;
  if (presentingStationId && session && presentingStation?.mission) {
    const interaction = session.interactions[presentingStationId];
    const challenge = interaction?.challenge;
    return <dialog ref={presentDialog} onCancel={event => event.preventDefault()}
      className="fixed inset-0 m-0 h-screen max-h-none w-screen max-w-none overflow-auto bg-background p-4 text-foreground"
      aria-label={assistantPresentationOpen ? "Controles da assistente" : "Atividade para a criança"} data-testid="circuito60-presentation">
      <div className="flex min-h-full flex-col items-center justify-center gap-6">
        <EonSingleMission mission={presentingStation.mission}
          mode={assistantPresentationOpen ? "assistant" : "child"}
          sequence={interaction?.sequence && {
            order: interaction.sequence.order,
            values: interaction.sequence.final,
            onAdd: value => dispatchPresentation({ type: "add", value }),
            onRemove: () => dispatchPresentation({ type: "remove" }),
          }}
          challenge={challenge && {
            round: challenge.round,
            selected: challenge.choices.findLast(choice => choice.round === challenge.round)?.value,
            revealed: challenge.revealed,
            onChoose: value => dispatchPresentation({ type: "choose-challenge", value }),
            onAdvance: () => dispatchPresentation({ type: "next-challenge" }),
            onReveal: () => dispatchPresentation({ type: "reveal-challenge" }),
          }} />
        {assistantPresentationOpen ? <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Navegação da assistente">
          <Button variant="outline" className="min-h-12" onClick={() => setAssistantPresentationOpen(false)}>Voltar à atividade da criança</Button>
          <AdultHoldButton className="min-h-12 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground" onHold={closePresentation}>Voltar ao painel</AdultHoldButton>
        </div> : confirmingPresentClose ? <div className="space-y-3 rounded-xl border p-4 text-center" role="group" aria-label="Confirmar retorno à assistente">
          <p>Voltar ao painel da assistente?</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" className="min-h-12" onClick={() => setConfirmingPresentClose(false)}>Continuar na atividade</Button>
            <AdultHoldButton className="min-h-12 rounded-lg border bg-background px-4 py-2 font-semibold text-foreground" onHold={() => { setConfirmingPresentClose(false); setAssistantPresentationOpen(true); }}>Usar controles da assistente</AdultHoldButton>
            <AdultHoldButton className="min-h-12 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground" onHold={closePresentation}>Voltar ao painel</AdultHoldButton>
          </div>
        </div> : <AdultHoldButton className="min-h-12 rounded-lg border bg-background px-4 py-2 font-semibold text-foreground" onHold={() => setConfirmingPresentClose(true)}>Chamar a assistente</AdultHoldButton>}
      </div>
    </dialog>;
  }

  // Apresentação da cena da Pragmática: durante a apresentação, só a cena
  // real é montada (o mesmo PragmaticScenePlayer da aba Pragmática) — sem
  // painel, sem domínio, sem registro clínico na tela da criança. A saída é
  // o mesmo gesto de adulto das missões (segurar), sem modo assistente: a
  // cena não tem controles de interação.
  if (presentingStationId && session && presentingStation?.scene) {
    return <dialog ref={presentDialog} onCancel={event => event.preventDefault()}
      className="fixed inset-0 m-0 h-screen max-h-none w-screen max-w-none overflow-auto bg-background p-4 text-foreground"
      aria-label="Atividade para a criança" data-testid="circuito60-presentation">
      <div className="flex min-h-full flex-col items-center justify-center gap-6">
        <PragmaticScenePlayer key={presentingStation.scene.id} scene={presentingStation.scene}
          style={sceneStyleForAge(session.route.months)} autoPlay endMessage />
        {confirmingPresentClose ? <div className="space-y-3 rounded-xl border p-4 text-center" role="group" aria-label="Confirmar retorno à assistente">
          <p>Voltar ao painel da assistente?</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" className="min-h-12" onClick={() => setConfirmingPresentClose(false)}>Continuar na atividade</Button>
            <AdultHoldButton className="min-h-12 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground" onHold={closePresentation}>Voltar ao painel</AdultHoldButton>
          </div>
        </div> : <AdultHoldButton className="min-h-12 rounded-lg border bg-background px-4 py-2 font-semibold text-foreground" onHold={() => setConfirmingPresentClose(true)}>Chamar a assistente</AdultHoldButton>}
      </div>
    </dialog>;
  }

  return (
    <section data-testid="circuito60" className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
      <header className="space-y-2 rounded-3xl border p-5">
        <h1 className="text-2xl font-bold sm:text-3xl">Circuito Amanda 60</h1>
        <p className="text-sm text-muted-foreground">
          {CIRCUITO_VERSION}. Rota observacional nos cinco domínios, com as atividades da Amanda
          e, onde a faixa não tinha estação de um domínio, a cobertura autoral de lacuna criada
          por decisão do Dr. Jadson (2026-12-15) — os cinco domínios têm estação em toda faixa.
        </p>
        <p role="note" className="rounded-xl border p-3 text-sm">
          Registro temporário nesta aba, sem identificador: nada é enviado, salvo ou gravado.
          A criança vê apenas o mapa da jornada; domínio e registro ficam com a assistente.
        </p>
      </header>

      <details className="rounded-2xl border p-4">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
          Treinamento rápido da assistente (2 minutos) · {PROTOCOL.version}
        </summary>
        <p className="mt-2 text-sm">{PROTOCOL.status} {PROTOCOL.futureValidation}</p>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
          {ASSISTANT_TRAINING.map((step) => (
            <li key={step.title}><strong>{step.title}.</strong> {step.body}</li>
          ))}
        </ol>
      </details>

      {!session && (
        <div className="space-y-4 rounded-2xl border p-4">
          <h2 className="font-semibold">1 · Qual a faixa?</h2>
          <label className="block max-w-xs font-medium">
            Idade em meses completos
            <input className={field} value={age} inputMode="numeric" maxLength={3} autoComplete="off"
              onChange={(event) => { setAge(event.target.value); setBirthDate(""); setRoute(null); }} />
          </label>
          <label className="block max-w-xs text-sm font-medium">
            Ou data de nascimento (calcula os meses aqui; não é guardada)
            <input className={field} type="date" value={birthDate} autoComplete="off"
              onChange={(event) => {
                setBirthDate(event.target.value);
                const computed = monthsFromBirthDate(event.target.value, new Date());
                if (computed !== null) { setAge(String(computed)); setRoute(null); }
              }} />
          </label>
          {birthDate !== "" && monthsFromBirthDate(birthDate, new Date()) === null && (
            <p role="status" className="text-sm">Data fora do alcance do circuito (0 a 239 meses completos). Confira a data ou digite os meses.</p>
          )}
          {months === 0 && (
            <label className="block max-w-xs font-medium">
              Faixa nos primeiros dias
              <select className={field} value={neonatal}
                onChange={(event) => setNeonatal(event.target.value as NeonatalBand)}>
                <option value="">Escolha a faixa</option>
                <option value="early">Nascimento a 27 dias</option>
                <option value="later">28 dias ou mais, ainda sem um mês completo</option>
              </select>
            </label>
          )}
          <h2 className="font-semibold">2 · O que está disponível hoje?</h2>
          <fieldset className="space-y-1 rounded-xl border p-3">
            <legend className="px-1 text-sm font-semibold">Contexto de hoje (opcional)</legend>
            {CIRCUITO_CONTEXT_OPTIONS.map((option) => (
              <label key={option} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={context.includes(option)}
                  onChange={() => toggle(context, option, setContext)} />
                {option}
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-1 rounded-xl border p-3">
            <legend className="px-1 text-sm font-semibold">Recursos disponíveis</legend>
            {resourceLabels.map(({ key, label }) => (
              <label key={key} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={resources[key]}
                  onChange={(event) => { setResources({ ...resources, [key]: event.target.checked }); setRoute(null); }} />
                {label}
              </label>
            ))}
            <p className="text-sm text-muted-foreground">
              Recurso que falta reorganiza a rota e declara o que ficou sem oportunidade; nunca trava a sessão.
            </p>
          </fieldset>
          <fieldset className="space-y-1 rounded-xl border p-3">
            <legend className="px-1 text-sm font-semibold">Foco do médico (opcional)</legend>
            {CIRCUITO_DOMAINS.map((domain) => (
              <label key={domain} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={focus.includes(domain)}
                  onChange={() => toggle(focus, domain, (next) => setFocus(next as CircuitoDomain[]))} />
                {circuitoDomainLabels[domain]}
              </label>
            ))}
          </fieldset>

          {age !== "" && !preview && (
            <p role="status">Informe de 0 a 239 meses completos{months === 0 ? " e escolha a faixa neonatal" : ""}.</p>
          )}
          {preview && (
            <div className="space-y-3">
              <h2 className="font-semibold">
                {preview.band} · {preview.plannedMinutes} min ativos + {preview.transitionMinutes} min de
                transições = {preview.totalWithTransitions} min no total
                {preview.totalWithTransitions > 60 &&
                  " — a cobertura completa pode passar de 60 min (decisão do Dr. Jadson, 2026-12-15): vale o tempo real da rota, sem travar a sessão; o que não couber fica declarado como não alcançado, nunca some."}
              </h2>
              {preview.mediatedOnly && (
                <p className="text-sm">Abaixo de 24 meses: somente observação mediada com o cuidador, sem estímulo digital ao bebê.</p>
              )}
              <p className="text-sm" role="status">
                Domínios com estações hoje: {routeCoverage(preview).active.length} de 5
                {routeCoverage(preview).active.length > 0 &&
                  ` — ${routeCoverage(preview).active.map((d) => circuitoDomainLabels[d]).join(", ")}`}.
                É a cobertura da rota, não uma avaliação já realizada.
              </p>
              {preview.stations.every((s) => s.status !== "ativa") && (
                <p role="alert" className="rounded-lg border border-dashed p-2 text-sm">
                  Nenhuma estação aplicável com os recursos de hoje. Ajuste os recursos acima ou volte —
                  a sessão não começa sem estação aplicável.
                </p>
              )}
              <p className="text-sm">
                Calibração da faixa: {calibrationFor(route ?? preview).mode}{" "}
                Essenciais primeiro (cobertura mínima), aprofundamento depois.{" "}
                {calibrationFor(route ?? preview).note}
                {calibrationFor(route ?? preview).gaps.length > 0 &&
                  ` Lacunas declaradas: ${calibrationFor(route ?? preview).gaps.join(", ")}.`}
              </p>
              <ol aria-label="Rota do dia" className="list-decimal space-y-1 pl-5 text-sm">
                {(route ?? preview).stations.map((item) => (
                  <li key={item.id}>
                    {item.title}
                    {item.domain ? ` · ${circuitoDomainLabels[item.domain]}` : ""}
                    {item.status === "ativa" ? ` · ${item.minutes} min` : ` · ${item.statusReason ?? item.status}`}
                  </li>
                ))}
              </ol>
              {preview.substitutions.length > 0 && (
                <fieldset className="space-y-2 rounded-xl border p-3">
                  <legend className="px-1 text-sm font-semibold">Substituições (uma etapa por troca, sem aumentar o tempo)</legend>
                  {preview.substitutions.map((sub) => (
                    <div key={sub.slot} className="flex flex-wrap items-center gap-2 text-sm">
                      <span>{sub.title} · {sub.source}</span>
                      <Button variant="outline" className="min-h-11"
                        disabled={(route?.appliedSubstitutions ?? []).includes(sub.slot)}
                        onClick={() => setRoute(applySubstitution(route ?? preview, sub.slot))}>
                        {(route?.appliedSubstitutions ?? []).includes(sub.slot) ? "Aplicada" : "Trocar esta etapa"}
                      </Button>
                    </div>
                  ))}
                </fieldset>
              )}
              <details className="rounded-xl border p-3">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
                  Caixa de material da faixa (imprimível)
                </summary>
                <MaterialBox route={route ?? preview} />
                <Button variant="outline" className="mt-2 min-h-11" onClick={() => window.print()}>
                  Imprimir lista da caixa
                </Button>
              </details>
            </div>
          )}
          {protocolIssue && <p role="alert">Não foi possível identificar a versão das estações. Tente iniciar novamente; nenhum registro foi criado.</p>}
          <Button className="min-h-11" disabled={!preview || protocolPending || preview.stations.every((s) => s.status !== "ativa")} onClick={() => void begin()}>
            {protocolPending ? "Preparando versão…" : "Iniciar circuito"}
          </Button>
        </div>
      )}

      {session && !review && station && (
        <div className="space-y-4 rounded-2xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="timer" aria-label="Tempo ativo da sessão" className="font-medium">
              {session.route.band} · {Math.floor(elapsed / 60_000)}:
              {String(Math.floor((elapsed % 60_000) / 1000)).padStart(2, "0")} / 60 min
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="min-h-11"
                onClick={() => setSession(paused ? resumeSession(session, Date.now()) : pauseSession(session, Date.now()))}>
                {paused ? "Retomar" : "Pausar"}
              </Button>
              <Button variant="outline" className="min-h-11"
                onClick={() => { setSession(pauseSession(session, Date.now())); setReview(true); }}>
                Encerrar e revisar
              </Button>
              <Button variant="outline" className="min-h-11" onClick={() => setConfirmingDiscard(true)}>
                Sair e descartar
              </Button>
              <Button variant="outline" className="min-h-11" disabled={!station || station.status === "aguardando-decisao"}
                onClick={() => {
                  if (!station) return;
                  const stamped = stampEpisode(session, station.id, Date.now(), episodes.length + 1);
                  if (stamped) setEpisodes(previous => [...previous, stamped]);
                }}>
                Registrar episódio agora
              </Button>
            </div>
          </div>
          {episodes.length > 0 && <p role="status" className="text-sm">
            Episódios carimbados nesta sessão: {episodes.length}
            {episodes.some(episode => !episodeComplete(episode))
              ? " — completar gatilho, intensidade e recuperação na revisão."
              : " — todos completos."}
          </p>}
          {paused && <p role="status">Sessão em pausa — o relógio está congelado. Retome do mesmo ponto quando houver clima.</p>}
          <p role="status" className="rounded-lg border bg-muted/40 p-2 text-sm font-medium">
            {nextActionHint(session, ordered, index)}
          </p>

          {!session.route.mediatedOnly && <Button variant="outline" className="min-h-11" onClick={() => setChildOpen(true)}>Mostrar mapa à criança</Button>}

          <nav aria-label="Estações da rota" className="space-y-2">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.round((Object.keys(session.records).filter(id => ordered.some(s => s.id === id)).length / Math.max(ordered.length, 1)) * 100)}%` }} />
            </div>
            <ol className="flex flex-wrap gap-2">
              {stationStepper(session, ordered, index).map(item => (
                <li key={item.id}>
                  <button type="button" onClick={() => setIndex(item.index)}
                    aria-current={item.state === "atual" ? "step" : undefined}
                    aria-label={`Ir para ${item.index + 1}: ${item.title} (${stepperStateLabels[item.state]})`}
                    title={item.title}
                    className={`flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border px-3 text-sm font-semibold ${
                      item.state === "atual" ? "border-primary bg-primary text-primary-foreground"
                        : item.state === "registrada" ? "border-primary/60 bg-primary/10"
                          : item.state === "visitada" ? "border-dashed" : "bg-background text-muted-foreground"
                    }`}>
                    <span aria-hidden="true">{item.domain ? circuitoDomainIcons[item.domain] : "👋"}</span>
                    <span aria-hidden="true">{item.state === "registrada" ? "✓" : item.index + 1}</span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="text-xs text-muted-foreground">
              Toque numa estação para ir direto a ela. ✓ = com registro; tracejado = visitada sem registro.
            </p>
          </nav>

          <article aria-label="Painel da assistente" className="space-y-3 rounded-2xl border p-4">
            <p className="text-sm text-muted-foreground">
              Estação {index + 1} de {ordered.length} · {station.source}
              {station.domain ? ` · ${circuitoDomainIcons[station.domain]} ${circuitoDomainLabels[station.domain]}` : ""}
              {station.status === "ativa" ? ` · ${station.minutes} min previstos (máx. ${station.maxMinutes})` : ""}
            </p>
            <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{station.title}</h2>
            {station.status !== "ativa" ? (
              <p role="status">{station.statusReason} Pule sem travar a rota.</p>
            ) : (
              <StationCardView stationId={station.id} route={session.route} />
            )}
            {station.status === "ativa" && station.scene && (
              presentationBlockReason(station, session.route)
                ? <p role="alert" className="rounded-lg border border-dashed p-2 text-sm">
                    {presentationBlockReason(station, session.route)}
                  </p>
                : <div className="space-y-1">
                    <Button ref={presentTrigger} className="min-h-11" disabled={paused} onClick={openPresentation}>Apresentar esta atividade</Button>
                    <p className="text-sm text-muted-foreground">
                      Abre a cena animada da Pragmática, na tela da criança, e volta ao mesmo ponto do painel.
                    </p>
                  </div>
            )}
            {station.status === "ativa" && station.mission && (
              presentationBlockReason(station, session.route)
                ? <p role="alert" className="rounded-lg border border-dashed p-2 text-sm">
                    {presentationBlockReason(station, session.route)}
                  </p>
                : <div className="space-y-1">
                    <Button ref={presentTrigger} className="min-h-11" disabled={paused} onClick={openPresentation}>Apresentar esta atividade</Button>
                    <p className="text-sm text-muted-foreground">
                      Abre só esta atividade, na tela da criança, e volta ao mesmo ponto do painel.
                    </p>
                  </div>
            )}
            {station.status === "ativa" && !station.mission && !station.scene && (
              <div className="space-y-1">
                <p className="rounded-lg border border-dashed p-2 text-sm">
                  {presentationBlockReason(station, session.route)}
                </p>
                {session.presented.includes(station.id)
                  ? <p role="status" className="text-sm font-medium">Apresentação fora da tela confirmada nesta sessão.</p>
                  : <Button variant="outline" className="min-h-11" disabled={paused}
                      onClick={() => setSession(confirmOffScreenPresentation(session, station.id))}>
                      {session.route.mediatedOnly
                        ? "Confirmar observação mediada com o cuidador"
                        : "Aplicar fora da tela — confirmar apresentação"}
                    </Button>}
              </div>
            )}
            {station.status === "ativa" && (
              <>
                {station.scene ? (
                  <div className="space-y-2">
                    <p className="text-sm"><strong>Pergunte:</strong> {station.scene.question}</p>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                      {station.scene.followUps.map((followUp) => <li key={followUp}>{followUp}</li>)}
                    </ul>
                    <div role="group" aria-label="Registrar compreensão da cena" className="flex flex-wrap gap-2">
                      {(Object.entries(comprehensionLabels) as [Comprehension, string][]).map(([value, label]) => (
                        <Button key={value} className="min-h-11" disabled={paused}
                          variant={session.records[station.id]?.sceneDetail?.comprehension === value ? "default" : "outline"}
                          aria-pressed={session.records[station.id]?.sceneDetail?.comprehension === value}
                          onClick={() => chooseScene(value)}>
                          {label}
                        </Button>
                      ))}
                    </div>
                    <label className="block text-sm font-medium">
                      Resposta literal da criança (cena)
                      <textarea className={field} rows={2} maxLength={1200}
                        value={sceneLiteral[station.id] ?? session.records[station.id]?.sceneDetail?.literal ?? ""}
                        onChange={(event) => setSceneLiteral(previous => ({ ...previous, [station.id]: event.target.value }))}
                        placeholder="Escreva como ela disse ou mostrou" />
                    </label>
                    {session.records[station.id]?.sceneDetail && (
                      <p role="status" className="text-sm">
                        {comprehensionReading(station.scene, session.records[station.id].sceneDetail!.comprehension)}
                      </p>
                    )}
                  </div>
                ) : (
                <div role="group" aria-label="Registrar desfecho" className="grid gap-3 sm:grid-cols-3">
                  {CIRCUITO_OUTCOME_GROUPS.map((group) => (
                    <div key={group.id} role="group" aria-label={group.title}
                      className={`space-y-2 rounded-xl border p-3 ${group.id === "demonstrou" ? "sm:col-span-3" : ""}`}>
                      <p className="text-sm font-semibold">{group.title}
                        <span className="block text-xs font-normal text-muted-foreground">{group.hint}</span>
                      </p>
                      <div className={`grid gap-2 ${group.id === "demonstrou" ? "sm:grid-cols-4" : ""}`}>
                        {group.outcomes.map((outcome) => (
                          <Button key={outcome} className="h-auto min-h-12 whitespace-normal" disabled={paused}
                            variant={session.records[station.id]?.outcome === outcome ? "default" : "outline"}
                            aria-pressed={session.records[station.id]?.outcome === outcome}
                            onClick={() => choose(outcome)}>
                            {circuitoOutcomeLabels[outcome]}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                )}
                <label className="block text-sm font-medium">
                  Nota curta opcional (sem identificador)
                  <textarea className={field} rows={2} maxLength={400}
                    value={notes[station.id] ?? session.records[station.id]?.note ?? ""}
                    onChange={(event) => setNotes(previous => ({ ...previous, [station.id]: event.target.value }))}
                    placeholder="Descreva o que ocorreu, sem nomes." />
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    Estrutura sugerida: o que aconteceu antes → o que a criança fez → que apoio foi usado.
                  </span>
                </label>
                {session.adaptations.filter((a) => a.stationId === station.id).map((adaptation) => (
                  <p key={adaptation.rule} role="status" className="rounded-lg border border-dashed p-2 text-sm">
                    Adaptação registrada ({adaptation.rule}): {adaptation.reason} {adaptation.suggestion}
                  </p>
                ))}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="min-h-11" disabled={index === 0}
                onClick={() => setIndex(index - 1)}>Anterior</Button>
              {index < ordered.length - 1 ? (
                <Button className="min-h-11" aria-label="Próxima estação" onClick={() => setIndex(index + 1)}>
                  {session.records[station.id]
                    ? `Seguir para ${ordered[index + 1]?.title ?? "a próxima estação"}`
                    : "Próxima estação"}
                </Button>
              ) : (
                <Button className="min-h-11"
                  onClick={() => { setSession(pauseSession(session, Date.now())); setReview(true); }}>
                  Revisar circuito
                </Button>
              )}
            </div>
          </article>
        </div>
      )}

      {session && review && (
        <div className="space-y-4 rounded-2xl border p-4" data-testid="circuito60-review">
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">Revisão e mapa para o médico</h2>
          {elapsed >= CIRCUITO_LIMIT_MINUTES * 60_000 &&
            <p role="status">O tempo ativo de 60 minutos foi atingido. As estações restantes ficam como não alcançadas; revise o mapa sem retomar a aplicação.</p>}
          <p className="text-sm">
            Revisão reversível: corrigir um desfecho não apaga toques nem notas. Mapa descritivo,
            sem escore e sem conclusão automática.
          </p>
          {protocol && <details className="rounded-xl border p-3 text-sm" data-testid="circuito60-protocol-version">
            <summary className="cursor-pointer font-semibold">Versão exata das estações aplicadas</summary>
            <p>{protocol.version} · SHA-256: <code className="break-all">{protocol.sha256}</code></p>
            <ol className="list-decimal pl-5">{protocol.stations.map(item =>
              <li key={item.id}>{item.id} · {item.title} · {item.source} · {item.status} · {item.minutes} min</li>)}</ol>
            <p>Identificador temporário desta rota; sem paciente, observações ou interpretação.</p>
          </details>}
          <SupportPanel session={session} />
          <CopyReviewButton summary={renderSessionSummaryText(session)} review={renderDoctorReviewText(session)} />
          <h3 className="font-semibold">Resumo legível da sessão</h3>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 text-sm">
            {renderSessionSummaryText(session)}
          </pre>
          <h3 className="font-semibold">Revisão de uma página para o médico</h3>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 text-sm">
            {renderDoctorReviewText(session)}
          </pre>
          {circuitoCompartilhavelEnabled(import.meta.env?.VITE_CIRCUITO_COMPARTILHAVEL) && (
            <Circuito60Compartilhavel session={session} />
          )}
          <h3 className="font-semibold">Mapa descritivo por domínio</h3>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 text-sm">
            {renderDomainMapText(session)}
            {renderIdeiasText(session, episodes,
              suggestParentQuestions(session, episodes)
                .filter(q => !dismissedQuestions.includes(q.id))
                .map(q => ({ ...q, question: editedQuestions[q.id] ?? q.question })))}
          </pre>
          <h3 className="font-semibold">Curadoria por áreas — o que esta faixa cobre no app</h3>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 text-sm">
            {renderCuradoriaText(session.route.months)}
          </pre>
          <h3 className="font-semibold">Corrigir registros por estação</h3>
          <ul className="space-y-3">
            {session.route.stations.map((item) => (
              <li key={item.id} className="rounded-lg border p-3">
                <p className="font-semibold">{item.title}</p>
                <p className="text-sm text-muted-foreground">
                  {item.domain ? circuitoDomainLabels[item.domain] : "Abertura"} · {item.source}
                  {session.records[item.id] ? ` · toques registrados: ${session.records[item.id].touches}` : ""}
                </p>
                {item.scene && session.records[item.id]?.sceneDetail && (
                  <p className="text-sm">
                    Cena de pragmática: compreensão registrada — {comprehensionLabels[session.records[item.id].sceneDetail!.comprehension]}
                    {session.records[item.id].sceneDetail!.literal
                      ? ` · resposta literal: “${session.records[item.id].sceneDetail!.literal}”` : ""}
                  </p>
                )}
                {item.status === "ativa" ? (
                  <div className="space-y-2">
                    <label className="block max-w-md text-sm font-medium">
                      Desfecho
                      <select className={field} value={session.records[item.id]?.outcome ?? ""}
                        onChange={(event) => {
                          if (event.target.value) {
                            setSession(reviseOutcome(session, item.id, event.target.value as CircuitoOutcome));
                          }
                        }}>
                        <option value="">Não registrado (não alcançado)</option>
                        {CIRCUITO_OUTCOMES.map((outcome) => (
                          <option key={outcome} value={outcome}>{circuitoOutcomeLabels[outcome]}</option>
                        ))}
                      </select>
                    </label>
                    {session.records[item.id] && <label className="block text-sm font-medium">Nota da estação (sem identificador)
                      <textarea className={field} rows={2} maxLength={400} value={session.records[item.id].note}
                        onChange={event => setSession(reviseOutcome(session, item.id, session.records[item.id].outcome, event.target.value))} />
                    </label>}
                    {session.records[item.id] && (
                      <Button variant="outline" className="min-h-11"
                        onClick={() => setSession(clearOutcome(session, item.id))}>
                        Limpar desfecho (mantém nota, toques e visita)
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-sm">{item.statusReason}</p>
                )}
                {notes[item.id] !== undefined && <p className="text-sm" role="status">
                  Nota ainda não vinculada ao desfecho: {notes[item.id] || "texto removido nesta revisão"}. Volte à estação e confirme o desfecho para incluí-la no mapa.
                </p>}
              </li>
            ))}
          </ul>
          {session.adaptations.length > 0 && (
            <div>
              <h3 className="font-semibold">Adaptações da rota (regra e motivo)</h3>
              <ul className="list-disc pl-5 text-sm">
                {session.adaptations.map((adaptation, i) => (
                  <li key={`${adaptation.stationId}-${adaptation.rule}-${i}`}>
                    {adaptation.rule}: {adaptation.reason} {adaptation.suggestion}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h3 className="font-semibold">Qualidade da aplicação</h3>
          <ul className="space-y-1 text-sm">
            {qualityControl(session).checks.map((check) => (
              <li key={check.id}>
                {check.state === "ok" ? "✓" : "⚠"} <strong>{check.label}:</strong> {check.detail}
              </li>
            ))}
          </ul>
          <details className="rounded-xl border p-3">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
              Sequência temporária de eventos da sessão
            </summary>
            <p className="mt-2 text-sm">Sem identificação da aplicadora nem horário por toque; a auditoria clínica definitiva depende do destino aprovado para o registro.</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
              {auditTrail(session).map((event, i) => (
                <li key={i}>[{event.kind}] {event.detail}</li>
              ))}
            </ol>
          </details>
          {episodes.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold">Episódios registrados — completar depois</h3>
              <p className="text-sm">Registro descritivo do episódio concreto, sem rótulo. Gatilho, duração, intensidade observável e recuperação.</p>
              <ul className="space-y-3">
                {episodes.map(episode => (
                  <li key={episode.id} className="space-y-2 rounded-lg border p-3">
                    <p className="font-semibold">
                      {Math.floor(episode.activeMs / 60_000)}:{String(Math.floor((episode.activeMs % 60_000) / 1000)).padStart(2, "0")} de tempo ativo · {episode.stationTitle}
                      {episodeComplete(episode) ? " · completo" : " · a completar"}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="block text-sm font-medium">Gatilho observado
                        <select className={field} value={episode.trigger ?? ""}
                          onChange={event => setEpisodes(completeEpisode(episodes, episode.id, { trigger: event.target.value as EpisodeTrigger }))}>
                          <option value="">Selecionar</option>
                          {EPISODE_TRIGGERS.map(trigger => <option key={trigger} value={trigger}>{episodeTriggerLabels[trigger]}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium">Intensidade observável
                        <select className={field} value={episode.intensity ?? ""}
                          onChange={event => setEpisodes(completeEpisode(episodes, episode.id, { intensity: event.target.value as EpisodeIntensity }))}>
                          <option value="">Selecionar</option>
                          {EPISODE_INTENSITIES.map(intensity => <option key={intensity} value={intensity}>{episodeIntensityLabels[intensity]}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium">Recuperação
                        <select className={field} value={episode.recovery ?? ""}
                          onChange={event => setEpisodes(completeEpisode(episodes, episode.id, { recovery: event.target.value as EpisodeRecovery }))}>
                          <option value="">Selecionar</option>
                          {EPISODE_RECOVERIES.map(recovery => <option key={recovery} value={recovery}>{episodeRecoveryLabels[recovery]}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium">Duração aproximada (segundos)
                        <input className={field} type="number" min={0} inputMode="numeric"
                          value={episode.durationSeconds ?? ""}
                          onChange={event => setEpisodes(completeEpisode(episodes, episode.id, {
                            durationSeconds: event.target.value === "" ? undefined : Number(event.target.value),
                          }))} />
                      </label>
                    </div>
                    <label className="block text-sm font-medium">Nota do episódio (sem identificador)
                      <textarea className={field} rows={2} maxLength={400} value={episode.note}
                        onChange={event => setEpisodes(completeEpisode(episodes, episode.id, { note: event.target.value }))} />
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="space-y-2">
            <h3 className="font-semibold">Dois contextos, mesmo domínio</h3>
            {readContextPairs(session).length ? (
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {readContextPairs(session).map(pair => (
                  <li key={pair.domain}>{pair.reading} {pair.equivalence}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm">Nenhum domínio com estação ativa no tablet e mediada/mista nesta rota; nenhum par foi inventado.</p>
            )}
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">Perguntas sugeridas para os pais</h3>
            <p className="text-sm">Sugestão nascida só de registro real desta sessão. O médico edita, ignora ou usa; nada é enviado.</p>
            {suggestParentQuestions(session, episodes).filter(q => !dismissedQuestions.includes(q.id)).length ? (
              <ul className="space-y-3">
                {suggestParentQuestions(session, episodes)
                  .filter(q => !dismissedQuestions.includes(q.id))
                  .map(q => (
                    <li key={q.id} className="space-y-2 rounded-lg border border-dashed p-3">
                      <p className="text-sm text-muted-foreground">Base: {q.basedOn}</p>
                      <label className="block text-sm font-medium">Pergunta sugerida (editável)
                        <textarea className={field} rows={3} maxLength={600}
                          value={editedQuestions[q.id] ?? q.question}
                          onChange={event => setEditedQuestions(previous => ({ ...previous, [q.id]: event.target.value }))} />
                      </label>
                      <Button variant="outline" className="min-h-11"
                        onClick={() => setDismissedQuestions(previous => [...previous, q.id])}>
                        Ignorar esta sugestão
                      </Button>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-sm">Nenhuma sugestão ativa: sem registro que a sustente, ou todas ignoradas.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" disabled={elapsed >= CIRCUITO_LIMIT_MINUTES * 60_000} onClick={() => setReview(false)}>
              Voltar ao circuito sem perder registros
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => setConfirmingDiscard(true)}>
              Descartar e iniciar outro
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog open={confirmingDiscard} onClose={() => setConfirmingDiscard(false)} onConfirm={discard}
        title="Descartar o circuito?"
        description="Os registros temporários desta aba serão apagados e não poderão ser recuperados. Nada foi salvo."
        confirmLabel="Descartar" cancelLabel="Manter circuito" variant="destructive" />
    </section>
  );
}

const supportStyles: Record<SupportKind, { mark: string; className: string }> = {
  sozinho: { mark: "S", className: "bg-primary text-primary-foreground" },
  "apoio-verbal": { mark: "V", className: "bg-primary/70 text-primary-foreground" },
  "modelo-gesto": { mark: "M", className: "bg-primary/40" },
  "ajuda-fisica": { mark: "F", className: "bg-primary/20" },
  "nao-demonstrou": { mark: "·", className: "border-2 border-primary/50 bg-background" },
  recusou: { mark: "✋", className: "border bg-background" },
  "sem-oportunidade": { mark: "∅", className: "bg-muted text-muted-foreground" },
  "nao-alcancado": { mark: "…", className: "bg-muted text-muted-foreground" },
  "sem-registro": { mark: "?", className: "border border-dashed bg-background text-muted-foreground" },
  "fora-da-rota": { mark: "—", className: "bg-muted text-muted-foreground" },
};

/**
 * Painel visual de apoio por domínio: uma célula por estação com o apoio
 * registrado. Descritivo, sem soma, escore, norma ou conclusão.
 */
function SupportPanel({ session }: { session: CircuitoSession }) {
  const rows = domainSupportProfile(session, CIRCUITO_DOMAINS);
  const used = new Set(rows.flatMap(row => row.cells.map(cell => cell.kind)));
  return (
    <section aria-label="Painel de apoio por domínio" className="space-y-3 rounded-xl border p-3">
      <h3 className="font-semibold">Painel de apoio por domínio</h3>
      <p className="text-sm text-muted-foreground">
        Uma célula por estação, com o menor apoio registrado. Descreve a sessão de hoje; não soma, não pontua e não conclui.
      </p>
      <ul className="space-y-2">
        {rows.map(row => (
          <li key={row.domain} className="grid gap-2 sm:grid-cols-[12rem_1fr] sm:items-start">
            <p className="text-sm font-semibold"><span aria-hidden="true">{circuitoDomainIcons[row.domain]} </span>{circuitoDomainLabels[row.domain]}</p>
            {row.cells.length ? (
              <ul className="flex flex-wrap gap-2">
                {row.cells.map(cell => (
                  <li key={cell.id} className="flex max-w-xs items-center gap-2 rounded-lg border p-1 pr-2 text-sm">
                    <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md font-bold ${supportStyles[cell.kind].className}`}>
                      {supportStyles[cell.kind].mark}
                    </span>
                    <span>
                      {cell.title}
                      <span className="block text-xs text-muted-foreground">{supportKindLabels[cell.kind]}{cell.detail ? ` · ${cell.detail}` : ""}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Sem estação prevista neste domínio nesta faixa.</p>}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Legenda: {(Object.keys(supportStyles) as SupportKind[]).filter(kind => used.has(kind))
          .map(kind => `${supportStyles[kind].mark} = ${supportKindLabels[kind]}`).join(" · ")}.
        Sem desfecho registrado não é ausência de habilidade.
      </p>
    </section>
  );
}

/** Copia o resumo e a revisão (sem identificador) para colar no prontuário. Nada é enviado. */
function CopyReviewButton({ summary, review }: { summary: string; review: string }) {
  const [status, setStatus] = useState("");
  const full = summary + "\n\n" + review;

  async function copy(text: string, confirmation: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(confirmation + " Revise o texto antes de salvar no prontuário.");
    } catch {
      setStatus("Não foi possível copiar neste navegador. Selecione o texto abaixo.");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11" onClick={() => copy(full, "Resumo e revisão copiados.")}>
          Copiar resumo e revisão
        </Button>
        <Button variant="outline" className="min-h-11" onClick={() => copy(summary, "Resumo copiado.")}>
          Copiar só o resumo
        </Button>
      </div>
      <p className="text-sm">
        Resumo com {summary.length} caracteres. Com a revisão, {full.length}.
        Cada campo de anamnese aceita até 1.000 caracteres.
        {summary.length > 1000 && " O resumo também ultrapassa o limite. Selecione o trecho pertinente antes de colar."}
      </p>
      <p role="status" className="text-sm">{status}</p>
    </div>
  );
}

function MaterialBox({ route }: { route: CircuitoRoute }) {
  const box = materialBox(route);
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">
        {box.mode === "sem-material" ? "Modo sem material — lacunas declaradas abaixo." : `Caixa da faixa ${route.band}`}
      </p>
      <ul className="list-disc pl-5">
        {box.items.map((item) => <li key={item}>{item}</li>)}
      </ul>
      <p className="font-medium">Preparo (3 minutos), higiene e reposição</p>
      <ol className="list-decimal pl-5">
        {box.checklist.map((item) => <li key={item}>{item}</li>)}
      </ol>
      {box.declaredGaps.map((gap) => <p key={gap} role="status">{gap}</p>)}
    </div>
  );
}

function StationCardView({ stationId, route }: { stationId: string; route: CircuitoRoute }) {
  const station = route.stations.find((s) => s.id === stationId);
  if (!station) return null;
  const card = stationCard(station);
  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      <section aria-label="Prepare" className="rounded-xl border p-3">
        <h3 className="font-semibold"><span aria-hidden="true">🧺 </span>1 · Prepare</h3>
        <dl className="grid gap-1">
          <div><dt className="font-medium">Material</dt><dd>{card.material}</dd></div>
          <div><dt className="font-medium">Preparo</dt><dd>{card.setup}</dd></div>
        </dl>
      </section>
      <section aria-label="Diga" className="rounded-xl border p-3">
        <h3 className="font-semibold"><span aria-hidden="true">🗣️ </span>2 · Diga</h3>
        <dl className="grid gap-1">
          <div><dt className="font-medium">Roteiro — diga</dt><dd className="text-base font-medium">“{card.script}”</dd></div>
          <div><dt className="font-medium">O que não dizer</dt><dd>{card.doNotSay}</dd></div>
        </dl>
      </section>
      <section aria-label="Observe" className="rounded-xl border p-3 sm:col-span-2">
        <h3 className="font-semibold"><span aria-hidden="true">👀 </span>3 · Observe</h3>
        <dl className="grid gap-1">
          <div><dt className="font-medium">Objetivo</dt><dd>{card.objective}</dd></div>
          <div>
            <dt className="font-medium">Demonstração parcial — o que observar</dt>
            <dd>
              <details>
                <summary className="flex min-h-11 cursor-pointer items-center text-primary">Ver critérios de demonstração parcial</summary>
                <ul className="list-disc pl-5">
                  {PARTIAL_CRITERIA.map((criterion) => (
                    <li key={criterion.id}><strong>{criterion.label}:</strong> {criterion.observe}</li>
                  ))}
                </ul>
              </details>
            </dd>
          </div>
          <div><dt className="font-medium">Tentativas</dt><dd>Até {card.attempts} convites; depois, próxima estação.</dd></div>
          <div><dt className="font-medium">Sinais para parar</dt><dd>{card.stopSignals}</dd></div>
        </dl>
      </section>
      <p className="font-semibold sm:col-span-2"><span aria-hidden="true">✍️ </span>4 · Registre — use os desfechos abaixo, em até 3 toques.</p>
    </div>
  );
}

/**
 * Mapa da criança: jornada e participação, nunca desempenho. Cada parada
 * visitada ganha o mesmo adesivo de participação; nenhum domínio, título
 * técnico ou desfecho aparece aqui.
 */
function ChildJourney({ route, index, finished = false }: { route: CircuitoRoute; index: number; finished?: boolean }) {
  const journey = childJourney(route, finished ? Number.MAX_SAFE_INTEGER : index);
  const trail = childTrail(route, finished ? Number.MAX_SAFE_INTEGER : index);
  const playful = trail.theme !== "percurso";
  return (
    <div aria-label="Mapa da jornada" className="w-full max-w-3xl rounded-3xl border bg-card p-5 text-center shadow-sm">
      {route.visualStyle === "kawaii" && <span className="amanda-mascot mx-auto" aria-hidden="true" />}
      <p className="text-2xl font-bold">{trail.title}</p>
      <p className="mt-1 text-lg">{finished ? journey.celebration : trail.guide}</p>
      <ol className="mt-5 flex flex-wrap items-center justify-center gap-x-1 gap-y-4" aria-label="Estações do percurso">
        {trail.stops.map((stop, i) => (
          <li key={stop.position} aria-current={stop.state === "agora" ? "step" : undefined}
            className="flex items-center gap-1">
            <span className={`relative flex items-center justify-center rounded-full border-2 font-semibold ${
              stop.state === "agora"
                ? "h-20 w-20 border-primary bg-primary/10 text-4xl ring-4 ring-primary/30"
                : stop.state === "visitada"
                  ? "h-16 w-16 border-primary/60 bg-primary/5 text-3xl"
                  : "h-16 w-16 border-dashed bg-background text-3xl opacity-70"
            }`}>
              <span aria-hidden="true">{playful ? stop.icon : stop.position}</span>
              {stop.sticker && <span aria-hidden="true" className="absolute -right-1 -top-1 text-xl">⭐</span>}
              <span className="sr-only">
                Parada {stop.position}{stop.state === "agora" ? ", agora" : stop.state === "visitada" ? ", já visitada" : ""}
              </span>
            </span>
            {i < trail.stops.length - 1 && <span aria-hidden="true" className="h-1 w-4 rounded-full bg-muted sm:w-6" />}
          </li>
        ))}
      </ol>
      {playful && trail.visited > 0 && (
        <p className="mt-4 text-base" aria-live="polite">
          <span aria-hidden="true">{"⭐".repeat(Math.min(trail.visited, 12))} </span>
          {trail.visited === 1 ? "1 parada visitada" : `${trail.visited} paradas visitadas`} — obrigado por brincar junto!
        </p>
      )}
    </div>
  );
}
