/**
 * Dr. Jadson Eye — Laboratório de rastreamento ocular (motor puro).
 *
 * Este arquivo NÃO conhece câmera, DOM nem React: só matemática sobre
 * amostras. Tudo aqui é testável com dados sintéticos de gabarito conhecido
 * (tests/unit/eye-lab-engine.test.ts).
 *
 * Travas do módulo (decisão do autor):
 * - nenhuma métrica é inventada: sem sinal válido, o resultado é
 *   "inconclusivo" e os campos derivados ficam nulos;
 * - qualidade técnica é medida e exibida (erro de calibração, % de amostras
 *   válidas, perda de rastreamento), nunca presumida;
 * - nenhum escore diagnóstico, cutoff clínico ou classificação automática:
 *   os limiares abaixo são TÉCNICOS (qualidade de sinal), declarados na tela.
 */

// ---------------------------------------------------------------------------
// Tipos básicos
// ---------------------------------------------------------------------------

/** Amostra bruta da fonte (webcam): razão da íris dentro do olho, 0..1. */
export interface RawSample {
  /** instante em ms (performance.now) */
  t: number;
  rawX: number;
  rawY: number;
  /** rosto detectado neste quadro */
  face: boolean;
  /** 0 = olho aberto, 1 = piscando/fechado (blendshape do MediaPipe) */
  blink: number;
}

/** Amostra já mapeada para a área do estímulo, em pixels relativos ao palco. */
export interface GazeSample {
  t: number;
  /** px a partir da esquerda do palco; null quando não há olhar válido */
  x: number | null;
  y: number | null;
  valid: boolean;
}

/** Modelo afim olhar bruto -> tela: x' = ax*rawX + bx*rawY + cx (idem y). */
export interface AffineModel {
  ax: number;
  bx: number;
  cx: number;
  ay: number;
  by: number;
  cy: number;
}

export interface StageSize {
  widthPx: number;
  heightPx: number;
}

// ---------------------------------------------------------------------------
// Utilidades numéricas
// ---------------------------------------------------------------------------

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

/** Resolve um sistema linear 3x3 por eliminação de Gauss com pivô parcial. */
function solve3(a: number[][], b: number[]): number[] | null {
  const m = a.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < 3; col++) {
    let pivot = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    }
    if (Math.abs(m[pivot][col]) < 1e-12) return null;
    if (pivot !== col) [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const factor = m[r][col] / m[col][col];
      for (let c = col; c < 4; c++) m[r][c] -= factor * m[col][c];
    }
  }
  return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
}

// ---------------------------------------------------------------------------
// Calibração: ajuste afim por mínimos quadrados + inversão + aplicação
// ---------------------------------------------------------------------------

export interface CalibrationObservation {
  rawX: number;
  rawY: number;
  /** alvo na tela, coordenadas normalizadas do palco (0..1) */
  x: number;
  y: number;
}

/**
 * Ajusta o modelo afim que leva a razão bruta da íris ao ponto da tela.
 * Exige pelo menos 4 observações não degeneradas; abaixo disso, null
 * (calibração impossível — a sessão deve ser declarada inconclusiva).
 */
export function fitAffine(obs: CalibrationObservation[]): AffineModel | null {
  if (obs.length < 4) return null;
  // Matriz normal A^T A (3x3) e vetores A^T x, A^T y.
  const ata = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const atx = [0, 0, 0];
  const aty = [0, 0, 0];
  for (const o of obs) {
    const row = [o.rawX, o.rawY, 1];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) ata[i][j] += row[i] * row[j];
      atx[i] += row[i] * o.x;
      aty[i] += row[i] * o.y;
    }
  }
  const px = solve3(ata, atx);
  const py = solve3(ata, aty);
  if (!px || !py) return null;
  return { ax: px[0], bx: px[1], cx: px[2], ay: py[0], by: py[1], cy: py[2] };
}

export function applyAffine(
  model: AffineModel,
  rawX: number,
  rawY: number,
): { x: number; y: number } {
  return {
    x: model.ax * rawX + model.bx * rawY + model.cx,
    y: model.ay * rawX + model.by * rawY + model.cy,
  };
}

/** Inverte o modelo (tela -> bruto). Usado pela fonte sintética de teste/demo. */
export function invertAffine(model: AffineModel): AffineModel | null {
  const det = model.ax * model.by - model.bx * model.ay;
  if (Math.abs(det) < 1e-12) return null;
  const iax = model.by / det;
  const ibx = -model.bx / det;
  const iay = -model.ay / det;
  const iby = model.ax / det;
  return {
    ax: iax,
    bx: ibx,
    cx: -(iax * model.cx + ibx * model.cy),
    ay: iay,
    by: iby,
    cy: -(iay * model.cx + iby * model.cy),
  };
}

