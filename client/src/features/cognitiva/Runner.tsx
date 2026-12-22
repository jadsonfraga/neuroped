/**
 * Motor compartilhado de execução da NeuroPed COGNITIVA: barra da aplicadora
 * (auxílio, pausa, encerrar com motivo) e uma tela por mecânica. Todas as
 * mecânicas devolvem ensaios no mesmo formato (CognitivaTrial).
 *
 * A criança nunca vê certo ou errado: todo toque recebe o mesmo retorno
 * neutro. O registro de acerto é só para o profissional.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ListenButton } from "@/components/aventura";
import type { CognitivaAccessibility, CognitivaAssistance, CognitivaStopReason, CognitivaTrial } from "@shared/cognitiva";
import { cognitivaStopReasons } from "@shared/cognitiva";
import type { ActivityPlan, ChoiceItem, Glyph, Plan, SwitchCard } from "./plans";

export type TrialDraft = Omit<CognitivaTrial, "index" | "assistance">;

export interface RunnerResult {
  trials: CognitivaTrial[];
  observations: Array<{ item: string; mark: "observado" | "parcial" | "nao_observado" | "nao_avaliavel"; note: string }>;
  stopReason: CognitivaStopReason;
  pauses: number;
  prediction?: "facil" | "medio" | "dificil";
}

const ASSIST_LABEL: Record<CognitivaAssistance, string> = {
  nenhum: "Sem auxílio",
  repeticao: "Repeti a instrução",
  demonstracao: "Demonstrei",
  apoio_fisico: "Apoio físico",
};

export const STOP_REASON_LABEL: Record<CognitivaStopReason, string> = {
  concluida: "Concluída",
  recusa: "Recusa persistente",
  cansaco_ou_desregulacao: "Cansaço ou desregulação",
  nao_compreendeu: "Não compreendeu após demonstração",
  interferencia_ambiente: "Interferência do ambiente",
  decisao_profissional: "Decisão profissional",
};

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const MAX_TRIALS = 300;

function GlyphView({ glyph, big = false }: { glyph: Glyph; big?: boolean }) {
  const size = glyph.size === "lg" ? "cg-glyph-lg" : glyph.size === "sm" ? "cg-glyph-sm" : "";
  return (
    <span className={`cg-glyph ${big ? "cg-glyph-big" : ""} ${size}`} style={glyph.color ? { color: glyph.color } : undefined} aria-hidden="true">
      {glyph.display}
    </span>
  );
}

function SwitchCardView({ card, small = false }: { card: SwitchCard; small?: boolean }) {
  const color = card.color === "vermelho" ? "var(--cg-switch-red)" : "var(--cg-switch-blue)";
  return (
    <span className={`cg-switch-card ${small ? "cg-switch-small" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" width={small ? 56 : 120} height={small ? 56 : 120}>
        {card.shape === "estrela" ? (
          <polygon points="50,6 61,38 95,38 67,58 78,92 50,71 22,92 33,58 5,38 39,38" style={{ fill: color }} />
        ) : (
          <path d="M62 8 A42 42 0 1 0 92 70 A34 34 0 1 1 62 8 Z" style={{ fill: color }} />
        )}
      </svg>
    </span>
  );
}

const cardLabel = (card: SwitchCard) => `${card.shape} ${card.color === "vermelho" ? "vermelha" : "azul"}`;

/** Retorno neutro: o mesmo brilho para qualquer toque. */
function useSparkle() {
  const [tick, setTick] = useState(0);
  const sparkle = useCallback(() => setTick((value) => value + 1), []);
  const node = tick > 0 ? <span key={tick} className="cg-sparkle" aria-hidden="true">✨</span> : null;
  return { sparkle, node };
}

interface MechanicProps {
  record: (trial: TrialDraft) => void;
  done: () => void;
  paused: boolean;
  timeScale: number;
  keyboard: boolean;
}

// ───────────────────────────── escolha ─────────────────────────────

