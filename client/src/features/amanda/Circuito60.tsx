import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { guardWorkspaceTransition } from "@/lib/temporaryWorkspaceGuard";
import type { NeonatalBand } from "./plan";
import { examBandForCompletedMonths } from "@/data/assistantAgeRouting";
import {
  CIRCUITO_PROTOCOL_VERSION, appendAudit, applicationQuality, carryJustification, decideEntry, pendingAdaptations, protocolStamp,
  type AuditActor, type AuditAction, type AuditTrail, type EntryRequest, type ProtocolStamp,
} from "./circuito60Governanca";
import { OUTCOME_DEFINITIONS, TRAINING_CASES, TRAINING_STATUS, checkTraining, type TrainingResult } from "./circuito60Treino";
import {
  CIRCUITO_CONTEXT_OPTIONS, CIRCUITO_DOMAINS, CIRCUITO_OUTCOMES, CIRCUITO_VERSION,
  applySubstitution, buildRoute, childJourney, circuitoDomainLabels, circuitoOutcomeLabels,
  createSession, elapsedMs, materialBox, pauseSession, recordOutcome, renderDomainMapText,
  resumeSession, reviseOutcome, stationCard,
  type CircuitoDomain, type CircuitoOutcome, type CircuitoResources, type CircuitoRoute,
  type CircuitoSession,
} from "./circuito60";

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
  const [index, setIndex] = useState(0);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [review, setReview] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [childOpen, setChildOpen] = useState(false);
  const [confirmingChildClose, setConfirmingChildClose] = useState(false);
  const [now, setNow] = useState(Date.now);
  const heading = useRef<HTMLHeadingElement>(null);
  const childDialog = useRef<HTMLDialogElement>(null);
  // Governança: faixa aplicada, versão, trilha e tempo por estação (só memória desta aba).
  const [otherBand, setOtherBand] = useState("");
  const [justification, setJustification] = useState("");
  const [stamp, setStamp] = useState<ProtocolStamp | null>(null);
  const [trail, setTrail] = useState<AuditTrail>([]);
  const [stationMs, setStationMs] = useState<Record<string, number>>({});
  const [enteredMs, setEnteredMs] = useState(0);
  const [mapChecked, setMapChecked] = useState(false);
  const [trainingAnswers, setTrainingAnswers] = useState<Record<string, CircuitoOutcome>>({});
  const [trainingResult, setTrainingResult] = useState<TrainingResult | null>(null);

  const months = /^\d{1,3}$/.test(age) ? Number(age) : null;
  const requested = otherBand !== "" && /^\d{1,3}$/.test(otherBand) ? Number(otherBand) : undefined;
  const entry = months !== null && months > 0 && requested !== undefined && requested > 0
    ? decideEntry({ months, requestedMonths: requested, justification }, (value) => examBandForCompletedMonths(String(value)))
    : null;
  const appliedMonths = entry?.ok ? entry.bandMonths : months;
  const entryBlocked = Boolean(otherBand !== "" && (!entry || !entry.ok));
  const preview = useMemo(
    () => (appliedMonths === null ? null : buildRoute({ months: appliedMonths, neonatal, context, resources, focus })),
    [appliedMonths, neonatal, context, resources, focus],
  );
  function changeEntry(next: EntryRequest) {
    const carried = carryJustification({ months: months ?? -1, requestedMonths: requested, justification }, next);
    setJustification(carried.justification ?? "");
  }
  const ordered = session
    ? session.order.map((id) => session.route.stations.find((s) => s.id === id)).filter(Boolean)
    : [];
  const station = ordered[index];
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
    if (!session || session.runningSince === null || review) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [session, review]);

  function audit(action: AuditAction, actor: AuditActor, extra: Partial<Parameters<typeof appendAudit>[1]> = {}, base: AuditTrail = trail, at = session ? elapsedMs(session, Date.now()) : 0) {
    const next = appendAudit(base, { atActiveMs: at, actor, action, ...extra });
    setTrail(next);
    return next;
  }
  function stationSha(id: string) { return stamp?.stations.find((v) => v.stationId === id)?.short; }
  /** Fecha o tempo da estação atual antes de navegar (tempo ativo, pausas não contam). */
  function leaveStation(target: CircuitoSession) {
    const current = ordered[index];
    const at = elapsedMs(target, Date.now());
    if (current) setStationMs((previous) => ({ ...previous, [current.id]: (previous[current.id] ?? 0) + Math.max(0, at - enteredMs) }));
    setEnteredMs(at);
  }
  function goTo(next: number) {
    if (!session) return;
    leaveStation(session);
    const target = ordered[next];
    if (target) audit("estacao-iniciada", "assistente", { stationId: target.id, stationSha: stationSha(target.id) });
    setIndex(next);
  }
  function openReview() {
    if (!session) return;
    leaveStation(session);
    const paused = pauseSession(session, Date.now());
    setSession(paused);
    audit("revisao-aberta", "assistente", {}, trail, elapsedMs(paused, Date.now()));
    setReview(true);
  }

  function begin() {
    if (!preview || entryBlocked) return;
    const applied = route ?? preview;
    const started = createSession(applied, Date.now());
    let opened = appendAudit([], { atActiveMs: 0, actor: "assistente", action: "rota-montada" });
    if (entry?.outOfBand) opened = appendAudit(opened, { atActiveMs: 0, actor: "assistente", action: "inicio-fora-da-faixa" });
    setTrail(opened);
    setStationMs({});
    setEnteredMs(0);
    setMapChecked(false);
    setStamp(null);
    void protocolStamp(applied.stations).then(setStamp);
    setSession(started);
    setIndex(0);
    setReview(false);
    setNow(Date.now());
    requestAnimationFrame(() => heading.current?.focus());
  }

  function discard() {
    setConfirmingDiscard(false);
    setSession(null);
    setRoute(null);
    setReview(false);
    setIndex(0);
    setNotes({});
    setChildOpen(false);
    setTrail([]);
    setStamp(null);
    setStationMs({});
    setEnteredMs(0);
    setMapChecked(false);
  }

  function choose(outcome: CircuitoOutcome) {
    if (!session || !station) return;
    const next = recordOutcome(session, station.id, outcome, Date.now(), notes[station.id]?.trim());
    const at = elapsedMs(session, Date.now());
    let nextTrail = appendAudit(trail, { atActiveMs: at, actor: "assistente", action: "desfecho-registrado", stationId: station.id, stationSha: stationSha(station.id), outcome });
    for (const adaptation of next.adaptations.slice(session.adaptations.length)) {
      nextTrail = appendAudit(nextTrail, { atActiveMs: at, actor: "sistema", action: "adaptacao-sugerida", stationId: adaptation.stationId, rule: adaptation.rule });
    }
    setTrail(nextTrail);
    setSession(next);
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
          <Button className="min-h-12" onClick={() => { setConfirmingChildClose(false); setChildOpen(false); }}>Voltar ao painel</Button>
        </div>
      </div> : <Button variant="outline" className="min-h-12" onClick={() => setConfirmingChildClose(true)}>Chamar a assistente</Button>}
    </div>
  </dialog>;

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

      {!session && (
        <div className="space-y-4 rounded-2xl border p-4">
          <label className="block max-w-xs font-medium">
            Idade em meses completos
            <input className={field} value={age} inputMode="numeric" maxLength={3} autoComplete="off"
              onChange={(event) => { changeEntry({ months: Number(event.target.value), requestedMonths: requested }); setAge(event.target.value); setRoute(null); }} />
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
          <details className="rounded-xl border p-3" open={otherBand !== ""}>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Aplicar a rota de outra faixa (exige justificativa)</summary>
            <label className="block max-w-xs text-sm font-medium">
              Mês da faixa a aplicar
              <input className={field} value={otherBand} inputMode="numeric" maxLength={3} autoComplete="off"
                onChange={(event) => { changeEntry({ months: months ?? -1, requestedMonths: Number(event.target.value) }); setOtherBand(event.target.value); setRoute(null); }} />
            </label>
            {otherBand !== "" && <label className="block text-sm font-medium">
              Justificativa escrita (sem identificador)
              <textarea className={field} rows={2} maxLength={400} value={justification}
                onChange={(event) => setJustification(event.target.value)} />
            </label>}
            {otherBand !== "" && entry?.issue && <p role="alert" className="text-sm">{entry.issue}</p>}
            {otherBand !== "" && !entry && <p role="alert" className="text-sm">Informe a idade da criança e um mês de 1 a 239 para a outra faixa.</p>}
            {entry?.ok && entry.outOfBand && <p role="status" className="text-sm">Rota da faixa {examBandForCompletedMonths(String(entry.bandMonths))}, fora da faixa da idade; a justificativa entra na revisão. Trocar idade ou faixa apaga a justificativa.</p>}
          </details>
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
          <TrainingPanel answers={trainingAnswers} result={trainingResult}
            onAnswer={(id, value) => { setTrainingAnswers((previous) => ({ ...previous, [id]: value })); setTrainingResult(null); }}
            onCheck={() => setTrainingResult(checkTraining(trainingAnswers))} />
          <Button className="min-h-11" disabled={!preview || entryBlocked} onClick={begin}>Iniciar circuito</Button>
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
                onClick={() => {
                  const next = paused ? resumeSession(session, Date.now()) : pauseSession(session, Date.now());
                  audit(paused ? "retomada" : "pausa", "assistente", {}, trail, elapsedMs(next, Date.now()));
                  setSession(next);
                }}>
                {paused ? "Retomar" : "Pausar"}
              </Button>
              <Button variant="outline" className="min-h-11"
                onClick={openReview}>
                Encerrar e revisar
              </Button>
              <Button variant="outline" className="min-h-11" onClick={() => setConfirmingDiscard(true)}>
                Sair e descartar
              </Button>
            </div>
          </div>
          {paused && <p role="status">Sessão em pausa — o relógio está congelado. Retome do mesmo ponto quando houver clima.</p>}

          {!session.route.mediatedOnly && <Button variant="outline" className="min-h-11" onClick={() => setChildOpen(true)}>Mostrar mapa à criança</Button>}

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
            {station.status === "ativa" && (
              <>
                <div role="group" aria-label="Registrar desfecho" className="flex flex-wrap gap-2">
                  {CIRCUITO_OUTCOMES.map((outcome) => (
                    <Button key={outcome} className="min-h-11"
                      variant={session.records[station.id]?.outcome === outcome ? "default" : "outline"}
                      aria-pressed={session.records[station.id]?.outcome === outcome}
                      onClick={() => choose(outcome)}>
                      {circuitoOutcomeLabels[outcome]}
                    </Button>
                  ))}
                </div>
                <label className="block text-sm font-medium">
                  Nota curta opcional (sem identificador)
                  <textarea className={field} rows={2} maxLength={400}
                    value={notes[station.id] ?? session.records[station.id]?.note ?? ""}
                    onChange={(event) => setNotes(previous => ({ ...previous, [station.id]: event.target.value }))}
                    placeholder="Descreva o que ocorreu, sem nomes." />
                </label>
                {session.adaptations.filter((a) => a.stationId === station.id).map((adaptation, i) => (
                  <p key={`${adaptation.rule}-${i}`} role="status" className="rounded-lg border border-dashed p-2 text-sm">
                    Adaptação registrada ({adaptation.rule}): {adaptation.reason} {adaptation.suggestion}
                  </p>
                ))}
                {pendingAdaptations(trail).filter((event) => event.stationId === station.id).map((event) => (
                  <div key={event.seq} role="group" aria-label={`Confirmar adaptação ${event.rule ?? ""}`} className="flex flex-wrap items-center gap-2 text-sm">
                    <span>Seguir a sugestão “{event.rule}”?</span>
                    <Button variant="outline" className="min-h-11" onClick={() => audit("adaptacao-confirmada", "assistente", { refersTo: event.seq, stationId: event.stationId, rule: event.rule })}>Seguir</Button>
                    <Button variant="outline" className="min-h-11" onClick={() => audit("adaptacao-recusada", "assistente", { refersTo: event.seq, stationId: event.stationId, rule: event.rule })}>Não seguir</Button>
                  </div>
                ))}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="min-h-11" disabled={index === 0}
                onClick={() => goTo(index - 1)}>Anterior</Button>
              {index < ordered.length - 1 ? (
                <Button className="min-h-11" onClick={() => goTo(index + 1)}>
                  {station.status === "ativa" ? "Próxima estação" : "Pular estação"}
                </Button>
              ) : (
                <Button className="min-h-11"
                  onClick={openReview}>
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
          <p className="text-sm">
            Revisão reversível: corrigir um desfecho não apaga toques nem notas. Mapa descritivo,
            sem escore e sem conclusão automática.
          </p>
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
                      <select className={field} value={session.records[item.id]?.outcome ?? ""}
                        onChange={(event) => {
                          if (event.target.value) {
                            const outcome = event.target.value as CircuitoOutcome;
                            audit("desfecho-corrigido", "assistente", { stationId: item.id, stationSha: stationSha(item.id), outcome });
                            setSession(reviseOutcome(session, item.id, outcome));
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
          <ReviewGovernance session={session} stamp={stamp} stationMs={stationMs} trail={trail}
            justification={entry?.ok && entry.outOfBand ? entry.justification : ""} />
          <h3 className="font-semibold">Mapa descritivo por domínio</h3>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 text-sm">
            {renderDomainMapText(session)}
            {`\n\nVersão do protocolo: ${CIRCUITO_PROTOCOL_VERSION} · rota ${stamp ? stamp.routeSha256.slice(0, 12) : "calculando"}`}
          </pre>
          <Button variant="outline" className="min-h-11" disabled={mapChecked}
            onClick={() => { audit("mapa-conferido", "medico"); setMapChecked(true); }}>
            {mapChecked ? "Mapa conferido pelo médico" : "Registrar que o médico conferiu o mapa"}
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setReview(false)}>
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

/** Revisão: versão aplicada, controle de qualidade da aplicação e trilha (sem gravar nada). */
function ReviewGovernance({ session, stamp, stationMs, trail, justification }: {
  session: CircuitoSession; stamp: ProtocolStamp | null; stationMs: Record<string, number>; trail: AuditTrail; justification: string;
}) {
  const issues = applicationQuality({ stations: session.route.stations, records: session.records, stationActiveMs: stationMs, trail });
  return (
    <section aria-label="Qualidade da aplicação" className="space-y-2 rounded-xl border p-3 text-sm" data-testid="circuito60-quality">
      <h3 className="font-semibold">Qualidade da aplicação e versão</h3>
      <p>Versão do protocolo {CIRCUITO_PROTOCOL_VERSION}{stamp ? ` · rota ${stamp.routeSha256.slice(0, 12)} · ${stamp.stations.length} estações carimbadas` : " · calculando versão"}.</p>
      {justification && <p>Rota fora da faixa da idade. Justificativa: {justification}</p>}
      {issues.length === 0
        ? <p>Nenhum ponto de conferência na aplicação.</p>
        : <ul className="list-disc pl-5">{issues.map((issue, i) => <li key={`${issue.kind}-${issue.stationId ?? issue.domain ?? i}`}>{issue.message}</li>)}</ul>}
      <p className="text-muted-foreground">Fala da aplicação, nunca da criança. Trilha desta sessão: {trail.length} eventos, só nesta aba.</p>
    </section>
  );
}

/** Treino com situações fictícias. Proposta aguardando aprovação do Dr. Jadson. */
function TrainingPanel({ answers, result, onAnswer, onCheck }: {
  answers: Record<string, CircuitoOutcome>; result: TrainingResult | null;
  onAnswer: (id: string, value: CircuitoOutcome) => void; onCheck: () => void;
}) {
  return (
    <details className="rounded-xl border p-3" data-testid="circuito60-training">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Treino da aplicadora com situações fictícias</summary>
      <p className="text-sm text-muted-foreground">Status: {TRAINING_STATUS}. Mede só o treino de registro, nunca a criança.</p>
      <ol className="mt-2 space-y-3 text-sm">
        {TRAINING_CASES.map((item) => (
          <li key={item.id}>
            <label className="block font-medium">{item.situation}
              <select className={field} value={answers[item.id] ?? ""} onChange={(event) => onAnswer(item.id, event.target.value as CircuitoOutcome)}>
                <option value="">Escolha o registro</option>
                {CIRCUITO_OUTCOMES.map((outcome) => <option key={outcome} value={outcome}>{circuitoOutcomeLabels[outcome]}</option>)}
              </select>
            </label>
          </li>
        ))}
      </ol>
      <Button variant="outline" className="mt-2 min-h-11" onClick={onCheck}>Conferir respostas do treino</Button>
      {result && <div role="status" className="mt-2 space-y-1 text-sm">
        <p>{result.passed ? `Treino concluído: ${result.agreed} de ${result.total} iguais ao gabarito.` : `${result.agreed} de ${result.total} iguais ao gabarito. Revise as definições abaixo e tente de novo.`}</p>
        {result.mismatches.map((miss) => <p key={miss.id}>{circuitoOutcomeLabels[miss.expected]}: {OUTCOME_DEFINITIONS[miss.expected]}</p>)}
      </div>}
    </details>
  );
}
