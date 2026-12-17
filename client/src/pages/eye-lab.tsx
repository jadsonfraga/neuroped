/**
 * Dr. Jadson Eye — Laboratório de rastreamento ocular (página).
 *
 * Fluxo completo e FUNCIONAL no navegador, na lógica de um eye tracker:
 * consentimento -> posicionamento -> CALIBRAÇÃO de verdade (9 pontos,
 * modelo afim ajustado por mínimos quadrados) -> VALIDAÇÃO em pontos fora
 * do ajuste -> tarefas com registro temporal sincronizado -> derivação
 * honesta do sinal (fixações I-DT, sacadas, permanência por área de
 * interesse, erro de perseguição, latência de sacada) -> relatório com
 * qualidade medida e veredito técnico (sem sinal, INCONCLUSIVO).
 *
 * Tudo roda no aparelho: nenhum quadro de vídeo é gravado ou enviado;
 * só amostras numéricas, em memória, exportáveis em JSON por quem opera.
 * Não é diagnóstico, não gera escore nem classificação: é observação
 * estruturada da atenção visual, com a qualidade do sinal declarada.
 *
 * Modo demonstração: uma fonte SINTÉTICA rotulada exercita o mesmo pipeline
 * sem câmera, para testar o fluxo. Nada dela é medida real.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  applyAffine,
  detectFixations,
  detectSaccades,
  dwellByAoi,
  fitAffine,
  firstEntryLatency,
  pointErrorsPx,
  pointMedian,
  pursuitError,
  pxToDeg,
  sessionVerdict,
  signalQuality,
  SIGNAL_LIMITS,
  type AffineModel,
  type CalibrationObservation,
  type GazeSample,
  type RawSample,
  type StageSize,
} from "@/features/eye-lab/engine";
import {
  SyntheticGazeSource,
  WebcamGazeSource,
  SYNTHETIC_TRUE_MODEL,
  type GazeSource,
} from "@/features/eye-lab/source";

// ---------------------------------------------------------------------------
// Constantes do protocolo
// ---------------------------------------------------------------------------

const CAL_POINTS = [
  { x: 0.12, y: 0.14 },
  { x: 0.5, y: 0.14 },
  { x: 0.88, y: 0.14 },
  { x: 0.12, y: 0.5 },
  { x: 0.5, y: 0.5 },
  { x: 0.88, y: 0.5 },
  { x: 0.12, y: 0.86 },
  { x: 0.5, y: 0.86 },
  { x: 0.88, y: 0.86 },
];
const VAL_POINTS = [
  { x: 0.3, y: 0.3 },
  { x: 0.7, y: 0.3 },
  { x: 0.3, y: 0.7 },
  { x: 0.7, y: 0.7 },
];
const CAL_POINT_MS = 1500;
const CAL_SETTLE_MS = 500;
const VAL_POINT_MS = 1200;
const VAL_SETTLE_MS = 400;

const SCREEN_WIDTHS: { label: string; cm: number }[] = [
  { label: "Tablet 10,9 pol", cm: 24.1 },
  { label: "Notebook 13,3 pol", cm: 29.4 },
  { label: "Notebook 14 pol", cm: 31.0 },
  { label: "Notebook 15,6 pol", cm: 34.5 },
  { label: "Monitor 21,5 pol", cm: 47.6 },
  { label: "Monitor 24 pol", cm: 53.1 },
  { label: "Monitor 27 pol", cm: 59.8 },
];

type Mode = "webcam" | "sintetico";
type Step =
  | "intro"
  | "posicionamento"
  | "calibracao"
  | "validacao"
  | "qualidade"
  | "tarefas"
  | "relatorio";

interface TrialResult {
  id: string;
  titulo: string;
  samples: GazeSample[];
  stage: StageSize;
  /** eventos do estímulo com o mesmo relógio das amostras */
  events: { t: number; kind: string; x?: number; y?: number }[];
  faceSide?: "esquerda" | "direita";
}

const fmt = (v: number | null | undefined, digits = 0): string =>
  v === null || v === undefined || Number.isNaN(v)
    ? "—"
    : v.toFixed(digits);

// ---------------------------------------------------------------------------
// Estímulos (desenho esquemático próprio, sem mídia externa)
// ---------------------------------------------------------------------------

function FaceStimulus() {
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-label="Rosto esquemático">
      <circle cx="100" cy="100" r="78" className="fill-amber-200 stroke-amber-700" strokeWidth="3" />
      <circle cx="70" cy="88" r="10" className="fill-slate-800" />
      <circle cx="130" cy="88" r="10" className="fill-slate-800" />
      <path d="M100 96 q6 14 -2 20" className="fill-none stroke-amber-700" strokeWidth="4" strokeLinecap="round" />
      <path d="M66 138 q34 24 68 0" className="fill-none stroke-amber-900" strokeWidth="5" strokeLinecap="round" />
      <path d="M52 62 q14 -12 30 -4 M118 58 q16 -8 30 4" className="fill-none stroke-yellow-900" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function GeometricStimulus() {
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-label="Padrão geométrico">
      <rect x="10" y="10" width="180" height="180" className="fill-slate-100" />
      {Array.from({ length: 6 }, (_, r) =>
        Array.from({ length: 6 }, (_, c) => (
          <rect
            key={`${r}-${c}`}
            x={16 + c * 30}
            y={16 + r * 30}
            width="24"
            height="24"
            className={(r + c) % 2 === 0 ? "fill-slate-700" : "fill-slate-400"}
          />
        )),
      )}
      <circle cx="100" cy="100" r="20" className="fill-red-700" />
    </svg>
  );
}

