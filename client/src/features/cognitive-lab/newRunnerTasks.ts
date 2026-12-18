/**
 * Lógica pura das provas novas com tela própria no Cogteste: Corrida dos
 * nomes (nomeação rápida), Segura o tempo (reprodução de tempo) e Semáforo
 * (sinal de parada). Separada das telas para ser testada sem navegador.
 *
 * Paradigmas clássicos de literatura aberta, com estímulos, nomes e textos
 * próprios do NeuroPed; nada vem do CogniFit:
 * - Corrida dos nomes: nomeação seriada rápida (RAN; Denckla e Rudel, 1976,
 *   doi:10.1016/0028-3932(76)90075-0; Norton e Wolf, 2012,
 *   doi:10.1146/annurev-psych-120710-100431).
 * - Segura o tempo: reprodução de duração (meta-análise em TDAH: Marx et al.,
 *   2022, doi:10.1016/j.jaac.2021.12.004). Experimental.
 * - Semáforo: sinal de parada com atraso adaptativo e SSRT pelo método de
 *   integração (consenso: Verbruggen et al., 2019, doi:10.7554/eLife.46323).
 *
 * Relatório DESCRITIVO, sem norma, sem interpretação; textos novos aguardam a
 * revisão clínica do Dr. Jadson.
 */
import { mean, mulberry32, stdDev } from "./stats";

export interface NewRunnerTaskMeta {
  id: "corrida-nomes" | "segura-tempo" | "semaforo";
  name: string;
  domain: string;
  ageLabel: string;
  durationLabel: string;
}

export const NEW_RUNNER_TASKS: readonly NewRunnerTaskMeta[] = [
  { id: "corrida-nomes", name: "Corrida dos nomes", domain: "Velocidade de nomeação (leitura)", ageLabel: "5–12 anos", durationLabel: "≈3 min" },
  { id: "segura-tempo", name: "Segura o tempo", domain: "Percepção de tempo (experimental)", ageLabel: "7–17 anos", durationLabel: "≈4 min" },
  { id: "semaforo", name: "Semáforo", domain: "Inibição motora (parar a resposta)", ageLabel: "8–17 anos", durationLabel: "≈6 min" },
];

// ------------------------------------------------------- Corrida dos nomes
export interface RanItem { glyph: string; name: string; className?: string }
export interface RanSet { id: "cores" | "objetos" | "digitos" | "letras"; label: string; minMonths: number; items: RanItem[] }

export const RAN_SETS: readonly RanSet[] = [
  {
    id: "cores", label: "Cores", minMonths: 60, items: [
      { glyph: "●", name: "vermelho", className: "text-red-600" },
      { glyph: "●", name: "verde", className: "text-green-600" },
      { glyph: "●", name: "azul", className: "text-blue-600" },
      { glyph: "●", name: "amarelo", className: "text-yellow-400" },
      { glyph: "●", name: "preto", className: "text-neutral-900 dark:text-neutral-100" },
    ],
  },
  {
    id: "objetos", label: "Objetos", minMonths: 60, items: [
      { glyph: "🐶", name: "cachorro" },
      { glyph: "🏠", name: "casa" },
      { glyph: "☀️", name: "sol" },
      { glyph: "⚽", name: "bola" },
      { glyph: "🍎", name: "maçã" },
    ],
  },
  {
    id: "digitos", label: "Números", minMonths: 84, items: ["2", "4", "6", "7", "9"].map((d) => ({ glyph: d, name: d })),
  },
  {
    id: "letras", label: "Letras", minMonths: 84, items: ["a", "o", "s", "d", "p"].map((l) => ({ glyph: l, name: l })),
  },
];

export const RAN_ROWS = 5;
export const RAN_PER_ROW = 8;

/** 40 posições, cada item 8 vezes, sem o mesmo item duas vezes seguidas. */
export function makeRanGrid(itemCount: number, seed: number): number[] {
  const total = RAN_ROWS * RAN_PER_ROW;
  const rng = mulberry32(seed);
  for (let attempt = 0; attempt < 200; attempt++) {
    const left = Array.from({ length: itemCount }, () => total / itemCount);
    const grid: number[] = [];
    let ok = true;
    for (let i = 0; i < total; i++) {
      const options = left.map((n, idx) => (n > 0 && idx !== grid[i - 1] ? idx : -1)).filter((idx) => idx >= 0);
      if (options.length === 0) { ok = false; break; }
      // Prefere quem tem mais restantes, para não sobrar repetição no fim.
      const max = Math.max(...options.map((idx) => left[idx]));
      const pool = options.filter((idx) => left[idx] === max || rng() < 0.5);
      const pick = pool[Math.floor(rng() * pool.length)];
      grid.push(pick);
      left[pick]--;
    }
    if (ok) return grid;
  }
  throw new Error("Grade da Corrida dos nomes não montada.");
}