/**
 * Mediana bruta das amostras utilizáveis dentro da janela de um ponto de
 * calibração (rosto presente e olho aberto). null se não houver amostras.
 */
export function pointMedian(
  samples: RawSample[],
  t0: number,
  t1: number,
): { rawX: number; rawY: number; n: number } | null {
  const usable = samples.filter(
    (s) => s.t >= t0 && s.t <= t1 && s.face && s.blink < 0.5,
  );
  if (usable.length === 0) return null;
  const rawX = median(usable.map((s) => s.rawX));
  const rawY = median(usable.map((s) => s.rawY));
  if (rawX === null || rawY === null) return null;
  return { rawX, rawY, n: usable.length };
}

/** Erro de um conjunto de pontos: distância euclidiana previsto x alvo, em px. */
export function pointErrorsPx(
  points: { predicted: { x: number; y: number }; target: { x: number; y: number } }[],
): { meanPx: number; maxPx: number } | null {
  if (points.length === 0) return null;
  const errs = points.map((p) =>
    Math.hypot(p.predicted.x - p.target.x, p.predicted.y - p.target.y),
  );
  const m = mean(errs);
  if (m === null) return null;
  return { meanPx: m, maxPx: Math.max(...errs) };
}

// ---------------------------------------------------------------------------
// Conversão px -> graus de ângulo visual (sempre ESTIMATIVA declarada)
// ---------------------------------------------------------------------------

/**
 * Graus de ângulo visual de uma distância em px, dados cm por px e a
 * distância olho-tela em cm. Retorna null quando falta qualquer medida —
 * grau estimado nunca é chutado sem as premissas.
 */
export function pxToDeg(
  px: number,
  cmPerPx: number | null,
  distanceCm: number | null,
): number | null {
  if (cmPerPx === null || distanceCm === null || distanceCm <= 0) return null;
  return (Math.atan((px * cmPerPx) / distanceCm) * 180) / Math.PI;
}

// ---------------------------------------------------------------------------
// Qualidade do sinal e veredito técnico
// ---------------------------------------------------------------------------

/**
 * Limiares TÉCNICOS de qualidade de sinal (não são cortes clínicos):
 * servem apenas para decidir se o sinal sustenta leitura descritiva.
 */
export const SIGNAL_LIMITS = {
  /** % mínima de amostras válidas num trial para ele ser legível */
  minValidPct: 60,
  /** erro médio de validação (px) até o qual a calibração é "boa" */
  calibGoodPx: 60,
  /** erro médio de validação (px) até o qual a calibração é "aceitável" */
  calibAcceptablePx: 110,
  /** acima disso, a sessão é inconclusiva por calibração insuficiente */
  calibFailPx: 150,
} as const;

export interface SignalQuality {
  totalSamples: number;
  validSamples: number;
  validPct: number | null;
  /** maior intervalo contínuo sem amostra válida, em ms */
  longestGapMs: number | null;
  /** taxa efetiva de amostras (quadros/s) */
  effectiveFps: number | null;
}

export function signalQuality(samples: GazeSample[]): SignalQuality {
  const total = samples.length;
  const valid = samples.filter((s) => s.valid).length;
  let longestGapMs: number | null = null;
  let effectiveFps: number | null = null;
  if (total >= 2) {
    const span = samples[total - 1].t - samples[0].t;
    if (span > 0) effectiveFps = (total / span) * 1000;
    let gapStart: number | null = null;
    let prevT = samples[0].t;
    let worst = 0;
    for (const s of samples) {
      if (!s.valid && gapStart === null) gapStart = prevT;
      if (s.valid && gapStart !== null) {
        worst = Math.max(worst, s.t - gapStart);
        gapStart = null;
      }
      prevT = s.t;
    }
    if (gapStart !== null) worst = Math.max(worst, samples[total - 1].t - gapStart);
    longestGapMs = worst;
  }
  return {
    totalSamples: total,
    validSamples: valid,
    validPct: total > 0 ? (valid / total) * 100 : null,
    longestGapMs,
    effectiveFps,
  };
}

export type SessionVerdict =
  | { status: "legivel"; reasons: string[] }
  | { status: "inconclusivo"; reasons: string[] };

