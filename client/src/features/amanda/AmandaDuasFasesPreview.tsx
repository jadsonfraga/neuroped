import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AdultHoldButton } from "@/components/AdultHoldButton";
import { EonSingleMission } from "@/features/eon-digital/EonDigital";
import {
  CIRCUITO_OUTCOMES, circuitoOutcomeLabels, stationCard,
  type CircuitoStation,
} from "./circuito60";
import { phaseMap, startShift, updateShift } from "./circuito60DuasFases";
import { sceneStyleForAge } from "../social-mind/pragmaticScenes";
import { PragmaticScenePlayer } from "../social-mind/PragmaticScenes";

const DEMO_OUTCOMES = CIRCUITO_OUTCOMES.filter(x => x !== "nao-alcancado");
const button = "min-h-11 rounded-lg border px-3 py-2 text-left font-medium focus-visible:outline focus-visible:outline-2 disabled:opacity-50";

type Shift = ReturnType<typeof startShift>;
type Entry = NonNullable<ReturnType<Shift["entries"]["get"]>>;
type PreviewAction = Parameters<typeof updateShift>[1];

/** Synthetic-only, disconnected from patient, production routes and APIs. */
export function AmandaDuasFasesPreview() {
  const [shift, setShift] = useState(startShift);
  const [age, setAge] = useState("48");
  const [error, setError] = useState("");
  const [candidate, setCandidate] = useState<{ entry: Entry; type: "activate" | "start-room" } | null>(null);
  const [report, setReport] = useState<{ key: string; view: "pre" | "final" } | null>(null);
  const [presenting, setPresenting] = useState<{ key: string; station: CircuitoStation } | null>(null);
  const [exitRequested, setExitRequested] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const previousButton = useRef<string | null>(null);
  const active = shift.selectedKey === null ? undefined : shift.entries.get(shift.selectedKey);
  const entryOnScreen = presenting ? shift.entries.get(presenting.key) : undefined;

  const send = (action: PreviewAction) => setShift(previous => updateShift(previous, action));
  const activeKey = active?.person.key;
  const startedAt = active?.startedAt;
  useEffect(() => {
    if (!activeKey || startedAt == null) return;
    const key = activeKey;
    const timer = window.setInterval(() => setShift(previous =>
      updateShift(previous, { type: "tick", key, now: Date.now() })), 1000);
    return () => window.clearInterval(timer);
  }, [activeKey, startedAt]);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (presenting && element && !element.open) element.showModal();
    if (!presenting && previousButton.current) {
      document.getElementById(previousButton.current)?.focus();
      previousButton.current = null;
    }
  }, [presenting]);

  // Cena da Pragmática na prévia: a apresentação monta a cena real (o mesmo
  // PragmaticScenePlayer da aba e do circuito), com a mesma saída por gesto
  // de adulto das missões.
  if (presenting && entryOnScreen && presenting.station.scene) {
    const scene = presenting.station.scene;
    const expired = shift.selectedKey !== presenting.key;
    return <dialog ref={dialog} aria-label="Atividade de demonstração"
      onCancel={e => e.preventDefault()}
      className="fixed inset-0 m-0 h-screen max-h-none w-screen max-w-none overflow-auto bg-background p-4 text-foreground">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-4">
        {!expired && <PragmaticScenePlayer key={scene.id} scene={scene}
          style={sceneStyleForAge(entryOnScreen.session.route.months)} autoPlay endMessage />}
        {expired && <p role="status">Esta parte terminou. Aguarde a assistente.</p>}
        {exitRequested ? <div role="group" aria-label="Confirmar retorno à assistente">
          <button type="button" className={button} onClick={() => setExitRequested(false)}>Ficar aqui</button>
          <AdultHoldButton className={button} onHold={() => {
            setExitRequested(false);
            setPresenting(null);
          }}>Voltar ao painel</AdultHoldButton>
        </div> : <AdultHoldButton className={button} onHold={() => setExitRequested(true)}>Chamar a assistente</AdultHoldButton>}
      </div>
    </dialog>;
  }

  const mission = presenting?.station.mission;
  if (presenting && entryOnScreen && mission) {
    const { key, station } = presenting;
    const data = entryOnScreen.session.interactions[station.id];
    const dispatch = (event: Extract<PreviewAction, { type: "interact" }>["event"]) =>
      send({ type: "interact", key, stationId: station.id, now: Date.now(), event });
    const expired = shift.selectedKey !== key;
    return <dialog ref={dialog} aria-label="Atividade de demonstração"
      onCancel={e => e.preventDefault()}
      className="fixed inset-0 m-0 h-screen max-h-none w-screen max-w-none overflow-auto bg-background p-4 text-foreground">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-4">
        {!expired && <EonSingleMission mission={mission} mode="child"
          sequence={data?.sequence && {
            order: data.sequence.order, values: data.sequence.final,
            onAdd: value => dispatch({ type: "add", value }),
            onRemove: () => dispatch({ type: "remove" }),
          }} />}
        {expired && <p role="status">Esta parte terminou. Aguarde a assistente.</p>}
        {exitRequested ? <div role="group" aria-label="Confirmar retorno à assistente">
          <button type="button" className={button} onClick={() => setExitRequested(false)}>Ficar aqui</button>
          <AdultHoldButton className={button} onHold={() => {
            setExitRequested(false);
            setPresenting(null);
          }}>Voltar ao painel</AdultHoldButton>
        </div> : <AdultHoldButton className={button} onHold={() => setExitRequested(true)}>Chamar a assistente</AdultHoldButton>}
      </div>
    </dialog>;
  }

  const mappedEntry = report ? shift.entries.get(report.key) : undefined;
  const mapped = report && mappedEntry ? phaseMap(mappedEntry, report.view) : undefined;
  const stations = active?.phase === "pre" ? active.plan.pre : active?.plan.room ?? [];
  function add() {
    const months = /^\d{2,3}$/.test(age) ? Number(age) : -1;
    const index = shift.entries.size + 1;
    const next = updateShift(shift, { type: "enroll", person: {
      key: `demo-${index}`, label: `Sessão fictícia ${index}`, months,
    } });
    if (next === shift) {
      setError(months >= 240 && months < 252 ?
        "Aos 20 anos ainda não há roteiro Amanda aprovado." : "Não há roteiro demonstrável para essa idade.");
      return;
    }
    setError("");
    setShift(next);
  }
  return <section className="mx-auto max-w-4xl space-y-4 px-4 py-5">
    <header>
      <h1 className="text-2xl font-semibold">Amanda 60: prévia sintética de duas fases</h1>
      <p>Roteiro observacional autoral não validado. Somente demonstração; nunca use dados reais.</p>
    </header>
    <div className="flex flex-wrap items-end gap-3">
      <label>Idade em meses completos<input className="block min-h-11 w-32 rounded border bg-background px-2" inputMode="numeric" value={age} onChange={e => setAge(e.target.value)} /></label>
      <button type="button" className={button} onClick={add} disabled={shift.entries.size >= 2}>Adicionar demonstração</button>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {[...shift.entries.values()].map(entry => <section key={entry.person.key} aria-label={entry.person.label} className="space-y-2 rounded-xl border p-3">
        <h2 className="font-semibold">{entry.person.label}</h2>
        <p>{entry.person.months} meses · {entry.phase === "pre" ? "Fase Pré" : entry.phase === "sala" ? "Fase Sala" : entry.phase === "deslocamento" ? "Deslocamento" : "Encerrada"}</p>
        {entry.phase === "deslocamento" && <button type="button" className={button} disabled={!!active}
          onClick={() => setCandidate({ entry, type: "start-room" })}>Iniciar Fase Sala</button>}
        {(entry.phase === "pre" || entry.phase === "sala") && !active && <button type="button" className={button}
          onClick={() => setCandidate({ entry, type: "activate" })}>Selecionar sessão</button>}
        {(entry.phase === "deslocamento" || entry.phase === "sala") && <button type="button" className={button}
          onClick={() => setReport({ key: entry.person.key, view: "pre" })}>Ver mapa parcial</button>}
        {entry.phase === "final" && <button type="button" className={button}
          onClick={() => setReport({ key: entry.person.key, view: "final" })}>Ver mapa final</button>}
      </section>)}
    </div>
    {candidate && <section aria-label="Confirmação de identidade fictícia" className="space-y-2 rounded border p-3">
      <p>Confirme {candidate.entry.person.label}, {candidate.entry.person.months} meses.</p>
      <button type="button" className={button} onClick={() => {
        send({ type: candidate.type, person: candidate.entry.person, now: Date.now() });
        setCandidate(null); setReport(null);
      }}>Confirmar {candidate.entry.person.label.toLocaleLowerCase("pt-BR")}</button>
      <button type="button" className={button} onClick={() => setCandidate(null)}>Cancelar</button>
    </section>}
    {active && <section aria-label="Painel da assistente" className="space-y-3">
      <h2 className="text-xl font-semibold">{active.phase === "pre" ? "Fase Pré" : "Fase Sala"} · {active.person.label}</h2>
      <p>Tempo planejado das estações desta fase: {stations.reduce((sum, s) => sum + s.minutes, 0)} min{active.phase === "sala" && stations.reduce((sum, s) => sum + s.minutes, 0) > 25 ? " — acima dos 25 min do bloco: promoções religadas por decisão do Dr. Jadson (2026-12-15), oferecidas integralmente, sem corte" : ""}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => send({ type: "pause", key: active.person.key, now: Date.now() })}>Pausar</button>
        <button type="button" className={button} onClick={() => send({ type: "episode", key: active.person.key, now: Date.now() })}>Marcar episódio</button>
      </div>
      {stations.map(station => {
        const card = stationCard(station);
        const key = active.person.key;
        const id = `${key}-${station.id}-apresentar`;
        const presented = active.session.presented.includes(station.id);
        return <article key={station.id} aria-label={station.title} className="space-y-2 rounded-xl border p-3">
          <h3 className="font-semibold">{station.title}</h3>
          <dl className="space-y-1">
            <dt>Prepare</dt><dd>{card.material} · {card.setup}</dd>
            <dt>Diga</dt><dd>“{card.script}”</dd>
            <dt>Observe</dt><dd>{station.observe}</dd>
            <dt>Registre</dt><dd>{card.doNotSay}</dd>
          </dl>
          {(station.mission?.kind === "sequence" || station.scene) && <button type="button" id={id} className={button} onClick={() => {
            const next = updateShift(shift, { type: "present", key, stationId: station.id, now: Date.now(), seed: 20261214 });
            setShift(next);
            if (!next.entries.get(key)?.session.presented.includes(station.id) || next.selectedKey !== key) return;
            previousButton.current = id;
            setExitRequested(false);
            setPresenting({ key, station });
          }}>Apresentar esta atividade</button>}
          {!station.childScreen && !station.mission && !station.scene && <button type="button" className={button}
            onClick={() => send({ type: "confirm-offscreen", key, stationId: station.id, now: Date.now() })}>Confirmar aplicação simulada fora da tela</button>}
          {station.childScreen && !station.scene && station.mission?.kind !== "sequence" && <p>Estímulo não integrado nesta prévia.</p>}
          <div className="flex flex-wrap gap-2">{DEMO_OUTCOMES.map(outcome => <button key={outcome} type="button" className={button}
            aria-pressed={active.session.records[station.id]?.outcome === outcome}
            disabled={!presented && outcome !== "sem-oportunidade"}
            onClick={() => send({ type: "record", key, stationId: station.id, outcome, now: Date.now() })}>{circuitoOutcomeLabels[outcome]}</button>)}</div>
        </article>;
      })}
    </section>}
    {mapped && report && <section aria-label={report.view === "pre" ? "Mapa parcial" : "Mapa final"} className="space-y-2 rounded-xl border p-3">
      <h2 className="font-semibold">{report.view === "pre" ? "Mapa parcial" : "Mapa final"} · {mappedEntry?.person.label}</h2>
      <p>{Math.floor(mapped.elapsedMs / 60_000)} minutos simulados</p>
      {mapped.domains.map(domain => <div key={domain.domain}><h3 className="font-medium">{domain.label}</h3><ul>
        {domain.demonstrated.map((item, index) => <li key={`sim-${index}`}>{item.title}: {item.outcome}</li>)}
        {domain.notDemonstrated.map((item, index) => <li key={`não-${index}`}>{item.title}: não demonstrou nesta oportunidade</li>)}
        {domain.refused.map((item, index) => <li key={`recusa-${index}`}>{item}: recusou</li>)}
        {domain.noOpportunity.map((item, index) => <li key={`sem-${index}`}>{item.title}: {item.reason}</li>)}
        {domain.presentedNoRecord.map((item, index) => <li key={`aberta-${index}`}>{item}: apresentada sem registro</li>)}
        {domain.notVisited.map((item, index) => <li key={`não-alcançada-${index}`}>{item}: não alcançada</li>)}
        {domain.awaitingDecision.map((item, index) => <li key={`lacuna-${index}`}>{item}</li>)}
      </ul></div>)}
    </section>}
  </section>;
}