function ChoiceMechanic({ plan, record, done, paused, timeScale, keyboard }: MechanicProps & { plan: Extract<Plan, { mechanic: "choice" }> }) {
  const [storyStep, setStoryStep] = useState(plan.story ? 0 : -1);
  const [index, setIndex] = useState(0);
  const [awaitingConfidence, setAwaitingConfidence] = useState<null | { option: string; rt: number }>(null);
  const shownAt = useRef(now());
  const { sparkle, node } = useSparkle();
  const item: ChoiceItem | undefined = plan.items[index];
  const blockSize = Math.max(1, Math.ceil(plan.items.length / 3));

  const advance = useCallback(() => {
    setAwaitingConfidence(null);
    if (index + 1 >= plan.items.length) done();
    else setIndex(index + 1);
  }, [index, plan.items.length, done]);

  useEffect(() => {
    shownAt.current = now();
  }, [index, storyStep]);

  // Tempo-limite por item (só quando há limite e sem pausa).
  useEffect(() => {
    if (!item?.timeLimitMs || paused || storyStep >= 0 || awaitingConfidence) return;
    const timer = window.setTimeout(() => {
      record({ block: Math.floor(index / blockSize), rulePhase: 0, item: item.id, expected: item.answer, response: "", outcome: "omissao", rtMs: null, selfCorrections: 0, perseveration: false });
      advance();
    }, item.timeLimitMs * timeScale);
    return () => window.clearTimeout(timer);
  }, [item, paused, storyStep, awaitingConfidence, timeScale, index, blockSize, record, advance]);

  const answer = useCallback((optionId: string) => {
    if (!item || paused || awaitingConfidence) return;
    const rt = Math.round(now() - shownAt.current);
    sparkle();
    if (plan.confidence) {
      setAwaitingConfidence({ option: optionId, rt });
      return;
    }
    record({ block: Math.floor(index / blockSize), rulePhase: 0, item: item.id, expected: item.answer, response: optionId, outcome: optionId === item.answer ? "acerto" : "erro", rtMs: rt, selfCorrections: 0, perseveration: false });
    advance();
  }, [item, paused, awaitingConfidence, sparkle, plan.confidence, record, index, blockSize, advance]);

  const confidence = (value: "certeza" | "acho" | "chutei") => {
    if (!item || !awaitingConfidence) return;
    record({ block: Math.floor(index / blockSize), rulePhase: 0, item: item.id, expected: item.answer, response: awaitingConfidence.option, outcome: awaitingConfidence.option === item.answer ? "acerto" : "erro", rtMs: awaitingConfidence.rt, selfCorrections: 0, perseveration: false, confidence: value });
    advance();
  };

  useEffect(() => {
    if (!keyboard || !item || storyStep >= 0) return;
    const onKey = (event: KeyboardEvent) => {
      const n = Number(event.key);
      if (Number.isInteger(n) && n >= 1 && n <= item.options.length) answer(item.options[n - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, item, storyStep, answer]);

  if (plan.story && storyStep >= 0) {
    const card = plan.story.cards[storyStep];
    const text = plan.story.narration[storyStep];
    return (
      <div className="cg-stage" data-testid="cg-story">
        <p className="cg-prompt">{plan.story.title}</p>
        <div className="cg-story-card" role="img" aria-label={card.label}><GlyphView glyph={card} big /></div>
        <p className="cg-story-text">{text}</p>
        <div className="cg-row">
          <ListenButton text={text} label="Ouvir" />
          <button type="button" className="cg-big-button" onClick={() => setStoryStep(storyStep + 1 >= plan.story!.cards.length ? -1 : storyStep + 1)}>
            {storyStep + 1 >= plan.story.cards.length ? "Agora, as perguntas ➜" : "Continuar ➜"}
          </button>
        </div>
      </div>
    );
  }
  if (!item) return null;
  return (
    <div className="cg-stage" data-testid="cg-choice">
      <p className="cg-progress" aria-live="polite">{index + 1} de {plan.items.length}</p>
      <p className="cg-prompt" id={`cg-prompt-${item.id}`}>{item.prompt}</p>
      <ListenButton text={item.prompt} label="Ouvir" className="cg-listen" />
      {item.stimulus ? <div className="cg-stimulus" role="img" aria-label={item.stimulus.label}><GlyphView glyph={item.stimulus} big /></div> : null}
      {awaitingConfidence ? (
        <div className="cg-options" role="group" aria-label="Quanta certeza?">
          <p className="cg-prompt">E aí, quanta certeza?</p>
          <button type="button" className="cg-option" onClick={() => confidence("certeza")}>😎 Tenho certeza</button>
          <button type="button" className="cg-option" onClick={() => confidence("acho")}>🤔 Acho que sim</button>
          <button type="button" className="cg-option" onClick={() => confidence("chutei")}>🎲 Chutei</button>
        </div>
      ) : (
        <div className={`cg-options ${item.options.length > 3 ? "cg-options-4" : ""}`} role="group" aria-labelledby={`cg-prompt-${item.id}`}>
          {item.options.map((option, i) => (
            <button key={`${item.id}-${option.id}`} type="button" className="cg-option" aria-label={`Opção ${i + 1}: ${option.label}`} onClick={() => answer(option.id)}>
              <GlyphView glyph={option} />
            </button>
          ))}
        </div>
      )}
      {node}
    </div>
  );
}

// ───────────────────────────── fluxo (atenção / go-no-go / reação) ─────────────────────────────

function StreamMechanic({ plan, record, done, paused, timeScale, keyboard }: MechanicProps & { plan: Extract<Plan, { mechanic: "stream" }> }) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const responded = useRef<number | null>(null);
  const shownAt = useRef(0);
  const { sparkle, node } = useSparkle();
  const stim = plan.stimuli[index];
  const blockSize = Math.max(1, Math.ceil(plan.stimuli.length / plan.blocks));
  const seed = useRef(index * 7919 + 13);
  const anticipations = useRef(0);

  const close = useCallback(() => {
    if (!stim) return;
    const rt = responded.current;
    const outcome = stim.target ? (rt === null ? "omissao" : "acerto") : rt === null ? "inibicao_correta" : "indevida";
    record({ block: Math.floor(index / blockSize), rulePhase: 0, item: stim.label, expected: stim.target ? "tocar" : "segurar", response: rt === null ? "" : "tocou", outcome, rtMs: rt, selfCorrections: 0, perseveration: false });
    responded.current = null;
    setVisible(false);
    if (index + 1 >= plan.stimuli.length) done();
    else setIndex(index + 1);
  }, [stim, record, index, blockSize, plan.stimuli.length, done]);

  // Intervalo entre estímulos e janela de apresentação.
  useEffect(() => {
    if (paused || !stim) return;
    if (!visible) {
      seed.current = (seed.current * 48271) % 2147483647;
      const [min, max] = plan.isiMs;
      const wait = min + (seed.current % Math.max(1, max - min));
      const timer = window.setTimeout(() => {
        shownAt.current = now();
        responded.current = null;
        setVisible(true);
      }, wait);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(close, plan.stimulusMs * timeScale);
    return () => window.clearTimeout(timer);
  }, [paused, visible, stim, plan.isiMs, plan.stimulusMs, timeScale, close]);

  const press = useCallback(() => {
    if (paused) return;
    sparkle();
    if (!visible) {
      // Toque sem estímulo: resposta indevida (antecipação), até 20 por sessão
      // para não tomar o lugar dos ensaios reais.
      anticipations.current += 1;
      if (anticipations.current <= 20) {
        record({ block: Math.floor(index / blockSize), rulePhase: 0, item: "toque sem estímulo", expected: "aguardar", response: "tocou", outcome: "indevida", rtMs: null, selfCorrections: 0, perseveration: false });
      }
      return;
    }
    if (responded.current !== null) return;
    responded.current = Math.round(now() - shownAt.current);
    if (plan.untilResponse) close();
  }, [paused, sparkle, visible, plan.untilResponse, index, record, blockSize, close]);

  useEffect(() => {
    if (!keyboard) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        press();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, press]);

  return (
    <div className="cg-stage" data-testid="cg-stream">
      <p className="cg-progress" aria-live="off">{Math.min(index + 1, plan.stimuli.length)} de {plan.stimuli.length}</p>
      <div className="cg-stream-window" role="img" aria-label={visible && stim ? stim.label : "aguarde"} data-visible={visible ? "1" : "0"}>
        {visible && stim ? <GlyphView glyph={stim} big /> : <span className="cg-wait" aria-hidden="true">·</span>}
      </div>
      <button type="button" className="cg-stream-button" onPointerDown={(event) => { event.preventDefault(); press(); }} onClick={(event) => { if (event.detail === 0) press(); }} aria-label={plan.button.label}>
        <GlyphView glyph={plan.button} /> <span>{plan.button.label}</span>
      </button>
      {node}
    </div>
  );
}

// ───────────────────────────── busca ─────────────────────────────

function SearchMechanic({ plan, record, done, paused, timeScale, keyboard }: MechanicProps & { plan: Extract<Plan, { mechanic: "search" }> }) {
  const [round, setRound] = useState(0);
  const [found, setFound] = useState<Record<number, number>>({});
  const [wrong, setWrong] = useState<Record<number, number>>({});
  const startedAt = useRef(now());
  const retaps = useRef<Record<number, number>>({});
  const firstCell = useRef<HTMLButtonElement>(null);
  const { sparkle, node } = useSparkle();
  const current = plan.rounds[round];

  useEffect(() => {
    if (keyboard && !paused) firstCell.current?.focus();
  }, [keyboard, paused, round]);

  const finish = useCallback(() => {
    if (!current) return;
    current.cells.forEach((cell, i) => {
      if (!cell.target) return;
      const rt = found[i];
      record({ block: round, rulePhase: 0, item: `${cell.label} ${i + 1}`, expected: "encontrar", response: rt !== undefined ? "encontrou" : "", outcome: rt !== undefined ? "acerto" : "omissao", rtMs: rt ?? null, selfCorrections: 0, perseveration: (retaps.current[i] ?? 0) > 0 });
    });
    setFound({});
    setWrong({});
    retaps.current = {};
    startedAt.current = now();
    if (round + 1 >= plan.rounds.length) done();
    else setRound(round + 1);
  }, [current, found, record, round, plan.rounds.length, done]);

  // Tempo-limite por rodada: o relógio não recomeça a cada toque.
  const latestFinish = useRef(finish);
  useEffect(() => { latestFinish.current = finish; }, [finish]);
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => latestFinish.current(), plan.timeLimitMs * timeScale);
    return () => window.clearTimeout(timer);
  }, [paused, plan.timeLimitMs, timeScale, round]);

  const tap = (i: number) => {
    if (!current || paused) return;
    sparkle();
    const cell = current.cells[i];
    const elapsed = Math.round(now() - startedAt.current);
    if (cell.target) {
      if (found[i] !== undefined) retaps.current[i] = (retaps.current[i] ?? 0) + 1;
      else setFound({ ...found, [i]: elapsed });
      return;
    }
    const again = (wrong[i] ?? 0) > 0;
    setWrong({ ...wrong, [i]: (wrong[i] ?? 0) + 1 });
    record({ block: round, rulePhase: 0, item: `${cell.label} ${i + 1}`, expected: "ignorar", response: "tocou", outcome: "indevida", rtMs: elapsed, selfCorrections: 0, perseveration: again });
  };

  if (!current) return null;
  return (
    <div className="cg-stage" data-testid="cg-search">
      <p className="cg-prompt">Toque em todas as <GlyphView glyph={plan.target} /> · rodada {round + 1} de {plan.rounds.length}</p>
      {keyboard ? <p className="cg-muted">Use 1 a 9 para as nove primeiras figuras. Para qualquer figura, use Tab e depois Espaço ou Enter.</p> : null}
      <div
        className="cg-grid"
        style={{ gridTemplateColumns: `repeat(${current.columns}, minmax(0, 1fr))` }}
        onKeyDown={(event) => {
          if (!keyboard || paused || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !/^[1-9]$/.test(event.key)) return;
          const i = Number(event.key) - 1;
          if (i >= current.cells.length) return;
          event.preventDefault();
          tap(i);
        }}
      >
        {current.cells.map((cell, i) => (
          <button key={`${round}-${i}`} ref={i === 0 ? firstCell : undefined} type="button" className="cg-cell" aria-pressed={found[i] !== undefined || (wrong[i] ?? 0) > 0} aria-label={`Figura ${i + 1}`} onClick={() => tap(i)}>
            <GlyphView glyph={cell} />
          </button>
        ))}
      </div>
      <button type="button" className="cg-big-button" onClick={finish}>Pronto ✔</button>
      {node}
    </div>
  );
}

