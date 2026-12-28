// OBS-10 · modo Fases · mapa de estações. Camada só de apresentação, derivada do estado já existente:
// não marca, não altera registro, resultado, ordem dos cartões nem cronômetro. Progresso de navegação,
// nunca de desempenho: um cartão conta como "marcado" em qualquer categoria e nenhuma categoria aparece no mapa,
// salvo "não aplicado", que é fato de registro (motivo declarado), não resposta da criança.
import type { Observation } from "../session";
import { cardId, flattenPlan, phaseProgress, type FasesCard, type FasesPhase } from "./model";

export type StationState = "done" | "partial" | "current" | "next" | "idle";
export type JourneyStage = "play" | "end";
export interface JourneyInterlude { done: number; final: boolean }

export interface JourneyStation {
  key: string;
  /** Índice da fase (0–5) ou null para Preparo e Entrega. */
  phase: number | null;
  label: string;
  icon: string;
  detail: string;
  state: StationState;
}

/** Fase já deixada para trás: percorrida se todos os cartões têm marca; parcial se algum ficou sem marca. */
const passed = (phase: FasesPhase, observations: readonly Observation[]): StationState =>
  phaseProgress(phase, observations).done ? "done" : "partial";

/** Trilha única Preparo → Fase 1…6 → Entrega. Durante a transição nenhuma estação é atual: a aplicadora está entre fases. */
export function journeyStations(
  plan: readonly FasesPhase[], observations: readonly Observation[], stage: JourneyStage,
  currentPhase: number, interlude: JourneyInterlude | null,
): JourneyStation[] {
  const phases = plan.map((phase): JourneyStation => {
    const progress = phaseProgress(phase, observations);
    let state: StationState;
    if (stage === "end") state = passed(phase, observations);
    else if (interlude) state = phase.index <= interlude.done ? passed(phase, observations) : phase.index === interlude.done + 1 ? "next" : "idle";
    else if (phase.index < currentPhase) state = passed(phase, observations);
    else state = phase.index === currentPhase ? "current" : phase.index === currentPhase + 1 ? "next" : "idle";
    return { key: `fase-${phase.index}`, phase: phase.index, label: `Fase ${phase.index + 1}`, icon: phase.icon, detail: `${progress.marked}/${progress.total}`, state };
  });
  const delivery: StationState = stage === "end" ? "current" : interlude?.final ? "next" : "idle";
  return [
    { key: "preparo", phase: null, label: "Preparo", icon: "🧭", detail: "pronto", state: "done" },
    ...phases,
    { key: "entrega", phase: null, label: "Entrega", icon: "📦", detail: "resumo", state: delivery },
  ];
}

/** Quanto da linha da trilha está preenchido (0–100), até a última estação alcançada. */
export function trailPercent(stations: readonly JourneyStation[]): number {
  const reached = stations.reduce((last, station, index) => station.state === "idle" || station.state === "next" ? last : index, 0);
  return stations.length > 1 ? Math.round((reached / (stations.length - 1)) * 100) : 0;
}

export interface Checkpoint { position: number; total: number; inPhase: number; phaseTotal: number; next: string | null }

/** Faixa do topo do cartão: estação na sessão, posição na fase e o cartão seguinte. */
export function checkpointOf(plan: readonly FasesPhase[], card: FasesCard): Checkpoint {
  const cards = flattenPlan(plan);
  const phaseCards = plan[card.phase]?.cards ?? [];
  return {
    position: card.position + 1,
    total: cards.length,
    inPhase: phaseCards.indexOf(card) + 1,
    phaseTotal: phaseCards.length,
    next: cards[card.position + 1]?.task.title ?? null,
  };
}

export interface RouteStation { id: string; number: number; title: string; status: string; state: StationState }

/** Estado factual de um cartão: marcado, não aplicado com motivo ou sem marca. Nunca a categoria da resposta. */
export function cardStatus(card: FasesCard, observations: readonly Observation[]): { status: string; state: StationState } {
  const entry = observations.find((item) => item.id === cardId(card.task) && item.outcome);
  if (!entry) return { status: "sem marca", state: "partial" };
  if (entry.outcome === "NA") return { status: "não aplicado · motivo registrado", state: "done" };
  return { status: "marcado", state: "done" };
}

/** Rota mostrada na parada entre fases: cartões da fase que terminou e, se houver, os da próxima. */
export function interludeRoute(plan: readonly FasesPhase[], observations: readonly Observation[], interlude: JourneyInterlude): RouteStation[] {
  const done = (plan[interlude.done]?.cards ?? []).map((card): RouteStation => ({
    id: card.task.id, number: card.position + 1, title: card.task.title, ...cardStatus(card, observations),
  }));
  if (interlude.final) return done;
  const upcoming = (plan[interlude.done + 1]?.cards ?? []).map((card, index): RouteStation => ({
    id: card.task.id, number: card.position + 1, title: card.task.title,
    status: index === 0 ? "próxima estação" : "a seguir", state: index === 0 ? "next" : "idle",
  }));
  return [...done, ...upcoming];
}

export const JOURNEY_NOTE = "Progresso de navegação, não desempenho. Nenhuma opção vale ponto.";
