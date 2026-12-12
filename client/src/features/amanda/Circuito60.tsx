import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ParticipantPace } from "@/components/AssistantAccess";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { guardWorkspaceTransition } from "@/lib/temporaryWorkspaceGuard";
import type { NeonatalBand } from "./plan";
import {
  CIRCUITO_CONTEXT_OPTIONS, CIRCUITO_DOMAINS, CIRCUITO_OUTCOMES, CIRCUITO_VERSION,
  applySubstitution, buildRoute, childJourney, circuitoDomainLabels, circuitoOutcomeLabels,
  circuitoNoteIssue, createSession, elapsedMs, leavesAmandaRoute, materialBox, pauseSession, recordOutcome,
  renderDomainMapText, resumeSession, reviseOutcome, stationCard, stationOvertime, triage,
  type CircuitoDomain, type CircuitoOutcome, type CircuitoResources, type CircuitoRoute,
  type CircuitoSession,
} from "./circuito60";

const field = "mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-foreground";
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
  const [note, setNote] = useState("");
  const [review, setReview] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [enteredMs, setEnteredMs] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useSondaExitGuard(Boolean(session), "Sair descarta o circuito e seus registros nesta aba. Deseja sair?", leavesAmandaRoute);
  useLayoutEffect(() => {
    if (!session) return;
    return guardWorkspaceTransition(kind => window.confirm(
      (kind === "clinic" ? "Trocar de clínica" : "Encerrar a sessão")
      + " descarta o circuito e os registros temporários. Deseja continuar?",
    ));
  }, [session]);

  const months = /^\d{1,3}$/.test(age) ? Number(age) : null;
  const preview = useMemo(
    () => (months === null ? null : buildRoute({ months, neonatal, context, resources, focus })),
    [months, neonatal, context, resources, focus],
  );
  const ordered = session
    ? session.order.map((id) => session.route.stations.find((s) => s.id === id)).filter(Boolean)
    : [];
  const station = ordered[index];
  const paused = Boolean(session && session.runningSince === null && !review);
  const elapsed = session ? elapsedMs(session, now) : 0;
  const clock = session ? triage(session, now) : null;
  const overtime = Boolean(station && stationOvertime(station, elapsed - enteredMs));
  const noteIssue = circuitoNoteIssue(note);
  function goTo(next: number) {
    if (session) setEnteredMs(elapsedMs(session, Date.now()));
    setIndex(next);
  }

  useEffect(() => {
    if (!session || session.runningSince === null || review) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [session, review]);

  function begin() {
    if (!preview) return;
    const started = createSession(route ?? preview, Date.now());
    setSession(started);
    setIndex(0);
    setEnteredMs(0);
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
    setNote("");
  }

  function choose(outcome: CircuitoOutcome) {
    if (!session || !station || noteIssue) return;
    setSession(recordOutcome(session, station.id, outcome, Date.now(), note.trim()));
    setNote("");
  }

  const toggle = (list: string[], value: string, set: (next: string[]) => void) =>
    set(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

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
          <Button className="min-h-11" disabled={!preview} onClick={begin}>Iniciar circuito</Button>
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
            </div>
          </div>
          {paused && <p role="status">Sessão em pausa — o relógio está congelado. Retome do mesmo ponto quando houver clima.</p>}

          {clock && <section aria-label="Relógio da assistente" className="space-y-1 rounded-xl border p-3 text-sm" data-testid="circuito60-clock">
            <p>Decorrido: {clock.elapsedMinutes} min · restante: {clock.remainingMinutes} min · estações pendentes: {clock.pendingMinutes} min previstos.</p>
            {clock.pendingByDomain.length > 0
              ? <p>Ainda sem registro: {clock.pendingByDomain.map((entry) => entry.label).join(" · ")}.</p>
              : <p>Todos os domínios com estação ativa já têm algum registro.</p>}
            {clock.tight && <div role="status" className="rounded-lg border border-dashed p-2">
              <p className="font-medium">O tempo não comporta todas as estações pendentes.</p>
              <p>Priorize: {clock.essentials.map((id) => session.route.stations.find((s) => s.id === id)?.title).join("; ") || "nenhuma essencial pendente"}.</p>
              {clock.deferrable.length > 0 && <div className="mt-1 flex flex-wrap gap-2">
                {clock.deferrable.map((id) => {
                  const item = session.route.stations.find((s) => s.id === id);
                  return item ? <Button key={id} variant="outline" className="min-h-11"
                    onClick={() => setSession(recordOutcome(session, id, "sem-oportunidade", Date.now(), "Sem oportunidade hoje: tempo."))}>
                    {item.title}: sem oportunidade hoje
                  </Button> : null;
                })}
              </div>}
            </div>}
          </section>}

          <ChildScreen route={session.route} index={index}
            onPauseChange={(pausedNow) => setSession(pausedNow ? pauseSession(session, Date.now()) : resumeSession(session, Date.now()))} />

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
            {overtime && <p role="status" className="rounded-lg border p-2 text-sm">
              Passou do tempo máximo desta estação ({station.maxMinutes} min). Diga apenas: “Vamos ver a próxima estação.”
            </p>}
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
                  <textarea className={field} rows={2} maxLength={400} value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Descreva o que ocorreu, sem nomes." aria-invalid={Boolean(noteIssue)} />
                </label>
                {noteIssue && <p role="alert" className="text-sm">{noteIssue}</p>}
                {session.adaptations.filter((a) => a.stationId === station.id).map((adaptation) => (
                  <p key={adaptation.rule} role="status" className="rounded-lg border border-dashed p-2 text-sm">
                    Adaptação registrada ({adaptation.rule}): {adaptation.reason} {adaptation.suggestion}
                  </p>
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
          <p className="text-sm">
            Revisão reversível: corrigir um desfecho não apaga toques nem notas. Mapa descritivo,
            sem escore e sem conclusão automática.
          </p>
          <ChildJourney route={session.route} index={ordered.length} finished />
          <ul className="space-y-3">
            {session.route.stations.map((item) => (
              <li key={item.id} className="rounded-lg border p-3">
                <p className="font-semibold">{item.title}</p>
                <p className="text-sm text-muted-foreground">
                  {item.domain ? circuitoDomainLabels[item.domain] : "Abertura"} · {item.source}
                  {session.records[item.id] ? ` · toques registrados: ${session.records[item.id].touches}` : ""}
                </p>
                {item.status === "ativa" ? (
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
                ) : (
                  <p className="text-sm">{item.statusReason}</p>
                )}
                {session.records[item.id]?.note && (
                  <p className="text-sm">Nota da assistente: {session.records[item.id].note}</p>
                )}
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
          <h3 className="font-semibold">Mapa descritivo por domínio</h3>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border p-3 text-sm">
            {renderDomainMapText(session)}
          </pre>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setReview(false)}>
              Voltar ao circuito sem perder registros
            </Button>
            <Button variant="outline" className="min-h-11" onClick={() => window.print()}>
              Imprimir mapa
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

/**
 * Tela da criança em diálogo próprio: só tema, guia e paradas do percurso. Nada de
 * domínio, título clínico, registro ou desfecho. Sair exige o gesto de adulto
 * (segurar o botão ou Esc por 1 s). Abaixo de 24 meses não há tela para o bebê.
 */
function ChildScreen({ route, index, onPauseChange }: { route: CircuitoRoute; index: number; onPauseChange: (paused: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  if (route.mediatedOnly) {
    return <p className="rounded-xl border p-3 text-sm" data-testid="circuito60-no-child-screen">
      Abaixo de 24 meses não há tela para o bebê: observação mediada com o cuidador.
    </p>;
  }
  return <>
    <Button ref={trigger} variant="outline" className="min-h-12" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
      Mostrar o mapa para a criança
    </Button>
    <dialog ref={dialog} aria-label="Mapa da jornada para a criança" data-testid="circuito60-child-screen"
      className="m-auto max-h-[92dvh] w-11/12 max-w-3xl overflow-auto overscroll-contain rounded-2xl bg-background p-4 text-foreground backdrop:bg-slate-900"
      onCancel={(event) => event.preventDefault()}
      onClose={() => { setOpen(false); trigger.current?.focus(); }}>
      {open && <ParticipantPace adultHold onPauseChange={onPauseChange} closeLabel="Voltar à aplicadora" onClose={() => dialog.current?.close()}>
        <ChildJourney route={route} index={index} />
      </ParticipantPace>}
    </dialog>
  </>;
}