// ───────────────────────────── mudança de regra ─────────────────────────────

function SwitchMechanic({ plan, record, done, paused }: MechanicProps & { plan: Extract<Plan, { mechanic: "switch" }> }) {
  const [phase, setPhase] = useState(0);
  const [card, setCard] = useState(0);
  const [announcing, setAnnouncing] = useState(true);
  const shownAt = useRef(now());
  const { sparkle, node } = useSparkle();
  const current = plan.phases[phase];
  const shown = current?.cards[card];
  let counter = 0;
  for (let p = 0; p < phase; p++) counter += plan.phases[p].cards.length;

  useEffect(() => { shownAt.current = now(); }, [phase, card, announcing]);

  const correctBin = (rule: "cor" | "forma", value: SwitchCard) => plan.bins.findIndex((bin) => (rule === "cor" ? bin.color === value.color : bin.shape === value.shape));

  const choose = (bin: number) => {
    if (!current || !shown || paused) return;
    sparkle();
    const expected = correctBin(current.rule, shown);
    const previous = phase > 0 ? correctBin(plan.phases[phase - 1].rule, shown) : -1;
    record({
      block: phase, rulePhase: phase, item: cardLabel(shown), expected: `caldeirão ${expected + 1} (${current.rule})`, response: `caldeirão ${bin + 1}`,
      outcome: bin === expected ? "acerto" : "erro", rtMs: Math.round(now() - shownAt.current), selfCorrections: 0,
      perseveration: bin !== expected && previous === bin && plan.phases[phase - 1]?.rule !== current.rule,
    });
    if (card + 1 < current.cards.length) setCard(card + 1);
    else if (phase + 1 < plan.phases.length) {
      setPhase(phase + 1);
      setCard(0);
      setAnnouncing(true);
    } else done();
  };

  if (!current) return null;
  if (announcing) {
    return (
      <div className="cg-stage" data-testid="cg-switch-announce">
        <p className="cg-rule-banner">{current.announce}</p>
        <ListenButton text={current.announce} label="Ouvir" />
        <button type="button" className="cg-big-button" onClick={() => setAnnouncing(false)}>Entendi ➜</button>
      </div>
    );
  }
  return (
    <div className="cg-stage" data-testid="cg-switch">
      <p className="cg-rule-chip">Regra: {current.rule === "cor" ? "COR 🎨" : "FORMA 🔷"} · {counter + card + 1}</p>
      <div className="cg-stimulus" role="img" aria-label={shown ? cardLabel(shown) : ""}>{shown ? <SwitchCardView card={shown} /> : null}</div>
      <div className="cg-options">
        {plan.bins.map((bin, i) => (
          <button key={i} type="button" className="cg-option cg-bin" aria-label={`Caldeirão ${i + 1}: ${cardLabel(bin)}`} onClick={() => choose(i)}>
            <span aria-hidden="true">🫕</span>
            <SwitchCardView card={bin} small />
          </button>
        ))}
      </div>
      {node}
    </div>
  );
}