/**
 * Veredito técnico da sessão. Sem calibração válida ou sem sinal suficiente,
 * o resultado é INCONCLUSIVO — nunca um número fabricado por cima de ruído.
 */
export function sessionVerdict(input: {
  validationMeanPx: number | null;
  quality: SignalQuality;
}): SessionVerdict {
  const reasons: string[] = [];
  if (input.validationMeanPx === null) {
    reasons.push("Calibração não produziu modelo de mapeamento.");
  } else if (input.validationMeanPx > SIGNAL_LIMITS.calibFailPx) {
    reasons.push(
      `Erro de validação da calibração alto demais (${input.validationMeanPx.toFixed(0)} px > ${SIGNAL_LIMITS.calibFailPx} px).`,
    );
  }
  if (input.quality.validPct === null) {
    reasons.push("Nenhuma amostra coletada.");
  } else if (input.quality.validPct < SIGNAL_LIMITS.minValidPct) {
    reasons.push(
      `Amostras válidas insuficientes (${input.quality.validPct.toFixed(0)}% < ${SIGNAL_LIMITS.minValidPct}%).`,
    );
  }
  if (reasons.length > 0) return { status: "inconclusivo", reasons };
  return {
    status: "legivel",
    reasons: ["Calibração e sinal dentro dos limiares técnicos declarados."],
  };
}

// ---------------------------------------------------------------------------
// Fixações (I-DT) e sacadas
// ---------------------------------------------------------------------------

export interface Fixation {
  startT: number;
  endT: number;
  durationMs: number;
  /** centroide em px do palco */
  x: number;
  y: number;
  samples: number;
}

function dispersionPx(win: GazeSample[]): number {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of win) {
    if (s.x === null || s.y === null) continue;
    minX = Math.min(minX, s.x);
    maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y);
    maxY = Math.max(maxY, s.y);
  }
  if (minX === Infinity) return Infinity;
  return maxX - minX + (maxY - minY);
}

/**
 * Detecção de fixações por dispersão (I-DT, Salvucci & Goldberg): uma janela
 * de amostras válidas cuja dispersão espacial fica abaixo do limiar por pelo
 * menos a duração mínima é uma fixação. Amostra inválida quebra a janela —
 * perda de sinal nunca vira fixação.
 */
export function detectFixations(
  samples: GazeSample[],
  opts: { dispersionPx: number; minDurationMs: number },
): Fixation[] {
  const fixations: Fixation[] = [];
  let i = 0;
  while (i < samples.length) {
    if (!samples[i].valid) {
      i++;
      continue;
    }
    let j = i;
    const win: GazeSample[] = [];
    while (j < samples.length && samples[j].valid) {
      win.push(samples[j]);
      if (dispersionPx(win) > opts.dispersionPx) {
        win.pop();
        break;
      }
      j++;
    }
    if (win.length >= 2) {
      const duration = win[win.length - 1].t - win[0].t;
      if (duration >= opts.minDurationMs) {
        const xs = win.map((s) => s.x as number);
        const ys = win.map((s) => s.y as number);
        fixations.push({
          startT: win[0].t,
          endT: win[win.length - 1].t,
          durationMs: duration,
          x: mean(xs) ?? 0,
          y: mean(ys) ?? 0,
          samples: win.length,
        });
        i = j;
        continue;
      }
    }
    i++;
  }
  return fixations;
}

export interface Saccade {
  startT: number;
  endT: number;
  durationMs: number;
  amplitudePx: number;
  /** velocidade média = amplitude/duração */
  meanVelocityPxS: number | null;
  /**
   * maior velocidade instantânea entre amostras do intervalo. Com webcam
   * (~30 fps) este valor é uma estimativa grosseira — declarado na tela.
   */
  peakVelocityPxS: number | null;
}

