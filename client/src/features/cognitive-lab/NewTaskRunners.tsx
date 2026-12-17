/**
 * Telas das provas novas com interação própria no Cogteste: Corrida dos
 * nomes, Segura o tempo e Semáforo. Só existem dentro do prontuário
 * (`embedded`): nada é gravado no aparelho; o resultado descritivo vai ao
 * prontuário pelo bloco de salvamento da aba. Lógica em newRunnerTasks.ts.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResultsPanel } from "./ResultsPanel";
import { computeStats, mulberry32 } from "./stats";
import {
  estimateStop,
  makeRanGrid,
  makeStopBlock,
  makeTimeSequence,
  nextSsd,
  NEW_RUNNER_TASKS,
  RAN_PER_ROW,
  RAN_ROWS,
  RAN_SETS,
  ranSummary,
  STOP_SSD_START,
  stopSummary,
  TIME_PRACTICE_MS,
  timeSummary,
  type NewRunnerTaskMeta,
  type RanSet,
  type StopRecord,
  type StopTrialSpec,
  type TimeTrial,
} from "./newRunnerTasks";
import type { CognitiveSession, EmbeddedRunnerOptions, TrialRecord } from "./types";

const REVIEW_NOTE =
  "Prova nova do NeuroPed, de triagem e sem norma. Os textos aguardam a revisão clínica do Dr. Jadson. Nada fica salvo neste aparelho; o resultado pode ser salvo no prontuário ao final.";

function metaOf(id: NewRunnerTaskMeta["id"]): NewRunnerTaskMeta {
  return NEW_RUNNER_TASKS.find((task) => task.id === id)!;
}

function Shell({ meta, embedded, children }: { meta: NewRunnerTaskMeta; embedded: EmbeddedRunnerOptions; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <button type="button" onClick={embedded.onExit} className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {embedded.exitLabel ?? "Voltar às tarefas"}
      </button>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            {meta.name}
            <span className="ml-auto text-xs font-semibold text-muted-foreground">{meta.domain}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">{children}</CardContent>
      </Card>
    </div>
  );
}

function Intro({ meta, text, onStart, children }: { meta: NewRunnerTaskMeta; text: string; onStart: () => void; children?: ReactNode }) {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed">{text}</p>
      {children}
      <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
        {meta.ageLabel} · {meta.durationLabel}. {REVIEW_NOTE}
      </div>
      <Button onClick={onStart} className="w-full gap-2" size="lg">
        <Play className="h-4 w-4" /> Começar
      </Button>
    </div>
  );
}

function Results({ session, embedded, onRestart }: { session: CognitiveSession; embedded: EmbeddedRunnerOptions; onRestart: () => void }) {
  return (
    <div className="space-y-4">
      <ResultsPanel session={session} localPersistence={false} />
      {embedded.resultsFooter?.(session)}
      <Button variant="outline" onClick={onRestart} className="w-full gap-2">
        <RotateCcw className="h-4 w-4" /> Aplicar novamente
      </Button>
    </div>
  );
}

function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

// --------------------------------------------------------- Corrida dos nomes
export function RanRunner({ embedded, ageMonths }: { embedded: EmbeddedRunnerOptions; ageMonths: number }) {
  const meta = metaOf("corrida-nomes");
  const defaultSet = Number.isFinite(ageMonths) && ageMonths >= 84 ? "digitos" : "objetos";
  const [setId, setSetId] = useState<RanSet["id"]>(defaultSet);
  const [phase, setPhase] = useState<"intro" | "names" | "ready" | "running" | "results">("intro");
  const [seed, setSeed] = useState(newSeed);
  const [row, setRow] = useState(0);
  const [errors, setErrors] = useState(0);
  const [corrections, setCorrections] = useState(0);
  const [session, setSession] = useState<CognitiveSession | null>(null);
  const timing = useRef({ startedAtIso: "", rowStart: 0, rowMs: [] as number[] });
  const set = RAN_SETS.find((s) => s.id === setId)!;
  const grid = useMemo(() => makeRanGrid(set.items.length, seed), [set.items.length, seed]);

  function start() {
    timing.current = { startedAtIso: new Date().toISOString(), rowStart: performance.now(), rowMs: [] };
    setRow(0);
    setErrors(0);
    setCorrections(0);
    setPhase("running");
  }
  function endRow() {
    const now = performance.now();
    timing.current.rowMs.push(Math.round(now - timing.current.rowStart));
    timing.current.rowStart = now;
    if (row + 1 < RAN_ROWS) {
      setRow(row + 1);
      return;
    }
    const records: TrialRecord[] = timing.current.rowMs.map((ms, i) => ({
      index: i, block: 0, phase: "test", tags: ["linha"], expected: "linha", responded: "linha",
      rtMs: ms, correct: true, anticipated: false, onsetMs: 0,
    }));
    setSession({
      id: `corrida-nomes-${crypto.randomUUID()}`,
      taskId: meta.id,
      taskName: meta.name,
      startedAtIso: timing.current.startedAtIso,
      seed,
      kidMode: true,
      trials: records,
      stats: computeStats(records),
      validity: { valid: true, issues: [] },
      customSummary: ranSummary({ rowMs: timing.current.rowMs, errors, selfCorrections: corrections }, set),
      descriptiveOnly: true,
    });
    setPhase("results");
  }
  function restart() {
    setSeed(newSeed());
    setSession(null);
    setPhase("intro");
  }

  return (
    <Shell meta={meta} embedded={embedded}>
      {phase === "intro" && (
        <Intro
          meta={meta}
          text="A criança fala o nome de cada figura, linha por linha, da esquerda para a direita, o mais rápido que conseguir. O adulto toca em Fim da linha ao terminar cada linha e marca erros e autocorreções."
          onStart={() => setPhase("names")}
        >
          <div className="flex flex-wrap gap-2" role="group" aria-label="Conjunto de figuras">
            {RAN_SETS.map((option) => (
              <Button
                key={option.id}
                type="button"
                variant={option.id === setId ? "default" : "outline"}
                size="sm"
                aria-pressed={option.id === setId}
                onClick={() => setSetId(option.id)}
              >
                {option.label}
                {option.minMonths >= 84 ? " · a partir de 7 anos" : ""}
              </Button>
            ))}
          </div>
        </Intro>
      )}
      {phase === "names" && (
        <div className="space-y-4 text-center">
          <p className="text-sm font-semibold">Antes de começar, peça que a criança diga o nome de cada figura. Corrija se precisar.</p>
          <div className="flex justify-center gap-4 text-5xl">
            {set.items.map((item) => (
              <span key={item.name} className={`font-bold ${item.className ?? ""}`} role="img" aria-label={item.name}>{item.glyph}</span>
            ))}
          </div>
          <Button onClick={() => setPhase("ready")} className="w-full">Ela sabe os nomes</Button>
        </div>
      )}
      {phase === "ready" && (
        <div className="space-y-4 text-center">
          <p className="text-sm font-semibold">Diga: “Quando eu falar já, diga os nomes o mais rápido que puder, sem pular nenhum”.</p>
          <Button onClick={start} size="lg" className="w-full gap-2"><Play className="h-4 w-4" /> Já!</Button>
        </div>
      )}
      {phase === "running" && (
        <div className="space-y-4">
          <div className="grid gap-2" aria-label="Grade de nomes">
            {Array.from({ length: RAN_ROWS }, (_, r) => (
              <div
                key={r}
                className={`grid grid-cols-8 gap-1 rounded-xl p-1 text-center text-3xl sm:text-4xl ${r === row ? "bg-primary/10 ring-2 ring-primary" : "opacity-70"}`}
              >
                {grid.slice(r * RAN_PER_ROW, (r + 1) * RAN_PER_ROW).map((itemIndex, i) => {
                  const item = set.items[itemIndex];
                  return <span key={i} className={`font-bold ${item.className ?? ""}`} role="img" aria-label={item.name}>{item.glyph}</span>;
                })}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="outline" onClick={() => setErrors((n) => n + 1)}>Erro ({errors})</Button>
            <Button variant="outline" onClick={() => setCorrections((n) => n + 1)}>Autocorreção ({corrections})</Button>
            <Button onClick={endRow}>{row + 1 < RAN_ROWS ? `Fim da linha ${row + 1}` : "Fim"}</Button>
          </div>
        </div>
      )}
      {phase === "results" && session && <Results session={session} embedded={embedded} onRestart={restart} />}
    </Shell>
  );
}

// ---------------------------------------------------------- Segura o tempo
export function TimeRunner({ embedded }: { embedded: EmbeddedRunnerOptions }) {
  const meta = metaOf("segura-tempo");
  const [phase, setPhase] = useState<"intro" | "light" | "hold" | "feedback" | "results">("intro");
  const [practice, setPractice] = useState(true);
  const [index, setIndex] = useState(0);
  const [holding, setHolding] = useState(false);
  const [lastRatio, setLastRatio] = useState<number | null>(null);
  const [session, setSession] = useState<CognitiveSession | null>(null);
  const ref = useRef({ seed: newSeed(), sequence: [] as number[], trials: [] as TimeTrial[], holdStart: 0, holding: false, startedAtIso: "", timer: 0 });

  useEffect(() => () => window.clearTimeout(ref.current.timer), []);

  const target = practice ? TIME_PRACTICE_MS : ref.current.sequence[index];

  function showLight(isPractice: boolean, i: number) {
    const ms = isPractice ? TIME_PRACTICE_MS : ref.current.sequence[i];
    setPhase("light");
    ref.current.timer = window.setTimeout(() => setPhase("hold"), ms);
  }
  function begin() {
    ref.current.sequence = makeTimeSequence(ref.current.seed);
    ref.current.trials = [];
    ref.current.startedAtIso = new Date().toISOString();
    setPractice(true);
    setIndex(0);
    showLight(true, 0);
  }
  function release() {
    if (!ref.current.holding) return;
    ref.current.holding = false;
    setHolding(false);
    const reproducedMs = Math.round(performance.now() - ref.current.holdStart);
    if (practice) {
      setLastRatio(reproducedMs / TIME_PRACTICE_MS);
      setPhase("feedback");
      return;
    }
    ref.current.trials.push({ targetMs: target, reproducedMs });
    if (index + 1 < ref.current.sequence.length) {
      setIndex(index + 1);
      ref.current.timer = window.setTimeout(() => showLight(false, index + 1), 900);
      setPhase("feedback");
      setLastRatio(null);
      return;
    }
    const records: TrialRecord[] = ref.current.trials.map((t, i) => ({
      index: i, block: 0, phase: "test", tags: [`alvo-${t.targetMs / 1000}s`], expected: "segurar", responded: "segurar",
      rtMs: t.reproducedMs, correct: true, anticipated: false, onsetMs: 0,
    }));
    setSession({
      id: `segura-tempo-${crypto.randomUUID()}`,
      taskId: meta.id,
      taskName: meta.name,
      startedAtIso: ref.current.startedAtIso,
      seed: ref.current.seed,
      kidMode: true,
      trials: records,
      stats: computeStats(records),
      validity: { valid: ref.current.trials.length >= 6, issues: ref.current.trials.length >= 6 ? [] : ["Menos de 6 reproduções."] },
      customSummary: timeSummary(ref.current.trials),
      descriptiveOnly: true,
    });
    setPhase("results");
  }
  function restart() {
    window.clearTimeout(ref.current.timer);
    ref.current.seed = newSeed();
    setSession(null);
    setPhase("intro");
  }

  return (
    <Shell meta={meta} embedded={embedded}>
      {phase === "intro" && (
        <Intro
          meta={meta}
          text="Uma luz fica acesa por alguns segundos. Quando ela apagar, a criança segura o botão pelo mesmo tempo que a luz ficou acesa e solta. Peça para não contar em voz alta. Uma rodada de treino com dica, depois 8 sem dica."
          onStart={begin}
        />
      )}
      {(phase === "light" || phase === "hold" || phase === "feedback") && (
        <div className="space-y-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
            {practice ? "Treino" : `Rodada ${index + 1} de ${ref.current.sequence.length}`}
          </p>
          <div className="flex min-h-40 items-center justify-center rounded-2xl border border-border bg-muted/30">
            <span
              className={`h-28 w-28 rounded-full transition-colors ${phase === "light" ? "bg-yellow-300 shadow-[0_0_60px_rgba(250,204,21,0.8)]" : "bg-muted"}`}
              role="img"
              aria-label={phase === "light" ? "luz acesa" : "luz apagada"}
            />
          </div>
          {phase === "hold" && (
            <Button
              size="lg"
              className="min-h-20 w-full select-none text-lg font-bold"
              onPointerDown={() => { ref.current.holdStart = performance.now(); ref.current.holding = true; setHolding(true); }}
              onPointerUp={release}
              onPointerLeave={release}
              onPointerCancel={release}
            >
              {holding ? "Segurando… solte quando der o tempo" : "Segure aqui pelo mesmo tempo"}
            </Button>
          )}
          {phase === "feedback" && practice && lastRatio !== null && (
            <div className="space-y-3">
              <p className="text-sm font-semibold">
                {lastRatio < 0.85 ? "Foi um pouco mais curto que a luz." : lastRatio > 1.15 ? "Foi um pouco mais longo que a luz." : "Bem parecido com a luz!"}
              </p>
              <Button onClick={() => { setPractice(false); setIndex(0); showLight(false, 0); }} className="w-full">Agora valendo</Button>
            </div>
          )}
        </div>
      )}
      {phase === "results" && session && <Results session={session} embedded={embedded} onRestart={restart} />}
    </Shell>
  );
}

// ---------------------------------------------------------------- Semáforo
const STOP_BLOCKS = 3;
const STOP_TRIALS_PER_BLOCK = 48;
const STOP_PRACTICE = 12;
const STOP_GO_DEADLINE_MS = 1500;

export function StopSignalRunner({ embedded }: { embedded: EmbeddedRunnerOptions }) {
  const meta = metaOf("semaforo");
  const [phase, setPhase] = useState<"intro" | "practice" | "interblock" | "test" | "results">("intro");
  const [display, setDisplay] = useState<"fixation" | "go" | "stop" | "blank" | "feedback">("fixation");
  const [direction, setDirection] = useState<"esquerda" | "direita">("esquerda");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [block, setBlock] = useState(0);
  const [session, setSession] = useState<CognitiveSession | null>(null);
  const ref = useRef({
    seed: newSeed(),
    practice: [] as StopTrialSpec[],
    blocks: [] as StopTrialSpec[][],
    phase: "practice" as "practice" | "test",
    block: 0,
    index: 0,
    ssd: STOP_SSD_START,
    onset: 0,
    answered: false,
    live: false,
    records: [] as StopRecord[],
    trialRecords: [] as TrialRecord[],
    timers: [] as number[],
    startedAtIso: "",
  });

  useEffect(() => {
    const r = ref.current;
    return () => { for (const t of r.timers) window.clearTimeout(t); };
  }, []);

  function clearTimers() {
    for (const t of ref.current.timers) window.clearTimeout(t);
    ref.current.timers = [];
  }
  function after(ms: number, fn: () => void) {
    ref.current.timers.push(window.setTimeout(fn, ms));
  }
  function current(): StopTrialSpec {
    const r = ref.current;
    return r.phase === "practice" ? r.practice[r.index] : r.blocks[r.block][r.index];
  }
  function runTrial() {
    clearTimers();
    const r = ref.current;
    const spec = current();
    r.answered = false;
    r.live = false;
    setDirection(spec.direction);
    setFeedback(null);
    setDisplay("fixation");
    after(400, () => {
      setDisplay("go");
      r.onset = performance.now();
      r.live = true;
      if (spec.stop) after(r.ssd, () => { if (!r.answered) setDisplay("stop"); });
      after(STOP_GO_DEADLINE_MS, () => conclude(null));
    });
  }
  function conclude(response: "esquerda" | "direita" | null) {
    const r = ref.current;
    if (r.answered || !r.live) return;
    r.answered = true;
    r.live = false;
    clearTimers();
    const spec = current();
    const rt = response ? Math.round(performance.now() - r.onset) : null;
    const responded = response !== null;
    const record: StopRecord = {
      stop: spec.stop,
      ssdMs: spec.stop ? r.ssd : null,
      responded,
      correctDirection: response === spec.direction,
      rtMs: rt,
    };
    if (spec.stop) r.ssd = nextSsd(r.ssd, !responded);
    if (r.phase === "test") {
      r.records.push(record);
      r.trialRecords.push({
        index: r.trialRecords.length,
        block: r.block,
        phase: "test",
        tags: [spec.stop ? "parada" : "sem-sinal"],
        expected: spec.stop ? null : spec.direction,
        responded: response,
        rtMs: rt,
        correct: spec.stop ? !responded : response === spec.direction,
        anticipated: rt !== null && rt < 150,
        onsetMs: r.onset,
      });
    }
    if (r.phase === "practice") {
      setFeedback(spec.stop ? (responded ? "Era para parar no vermelho." : "Parou no vermelho!") : responded ? (response === spec.direction ? "Isso!" : "Lado errado.") : "Mais rápido!");
      setDisplay("feedback");
    } else {
      setDisplay("blank");
    }
    after(r.phase === "practice" ? 900 : 500 + Math.floor(Math.random() * 400), next);
  }
  function next() {
    const r = ref.current;
    const list = r.phase === "practice" ? r.practice : r.blocks[r.block];
    if (r.index + 1 < list.length) {
      r.index += 1;
      runTrial();
      return;
    }
    if (r.phase === "practice" || r.block + 1 < STOP_BLOCKS) {
      setBlock(r.phase === "practice" ? 0 : r.block + 1);
      setPhase("interblock");
      return;
    }
    const est = estimateStop(r.records, STOP_GO_DEADLINE_MS);
    const issues: string[] = [];
    if (est.goOmissionRate > 0.4) issues.push("Muitas omissões sem sinal de parada.");
    setSession({
      id: `semaforo-${crypto.randomUUID()}`,
      taskId: meta.id,
      taskName: meta.name,
      startedAtIso: r.startedAtIso,
      seed: r.seed,
      kidMode: true,
      trials: r.trialRecords,
      stats: computeStats(r.trialRecords),
      validity: { valid: issues.length === 0, issues },
      customSummary: stopSummary(est),
    });
    setPhase("results");
  }
  function begin() {
    const rng = mulberry32(ref.current.seed);
    const r = ref.current;
    r.practice = makeStopBlock(STOP_PRACTICE, rng);
    r.blocks = Array.from({ length: STOP_BLOCKS }, () => makeStopBlock(STOP_TRIALS_PER_BLOCK, rng));
    r.phase = "practice";
    r.index = 0;
    r.ssd = STOP_SSD_START;
    r.records = [];
    r.trialRecords = [];
    r.startedAtIso = new Date().toISOString();
    setPhase("practice");
    runTrial();
  }
  function startBlock() {
    const r = ref.current;
    if (r.phase === "practice") {
      r.phase = "test";
      r.block = 0;
    } else {
      r.block += 1;
    }
    r.index = 0;
    setBlock(r.block);
    setPhase("test");
    runTrial();
  }
  function restart() {
    clearTimers();
    ref.current.seed = newSeed();
    setSession(null);
    setPhase("intro");
  }

  return (
    <Shell meta={meta} embedded={embedded}>
      {phase === "intro" && (
        <Intro
          meta={meta}
          text="Uma seta verde aponta para um lado: toque nesse lado o mais rápido que puder. Às vezes, logo depois, o sinal fica vermelho: aí é para não tocar em nada. Não vale esperar o vermelho; responda rápido à seta."
          onStart={begin}
        />
      )}
      {(phase === "practice" || phase === "test") && (
        <div className="space-y-4">
          <p className="text-center text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
            {phase === "practice" ? "Treino com dicas" : `Bloco ${block + 1} de ${STOP_BLOCKS}`}
          </p>
          <div className="flex min-h-44 items-center justify-center rounded-2xl border border-border bg-muted/30">
            {display === "fixation" && <span className="text-4xl text-muted-foreground" aria-hidden="true">+</span>}
            {display === "go" && (
              <span className="flex h-32 w-32 items-center justify-center rounded-full bg-green-500 text-7xl text-white" role="img" aria-label={`seta para a ${direction}`}>
                {direction === "esquerda" ? "←" : "→"}
              </span>
            )}
            {display === "stop" && (
              <span className="flex h-32 w-32 items-center justify-center rounded-full bg-red-600 text-3xl font-black text-white" role="img" aria-label="sinal vermelho, pare">
                PARE
              </span>
            )}
            {display === "feedback" && feedback && <span className="text-2xl font-bold">{feedback}</span>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" variant="secondary" className="min-h-16 text-lg font-bold" onPointerDown={() => conclude("esquerda")}>← Esquerda</Button>
            <Button size="lg" variant="secondary" className="min-h-16 text-lg font-bold" onPointerDown={() => conclude("direita")}>Direita →</Button>
          </div>
        </div>
      )}
      {phase === "interblock" && (
        <div className="space-y-4 text-center">
          <p className="text-sm font-semibold">
            {ref.current.phase === "practice" ? "Treino concluído. Agora valendo, sem dicas." : "Pausa curta. Quando estiver pronto, continue."}
          </p>
          <Button onClick={startBlock} size="lg" className="w-full gap-2">
            <Play className="h-4 w-4" /> {ref.current.phase === "practice" ? "Começar" : `Bloco ${ref.current.block + 2} de ${STOP_BLOCKS}`}
          </Button>
        </div>
      )}
      {phase === "results" && session && <Results session={session} embedded={embedded} onRestart={restart} />}
    </Shell>
  );
}