// ───────────────────────────── amplitude espacial ─────────────────────────────

function SpanMechanic({ plan, record, done, paused, timeScale }: MechanicProps & { plan: Extract<Plan, { mechanic: "span" }> }) {
  const [length, setLength] = useState(plan.startLength);
  const [attempt, setAttempt] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [sequence, setSequence] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [input, setInput] = useState<number[]>([]);
  const [showing, setShowing] = useState(true);
  const undos = useRef(0);
  const inputStarted = useRef(now());

  useEffect(() => {
    if (paused) return;
    const seq: number[] = [];
    let s = (length * 1009 + attempt * 37 + 11) % 2147483647;
    while (seq.length < length) {
      s = (s * 48271) % 2147483647;
      const next = s % plan.positions;
      if (next !== seq[seq.length - 1]) seq.push(next);
    }
    setSequence(seq);
    setInput([]);
    undos.current = 0;
    setShowing(true);
    let i = 0;
    const step = Math.round(plan.showMs * timeScale);
    const timers: number[] = [];
    seq.forEach((position, k) => {
      timers.push(window.setTimeout(() => setLit(position), 500 + k * (step + 300)));
      timers.push(window.setTimeout(() => setLit(null), 500 + k * (step + 300) + step));
      i = k;
    });
    timers.push(window.setTimeout(() => {
      setShowing(false);
      inputStarted.current = now();
    }, 500 + (i + 1) * (step + 300)));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a sequência só muda com tamanho/tentativa
  }, [length, attempt, paused]);

  const submit = (entered: number[]) => {
    const target = plan.backward ? [...sequence].reverse() : sequence;
    const ok = entered.length === target.length && entered.every((value, i) => value === target[i]);
    record({ block: length, rulePhase: 0, item: `sequência de ${length}`, expected: target.map((v) => v + 1).join("-"), response: entered.map((v) => v + 1).join("-"), outcome: ok ? "acerto" : "erro", rtMs: Math.round(now() - inputStarted.current), selfCorrections: undos.current, perseveration: false });
    const next = [...results, ok];
    if (next.length < 2) {
      setResults(next);
      setAttempt(attempt + 1);
      return;
    }
    if (next.some(Boolean) && length < plan.maxLength) {
      setResults([]);
      setLength(length + 1);
      setAttempt(attempt + 1);
    } else done();
  };

  const tap = (position: number) => {
    if (showing || paused) return;
    const next = [...input, position];
    setInput(next);
    if (next.length === sequence.length) submit(next);
  };

  return (
    <div className="cg-stage" data-testid="cg-span">
      <p className="cg-prompt" aria-live="polite">{showing ? "Olhe os baús que brilham…" : plan.backward ? "Agora toque do ÚLTIMO para o PRIMEIRO!" : "Agora toque na mesma ordem!"}</p>
      <div className="cg-grid cg-island-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {Array.from({ length: plan.positions }, (_, i) => (
          <button key={i} type="button" className={`cg-cell cg-island ${lit === i ? "cg-lit" : ""}`} data-lit={lit === i ? "1" : "0"} aria-label={`Baú ${i + 1}`} disabled={showing} onClick={() => tap(i)}>
            <span aria-hidden="true">{lit === i ? "💎" : "🧰"}</span>
          </button>
        ))}
      </div>
      <div className="cg-row">
        <span className="cg-progress">{input.length} de {sequence.length}</span>
        <button type="button" className="cg-small-button" disabled={showing || input.length === 0} onClick={() => { undos.current += 1; setInput(input.slice(0, -1)); }}>↩ Desfazer</button>
      </div>
    </div>
  );
}