export interface RanResult { rowMs: number[]; errors: number; selfCorrections: number }

export function ranSummary(result: RanResult, set: RanSet): Array<{ label: string; value: string; hint?: string }> {
  const total = result.rowMs.reduce((a, b) => a + b, 0);
  const items = RAN_ROWS * RAN_PER_ROW;
  const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
  return [
    { label: "Conjunto", value: set.label },
    { label: "Tempo total", value: seconds(total), hint: "marcado pelo adulto" },
    { label: "Tempo por item", value: `${Math.round(total / items)} ms`, hint: `${items} itens` },
    { label: "Itens por segundo", value: (items / (total / 1000)).toFixed(2) },
    { label: "Linha mais rápida", value: seconds(Math.min(...result.rowMs)) },
    { label: "Linha mais lenta", value: seconds(Math.max(...result.rowMs)) },
    { label: "Erros", value: String(result.errors), hint: "nome errado e não corrigido" },
    { label: "Autocorreções", value: String(result.selfCorrections) },
  ];
}

// ---------------------------------------------------------- Segura o tempo
export const TIME_TARGETS_MS = [2000, 4000, 6000, 8000] as const;
export const TIME_PRACTICE_MS = 3000;

export function makeTimeSequence(seed: number): number[] {
  const rng = mulberry32(seed);
  const list = [...TIME_TARGETS_MS, ...TIME_TARGETS_MS];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export interface TimeTrial { targetMs: number; reproducedMs: number }

export function timeSummary(trials: TimeTrial[]): Array<{ label: string; value: string; hint?: string }> {
  if (trials.length === 0) return [{ label: "Reproduções", value: "0" }];
  const ratios = trials.map((t) => t.reproducedMs / t.targetMs);
  const absErr = trials.map((t) => Math.abs(t.reproducedMs - t.targetMs) / t.targetMs);
  const fmt = (x: number | null, digits = 2) => (x === null ? "sem dado" : x.toFixed(digits));
  const rows = TIME_TARGETS_MS.map((target) => {
    const own = trials.filter((t) => t.targetMs === target).map((t) => t.reproducedMs);
    const m = mean(own);
    return { label: `Alvo ${target / 1000} s`, value: m === null ? "sem dado" : `${(m / 1000).toFixed(1)} s`, hint: `${own.length} reprodução(ões)` };
  });
  return [
    { label: "Reproduções", value: String(trials.length) },
    { label: "Erro médio absoluto", value: `${((mean(absErr) ?? 0) * 100).toFixed(1)}%`, hint: "distância do alvo, em proporção" },
    { label: "Razão média", value: fmt(mean(ratios)), hint: "reproduzido ÷ alvo; 1 = igual" },
    { label: "Variabilidade da razão", value: fmt(stdDev(ratios)), hint: "desvio padrão" },
    ...rows,
  ];
}

// ---------------------------------------------------------------- Semáforo
export const STOP_SSD_START = 250;
export const STOP_SSD_STEP = 50;
export const STOP_SSD_MIN = 50;
export const STOP_SSD_MAX = 900;

export interface StopTrialSpec { direction: "esquerda" | "direita"; stop: boolean }

/** Blocos com 25% de ensaios de parada, sem duas paradas seguidas. */
export function makeStopBlock(count: number, rng: () => number): StopTrialSpec[] {
  const stops = Math.round(count * 0.25);
  for (let attempt = 0; attempt < 200; attempt++) {
    const flags = Array.from({ length: count }, (_, i) => i < stops);
    for (let i = flags.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [flags[i], flags[j]] = [flags[j], flags[i]];
    }
    if (flags[0] || flags.some((f, i) => f && flags[i - 1])) continue;
    return flags.map((stop) => ({ stop, direction: rng() < 0.5 ? "esquerda" : "direita" }));
  }
  throw new Error("Bloco do Semáforo não montado.");
}

export function nextSsd(ssd: number, stoppedOk: boolean): number {
  const next = stoppedOk ? ssd + STOP_SSD_STEP : ssd - STOP_SSD_STEP;
  return Math.max(STOP_SSD_MIN, Math.min(STOP_SSD_MAX, next));
}

export interface StopRecord { stop: boolean; ssdMs: number | null; responded: boolean; correctDirection: boolean; rtMs: number | null }

export interface StopEstimate {
  goMeanRt: number | null;
  goOmissionRate: number;
  goDirectionErrorRate: number;
  stopTrials: number;
  pRespondGivenStop: number;
  meanSsd: number | null;
  ssrt: number | null;
  ssrtNote: string;
}

/**
 * SSRT pelo método de integração com omissões de go substituídas pelo maior
 * tempo de go (recomendação do consenso de 2019). Não estima quando a
 * probabilidade de responder no sinal de parada fica fora de 0,25–0,75 ou
 * quando o go com sinal parece mais lento que o go sem sinal.
 */
export function estimateStop(records: StopRecord[], goDeadlineMs: number): StopEstimate {
  const go = records.filter((r) => !r.stop);
  const stop = records.filter((r) => r.stop);
  const goResponded = go.filter((r) => r.responded && r.rtMs !== null);
  const goRts = goResponded.map((r) => r.rtMs as number);
  const goMeanRt = mean(goRts);
  const goOmissionRate = go.length ? go.filter((r) => !r.responded).length / go.length : 0;
  const goDirectionErrorRate = goResponded.length ? goResponded.filter((r) => !r.correctDirection).length / goResponded.length : 0;
  const pRespondGivenStop = stop.length ? stop.filter((r) => r.responded).length / stop.length : 0;
  const meanSsd = mean(stop.map((r) => r.ssdMs as number));
  const failedStopRts = stop.filter((r) => r.responded && r.rtMs !== null).map((r) => r.rtMs as number);
  const base = { goMeanRt, goOmissionRate, goDirectionErrorRate, stopTrials: stop.length, pRespondGivenStop, meanSsd };
  if (stop.length === 0 || go.length === 0 || meanSsd === null) {
    return { ...base, ssrt: null, ssrtNote: "Sem ensaios suficientes para estimar." };
  }
  if (pRespondGivenStop < 0.25 || pRespondGivenStop > 0.75) {
    return { ...base, ssrt: null, ssrtNote: "Não estimado: a taxa de resposta no sinal de parada ficou fora de 25% a 75%." };
  }
  const failedMean = mean(failedStopRts);
  if (failedMean !== null && goMeanRt !== null && failedMean > goMeanRt) {
    return { ...base, ssrt: null, ssrtNote: "Não estimado: respostas com sinal de parada mais lentas que as sem sinal." };
  }
  const maxGo = goRts.length ? Math.max(...goRts) : goDeadlineMs;
  const distribution = go.map((r) => (r.responded && r.rtMs !== null ? r.rtMs : maxGo)).sort((a, b) => a - b);
  const index = Math.min(distribution.length - 1, Math.max(0, Math.ceil(pRespondGivenStop * distribution.length) - 1));
  const ssrt = Math.round(distribution[index] - meanSsd);
  return { ...base, ssrt, ssrtNote: "Estimativa pelo método de integração; poucos ensaios de parada tornam o valor instável." };
}

export function stopSummary(est: StopEstimate): Array<{ label: string; value: string; hint?: string }> {
  const ms = (x: number | null) => (x === null ? "sem dado" : `${Math.round(x)} ms`);
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  return [
    { label: "Tempo médio sem sinal", value: ms(est.goMeanRt) },
    { label: "Omissões sem sinal", value: pct(est.goOmissionRate) },
    { label: "Lado errado sem sinal", value: pct(est.goDirectionErrorRate) },
    { label: "Ensaios com sinal de parada", value: String(est.stopTrials) },
    { label: "Respondeu apesar do sinal", value: pct(est.pRespondGivenStop) },
    { label: "Atraso médio do sinal", value: ms(est.meanSsd) },
    { label: "Tempo estimado para parar (SSRT)", value: ms(est.ssrt), hint: est.ssrtNote },
  ];
}
