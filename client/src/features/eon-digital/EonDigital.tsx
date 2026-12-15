import { SaveToolToProntuario } from "@/components/SaveToolToProntuario";
import { EON_DIGITAL_PRONTUARIO, buildToolReportItems } from "@/lib/toolReportProntuario";
import { supportsEmbeddedEon } from "@/features/amanda/eonEmbedding";
import { useRef, useState, type PointerEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { useSondaExitGuard } from "@/hooks/useSondaExitGuard";
import { adultHoldHint, useAdultHold } from "@/hooks/useAdultHold";
import { copyText, downloadTextDocument } from "@/lib/shareText";
import { Button } from "@/components/ui/button";
import { ActivityAgeContext, ActivityPath } from "@/components/ActivityAgeContext";
import {
  EON_VERSION, eonResponsesForRecord, eonAgeForMonths, eonMissionsForAge, eonNeedsContext, eonRecordComplete,
  eonReport, freshEonRecord, type EonAge, type EonKind, type EonMission, type EonOption, type EonRecord, type EonResponse,
} from "./protocol";
import "./EonDigital.css";

type Phase = "setup" | "guide" | "game" | "pause" | "record" | "review";
type PlayState = {
  round: 0 | 1; selected: EonOption | null; assembled: EonOption[];
  revealed: boolean; hidden: boolean; adultTurn: boolean; strokes: string[];
};
const emptyPlay = (): PlayState => ({
  round: 0, selected: null, assembled: [], revealed: false, hidden: false, adultTurn: false, strokes: [],
});
const tracePaths: Record<EonAge, string> = {
  2: "M80 150 L300 150 L520 150",
  3: "M55 180 Q170 15 300 130 T550 85",
  4: "M105 220 L300 35 L495 220 L105 220",
  5: "M50 215 H170 V75 H320 V200 H440 V50 H550",
};

function TraceGame({ age, strokes, onStroke }: {
  age: EonAge; strokes: string[]; onStroke: (path: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const pointer = useRef<number | null>(null);
  const path = useRef("");
  function coords(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return [Math.round(Math.max(0, Math.min(600, (event.clientX - rect.left) * 600 / rect.width))),
      Math.round(Math.max(0, Math.min(260, (event.clientY - rect.top) * 260 / rect.height)))];
  }
  function start(event: PointerEvent<SVGSVGElement>) {
    if (pointer.current !== null) return;
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    const [x, y] = coords(event);
    path.current = "M" + x + " " + y + " l0.1 0.1";
    setDraft(path.current);
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (pointer.current !== event.pointerId || path.current.length > 15000) return;
    const [x, y] = coords(event);
    path.current += " L" + x + " " + y;
    setDraft(path.current);
  }
  function finish(event: PointerEvent<SVGSVGElement>) {
    if (pointer.current !== event.pointerId) return;
    const value = path.current;
    pointer.current = null; path.current = ""; setDraft("");
    if (value) onStroke(value);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  return <svg className="eon-trace" viewBox="0 0 600 260" preserveAspectRatio="none"
    role="img" aria-label="Área de traçado livre no caminho apresentado"
    onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
    onLostPointerCapture={finish}>
    <rect width="600" height="260" rx="18" fill="var(--np-yellow-50)" />
    <path d={tracePaths[age]} stroke="var(--np-teal-200)" strokeWidth={age === 2 ? 45 : 28} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    {age === 2 && [80, 300, 520].map(x => <circle key={x} cx={x} cy="150" r="24" fill="var(--np-yellow-400)" stroke="var(--np-teal-900)" strokeWidth="3" />)}
    {age !== 2 && <path d={tracePaths[age]} stroke="var(--np-teal-700)" strokeWidth="3" strokeDasharray="7 10" fill="none" />}
    {[...strokes, draft].filter(Boolean).map((value, i) => <path key={i} d={value} stroke="var(--np-blue-800)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
  </svg>;
}

function Tile({ option, onClick, selected = false, disabled = false }: {
  option: EonOption; onClick: () => void; selected?: boolean; disabled?: boolean;
}) {
  return <button type="button" className="eon-tile" aria-label={option.label} aria-pressed={selected} disabled={disabled} onClick={onClick}>
    <span aria-hidden="true">{option.art}</span><span className="eon-tile-label">{option.label}</span>
  </button>;
}

const firstAction: Partial<Record<EonKind, string>> = {
  turn: "Escolha uma peça na sua vez.",
  reveal: "Veja a cena e espere a próxima parte.",
  request: "Veja o baú. Você pode tocar ou mostrar o que quer fazer.",
  wrong: "Escolha a figura que você quer.",
  hidden: "Mostre qual figura você escolhe.",
  choice: "Mostre sua escolha.",
  switch: "Escute o combinado desta rodada. Depois faça sua escolha.",
};

function nextAction(mission: EonMission, play: PlayState): string {
  if (mission.kind === "turn" && play.adultTurn) return "Agora é a vez da assistente.";
  if (mission.kind === "hidden" && play.hidden) return play.revealed
    ? "Veja a figura mostrada. Você pode continuar a montagem."
    : "A figura está escondida. Você pode contar, apontar ou usar a sua forma de responder.";
  if (mission.kind === "wrong" && play.selected) return "Veja o que apareceu. Responda do seu jeito.";
  if (mission.kind === "request" && play.revealed) return "Veja a surpresa que apareceu.";
  if (mission.kind === "reveal" && play.revealed) return "Veja a nova parte da cena. Você pode mostrar o que quer fazer.";
  return mission.stagePrompts?.[play.round] ?? firstAction[mission.kind] ?? mission.prompt;
}

function Game({ mission, play, select, onStroke }: {
  mission: EonMission; play: PlayState; select: (o: EonOption) => void; onStroke: (s: string) => void;
}) {
  const kind = mission.kind;
  const options = play.round === 1 && mission.second.length && (kind === "switch" || kind === "choice") ? mission.second : mission.options;
  const wrong = kind === "wrong" && play.selected ? mission.options.find(o => o.label !== play.selected?.label) : null;
  const cover = (kind === "reveal" && !play.revealed) || kind === "request";
  const hiding = kind === "hidden" && play.hidden;
  const assembly = kind === "turn" || kind === "sequence" || kind === "build" || (hiding && mission.second.length > 0);
  return <div className="eon-stage" data-testid="eon-child-stage">
    <p className="eon-scene">{kind === "switch" && play.round === 1 ? "Novo desafio" : mission.scene}</p>
    <p className="eon-next-action" data-testid="eon-next-action" role="status">{nextAction(mission, play)}</p>
    {kind === "trace" ? <TraceGame age={mission.age} strokes={play.strokes} onStroke={onStroke} /> :
      cover ? <div className="eon-cover">
        {kind === "request" && play.revealed
          ? <div className="eon-reward"><span aria-hidden="true">{mission.second[0].art}</span><p>Descobrimos a surpresa!</p></div>
          : kind === "request"
            ? <Tile option={mission.options[0]} onClick={() => select(mission.options[0])} />
            : <div className="eon-reward" aria-label="Cena de descoberta"><span aria-hidden="true">{mission.scene.split(" ")[0]}</span><p>Vamos explorar</p></div>}
      </div> :
      <>
        {kind === "reveal" && play.revealed && <div className="eon-reveal" role="status"><span aria-hidden="true">{mission.second[0].art}</span><p>{mission.second[0].label}</p></div>}
        {kind === "wrong" && play.selected ?
          <div className="eon-reward" role="status">
            <span aria-hidden="true">{play.revealed ? play.selected.art : wrong?.art}</span>
            <p>{play.revealed ? play.selected.label : wrong?.label}</p>
          </div> :
          hiding ?
            <div className="eon-hidden">
              <p>{play.revealed ? "Modelo escolhido" : "Figura guardada. Conte para a assistente."}</p>
              {play.revealed && <p className="eon-model" aria-label={play.selected?.label}>{play.selected?.art}</p>}
              {mission.second.length > 0 && <div className="eon-tiles">{mission.second.map(o => <Tile key={o.label} option={o} onClick={() => select(o)} />)}</div>}
            </div> :
            <>
              {kind === "build" && <div className="eon-model" aria-label={"Modelo: " + mission.second.map(o => o.label).join(", ")}>{mission.second.map(o => <span key={o.label}>{o.art}</span>)}</div>}
              <div className="eon-tiles">{options.map(o => <Tile key={o.label} option={o}
                selected={play.selected?.label === o.label} disabled={kind === "turn" && play.adultTurn}
                onClick={() => select(o)} />)}</div>
            </>}
        {assembly && <div className="eon-assembly" aria-label="Peças escolhidas">
          {play.assembled.length ? play.assembled.map((o, i) => <span key={i} aria-label={o.label}>{o.art}</span>) : <p>O que vamos colocar aqui?</p>}
        </div>}
      </>}
  </div>;
}

/** A missão selecionada, sem formulário, cronômetro, telemetria ou relatório do EON. */
export function EonSingleMission({ mission, sequence, challenge, mode = "combined" }: {
  mission: EonMission;
  /** Circuito separates the child's stimulus from adult controls; Amanda legacy keeps its existing layout. */
  mode?: "combined" | "child" | "assistant";
  sequence?: { order: readonly string[]; values: readonly string[]; onAdd: (value: string) => void; onRemove: () => void };
  challenge?: {
    round: 1 | 2; selected?: string; revealed: boolean;
    onChoose: (value: string) => void; onAdvance: () => void; onReveal: () => void;
  };
}) {
  const [localPlay, setPlay] = useState<PlayState>(emptyPlay);
  const controlled = mission.kind === "sequence" ? sequence : undefined;
  const assembled = controlled?.values.flatMap(value => mission.options.filter(x => x.label === value)) ?? localPlay.assembled;
  const renderedMission = controlled ? { ...mission, options: controlled.order.flatMap(label => mission.options.filter(option => option.label === label)) } : mission;
  const challengeOptions = challenge?.round === 2 ? mission.second : mission.options;
  const play = challenge ? { ...localPlay, round: challenge.round === 2 ? 1 as const : 0 as const,
    selected: challengeOptions.find(option => option.label === challenge.selected) ?? null, revealed: challenge.revealed }
    : controlled ? { ...localPlay, assembled, selected: assembled.at(-1) ?? null } : localPlay;
  if (!supportsEmbeddedEon(renderedMission)) return null;
  return <div className="eon-workspace">
    {mode !== "assistant" && mission.kind === "switch" && challenge && <p className="font-semibold">Rodada {challenge.round} de 2</p>}
    {mode !== "assistant" && <Game mission={renderedMission} play={play} onStroke={() => undefined} select={option => {
      if (controlled) { controlled.onAdd(option.label); return; }
      if (challenge) { challenge.onChoose(option.label); return; }
      setPlay(old => {
        if ((mission.kind === "turn" && old.adultTurn) || old.assembled.length >= 24) return old;
        return { ...old, selected: option, adultTurn: mission.kind === "turn",
          assembled: mission.kind === "reveal" ? old.assembled : [...old.assembled, option] };
      });
    }} />}
    {mode !== "child" && <div className="flex flex-wrap gap-2">
      {mission.kind === "wrong" && challenge && play.selected && !challenge.revealed &&
        <Button variant="outline" onClick={challenge.onReveal}>Mostrar escolha original (aplicadora)</Button>}
      {mission.kind === "switch" && challenge?.round === 1 &&
        <Button variant="outline" onClick={challenge.onAdvance}>Apresentar segunda situação (aplicadora)</Button>}
      {mission.kind === "reveal" && !play.revealed && <Button variant="outline" onClick={() => setPlay(old => ({ ...old, revealed: true }))}>Revelar pista (aplicadora)</Button>}
      {mission.kind === "turn" && play.adultTurn && play.assembled.length < 24 && mission.second.map(option =>
        <Button key={option.label} variant="outline" onClick={() => setPlay(old => ({ ...old, assembled: [...old.assembled, option], adultTurn: false }))}>
          Minha vez: {option.label}
        </Button>)}
      {play.assembled.length > 0 && <Button variant="outline" onClick={() => controlled ? controlled.onRemove() : setPlay(old => ({ ...old, assembled: old.assembled.slice(0, -1), adultTurn: false }))}>
        Retirar última peça (aplicadora)
      </Button>}
    </div>}
  </div>;
}

export default function EonDigital() {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinicId } = useClinic();
  return <EonWorkspace key={JSON.stringify([user?.id, accessMode, isAuthenticated, activeClinicId])} />;
}

function EonWorkspace() {
  const [monthsInput, setMonthsInput] = useState("");
  const [moduleAge, setModuleAge] = useState<EonAge | null>(null);
  const [context, setContext] = useState("");
  const [assent, setAssent] = useState(false);
  const [phase, setPhase] = useState<Phase>("setup");
  const [index, setIndex] = useState(0);
  const [records, setRecords] = useState<Record<string, EonRecord>>({});
  const [play, setPlay] = useState<PlayState>(emptyPlay);
  const [startedAt, setStartedAt] = useState("");
  const [message, setMessage] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const startedClock = useRef(0);
  const months = Number(monthsInput);
  const age = eonAgeForMonths(months);
  const selectedAge = moduleAge ?? age;
  const missions = selectedAge ? eonMissionsForAge(selectedAge) : [];
  const mission = missions[index];
  const record = mission ? records[mission.id] ?? freshEonRecord() : freshEonRecord();
  const dirty = Object.keys(records).length > 0 || phase !== "setup";
  useSondaExitGuard(dirty, "Sair apaga o registro temporário do EON Digital. Deseja sair mesmo assim?");
  const complete = missions.filter(m => eonRecordComplete(records[m.id])).length;
  const opened = missions.filter(m => records[m.id]?.opened).length;

  function update(patch: (r: EonRecord) => EonRecord) {
    if (!mission) return;
    setRecords(old => ({ ...old, [mission.id]: patch(old[mission.id] ?? freshEonRecord()) }));
  }
  function event(action: string, actor: "tela compartilhada" | "assistente") {
    const elapsedMs = Math.max(0, Math.round(performance.now() - startedClock.current));
    update(r => ({ ...r, events: [...r.events, { actor, action, elapsedMs }] }));
  }
  function prepare() {
    if (!age || !selectedAge || !assent || (age !== selectedAge && !context.trim())) return;
    setStartedAt(new Date().toISOString());
    startedClock.current = performance.now();
    setIndex(0); setPhase("guide");
  }
  function launch() {
    update(r => ({ ...r, opened: true }));
    event("Apresentação do estímulo inicial", "assistente");
    setPlay(emptyPlay()); setPhase("game");
  }
  function select(option: EonOption) {
    if (mission.kind === "turn" && play.adultTurn) return;
    event("Seleção: " + option.label, "tela compartilhada");
    setPlay(old => ({
      ...old,
      selected: mission.kind === "hidden" && old.hidden ? old.selected : option,
      assembled: mission.kind === "turn" || mission.kind === "sequence" || mission.kind === "build" ||
        (mission.kind === "hidden" && old.hidden) ? [...old.assembled, option] : old.assembled,
      adultTurn: mission.kind === "turn" ? true : old.adultTurn,
    }));
  }
  function adultTurn(option: EonOption) {
    event("Vez da assistente: " + option.label, "assistente");
    setPlay(old => ({ ...old, assembled: [...old.assembled, option], adultTurn: false }));
    setPhase("game");
  }
  function reveal() {
    event("Revelação/correção controlada", "assistente");
    setPlay(old => ({ ...old, revealed: true })); setPhase("game");
  }
  function advanceStimulus() {
    event("Apresentação da segunda situação", "assistente");
    setPlay(old => ({ ...old, round: 1, selected: null })); setPhase("game");
  }
  function hide() {
    if (!play.selected) return;
    event("Ocultação do modelo escolhido", "assistente");
    setPlay(old => ({ ...old, hidden: true })); setPhase("game");
  }
  function stroke(path: string) {
    event("Traço digital registrado", "tela compartilhada");
    setPlay(old => ({ ...old, strokes: [...old.strokes, path] }));
  }
  function pause() {
    event("Pausa para mediação/registro", "assistente"); setPhase("pause");
  }
  function finishMission(interrupted: boolean) {
    if (record.opened) event(interrupted ? "Atividade interrompida" : "Atividade encerrada", "assistente");
    update(r => ({ ...r, ended: true, interrupted }));
    setPhase("record");
  }
  function next() {
    if (reviewing || index === missions.length - 1) {
      setReviewing(false); setPhase("review"); return;
    }
    setIndex(i => i + 1); setPlay(emptyPlay()); setPhase("guide");
  }
  function interruptSession() {
    if (mission && (phase === "game" || phase === "pause")) {
      event("Sessão interrompida durante a atividade", "assistente");
      update(r => ({ ...r, ended: true, interrupted: true }));
    }
    setPhase("review");
  }
  function reset() {
    if (!window.confirm("Descartar o registro temporário e iniciar outra sessão?")) return;
    setRecords({}); setMonthsInput(""); setModuleAge(null); setContext(""); setAssent(false);
    setStartedAt(""); setIndex(0); setPlay(emptyPlay()); setReviewing(false); setMessage(""); setPhase("setup");
  }
  const report = phase === "review" && age ? eonReport(months, records, startedAt, context, selectedAge) : "";

  // Na tela da criança, os controles da assistente pedem toque longo (teclado ativa direto).
  const holdReveal = useAdultHold(reveal, true);
  const holdPause = useAdultHold(pause, true);
  const holdRecord = useAdultHold(() => finishMission(false), true);
  const holdStop = useAdultHold(() => finishMission(true), true);
  const holdState = [holdReveal, holdPause, holdRecord, holdStop].map(h => h.state).find(st => st !== "idle") ?? "idle";
  return <section className="eon-workspace" data-testid="eon-digital">
    {phase !== "game" && <header className="eon-hero">
      <span className="eon-eyebrow">NEUROPED · EXPERIÊNCIA MEDIADA</span>
      <h1>EON Digital <span>Tablet único</span></h1>
      <p>Oito missões lúdicas por faixa etária. A assistente conduz; a criança participa; o médico revisa.</p>
      <p className="eon-limit">Registro experimental, sem validação psicométrica. Não equivale ao ADOS-2 nem estabelece diagnóstico.</p>
    </header>}
    {phase === "setup" ?
      <div className="eon-panel">
        <h2>Preparar a jornada</h2>
        <label htmlFor="eon-months">Idade em meses completos (24–71)</label>
        <input id="eon-months" type="number" min="24" max="71" step="1" inputMode="numeric" value={monthsInput}
          onChange={e => { setMonthsInput(e.target.value); setModuleAge(null); }} />
        {age && <>
          <label htmlFor="eon-module">Módulo inicial sugerido: {age} anos</label>
          <select id="eon-module" value={selectedAge} onChange={e => setModuleAge(Number(e.target.value) as EonAge)}>
            {[2, 3, 4, 5].map(a => <option value={a} key={a}>{a} anos · {a * 12}–{a * 12 + 11} meses</option>)}
          </select>
          {selectedAge !== age && <p role="status">Registre o motivo da adaptação de módulo. A idade cronológica permanece no relatório.</p>}
        </>}
        {selectedAge && <ActivityAgeContext months={selectedAge * 12} />}
        {monthsInput && !age && <p role="alert">O protocolo atende apenas 24 a 71 meses completos.</p>}
        <label htmlFor="eon-context">Contexto, recursos de comunicação e adaptações (sem identificadores)</label>
        <textarea id="eon-context" rows={3} value={context} onChange={e => setContext(e.target.value)} placeholder="Familiaridade com tablet, visão, audição, comunicação, condições motoras..." />
        <p>Tablet apoiado, brilho confortável, sem música ou estímulos rápidos. Sente-se ao lado da criança, explique a brincadeira e respeite sua recusa. Use a comunicação habitual; não force contato visual, fala, toque ou movimentos.</p>
        <label className="eon-check"><input type="checkbox" checked={assent} onChange={e => setAssent(e.target.checked)} /> A participação foi explicada e aceita neste momento; posso parar a qualquer instante.</label>
        <Button className="min-h-12" disabled={!age || !assent || (selectedAge !== age && !context.trim())} onClick={prepare}>Iniciar jornada de oito missões</Button>
        <p className="text-sm text-muted-foreground">O registro fica apenas em memória nesta sessão. Ao terminar, copie ou baixe para revisão médica; não há salvamento automático no prontuário.</p>
      </div> :
      <>
        {phase !== "review" && <div className="eon-progress" aria-label={"Missão " + (index + 1) + " de 8"}>
          <div><strong>Missão {index + 1} de 8</strong><span>{complete} registros completos</span></div>
          <ol>{missions.map((m, i) => <li key={m.id} aria-current={i === index ? "step" : undefined}
            data-state={i === index ? "current" : eonRecordComplete(records[m.id]) ? "complete" : "pending"}>{i + 1}</li>)}</ol>
        </div>}
        {phase === "guide" && <div className="eon-panel">
          <span className="eon-eyebrow">ROTEIRO DA ASSISTENTE · {mission.domain}</span>
          <h2>{mission.title}</h2>
          <blockquote>{mission.invite}</blockquote>
          <p>{mission.guide}</p><p>Observe inicialmente por alguns segundos, sem insistir. O tempo de espera deve respeitar a criança; ofereça ajuda imediatamente quando necessário.</p>
          <p><strong>Se precisar de apoio:</strong> {mission.support}</p>
          <Button className="min-h-12" onClick={launch}>Abrir atividade infantil</Button>
          <Button variant="outline" onClick={() => finishMission(true)}>Pular e registrar motivo</Button>
          <Button variant="ghost" onClick={interruptSession}>Encerrar sessão</Button>
        </div>}
        {phase === "game" && <>
          <div className="eon-game-heading"><h2>{mission.title}</h2><span>{mission.invite}</span></div>
          <ActivityPath label="Passos da missão" steps={["Ver ou ouvir", "Sua vez", "Devolver a tela"]}
            current={play.adultTurn ? 2 : 1} />
          <Game mission={mission} play={play} select={select} onStroke={stroke} />
          <div className="eon-adult-controls">
            {mission.kind === "request" && !play.revealed && <Button variant="outline" {...holdReveal.props}>Abrir baú agora</Button>}
            {mission.kind === "wrong" && play.selected && !play.revealed && <Button variant="outline" {...holdReveal.props}>Corrigir entrega agora</Button>}
            <Button variant="outline" {...holdPause.props}>Pausar · controles da assistente</Button>
            <Button {...holdRecord.props}>Registrar observação</Button>
            <Button variant="ghost" {...holdStop.props}>Parar atividade</Button>
            <p className="w-full text-xs text-muted-foreground" aria-live="polite" data-testid="eon-adult-hint">{adultHoldHint(holdState)}</p>
          </div>
        </>}
        {phase === "pause" && <div className="eon-panel">
          <span className="eon-eyebrow">PAUSA · CONTROLES DA ASSISTENTE</span>
          <h2>{mission.title}</h2><p>{mission.guide}</p>
          <blockquote>{mission.prompt}</blockquote>
          <p><strong>Apoio permitido:</strong> {mission.support}</p>
          {mission.kind === "turn" && play.adultTurn && <div className="eon-adult-turn">
            <p>Escolha sua peça, devolvendo a vez à criança.</p>
            <div className="eon-tiles">{mission.second.map(o => <Tile key={o.label} option={o} onClick={() => adultTurn(o)} />)}</div>
          </div>}
          {((mission.kind === "reveal" || mission.kind === "request") && !play.revealed ||
            (mission.kind === "wrong" && play.selected && !play.revealed) ||
            (mission.kind === "hidden" && play.hidden && !play.revealed)) &&
            <Button onClick={reveal}>Revelar / corrigir agora</Button>}
          {((mission.kind === "choice" || mission.kind === "switch") && mission.second.length > 0 && play.round === 0) &&
            <Button onClick={advanceStimulus}>Apresentar a segunda situação</Button>}
          {mission.kind === "hidden" && play.selected && !play.hidden && <Button onClick={hide}>Ocultar figura escolhida</Button>}
          {play.assembled.length > 0 && <Button variant="outline" onClick={() => {
            event("Retirada da última peça", "assistente"); setPlay(old => ({ ...old, assembled: old.assembled.slice(0, -1) })); setPhase("game");
          }}>Retirar última peça se solicitado</Button>}
          <Button variant="outline" onClick={() => { event("Solicitação verbal apresentada", "assistente"); setPhase("game"); }}>Registrar que fiz a solicitação verbal e voltar</Button>
          <Button variant="outline" onClick={() => { event("Apoio/demonstração apresentado", "assistente"); setPhase("game"); }}>Registrar que ofereci apoio e voltar</Button>
          <Button variant="outline" onClick={() => { event("Retomada sem novo estímulo", "assistente"); setPhase("game"); }}>Retomar sem novo estímulo</Button>
          <Button onClick={() => finishMission(false)}>Registrar observação</Button>
          <Button variant="ghost" onClick={() => finishMission(true)}>Parar atividade</Button>
          <Button variant="ghost" onClick={interruptSession}>Encerrar sessão agora</Button>
        </div>}
        {phase === "record" && <div className="eon-panel">
          <span className="eon-eyebrow">REGISTRO DA ASSISTENTE</span>
          <h2>{mission.title}</h2>
          <p>Descreva o que aconteceu. A tela não identifica quem tocou. Use “não observado” apenas se houve oportunidade adequada e participação suficiente; recusa e ausência de oportunidade são diferentes.</p>
          {mission.indicators.map((indicator, i) => <div className="eon-field" key={indicator}>
            <label htmlFor={"eon-answer-" + i}>{indicator}</label>
            <select id={"eon-answer-" + i} value={record.answers[i] ?? ""} onChange={e => {
              const value = e.target.value;
              update(r => {
                const answers = { ...r.answers };
                if (value && eonResponsesForRecord(r).some(v => v === value)) answers[i] = value as EonResponse;
                else delete answers[i];
                return { ...r, answers };
              });
            }}>
              <option value="">Não registrado</option>
              {eonResponsesForRecord(record).map(response => <option key={response} value={response}>{response}</option>)}
            </select>
          </div>)}
          <label htmlFor="eon-notes">Comportamentos, gestos, falas, apoio, oportunidade e motivo de interrupção (sem identificadores)</label>
          <textarea id="eon-notes" value={record.notes} rows={4} onChange={e => update(r => ({ ...r, notes: e.target.value }))} />
          {eonNeedsContext(record) && !record.notes.trim() && <p role="alert">Descreva o apoio ou a circunstância da resposta antes de considerar o registro completo.</p>}
          {record.events.length > 0 && <details><summary>{record.events.length} eventos digitais (sem pontuação)</summary><ol>{record.events.map((e, i) =>
            <li key={i}>{e.elapsedMs} ms · {e.actor} · {e.action}</li>)}</ol></details>}
          <Button className="min-h-12" onClick={next}>{reviewing ? "Voltar à revisão" : index === 7 ? "Revisar jornada" : "Próxima missão"}</Button>
          <Button variant="outline" onClick={() => { setReviewing(false); setPhase("review"); }}>Encerrar sessão e revisar</Button>
          <p className="text-sm text-muted-foreground">Campos não preenchidos permanecem explicitamente como não registrados.</p>
        </div>}
        {phase === "review" && <div className="eon-panel">
          <h2>Registro para revisão médica</h2>
          <p role="status">{opened} de 8 missões iniciadas · {complete} de 8 registros completos. Não é escore de desempenho da criança.</p>
          {missions.map((m, i) => <div className="eon-review-row" key={m.id}>
            <div><strong>{i + 1}. {m.title}</strong><p>{eonRecordComplete(records[m.id]) ? "Registro completo" : records[m.id]?.opened ? "Registro parcial" : records[m.id] ? "Não aplicada / motivo registrado ou pendente" : "Não iniciada"}</p></div>
            <Button variant="outline" onClick={() => { setIndex(i); setReviewing(true); setPhase("record"); }}>Revisar</Button>
          </div>)}
          <details><summary>Visualizar íntegra do registro</summary><pre className="eon-report">{report}</pre></details>
          <div className="eon-export">
            <Button onClick={async () => {
              const copied = await copyText(report);
              setMessage(copied ? "Registro copiado. Cole somente em ambiente clínico autorizado." : "Não foi possível copiar. Use Baixar registro.");
            }}>Copiar registro</Button>
            <Button variant="outline" onClick={() => {
              try { downloadTextDocument(report, "eon-digital-registro.txt"); setMessage("Download solicitado ao dispositivo; confira o arquivo antes de sair."); }
              catch { setMessage("Não foi possível iniciar o download."); }
            }}>Baixar registro</Button>
          </div>
          {message && <p role="status">{message}</p>}
          <SaveToolToProntuario {...EON_DIGITAL_PRONTUARIO} instrumentVersion={EON_VERSION} items={buildToolReportItems([{ label: "Registro EON Digital", text: report }])} />
          <p className="text-sm text-muted-foreground">Nada é salvo no prontuário sem o botão acima. Proteja o arquivo e a área de transferência; não compartilhe fora do ambiente autorizado.</p>
          <Button variant="outline" onClick={reset}>Nova sessão (descartar registro atual)</Button>
        </div>}
      </>}
    <footer className="eon-footer">{EON_VERSION} · Aplicação mediada · Ações digitais não são medidas normativas. Motricidade corporal e exame neurológico exigem avaliação própria.</footer>
  </section>;
}