// ───────────────────────────── evocação com aprendizagem ─────────────────────────────

function RecallMechanic({ plan, record, done, paused, timeScale }: MechanicProps & { plan: Extract<Plan, { mechanic: "recall" }> }) {
  const [block, setBlock] = useState(0);
  const [showIndex, setShowIndex] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const toggles = useRef<Record<string, number>>({});
  const startedAt = useRef(now());
  const showing = showIndex < plan.list.length;
  const grid = useMemo(() => {
    const all = [...plan.list, ...plan.distractors];
    // Ordem estável e diferente por tentativa, sem Math.random.
    return all.map((item, i) => ({ item, key: (i * 7 + block * 3) % all.length })).sort((a, b) => a.key - b.key).map((entry) => entry.item);
  }, [plan.list, plan.distractors, block]);

  useEffect(() => {
    if (paused || !showing) return;
    const timer = window.setTimeout(() => {
      setShowIndex(showIndex + 1);
      if (showIndex + 1 >= plan.list.length) startedAt.current = now();
    }, plan.showMs * timeScale);
    return () => window.clearTimeout(timer);
  }, [paused, showing, showIndex, plan.list.length, plan.showMs, timeScale]);

  const toggle = (label: string) => {
    if (paused) return;
    if (selected.includes(label)) {
      toggles.current[label] = (toggles.current[label] ?? 0) + 1;
      setSelected(selected.filter((value) => value !== label));
    } else setSelected([...selected, label]);
  };

  const finish = () => {
    const rt = Math.round(now() - startedAt.current);
    const listLabels = new Set(plan.list.map((item) => item.label));
    plan.list.forEach((item) => record({ block, rulePhase: 0, item: item.label, expected: "lembrar", response: selected.includes(item.label) ? "escolheu" : "", outcome: selected.includes(item.label) ? "acerto" : "omissao", rtMs: null, selfCorrections: toggles.current[item.label] ?? 0, perseveration: false }));
    selected.filter((label) => !listLabels.has(label)).forEach((label) => record({ block, rulePhase: 0, item: label, expected: "não estava na lista", response: "escolheu", outcome: "indevida", rtMs: rt, selfCorrections: toggles.current[label] ?? 0, perseveration: false }));
    toggles.current = {};
    setSelected([]);
    if (block + 1 >= plan.blocks) done();
    else {
      setBlock(block + 1);
      setShowIndex(0);
    }
  };

  if (showing) {
    const item = plan.list[showIndex];
    return (
      <div className="cg-stage" data-testid="cg-recall-show">
        <p className="cg-prompt">Tentativa {block + 1} de {plan.blocks}: guarde na memória!</p>
        <div className="cg-stimulus" role="img" aria-label={item.label}><GlyphView glyph={item} big /></div>
        <p className="cg-story-text">{item.label}</p>
      </div>
    );
  }
  return (
    <div className="cg-stage" data-testid="cg-recall">
      <p className="cg-prompt">Toque em tudo o que a vovó pediu · tentativa {block + 1} de {plan.blocks}</p>
      <div className="cg-grid" style={{ gridTemplateColumns: "repeat(5, minmax(0, 1fr))" }}>
        {grid.map((item) => (
          <button key={`${block}-${item.label}`} type="button" className="cg-cell" aria-pressed={selected.includes(item.label)} aria-label={item.label} onClick={() => toggle(item.label)}>
            <GlyphView glyph={item} />
          </button>
        ))}
      </div>
      <button type="button" className="cg-big-button" onClick={finish}>Pronto ✔</button>
    </div>
  );
}