export function detectSaccades(
  samples: GazeSample[],
  fixations: Fixation[],
): Saccade[] {
  const out: Saccade[] = [];
  for (let k = 0; k + 1 < fixations.length; k++) {
    const a = fixations[k];
    const b = fixations[k + 1];
    const amplitude = Math.hypot(b.x - a.x, b.y - a.y);
    const duration = b.startT - a.endT;
    let peak: number | null = null;
    const between = samples.filter((s) => s.t > a.endT && s.t < b.startT && s.valid);
    for (let m = 0; m + 1 < between.length; m++) {
      const dt = between[m + 1].t - between[m].t;
      if (dt <= 0) continue;
      const d = Math.hypot(
        (between[m + 1].x as number) - (between[m].x as number),
        (between[m + 1].y as number) - (between[m].y as number),
      );
      const v = (d / dt) * 1000;
      if (peak === null || v > peak) peak = v;
    }
    out.push({
      startT: a.endT,
      endT: b.startT,
      durationMs: duration,
      amplitudePx: amplitude,
      meanVelocityPxS: duration > 0 ? (amplitude / duration) * 1000 : null,
      peakVelocityPxS: peak,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Áreas de interesse (AOI), perseguição e latência de sacada
// ---------------------------------------------------------------------------

export interface Aoi {
  id: string;
  label: string;
  /** retângulo normalizado do palco (0..1) */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AoiDwell {
  id: string;
  label: string;
  samples: number;
  dwellMs: number;
  /** % do tempo VÁLIDO (o denominador é declarado, nunca o tempo total) */
  pctOfValid: number | null;
}

export function dwellByAoi(
  samples: GazeSample[],
  aois: Aoi[],
  stage: StageSize,
): AoiDwell[] {
  let totalValidMs = 0;
  for (let idx = 0; idx < samples.length; idx++) {
    if (!samples[idx].valid) continue;
    const next = samples[idx + 1];
    if (next) totalValidMs += Math.max(0, Math.min(next.t - samples[idx].t, 100));
  }
  return aois.map((aoi) => {
    const x0 = aoi.x * stage.widthPx;
    const x1 = (aoi.x + aoi.w) * stage.widthPx;
    const y0 = aoi.y * stage.heightPx;
    const y1 = (aoi.y + aoi.h) * stage.heightPx;
    let count = 0;
    let ms = 0;
    for (let idx = 0; idx < samples.length; idx++) {
      const s = samples[idx];
      if (!s.valid || s.x === null || s.y === null) continue;
      if (s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1) {
        count++;
        const next = samples[idx + 1];
        if (next) ms += Math.max(0, Math.min(next.t - s.t, 100));
      }
    }
    return {
      id: aoi.id,
      label: aoi.label,
      samples: count,
      dwellMs: ms,
      pctOfValid: totalValidMs > 0 ? (ms / totalValidMs) * 100 : null,
    };
  });
}

export interface PursuitResult {
  n: number;
  meanPx: number | null;
  medianPx: number | null;
  /** % de amostras válidas dentro do raio em torno do alvo */
  pctWithin: number | null;
}

/** Erro de perseguição: distância olhar-alvo nas amostras válidas. */
export function pursuitError(
  samples: GazeSample[],
  targetAt: (t: number) => { x: number; y: number },
  radiusPx: number,
): PursuitResult | null {
  const valid = samples.filter((s) => s.valid && s.x !== null && s.y !== null);
  if (valid.length === 0) return null;
  const errs = valid.map((s) => {
    const target = targetAt(s.t);
    return Math.hypot((s.x as number) - target.x, (s.y as number) - target.y);
  });
  const within = errs.filter((e) => e <= radiusPx).length;
  return {
    n: valid.length,
    meanPx: mean(errs),
    medianPx: median(errs),
    pctWithin: (within / valid.length) * 100,
  };
}

/**
 * Latência de sacada orientada: do início do estímulo (onsetT) até a primeira
 * entrada SUSTENTADA do olhar no retângulo-alvo (px do palco). null quando o
 * olhar nunca entra de forma sustentada — ausência declarada, não estimada.
 */
export function firstEntryLatency(
  samples: GazeSample[],
  onsetT: number,
  rectPx: { x: number; y: number; w: number; h: number },
  sustainMs: number,
): number | null {
  const inside = (s: GazeSample) =>
    s.valid &&
    s.x !== null &&
    s.y !== null &&
    s.x >= rectPx.x &&
    s.x <= rectPx.x + rectPx.w &&
    s.y >= rectPx.y &&
    s.y <= rectPx.y + rectPx.h;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.t < onsetT || !inside(s)) continue;
    // Entrada sustentada: permanece dentro até s.t + sustainMs.
    let ok = true;
    let sawInsideAfter = false;
    for (let j = i + 1; j < samples.length; j++) {
      if (samples[j].t > s.t + sustainMs) break;
      if (samples[j].valid) {
        sawInsideAfter = true;
        if (!inside(samples[j])) {
          ok = false;
          break;
        }
      }
    }
    if (ok && sawInsideAfter) return s.t - onsetT;
    if (ok && !sawInsideAfter) return s.t - onsetT;
  }
  return null;
}
