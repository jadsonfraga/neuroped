import { AdultHoldButton } from "@/components/AdultHoldButton";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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
  applyPresentationEvent, createSession, elapsedMs, markStationOpened, markStationPresented, materialBox, pauseSession,
  presentStation, presentationBlockReason, recordOutcome, renderDomainMapText, renderSessionSummaryText,
  resumeSession, reviseOutcome, stationCard,
  type CircuitoDomain, type CircuitoOutcome, type CircuitoResources, type CircuitoRoute,
  type CircuitoSession,
} from "./circuito60";
import {
  ASSISTANT_TRAINING, PARTIAL_CRITERIA, PROTOCOL, auditTrail, calibrationFor, qualityControl,
} from "./circuito60Rigor";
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
  const [episodes, setEpisodes] = useState<CircuitoEpisode[]>([]);
  const [dismissedQuestions, setDismissedQuestions] = useState<string[]>([]);
  const [editedQuestions, setEditedQuestions] = useState<Record<string, string>>({});
  const [review, setReview] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [childOpen, setChildOpen] = useState(false);
  const [confirmingChildClose, setConfirmingChildClose] = useState(false);
  const [presentingStationId, setPresentingStationId] = useState<string | null>(null);
  const [confirmingPresentClose, setConfirmingPresentClose] = useState(false);
  const [now, setNow] = useState(Date.now);
  const heading = useRef<HTMLHeadingElement>(null);
  const childDialog = useRef<HTMLDialogElement>(null);
  const presentDialog = useRef<HTMLDialogElement>(null);

  const months = /^\d{1,3}$/.test(age) ? Number(age) : null;
  const preview = useMemo(
    () => (months === null ? null : buildRoute({ months, neonatal, context, resources, focus })),
    [months, neonatal, context, resources, focus],
  );
  const ordered = session
    ? session.order.map((id) => session.route.stations.find((s) => s.id === id)).filter(Boolean)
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

  const presentationMission = presentingStationId ? session?.route.stations.find(s => s.id === presentingStationId)?.mission : undefined;
  useEffect(() => {
    if (!presentingStationId || !presentationMission) return;
    let checkFrame = 0;
    const paintFrame = requestAnimationFrame(() => {
      checkFrame = requestAnimationFrame(() => {
        const dialog = presentDialog.current;
        const stage = dialog?.querySelector('[data-testid="eon-child-stage"]');
        if (!dialog?.open || !stage) return;
        const shown = (node: Element) => {
          const rect = node.getBoundingClientRect();
          const style = window.getComputedStyle(node);
          return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0
            && rect.left < window.innerWidth && rect.top < window.innerHeight
            && style.visibility === "visible" && style.opacity !== "0";
        };
        if (!shown(stage)) return;
        const tiles = Array.from(stage.querySelectorAll(".eon-tile"));
        const isSequence = presentationMission.kind === "sequence";
        const ready = isSequence
          ? presentationMission.options.every(option => tiles.some(tile =>
            tile.getAttribute("aria-label") === option.label
            && Boolean(tile.querySelector('[aria-hidden="true"]')?.textContent?.trim()) && shown(tile)))
          : Array.from(stage.querySelectorAll(".eon-tile, .eon-cover, .eon-trace")).some(shown);
        if (ready) setSession(previous => previous ? markStationPresented(previous, presentingStationId) : previous);
      });
    });
    return () => { cancelAnimationFrame(paintFrame); cancelAnimationFrame(checkFrame); };
  }, [presentingStationId, presentationMission]);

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
    setSession(null);
    setProtocol(null);
    setProtocolIssue(false);
    setRoute(null);
    setReview(false);
    setIndex(0);
    setNotes({});
    setEpisodes([]);
    setDismissedQuestions([]);
    setEditedQuestions({});
    setChildOpen(false);
    setPresentingStationId(null);
    setConfirmingPresentClose(false);
  }

  function openPresentation() {
    if (!session || !station || paused) return;
    const seeded = presentStation(session, station.id, Math.floor(Math.random() * 2 ** 32));
    if (seeded === session) return;
    setSession(seeded);
    setPresentingStationId(station.id);
  }

  function dispatchPresentation(event: InteractionEvent) {
    if (!presentingStationId) return;
    setSession(previous => (previous ? applyPresentationEvent(previous, presentingStationId, event) : previous));
  }

  function choose(outcome: CircuitoOutcome) {
    if (!session || !station || paused) return;
    const currentTime = Date.now();
    if (elapsedMs(session, currentTime) >= CIRCUITO_LIMIT_MINUTES * 60_000) return;
    setSession(recordOutcome(session, station.id, outcome, currentTime, notes[station.id]?.trim()));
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
        <p id="circuito-return-guide">Para voltar ao painel da assistente, segure o botão por um segundo. Pelo teclado, use Enter.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" className="min-h-12" onClick={() => setConfirmingChildClose(false)}>Continuar no mapa</Button>
          <AdultHoldButton className="min-h-12 rounded-md bg-primary px-4 text-primary-foreground" aria-label="Voltar ao painel" aria-describedby="circuito-return-guide" onHold={() => { setConfirmingChildClose(false); setChildOpen(false); }}>Voltar ao painel</AdultHoldButton>
        </div>
      </div> : <Button variant="outline" className="min-h-12" onClick={() => setConfirmingChildClose(true)}>Chamar a assistente</Button>}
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
      aria-label="Atividade para a criança" data-testid="circuito60-presentation">
      <div className="flex min-h-full flex-col items-center justify-center gap-6">
        <EonSingleMission mission={presentingStation.mission}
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
        {confirmingPresentClose ? <div className="space-y-3 rounded-xl border p-4 text-center" role="group" aria-label="Confirmar retorno à assistente">
          <p id="circuito-return-guide">Para voltar ao painel da assistente, segure o botão por um segundo. Pelo teclado, use Enter.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" className="min-h-12" onClick={() => setConfirmingPresentClose(false)}>Continuar na atividade</Button>
            <AdultHoldButton className="min-h-12 rounded-md bg-primary px-4 text-primary-foreground" aria-label="Voltar ao painel" aria-describedby="circuito-return-guide" onHold={() => { setConfirmingPresentClose(false); setPresentingStationId(null); }}>Voltar ao painel</AdultHoldButton>
          </div>
        </div> : <Button variant="outline" className="min-h-12" onClick={() => setConfirmingPresentClose(true)}>Chamar a assistente</Button>}
      </div>
    </dialog>;
  }

  return (
    <section data-testid="circuito60" className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
      <header className="space-y-2 rounded-3xl border p-5">
        <h1 className="text-2xl font-bold sm:text-3xl">Circuito Amanda 60</h1>
        <p className="text-sm text-muted-foreground">
          {CIRCUITO_VERSION}. Rota observacional de até 60 minutos nos cinco domínios, usando só
          atividades já existentes na Amanda. Lacuna sem atividade aprovada aparece como
          “aguardando decisão clínica” e é pulável.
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
          <label className="block max-w-xs font-medium">
            Idade em meses completos
            <input className={field} value={age} inputMode="numeric" maxLength={3} autoComplete="off"
              onChange={(event) => { setAge(event.target.value); setRoute(null); }} />
          </label>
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
                transições (teto de 60)
              </h2>
              {preview.mediatedOnly && (
                <p className="text-sm">Abaixo de 24 meses: somente observação mediada com o cuidador, sem estímulo digital ao bebê.</p>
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
          <Button className="min-h-11" disabled={!preview || protocolPending} onClick={() => void begin()}>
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
              <Button variant="outline" className="min-h-11" disabled={paused || !station || station.status === "aguardando-decisao"}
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

          {!session.route.mediatedOnly && <Button variant="outline" className="min-h-11" disabled={paused} onClick={() => setChildOpen(true)}>Mostrar mapa à criança</Button>}

          <article aria-label="Painel da assistente" className="space-y-3 rounded-2xl border p-4">
            <p className="text-sm text-muted-foreground">
              Estação {index + 1} de {ordered.length} · {station.source}
              {station.domain ? ` · ${circuitoDomainLabels[station.domain]}` : ""}
              {station.status === "ativa" ? ` · ${station.minutes} min previstos (máx. ${station.maxMinutes})` : ""}
            </p>
            <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{station.title}</h2>
            {station.status !== "ativa" ? (
              <p role="status">{station.statusReason} Pule sem travar a rota.</p>
            ) : (
              <StationCardView stationId={station.id} route={session.route} />
            )}
            {station.status === "ativa" && station.mission && (
              presentationBlockReason(station, session.route)
                ? <p role="alert" className="rounded-lg border border-dashed p-2 text-sm">
                    {presentationBlockReason(station, session.route)}
                  </p>
                : <div className="space-y-1">
                    <Button className="min-h-11" disabled={paused} onClick={openPresentation}>Apresentar esta atividade</Button>
                    <p className="text-sm text-muted-foreground">
                      Abre só esta atividade, na tela da criança, e volta ao mesmo ponto do painel.
                    </p>
                  </div>
            )}
            {station.status === "ativa" && (
              <>
                <div role="group" aria-label="Registrar desfecho" className="flex flex-wrap gap-2">
                  {CIRCUITO_OUTCOMES.map((outcome) => (
                    <Button key={outcome} className="min-h-11" disabled={paused}
                      variant={!session.records[station.id]?.withdrawn && session.records[station.id]?.outcome === outcome ? "default" : "outline"}
                      aria-pressed={!session.records[station.id]?.withdrawn && session.records[station.id]?.outcome === outcome}
                      onClick={() => choose(outcome)}>
                      {circuitoOutcomeLabels[outcome]}
                    </Button>
                  ))}
                </div>
                <label className="block text-sm font-medium">
                  Nota curta opcional (sem identificador)
                  <textarea className={field} rows={2} maxLength={400} disabled={paused}
                    value={notes[station.id] ?? session.records[station.id]?.note ?? ""}
                    onChange={(event) => setNotes(previous => ({ ...previous, [station.id]: event.target.value }))}
                    placeholder="Descreva o que ocorreu, sem nomes." />
                </label>
                {session.adaptations.filter((a) => a.stationId === station.id && !session.records[a.stationId]?.withdrawn).map((adaptation) => (
                  <p key={adaptation.rule} role="status" className="rounded-lg border border-dashed p-2 text-sm">
                    Adaptação registrada ({adaptation.rule}): {adaptation.reason} {adaptation.suggestion}
                  </p>
                ))}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="min-h-11" disabled={paused || index === 0}
                onClick={() => setIndex(index - 1)}>Anterior</Button>
              {index < ordered.length - 1 ? (
                <Button className="min-h-11" disabled={paused} onClick={() => setIndex(index + 1)}>
                  {station.status === "ativa" ? "Próxima estação" : "Pular estação"}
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
          <ul className="space-y-3">
            {session.route.stations.map((item) => (
              <li key={item.id} className="rounded-lg border p-3">
                <p className="font-semibold">{item.title}</p>
                <p className="text-sm text-muted-foreground">
                  {item.domain ? circuitoDomainLabels[item.domain] : "Abertura"} · {item.source}
                  {session.records[item.id] ? ` · toques registrados: ${session.records[item.id].touches}` : ""}
                </p>
                {item.status === "ativa" ? (
                  <div className="space-y-2">
                    <label className="block max-w-md text-sm font-medium">
                      Desfecho
                      <select className={field} value={session.records[item.id]?.withdrawn ? "" : session.records[item.id]?.outcome ?? ""}
                        onChange={(event) => {
                          const outcome = (event.target.value || null) as CircuitoOutcome | null;
                          setSession(current => current ? reviseOutcome(current, item.id, outcome) : current);
                        }}>
                        <option value="">Sem desfecho registrado</option>
                        {CIRCUITO_OUTCOMES.map((outcome) => (
                          <option key={outcome} value={outcome}>{circuitoOutcomeLabels[outcome]}</option>
                        ))}
                      </select>
                    </label>
                    {session.records[item.id]?.withdrawn && <div className="space-y-2">
                      <p role="status" className="text-sm">Marcação retirada do mapa. Nota e toques mantidos nesta sessão.</p>
                      <Button type="button" variant="outline" onClick={() => {
                        setSession(current => {
                          const previous = current?.records[item.id];
                          return current && previous?.withdrawn ? reviseOutcome(current, item.id, previous.outcome) : current;
                        });
                      }}>Restaurar marcação retirada</Button>
                    </div>}
                    {session.records[item.id] && !session.records[item.id].withdrawn && <label className="block text-sm font-medium">Nota da estação (sem identificador)
                      <textarea className={field} rows={2} maxLength={400} value={session.records[item.id].note}
                        onChange={event => setSession(reviseOutcome(session, item.id, session.records[item.id].outcome, event.target.value))} />
                    </label>}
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
                    {session.records[adaptation.stationId]?.withdrawn ? "Histórico de marcação retirada: " : ""}{adaptation.rule}: {adaptation.reason} {adaptation.suggestion}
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
          <h3 className="font-semibold">Resumo legível da sessão</h3>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 text-sm">
            {renderSessionSummaryText(session)}
          </pre>
          <h3 className="font-semibold">Mapa descritivo por domínio</h3>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 text-sm">
            {renderDomainMapText(session)}
            {renderIdeiasText(session, episodes,
              suggestParentQuestions(session, episodes)
                .filter(q => !dismissedQuestions.includes(q.id))
                .map(q => ({ ...q, question: editedQuestions[q.id] ?? q.question })))}
          </pre>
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
    <dl className="grid gap-2 text-sm">
      <div><dt className="font-semibold">Objetivo</dt><dd>{card.objective}</dd></div>
      <div><dt className="font-semibold">Material</dt><dd>{card.material}</dd></div>
      <div><dt className="font-semibold">Roteiro — diga</dt><dd>“{card.script}”</dd></div>
      <div><dt className="font-semibold">O que não dizer</dt><dd>{card.doNotSay}</dd></div>
      <div><dt className="font-semibold">Tentativas</dt><dd>Até {card.attempts} convites; depois, próxima estação.</dd></div>
      <div><dt className="font-semibold">Sinais para parar</dt><dd>{card.stopSignals}</dd></div>
      <div><dt className="font-semibold">Preparo</dt><dd>{card.setup}</dd></div>
      <div>
        <dt className="font-semibold">Demonstração parcial — o que observar</dt>
        <dd>
          <ul className="list-disc pl-5">
            {PARTIAL_CRITERIA.map((criterion) => (
              <li key={criterion.id}><strong>{criterion.label}:</strong> {criterion.observe}</li>
            ))}
          </ul>
        </dd>
      </div>
    </dl>
  );
}

/** Mapa da criança: jornada e participação, nunca desempenho. */
function ChildJourney({ route, index, finished = false }: { route: CircuitoRoute; index: number; finished?: boolean }) {
  const journey = childJourney(route, finished ? Number.MAX_SAFE_INTEGER : index);
  return (
    <div aria-label="Mapa da jornada" className="rounded-2xl border p-4 text-center">
      {route.visualStyle === "kawaii" && <span className="amanda-mascot mx-auto" aria-hidden="true" />}
      <p className="font-semibold">{journey.theme}</p>
      <p className="text-sm">{finished ? journey.celebration : journey.guidePhrase}</p>
      <ol className="mt-3 flex flex-wrap justify-center gap-2" aria-label="Estações do percurso">
        {journey.stops.map((stop) => (
          <li key={stop.position} aria-current={stop.state === "agora" ? "step" : undefined}
            className={`flex h-11 w-11 items-center justify-center rounded-full border font-semibold ${
              stop.state === "agora" ? "bg-primary text-primary-foreground" : ""
            }`}>
            {stop.position}
          </li>
        ))}
      </ol>
    </div>
  );
}