// ───────────────────────────── sequência / planejamento ─────────────────────────────

function SequenceMechanic({ plan, record, done, paused }: MechanicProps & { plan: Extract<Plan, { mechanic: "sequence" }> }) {
  const [puzzle, setPuzzle] = useState(0);
  const [placed, setPlaced] = useState<number[]>([]);
  const [shake, setShake] = useState<number | null>(null);
  const lastWrong = useRef<number | null>(null);
  const undos = useRef(0);
  const stepStarted = useRef(now());
  const current = plan.puzzles[puzzle];
  const order = useMemo(() => {
    if (!current) return [];
    const idx = current.steps.map((_, i) => i);
    // Embaralhamento determinístico simples (rotação + inversão), nunca na ordem certa.
    const rotated = [...idx.slice(2), ...idx.slice(0, 2)].reverse();
    return rotated;
  }, [current]);

  const tap = (step: number) => {
    if (!current || paused || placed.includes(step)) return;
    const expected = placed.length;
    const rt = Math.round(now() - stepStarted.current);
    if (step === expected) {
      record({ block: puzzle, rulePhase: 0, item: `${current.title}: etapa ${expected + 1}`, expected: current.steps[expected].label, response: current.steps[step].label, outcome: "acerto", rtMs: rt, selfCorrections: undos.current, perseveration: false });
      undos.current = 0;
      lastWrong.current = null;
      const next = [...placed, step];
      setPlaced(next);
      stepStarted.current = now();
      if (next.length === current.steps.length) {
        window.setTimeout(() => {
          if (puzzle + 1 >= plan.puzzles.length) done();
          else {
            setPuzzle(puzzle + 1);
            setPlaced([]);
          }
        }, 500);
      }
    } else {
      record({ block: puzzle, rulePhase: 0, item: `${current.title}: etapa ${expected + 1}`, expected: current.steps[expected].label, response: current.steps[step].label, outcome: "erro", rtMs: rt, selfCorrections: 0, perseveration: lastWrong.current === step });
      lastWrong.current = step;
      setShake(step);
      window.setTimeout(() => setShake(null), 400);
    }
  };

  if (!current) return null;
  return (
    <div className="cg-stage" data-testid="cg-sequence">
      <p className="cg-prompt">{current.title}</p>
      <ListenButton text={current.title} label="Ouvir" />
      <ol className="cg-slots" aria-label="Ordem montada">
        {current.steps.map((_, i) => (
          <li key={i} className="cg-slot">{placed[i] !== undefined ? <GlyphView glyph={current.steps[placed[i]]} /> : <span aria-hidden="true">{i + 1}</span>}</li>
        ))}
      </ol>
      <div className="cg-options cg-options-4">
        {order.map((step) => (
          <button key={`${puzzle}-${step}`} type="button" className={`cg-option ${shake === step ? "cg-shake" : ""}`} disabled={placed.includes(step)} aria-label={current.steps[step].label} onClick={() => tap(step)}>
            <GlyphView glyph={current.steps[step]} />
            <small>{current.steps[step].label}</small>
          </button>
        ))}
      </div>
      <button type="button" className="cg-small-button" disabled={placed.length === 0} onClick={() => { undos.current += 1; setPlaced(placed.slice(0, -1)); }}>↩ Desfazer</button>
    </div>
  );
}

// ───────────────────────────── supermercado ─────────────────────────────