function pursuitTargetAt(tMs: number): { x: number; y: number } {
  return {
    x: 0.5 + 0.38 * Math.sin((tMs * 2 * Math.PI) / 6000),
    y: 0.5 + 0.3 * Math.sin((tMs * 2 * Math.PI) / 4300 + 1.3),
  };
}

// ---------------------------------------------------------------------------
// Visualizações do relatório
// ---------------------------------------------------------------------------

function TrajectorySvg({ trial }: { trial: TrialResult }) {
  const valid = trial.samples.filter((s) => s.valid && s.x !== null && s.y !== null);
  const step = Math.max(1, Math.floor(valid.length / 600));
  const pts = valid
    .filter((_, i) => i % step === 0)
    .map((s) => `${(((s.x as number) / trial.stage.widthPx) * 100).toFixed(1)},${(((s.y as number) / trial.stage.heightPx) * 62.5).toFixed(1)}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 62.5" className="w-full rounded border border-slate-200 bg-white" role="img" aria-label="Trajetória do olhar">
      <rect x="0" y="0" width="100" height="62.5" className="fill-slate-50" />
      {pts && <polyline points={pts} className="fill-none stroke-sky-700" strokeWidth="0.35" opacity="0.75" />}
      {valid.length > 0 && (
        <circle cx={(valid[0].x as number) / trial.stage.widthPx * 100} cy={(valid[0].y as number) / trial.stage.heightPx * 62.5} r="1.1" className="fill-emerald-700" />
      )}
    </svg>
  );
}

function HeatmapCanvas({ trial }: { trial: TrialResult }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const COLS = 36;
    const ROWS = 22;
    const grid = new Array(COLS * ROWS).fill(0) as number[];
    let max = 0;
    for (const s of trial.samples) {
      if (!s.valid || s.x === null || s.y === null) continue;
      const c = Math.min(COLS - 1, Math.max(0, Math.floor((s.x / trial.stage.widthPx) * COLS)));
      const r = Math.min(ROWS - 1, Math.max(0, Math.floor((s.y / trial.stage.heightPx) * ROWS)));
      grid[r * COLS + c] += 1;
      if (grid[r * COLS + c] > max) max = grid[r * COLS + c];
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (max === 0) return;
    const cw = canvas.width / COLS;
    const ch = canvas.height / ROWS;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const v = grid[r * COLS + c] / max;
        if (v <= 0) continue;
        // Escala verde -> vermelho conforme a densidade (notação HSL padrão).
        ctx.fillStyle = `hsl(${Math.round(120 * (1 - v))} 80% 45% / ${0.25 + 0.75 * v})`;
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
  }, [trial]);
  return <canvas ref={ref} width={720} height={440} className="w-full rounded border border-slate-200" aria-label="Mapa de calor do olhar" />;
}

// ---------------------------------------------------------------------------
// Página
// ---------------------------------------------------------------------------

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export default function EyeLabPage() {
  const [step, setStep] = useState<Step>("intro");
  const [mode, setMode] = useState<Mode>("webcam");
  const [consent, setConsent] = useState(false);
  const [screenCm, setScreenCm] = useState<number | null>(31.0);
  const [distanceCm, setDistanceCm] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [calibIndex, setCalibIndex] = useState(-1);
  const [calibObs, setCalibObs] = useState(0);
  const [fitMeanPx, setFitMeanPx] = useState<number | null>(null);
  const [validationMeanPx, setValidationMeanPx] = useState<number | null>(null);
  const [validationMaxPx, setValidationMaxPx] = useState<number | null>(null);
  const [trials, setTrials] = useState<TrialResult[]>([]);
  const [activeTrial, setActiveTrial] = useState<string | null>(null);
  const [pursuitPos, setPursuitPos] = useState<{ x: number; y: number } | null>(null);
  const [socialSide, setSocialSide] = useState<"esquerda" | "direita">("esquerda");
  const [saccadeView, setSaccadeView] = useState<{ kind: "centro" } | { kind: "alvo"; side: "esquerda" | "direita" } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reportIdx, setReportIdx] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const faceBadgeRef = useRef<HTMLSpanElement>(null);
  const sourceRef = useRef<GazeSource | null>(null);
  const syntheticRef = useRef<SyntheticGazeSource | null>(null);
  const rawBufferRef = useRef<RawSample[]>([]);
  const gazeBufferRef = useRef<GazeSample[]>([]);
  const eventsRef = useRef<TrialResult["events"]>([]);
  const recordingRef = useRef(false);
  const modelRef = useRef<AffineModel | null>(null);
  const stageSizeRef = useRef<StageSize>({ widthPx: 960, heightPx: 600 });
  /** cm por px válido apenas em tela cheia com largura de tela declarada. */
  const cmPerPxRef = useRef<number | null>(null);

  const measureStage = useCallback(() => {
    const el = stageRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 50 && r.height > 50) {
        stageSizeRef.current = { widthPx: r.width, heightPx: r.height };
      }
    }
    return stageSizeRef.current;
  }, []);

  const handleRaw = useCallback((s: RawSample) => {
    rawBufferRef.current.push(s);
    // Indicadores ao vivo por DOM direto (sem re-render a cada quadro).
    if (faceBadgeRef.current) {
      faceBadgeRef.current.textContent = s.face ? "Rosto detectado" : "Rosto não detectado";
      faceBadgeRef.current.className = `pb-1 text-sm font-semibold ${s.face ? "text-emerald-700" : "text-red-700"}`;
    }
    const model = modelRef.current;
    const stage = stageSizeRef.current;
    if (model && s.face && s.blink < 0.5) {
      const g = applyAffine(model, s.rawX, s.rawY);
      if (dotRef.current) {
        dotRef.current.style.display = "block";
        dotRef.current.style.left = `${g.x * 100}%`;
        dotRef.current.style.top = `${g.y * 100}%`;
      }
      if (recordingRef.current) {
        gazeBufferRef.current.push({
          t: s.t,
          x: g.x * stage.widthPx,
          y: g.y * stage.heightPx,
          valid: true,
        });
      }
    } else {
      if (dotRef.current) dotRef.current.style.display = "none";
      if (recordingRef.current) {
        gazeBufferRef.current.push({ t: s.t, x: null, y: null, valid: false });
      }
    }
  }, []);

  const stopSource = useCallback(() => {
    sourceRef.current?.stop();
    sourceRef.current = null;
    syntheticRef.current = null;
  }, []);

  useEffect(() => stopSource, [stopSource]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const startWebcam = async () => {
    setError(null);
    setBusy(true);
    try {
      if (!videoRef.current) throw new Error("Vídeo não montado.");
      const src = new WebcamGazeSource(videoRef.current);
      sourceRef.current = src;
      await src.start(handleRaw);
      setStep("posicionamento");
    } catch {
      setError(
        "Não foi possível iniciar a câmera ou o modelo de rosto. Verifique a permissão da câmera e a conexão (o modelo é baixado na primeira vez). Nada foi gravado.",
      );
      stopSource();
    } finally {
      setBusy(false);
    }
  };

  const startSynthetic = async () => {
    setError(null);
    const src = new SyntheticGazeSource(SYNTHETIC_TRUE_MODEL);
    sourceRef.current = src;
    syntheticRef.current = src;
    src.setTrueGaze(0.5, 0.5);
    await src.start(handleRaw);
    setStep("calibracao");
    // Dá tempo de o palco montar antes de medir e calibrar.
    await sleep(80);
    void runCalibration();
  };

  const runPointSequence = async (
    points: { x: number; y: number }[],
    pointMs: number,
    settleMs: number,
  ) => {
    const stage = measureStage();
    const results: { point: { x: number; y: number }; rawX: number; rawY: number; n: number }[] = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      setCalibIndex(i);
      syntheticRef.current?.setTrueGaze(p.x, p.y);
      rawBufferRef.current = [];
      const start = performance.now();
      await sleep(pointMs);
      const med = pointMedian(rawBufferRef.current, start + settleMs, start + pointMs);
      if (med) results.push({ point: p, rawX: med.rawX, rawY: med.rawY, n: med.n });
      void stage;
    }
    setCalibIndex(-1);
    return results;
  };

  const runCalibration = async () => {
    setBusy(true);
    setError(null);
    modelRef.current = null;
    setValidationMeanPx(null);
    setValidationMaxPx(null);
    const stage = measureStage();
    const seq = await runPointSequence(CAL_POINTS, CAL_POINT_MS, CAL_SETTLE_MS);
    const usable = seq.filter((r) => r.n >= 5);
    setCalibObs(usable.length);
    const obs: CalibrationObservation[] = usable.map((r) => ({
      rawX: r.rawX,
      rawY: r.rawY,
      x: r.point.x,
      y: r.point.y,
    }));
    const model = fitAffine(obs);
    cmPerPxRef.current =
      isFullscreen && screenCm ? screenCm / stage.widthPx : null;
    if (!model) {
      setFitMeanPx(null);
      setStep("qualidade");
      setBusy(false);
      return;
    }
    modelRef.current = model;
    const resid = pointErrorsPx(
      obs.map((o) => {
        const pred = applyAffine(model, o.rawX, o.rawY);
        return {
          predicted: { x: pred.x * stage.widthPx, y: pred.y * stage.heightPx },
          target: { x: o.x * stage.widthPx, y: o.y * stage.heightPx },
        };
      }),
    );
    setFitMeanPx(resid?.meanPx ?? null);
    // Validação em pontos FORA do ajuste — é ela que vale como qualidade.
    setStep("validacao");
    const vseq = await runPointSequence(VAL_POINTS, VAL_POINT_MS, VAL_SETTLE_MS);
    const vpoints = vseq
      .filter((r) => r.n >= 4)
      .map((r) => {
        const pred = applyAffine(model, r.rawX, r.rawY);
        return {
          predicted: { x: pred.x * stage.widthPx, y: pred.y * stage.heightPx },
          target: { x: r.point.x * stage.widthPx, y: r.point.y * stage.heightPx },
        };
      });
    const verr = pointErrorsPx(vpoints);
    setValidationMeanPx(verr?.meanPx ?? null);
    setValidationMaxPx(verr?.maxPx ?? null);
    setStep("qualidade");
    setBusy(false);
  };

  // ------------------------------------------------------------- tarefas

  const beginRecording = () => {
    const stage = measureStage();
    gazeBufferRef.current = [];
    eventsRef.current = [];
    recordingRef.current = true;
    return stage;
  };

  const endRecording = (partial: Omit<TrialResult, "samples" | "stage" | "events">, stage: StageSize) => {
    recordingRef.current = false;
    const result: TrialResult = {
      ...partial,
      samples: [...gazeBufferRef.current],
      stage,
      events: [...eventsRef.current],
    };
    setTrials((prev) => [...prev.filter((t) => t.id !== result.id), result]);
  };

  const runPursuit = async () => {
    const stage = beginRecording();
    setActiveTrial("perseguicao");
    eventsRef.current.push({ t: performance.now(), kind: "inicio-perseguicao" });
    const DURATION = 12000;
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const t = performance.now() - start;
        if (t >= DURATION) {
          resolve();
          return;
        }
        const pos = pursuitTargetAt(t);
        setPursuitPos(pos);
        if (syntheticRef.current) {
          const lag = pursuitTargetAt(Math.max(0, t - 130));
          syntheticRef.current.setTrueGaze(
            lag.x + 0.015 * Math.sin(t / 300),
            lag.y + 0.012 * Math.cos(t / 340),
          );
        }
        requestAnimationFrame(tick);
      };
      tick();
    });
    setPursuitPos(null);
    endRecording({ id: "perseguicao", titulo: "Perseguição suave (alvo em movimento)" }, stage);
    setActiveTrial(null);
  };

  const runSocial = async () => {
    const stage = beginRecording();
    setActiveTrial("social");
    const DURATION = 6000;
    for (const side of ["esquerda", "direita"] as const) {
      setSocialSide(side);
      eventsRef.current.push({ t: performance.now(), kind: `social-rosto-${side}` });
      const start = performance.now();
      let nextSwitch = 0;
      await new Promise<void>((resolve) => {
        const tick = () => {
          const t = performance.now() - start;
          if (t >= DURATION) {
            resolve();
            return;
          }
          if (syntheticRef.current && t >= nextSwitch) {
            nextSwitch = t + 700 + Math.random() * 600;
            const toFace = Math.random() < 0.65;
            const faceX = side === "esquerda" ? 0.25 : 0.75;
            const cx = toFace ? faceX : 1 - faceX;
            syntheticRef.current.setTrueGaze(
              cx + (Math.random() * 0.16 - 0.08),
              0.5 + (Math.random() * 0.3 - 0.15),
            );
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
      // Cada apresentação vira um trial próprio para o relatório.
      const parcial: TrialResult = {
        id: `social-${side}`,
        titulo: `Preferência visual — rosto à ${side} × geométrico`,
        samples: [...gazeBufferRef.current],
        stage,
        events: [...eventsRef.current],
        faceSide: side,
      };
      setTrials((prev) => [...prev.filter((t) => t.id !== parcial.id), parcial]);
      gazeBufferRef.current = [];
      eventsRef.current = [];
    }
    recordingRef.current = false;
    setActiveTrial(null);
  };

  const runSaccades = async () => {
    const stage = beginRecording();
    setActiveTrial("sacadas");
    const sides: ("esquerda" | "direita")[] = [
      "direita", "esquerda", "esquerda", "direita", "esquerda",
      "direita", "direita", "esquerda", "direita", "esquerda",
    ];
    for (const side of sides) {
      setSaccadeView({ kind: "centro" });
      syntheticRef.current?.setTrueGaze(0.5, 0.5);
      await sleep(900);
      const onset = performance.now();
      eventsRef.current.push({ t: onset, kind: "alvo", x: side === "esquerda" ? 0.14 : 0.86, y: 0.5 });
      setSaccadeView({ kind: "alvo", side });
      if (syntheticRef.current) {
        const target = { x: side === "esquerda" ? 0.14 : 0.86, y: 0.5 };
        setTimeout(() => syntheticRef.current?.setTrueGaze(target.x, target.y), 230);
      }
      await sleep(1100);
    }
    setSaccadeView(null);
    endRecording({ id: "sacadas", titulo: "Sacadas orientadas (alvo periférico)" }, stage);
    setActiveTrial(null);
  };

  const resetSession = () => {
    stopSource();
    modelRef.current = null;
    rawBufferRef.current = [];
    gazeBufferRef.current = [];
    setTrials([]);
    setValidationMeanPx(null);
    setValidationMaxPx(null);
    setFitMeanPx(null);
    setStep("intro");
  };

function TrialAnalysis({
  trial,
  cmPerPx,
  distanceCm,
}: {
  trial: TrialResult;
  cmPerPx: number | null;
  distanceCm: number;
}) {
  const q = signalQuality(trial.samples);
  const deg = (px: number | null) =>
    px === null ? null : pxToDeg(px, cmPerPx, distanceCm);
  const legivel = q.validPct !== null && q.validPct >= SIGNAL_LIMITS.minValidPct;
  const fixations = legivel
    ? detectFixations(trial.samples, {
        dispersionPx: Math.round(trial.stage.widthPx * 0.045),
        minDurationMs: 120,
      })
    : [];
  const saccades = legivel ? detectSaccades(trial.samples, fixations) : [];
  const meanFixDur =
    fixations.length > 0
      ? fixations.reduce((a, f) => a + f.durationMs, 0) / fixations.length
      : null;
  const meanAmp =
    saccades.length > 0
      ? saccades.reduce((a, s) => a + s.amplitudePx, 0) / saccades.length
      : null;

  let specific: ReactNode = null;
  if (legivel && trial.id === "perseguicao") {
    const startEv = trial.events.find((e) => e.kind === "inicio-perseguicao");
    if (startEv) {
      const res = pursuitError(
        trial.samples,
        (t) => {
          const n = pursuitTargetAt(t - startEv.t);
          return { x: n.x * trial.stage.widthPx, y: n.y * trial.stage.heightPx };
        },
        80,
      );
      if (res) {
        specific = (
          <p>
            Erro olhar–alvo: médio {fmt(res.meanPx)} px ({fmt(deg(res.meanPx), 2)}°), mediano{" "}
            {fmt(res.medianPx)} px · amostras dentro de 80 px do alvo: {fmt(res.pctWithin, 0)}%
          </p>
        );
      }
    }
  }
  if (legivel && trial.id.startsWith("social-") && trial.faceSide) {
    const dwell = dwellByAoi(
      trial.samples,
      [
        { id: "esquerda", label: "Metade esquerda", x: 0, y: 0, w: 0.5, h: 1 },
        { id: "direita", label: "Metade direita", x: 0.5, y: 0, w: 0.5, h: 1 },
      ],
      trial.stage,
    );
    const faceDwell = dwell.find((d) => d.id === trial.faceSide);
    const geoDwell = dwell.find((d) => d.id !== trial.faceSide);
    specific = (
      <p>
        Permanência do olhar (sobre o tempo válido): rosto {fmt(faceDwell?.pctOfValid, 0)}% (
        {fmt(faceDwell?.dwellMs)} ms) · geométrico {fmt(geoDwell?.pctOfValid, 0)}% (
        {fmt(geoDwell?.dwellMs)} ms)
      </p>
    );
  }
  if (legivel && trial.id === "sacadas") {
    const latencies = trial.events
      .filter((e) => e.kind === "alvo" && e.x !== undefined)
      .map((e) => {
        const rect = {
          x: (e.x as number) * trial.stage.widthPx - trial.stage.widthPx * 0.09,
          y: 0.5 * trial.stage.heightPx - trial.stage.heightPx * 0.13,
          w: trial.stage.widthPx * 0.18,
          h: trial.stage.heightPx * 0.26,
        };
        return firstEntryLatency(trial.samples, e.t, rect, 60);
      });
    const measured = latencies.filter((l): l is number => l !== null);
    const med = measured.length
      ? [...measured].sort((a, b) => a - b)[Math.floor(measured.length / 2)]
      : null;
    specific = (
      <p>
        Latência até o alvo: mediana {fmt(med)} ms · alvos alcançados {measured.length}/
        {latencies.length} (os demais não tiveram entrada sustentada do olhar — ausência
        declarada, não estimada)
      </p>
    );
  }

  return (
    <div className="space-y-1 text-sm text-slate-700">
      <p>
        Amostras válidas: {fmt(q.validPct, 0)}% ({q.validSamples}/{q.totalSamples}) · taxa{" "}
        {fmt(q.effectiveFps, 0)} quadros/s · maior perda contínua: {fmt(q.longestGapMs)} ms
      </p>
      {!legivel && (
        <p className="font-semibold text-red-700">
          Trial INCONCLUSIVO: sinal abaixo do limiar técnico ({SIGNAL_LIMITS.minValidPct}% de
          amostras válidas). Nenhuma métrica derivada é exibida.
        </p>
      )}
      {legivel && (
        <>
          <p>
            Fixações (I-DT): {fixations.length} · duração média {fmt(meanFixDur)} ms · Sacadas:{" "}
            {saccades.length} · amplitude média {fmt(meanAmp)} px ({fmt(deg(meanAmp), 2)}°)
          </p>
          {specific}
        </>
      )}
    </div>
  );
}

  // ------------------------------------------------------------- relatório
  const allSamples = trials.flatMap((t) => t.samples);
  const overallQuality = signalQuality(allSamples);
  const verdict = sessionVerdict({ validationMeanPx, quality: overallQuality });
  const calibPoint =
    calibIndex >= 0
      ? step === "calibracao"
        ? CAL_POINTS[calibIndex]
        : VAL_POINTS[calibIndex]
      : null;
  const degOf = (px: number | null) =>
    px === null ? null : pxToDeg(px, cmPerPxRef.current, distanceCm);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stageRef.current?.requestFullscreen();
    } catch {
      /* tela cheia é recomendação, não requisito */
    }
  };

  const exportJson = () => {
    const payload = {
      ferramenta: "Dr. Jadson Eye — Laboratório de rastreamento ocular (NeuroPed)",
      geradoEm: new Date().toISOString(),
      fonte: mode === "sintetico" ? "SINTÉTICO — demonstração, sem medida real" : "webcam",
      calibracao: {
        pontosUsados: calibObs,
        erroMedioAjustePx: fitMeanPx,
        erroMedioValidacaoPx: validationMeanPx,
        erroMaxValidacaoPx: validationMaxPx,
        cmPorPx: cmPerPxRef.current,
        distanciaCm: distanceCm,
      },
      vereditoTecnico: verdict,
      trials: trials.map((t) => ({
        id: t.id,
        titulo: t.titulo,
        stage: t.stage,
        qualidade: signalQuality(t.samples),
        amostras: t.samples,
        eventos: t.events,
      })),
      aviso:
        "Observação estruturada da atenção visual. Sem diagnóstico, escore ou classificação. Amostras numéricas locais; nenhum vídeo foi gravado.",
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "drjadson-eye-laboratorio.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const showStage =
    step === "posicionamento" ||
    step === "calibracao" ||
    step === "validacao" ||
    step === "tarefas";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Dr. Jadson Eye — Laboratório de rastreamento ocular
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">
            Calibração real por webcam, tarefas de atenção visual e derivação honesta do
            sinal — tudo no navegador, sem gravar vídeo e sem enviar nada. Sem sinal
            confiável, o resultado é <strong>INCONCLUSIVO</strong>: nenhuma métrica é
            inventada. Isto é observação estruturada, não diagnóstico.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {mode === "sintetico" && step !== "intro" && (
            <span className="rounded bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">
              FONTE SINTÉTICA — demonstração do fluxo, sem medida real
            </span>
          )}
          <button
            type="button"
            onClick={resetSession}
            className="rounded border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            Encerrar e apagar a sessão
          </button>
        </div>
      </header>

      {error && (
        <div className="mb-4 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {step === "intro" && (
        <section className="space-y-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded border border-slate-200 bg-white p-4">
              <h2 className="font-semibold text-slate-900">1 · Calibração de verdade</h2>
              <p className="mt-1 text-sm text-slate-600">
                Nove pontos na tela; o sistema ajusta um modelo matemático do seu olhar e
                depois confere o erro em pontos que não entraram no ajuste (validação).
              </p>
            </div>
            <div className="rounded border border-slate-200 bg-white p-4">
              <h2 className="font-semibold text-slate-900">2 · Tarefas com registro</h2>
              <p className="mt-1 text-sm text-slate-600">
                Perseguição suave, preferência visual (rosto × geométrico) e sacadas
                orientadas, com estímulos e amostras no mesmo relógio.
              </p>
            </div>
            <div className="rounded border border-slate-200 bg-white p-4">
              <h2 className="font-semibold text-slate-900">3 · Qualidade declarada</h2>
              <p className="mt-1 text-sm text-slate-600">
                Erro de calibração em px (e graus estimados em tela cheia), % de amostras
                válidas e perdas de sinal aparecem no relatório — abaixo do limiar, o
                resultado é inconclusivo.
              </p>
            </div>
          </div>

          <div className="rounded border border-slate-200 bg-white p-4">
            <h2 className="font-semibold text-slate-900">Fonte do sinal</h2>
            <div className="mt-2 flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="fonte"
                  checked={mode === "webcam"}
                  onChange={() => setMode("webcam")}
                />
                Webcam deste aparelho (medida real)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="fonte"
                  checked={mode === "sintetico"}
                  onChange={() => setMode("sintetico")}
                />
                Demonstração com sinal sintético (sem câmera, sem medida real)
              </label>
            </div>

            {mode === "webcam" && (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="text-sm text-slate-700">
                  Largura útil da tela (para estimar graus em tela cheia)
                  <select
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-2"
                    value={screenCm ?? ""}
                    onChange={(e) =>
                      setScreenCm(e.target.value ? Number(e.target.value) : null)
                    }
                  >
                    <option value="">Não sei — mostrar só pixels</option>
                    {SCREEN_WIDTHS.map((s) => (
                      <option key={s.label} value={s.cm}>
                        {s.label} (~{String(s.cm).replace(".", ",")} cm)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm text-slate-700">
                  Distância aproximada dos olhos à tela (cm)
                  <input
                    type="number"
                    min={30}
                    max={120}
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-2"
                    value={distanceCm}
                    onChange={(e) => setDistanceCm(Number(e.target.value) || 60)}
                  />
                </label>
              </div>
            )}

            {mode === "webcam" && (
              <label className="mt-4 flex items-start gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  Autorizo o uso da câmera <strong>nesta sessão</strong>. O processamento é
                  local: nenhum vídeo é gravado, enviado ou guardado — só amostras
                  numéricas do olhar, em memória, apagadas ao encerrar. A precisão de
                  webcam é limitada (bem menor que a de um eye tracker dedicado) e será
                  declarada no relatório.
                </span>
              </label>
            )}

            <div className="mt-4 flex flex-wrap gap-3">
              {mode === "webcam" ? (
                <button
                  type="button"
                  disabled={!consent || busy}
                  onClick={startWebcam}
                  className="rounded bg-sky-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  {busy ? "Iniciando câmera e modelo…" : "Iniciar com webcam"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startSynthetic}
                  className="rounded bg-amber-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  Iniciar demonstração sintética
                </button>
              )}
            </div>
          </div>

        </section>
      )}

      {mode === "webcam" && (
        <div className="mb-4 flex items-end gap-3">
          <div className="w-44">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Câmera (nada é gravado)
            </p>
            <video
              ref={videoRef}
              playsInline
              muted
              className="aspect-video w-full -scale-x-100 rounded border border-slate-300 bg-black object-cover"
            />
          </div>
          <span ref={faceBadgeRef} className="pb-1 text-sm font-semibold text-slate-500">
            Aguardando rosto…
          </span>
        </div>
      )}

      {showStage && (
        <section>
          <div className="mb-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
            {step === "posicionamento" && (
              <span>
                Sente-se a cerca de {distanceCm} cm da tela, rosto centralizado e bem
                iluminado, cabeça parada. Depois, calibre sem tirar os olhos dos pontos.
              </span>
            )}
            {step === "calibracao" && (
              <span>
                Calibração: olhe fixamente para cada ponto até ele sumir (
                {Math.max(calibIndex + 1, 1)}/{CAL_POINTS.length}).
              </span>
            )}
            {step === "validacao" && <span>Validação: confira os últimos pontos…</span>}
            {step === "tarefas" && <span>Acompanhe os estímulos só com os olhos.</span>}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
            >
              {isFullscreen ? "Sair da tela cheia" : "Tela cheia (recomendado)"}
            </button>
            {step === "posicionamento" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep("calibracao");
                  void runCalibration();
                }}
                className="rounded bg-sky-700 px-4 py-1.5 font-semibold text-white disabled:opacity-40"
              >
                Estou posicionado — começar a calibração
              </button>
            )}
            {step === "posicionamento" && mode === "sintetico" && (
              <span className="text-amber-700">
                Na demonstração sintética não há posicionamento: a calibração começa
                direto.
              </span>
            )}
          </div>

          <div
            ref={stageRef}
            className="relative aspect-[16/10] w-full select-none overflow-hidden rounded-lg bg-slate-900"
          >
            {/* ponto de calibração/validação */}
            {calibPoint && (
              <div
                className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-red-500 shadow"
                style={{ left: `${calibPoint.x * 100}%`, top: `${calibPoint.y * 100}%` }}
              />
            )}
            {/* perseguição */}
            {pursuitPos && (
              <div
                className="absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 shadow"
                style={{ left: `${pursuitPos.x * 100}%`, top: `${pursuitPos.y * 100}%` }}
              />
            )}
            {/* social × geométrico */}
            {activeTrial === "social" && (
              <div className="absolute inset-0 grid grid-cols-2 bg-white">
                <div className="flex items-center justify-center p-8">
                  {socialSide === "esquerda" ? <FaceStimulus /> : <GeometricStimulus />}
                </div>
                <div className="flex items-center justify-center p-8">
                  {socialSide === "esquerda" ? <GeometricStimulus /> : <FaceStimulus />}
                </div>
              </div>
            )}
            {/* sacadas */}
            {activeTrial === "sacadas" && saccadeView?.kind === "centro" && (
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-4xl text-white">
                +
              </div>
            )}
            {activeTrial === "sacadas" && saccadeView?.kind === "alvo" && (
              <div
                className="absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400 shadow"
                style={{
                  left: saccadeView.side === "esquerda" ? "14%" : "86%",
                  top: "50%",
                }}
              />
            )}
            {/* ponto do olhar (ao vivo, depois da calibração) */}
            <div
              ref={dotRef}
              className="pointer-events-none absolute z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-500 opacity-90 shadow"
              style={{ display: "none" }}
            />
            {step === "tarefas" && !activeTrial && (
              <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-slate-300">
                Escolha uma tarefa abaixo. O ponto azul é o seu olhar estimado, ao vivo.
              </div>
            )}
          </div>
        </section>
      )}

      {step === "qualidade" && (
        <section className="space-y-4 rounded border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">Qualidade da calibração</h2>
          {modelRef.current === null ? (
            <p className="text-sm font-semibold text-red-700">
              INCONCLUSIVO: a calibração não produziu modelo (pontos utilizáveis: {calibObs}).
              Sem modelo não há medida — refaça com o rosto bem enquadrado e iluminado.
            </p>
          ) : (
            <div className="space-y-1 text-sm text-slate-700">
              <p>Pontos de calibração aproveitados: {calibObs} de {CAL_POINTS.length}.</p>
              <p>Erro médio no ajuste (pontos da calibração): {fmt(fitMeanPx)} px.</p>
              <p>
                <strong>Erro médio na validação</strong> (pontos fora do ajuste):{" "}
                {fmt(validationMeanPx)} px
                {degOf(validationMeanPx) !== null &&
                  ` · ≈ ${fmt(degOf(validationMeanPx), 2)}° estimados (tela cheia, ${distanceCm} cm)`}
                {" · "}erro máximo {fmt(validationMaxPx)} px.
              </p>
              <p className="text-slate-500">
                Referência técnica desta ferramenta: até {SIGNAL_LIMITS.calibGoodPx} px =
                boa; até {SIGNAL_LIMITS.calibAcceptablePx} px = aceitável; acima de{" "}
                {SIGNAL_LIMITS.calibFailPx} px a sessão é declarada inconclusiva. São
                limiares de qualidade de sinal, não cortes clínicos.
              </p>
              {validationMeanPx !== null && validationMeanPx > SIGNAL_LIMITS.calibFailPx && (
                <p className="font-semibold text-red-700">
                  Acima do limiar: as tarefas podem ser executadas, mas o relatório será
                  INCONCLUSIVO. Recomenda-se recalibrar.
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setStep("calibracao");
                void runCalibration();
              }}
              className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              {busy ? "Calibrando…" : "Recalibrar"}
            </button>
            <button
              type="button"
              disabled={modelRef.current === null}
              onClick={() => setStep("tarefas")}
              className="rounded bg-sky-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Continuar para as tarefas
            </button>
          </div>
        </section>
      )}

      {step === "tarefas" && (
        <section className="mt-4 rounded border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">Tarefas</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={activeTrial !== null}
              onClick={() => void runPursuit()}
              className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Perseguição suave (12 s)
            </button>
            <button
              type="button"
              disabled={activeTrial !== null}
              onClick={() => void runSocial()}
              className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Rosto × geométrico (2 × 6 s)
            </button>
            <button
              type="button"
              disabled={activeTrial !== null}
              onClick={() => void runSaccades()}
              className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Sacadas orientadas (10 alvos)
            </button>
            <button
              type="button"
              disabled={activeTrial !== null || trials.length === 0}
              onClick={() => setStep("relatorio")}
              className="rounded bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Ver relatório
            </button>
          </div>
          {trials.length > 0 && (
            <p className="mt-3 text-sm text-slate-600">
              Concluídas: {trials.map((t) => t.titulo).join(" · ")}
            </p>
          )}
        </section>
      )}

      {step === "relatorio" && (
        <section className="space-y-5">
          <div
            className={`rounded border p-5 ${
              verdict.status === "legivel"
                ? "border-emerald-200 bg-emerald-50"
                : "border-red-200 bg-red-50"
            }`}
          >
            <h2 className="text-lg font-bold text-slate-900">
              {verdict.status === "legivel"
                ? "Sessão legível para leitura descritiva"
                : "Sessão INCONCLUSIVA"}
            </h2>
            <ul className="mt-1 list-inside list-disc text-sm text-slate-700">
              {verdict.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-slate-600">
              Calibração: erro de validação {fmt(validationMeanPx)} px
              {degOf(validationMeanPx) !== null &&
                ` (≈ ${fmt(degOf(validationMeanPx), 2)}° estimados)`}
              {" · "}amostras válidas no conjunto: {fmt(overallQuality.validPct, 0)}%.
              {mode === "sintetico" &&
                " Fonte SINTÉTICA: demonstração do fluxo — nenhuma medida real foi feita."}
            </p>
          </div>

          {trials.map((t) => (
            <article key={t.id} className="rounded border border-slate-200 bg-white p-5">
              <h3 className="font-semibold text-slate-900">{t.titulo}</h3>
              <div className="mt-2">
                <TrialAnalysis
                  trial={t}
                  cmPerPx={cmPerPxRef.current}
                  distanceCm={distanceCm}
                />
              </div>
            </article>
          ))}

          {trials.length > 0 && (
            <div className="rounded border border-slate-200 bg-white p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-slate-900">Trajetória e mapa de calor</h3>
                <select
                  className="rounded border border-slate-300 px-2 py-1.5 text-sm"
                  value={Math.min(reportIdx, trials.length - 1)}
                  onChange={(e) => setReportIdx(Number(e.target.value))}
                >
                  {trials.map((t, i) => (
                    <option key={t.id} value={i}>
                      {t.titulo}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <TrajectorySvg trial={trials[Math.min(reportIdx, trials.length - 1)]} />
                <HeatmapCanvas trial={trials[Math.min(reportIdx, trials.length - 1)]} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Trajetória: caminho do olhar estimado sobre a área do estímulo (início em
                verde). Mapa de calor: densidade de amostras válidas por região. Ambos são
                derivações diretas das amostras coletadas — sem amostras, nada é desenhado.
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={exportJson}
              className="rounded bg-sky-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Exportar a sessão (JSON)
            </button>
            <button
              type="button"
              onClick={() => setStep("tarefas")}
              className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Voltar às tarefas
            </button>
            <button
              type="button"
              onClick={resetSession}
              className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Nova sessão (apaga esta)
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Limites honestos: webcam estima o olhar por marcos faciais — a precisão é de
            dezenas de pixels, não comparável a eye tracker dedicado; piscadas e perda de
            rosto viram lacunas declaradas. Velocidade de pico de sacada é limitada pela
            taxa de quadros da câmera. Nenhum dado sai do aparelho; ao encerrar, tudo é
            apagado da memória.
          </p>
        </section>
      )}
    </main>
  );
}