function ShelvesMechanic({ plan, record, done, paused }: MechanicProps & { plan: Extract<Plan, { mechanic: "shelves" }> }) {
  const [memorizing, setMemorizing] = useState(true);
  const [shelf, setShelf] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [couponTapped, setCouponTapped] = useState(false);
  const startedAt = useRef(now());
  const allPicked = useRef<string[]>([]);
  const { sparkle, node } = useSparkle();
  const current = plan.shelves[shelf];
  const listLabels = useMemo(() => new Set(plan.list.map((item) => item.label)), [plan.list]);

  const nextShelf = () => {
    if (!current) return;
    const rt = Math.round(now() - startedAt.current);
    if (current.coupon) {
      record({ block: shelf, rulePhase: 0, item: `cupom no corredor ${shelf + 1}`, expected: "tocar no cupom", response: couponTapped ? "tocou" : "", outcome: couponTapped ? "acerto" : "omissao", rtMs: null, selfCorrections: 0, perseveration: false });
    } else if (couponTapped) {
      record({ block: shelf, rulePhase: 0, item: `cupom sem aviso no corredor ${shelf + 1}`, expected: "não tocar", response: "tocou", outcome: "indevida", rtMs: null, selfCorrections: 0, perseveration: false });
    }
    picked.filter((label) => !listLabels.has(label)).forEach((label) => record({ block: shelf, rulePhase: 0, item: label, expected: "fora da lista", response: "pegou", outcome: "indevida", rtMs: rt, selfCorrections: 0, perseveration: false }));
    setCouponTapped(false);
    startedAt.current = now();
    if (shelf + 1 >= plan.shelves.length) {
      const all = new Set(allPicked.current.concat(picked));
      plan.list.forEach((item) => record({ block: plan.shelves.length, rulePhase: 0, item: item.label, expected: "comprar", response: all.has(item.label) ? "pegou" : "", outcome: all.has(item.label) ? "acerto" : "omissao", rtMs: null, selfCorrections: 0, perseveration: false }));
      done();
    } else {
      allPicked.current = allPicked.current.concat(picked);
      setPicked([]);
      setShelf(shelf + 1);
    }
  };

  if (memorizing) {
    return (
      <div className="cg-stage" data-testid="cg-shelves-list">
        <p className="cg-prompt">Sua lista de compras 📝</p>
        <div className="cg-list-card">
          {plan.list.map((item) => (
            <span key={item.label} className="cg-list-item"><GlyphView glyph={item} /> {item.label}</span>
          ))}
        </div>
        <ListenButton text={`Lista: ${plan.list.map((item) => item.label).join(", ")}. E não esqueça do cupom!`} label="Ouvir" />
        <button type="button" className="cg-big-button" onClick={() => { setMemorizing(false); startedAt.current = now(); }}>Já guardei! Ir às compras 🛒</button>
      </div>
    );
  }
  if (!current) return null;
  return (
    <div className="cg-stage" data-testid="cg-shelves">
      <p className="cg-prompt">Corredor {shelf + 1} de {plan.shelves.length}</p>
      {current.coupon ? <p className="cg-coupon" role="status">🎟️ CUPOM!</p> : null}
      <div className="cg-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {current.items.map((item) => (
          <button key={`${shelf}-${item.label}`} type="button" className="cg-cell" aria-pressed={picked.includes(item.label)} aria-label={item.label} onClick={() => { if (!paused) { sparkle(); setPicked(picked.includes(item.label) ? picked.filter((v) => v !== item.label) : [...picked, item.label]); } }}>
            <GlyphView glyph={item} />
          </button>
        ))}
      </div>
      <div className="cg-row">
        <button type="button" className="cg-small-button" aria-pressed={couponTapped} onClick={() => { if (!paused) { sparkle(); setCouponTapped(true); } }}>🎟️ Usar cupom</button>
        <button type="button" className="cg-big-button" onClick={nextShelf}>Próximo corredor ➜</button>
      </div>
      {node}
    </div>
  );
}

// ───────────────────────────── observação mediada ─────────────────────────────

function ObserveMechanic({ plan, onFinish }: { plan: Extract<Plan, { mechanic: "observe" }>; onFinish: (items: RunnerResult["observations"]) => void }) {
  const [marks, setMarks] = useState<Record<string, RunnerResult["observations"][number]["mark"]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const options: Array<[RunnerResult["observations"][number]["mark"], string]> = [["observado", "Observado"], ["parcial", "Parcial"], ["nao_observado", "Não observado hoje"], ["nao_avaliavel", "Não avaliável"]];
  const complete = plan.items.every((item) => marks[item]);
  return (
    <div className="cg-observe" data-testid="cg-observe">
      <p><strong>Material:</strong> {plan.materials}</p>
      <p className="cg-muted">{plan.guidance}</p>
      {plan.items.map((item, i) => (
        <fieldset key={item} className="cg-observe-item">
          <legend>{i + 1}. {item}</legend>
          <div className="cg-segment">
            {options.map(([value, label]) => (
              <label key={value} className={marks[item] === value ? "cg-segment-on" : ""}>
                <input type="radio" name={`obs-${i}`} value={value} checked={marks[item] === value} onChange={() => setMarks({ ...marks, [item]: value })} /> {label}
              </label>
            ))}
          </div>
          <input className="cg-input" aria-label={`Nota sobre: ${item}`} maxLength={400} placeholder="Nota descritiva (opcional)" value={notes[item] ?? ""} onChange={(event) => setNotes({ ...notes, [item]: event.target.value })} />
        </fieldset>
      ))}
      <button type="button" className="cg-big-button" disabled={!complete} onClick={() => onFinish(plan.items.map((item) => ({ item, mark: marks[item], note: (notes[item] ?? "").trim() })))}>Concluir observação</button>
    </div>
  );
}

// ───────────────────────────── executor ─────────────────────────────

export function ActivityRunner({ activity, accessibility, theme, onFinish, onCancel }: {
  activity: ActivityPlan;
  accessibility: CognitivaAccessibility;
  theme: string;
  onFinish: (result: RunnerResult) => void;
  onCancel: () => void;
}) {
  const plan = activity.plan;
  const [stage, setStage] = useState<"predict" | "intro" | "run">(plan.mechanic === "choice" && plan.prediction ? "predict" : "intro");
  const [prediction, setPrediction] = useState<RunnerResult["prediction"]>();
  const [paused, setPaused] = useState(false);
  const [pauses, setPauses] = useState(0);
  const [assist, setAssist] = useState<CognitivaAssistance>("nenhum");
  const [stopping, setStopping] = useState(false);
  const [reason, setReason] = useState<CognitivaStopReason>("recusa");
  const trials = useRef<CognitivaTrial[]>([]);
  const assistRef = useRef<CognitivaAssistance>("nenhum");
  const finished = useRef(false);
  const timeScale = accessibility.extendedTime ? 1.5 : 1;
  const keyboard = accessibility.responseMode === "teclado";

  useEffect(() => { assistRef.current = assist; }, [assist]);

  const record = useCallback((draft: TrialDraft) => {
    if (trials.current.length >= MAX_TRIALS) return;
    trials.current.push({ ...draft, index: trials.current.length, assistance: assistRef.current });
    if (assistRef.current !== "nenhum") {
      assistRef.current = "nenhum";
      setAssist("nenhum");
    }
  }, []);

  const finish = useCallback((stopReason: CognitivaStopReason, observations: RunnerResult["observations"] = []) => {
    if (finished.current) return;
    finished.current = true;
    onFinish({ trials: trials.current, observations, stopReason, pauses, prediction });
  }, [onFinish, pauses, prediction]);
  const done = useCallback(() => finish("concluida"), [finish]);

  const adultBar = (
    <div className="cg-adult-bar" role="toolbar" aria-label="Controles do profissional">
      <span className="cg-adult-title">Profissional</span>
      {stage === "run" && plan.mechanic !== "observe" ? (
        <>
          <label className="cg-adult-select">
            Auxílio no próximo ensaio
            <select aria-label="Auxílio no próximo ensaio" value={assist} onChange={(event) => setAssist(event.target.value as CognitivaAssistance)}>
              {(Object.keys(ASSIST_LABEL) as CognitivaAssistance[]).map((key) => <option key={key} value={key}>{ASSIST_LABEL[key]}</option>)}
            </select>
          </label>
          <button type="button" className="cg-small-button" aria-pressed={paused} onClick={() => { if (!paused) setPauses(pauses + 1); setPaused(!paused); }}>{paused ? "▶ Retomar" : "⏸ Pausar"}</button>
        </>
      ) : null}
      {stopping ? (
        <span className="cg-stop">
          <label className="cg-adult-select">
            Motivo
            <select aria-label="Motivo" value={reason} onChange={(event) => setReason(event.target.value as CognitivaStopReason)}>
              {cognitivaStopReasons.filter((value) => value !== "concluida").map((value) => <option key={value} value={value}>{STOP_REASON_LABEL[value]}</option>)}
            </select>
          </label>
          <button type="button" className="cg-small-button cg-danger" onClick={() => (stage === "run" ? finish(reason) : onCancel())}>Confirmar encerramento</button>
          <button type="button" className="cg-small-button" onClick={() => setStopping(false)}>Voltar</button>
        </span>
      ) : (
        <button type="button" className="cg-small-button" onClick={() => setStopping(true)}>⏹ Encerrar</button>
      )}
    </div>
  );

  let body: ReactNode;
  if (stage === "predict") {
    body = (
      <div className="cg-stage" data-testid="cg-predict">
        <p className="cg-prompt">Antes de começar: você acha que vai ser…</p>
        <div className="cg-options">
          {([["facil", "😄 Fácil"], ["medio", "🙂 Médio"], ["dificil", "😬 Difícil"]] as const).map(([value, label]) => (
            <button key={value} type="button" className="cg-option" onClick={() => { setPrediction(value); setStage("intro"); }}>{label}</button>
          ))}
        </div>
      </div>
    );
  } else if (stage === "intro") {
    body = (
      <div className="cg-stage cg-intro" data-testid="cg-intro">
        <h2 className="cg-title">{activity.title}</h2>
        <p className="cg-instruction">{activity.instruction}</p>
        {accessibility.audioInstructions ? <ListenButton text={activity.instruction} label="Ouvir a instrução" /> : null}
        <p className="cg-adult-note">{activity.adultNote}</p>
        <button type="button" className="cg-big-button cg-start" onClick={() => setStage("run")}>{plan.mechanic === "observe" ? "Abrir registro da observação" : "Vamos lá! 🚀"}</button>
      </div>
    );
  } else if (plan.mechanic === "observe") {
    body = <ObserveMechanic plan={plan} onFinish={(observations) => finish("concluida", observations)} />;
  } else {
    const props: MechanicProps = { record, done, paused, timeScale, keyboard };
    body = (
      <>
        {paused ? <p className="cg-paused" role="status">Pausado. Toque em Retomar quando a criança estiver pronta.</p> : null}
        <div className={paused ? "cg-hidden" : ""}>
          {plan.mechanic === "choice" ? <ChoiceMechanic plan={plan} {...props} /> : null}
          {plan.mechanic === "stream" ? <StreamMechanic plan={plan} {...props} /> : null}
          {plan.mechanic === "search" ? <SearchMechanic plan={plan} {...props} /> : null}
          {plan.mechanic === "switch" ? <SwitchMechanic plan={plan} {...props} /> : null}
          {plan.mechanic === "span" ? <SpanMechanic plan={plan} {...props} /> : null}
          {plan.mechanic === "recall" ? <RecallMechanic plan={plan} {...props} /> : null}
          {plan.mechanic === "sequence" ? <SequenceMechanic plan={plan} {...props} /> : null}
          {plan.mechanic === "shelves" ? <ShelvesMechanic plan={plan} {...props} /> : null}
        </div>
      </>
    );
  }

  return (
    <section className={`cg-runner cg-theme-${theme} ${accessibility.lowStimulation ? "cg-calm" : ""}`} aria-label={`Atividade ${activity.title}`}>
      {adultBar}
      {body}
    </section>
  );
}
