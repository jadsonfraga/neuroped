import { shuffle } from "@/features/visual-recognition/model";
import type { EonChallengeKind } from "./eonEmbedding";

export function sequenceDisplayOrder(labels: readonly string[], seed: number): string[] {
  return shuffle(labels, seed);
}

export type DirectInteraction = {
  presentations: number;
  round: 1 | 2;
  taps: { rodada: 1 | 2; valor: string; ordem: number; presentation: number }[];
};
export type SequenceInteraction = {
  presentations: number;
  order: readonly string[];
  first: string | null;
  final: string[];
  removed: { value: string; presentation: number }[];
  repeated: { value: string; presentation: number }[];
};
export type EonChallengeInteraction = {
  kind: EonChallengeKind;
  presentations: number;
  round: 1 | 2;
  revealed: boolean;
  choices: readonly { round: 1 | 2; value: string }[];
};
/** Prancha de figuras verificadas: ordem exibida e toques, sem indicar acerto. */
export type VisualInteraction = {
  presentations: number;
  order: readonly string[];
  ready: boolean;
  choices: { value: string; presentation: number }[];
};
/** Traçado capturado explicitamente pela aplicadora; vetorial, só na sessão e sem comparação automática. */
export type DrawingInteraction = { captures: readonly (readonly string[])[] };
export const VISUAL_CHOICE_LIMIT = 24;
export const DRAWING_CAPTURE_LIMIT = 5;
export const DRAWING_PATH_LIMIT = 64;
export type StepInteraction = {
  direct?: DirectInteraction; sequence?: SequenceInteraction; challenge?: EonChallengeInteraction;
  visual?: VisualInteraction; drawing?: DrawingInteraction;
};

export function hasScreenResponse(data?: StepInteraction): boolean {
  return Boolean(data?.direct?.taps.length || data?.sequence?.first || data?.challenge?.choices.length
    || data?.visual?.choices.length || data?.drawing?.captures.length);
}

type Event =
  | { type: "open-direct" | "second-rule" | "remove" | "next-challenge" | "reveal-challenge" | "visual-ready" }
  | { type: "tap" | "add" | "choose-challenge" | "choose-visual"; value: string }
  | { type: "open-visual"; order: readonly string[] }
  | { type: "capture-drawing"; paths: readonly string[] }
  | { type: "open-sequence"; order: readonly string[] }
  | { type: "open-challenge"; kind: EonChallengeKind };

export function amendInteraction(state: Record<string, StepInteraction>, stepId: string, event: Event): Record<string, StepInteraction> {
  const entry = state[stepId] ?? {};
  const direct = entry.direct;
  const sequence = entry.sequence;
  const challenge = entry.challenge;
  const visual = entry.visual;
  const drawing = entry.drawing;
  let next: StepInteraction;
  switch (event.type) {
    case "open-direct":
      next = { ...entry, direct: { presentations: (direct?.presentations ?? 0) + 1, round: 1, taps: direct?.taps ?? [] } };
      break;
    case "second-rule":
      if (!direct || direct.round === 2 || direct.taps.length >= 24) return state;
      next = { ...entry, direct: { ...direct, round: 2 } };
      break;
    case "tap":
      if (!direct || direct.taps.length >= 24) return state;
      next = { ...entry, direct: { ...direct, taps: [...direct.taps, { rodada: direct.round, valor: event.value, ordem: direct.taps.length + 1, presentation: direct.presentations }] } };
      break;
    case "open-sequence":
      next = { ...entry, sequence: { order: sequence?.order ?? event.order, first: sequence?.first ?? null, final: sequence?.final ?? [], removed: sequence?.removed ?? [], repeated: sequence?.repeated ?? [], presentations: (sequence?.presentations ?? 0) + 1 } };
      break;
    case "add":
      if (!sequence || !sequence.order.includes(event.value)) return state;
      if (sequence.final.includes(event.value)) {
        next = { ...entry, sequence: { ...sequence, repeated: [...sequence.repeated, { value: event.value, presentation: sequence.presentations }] } };
        break;
      }
      if (sequence.final.length >= 24) return state;
      next = { ...entry, sequence: { ...sequence, first: sequence.first ?? event.value, final: [...sequence.final, event.value] } };
      break;
    case "open-visual":
      next = { ...entry, visual: { order: visual?.order ?? event.order, ready: false, choices: visual?.choices ?? [], presentations: (visual?.presentations ?? 0) + 1 } };
      break;
    case "visual-ready":
      if (!visual || visual.ready) return state;
      next = { ...entry, visual: { ...visual, ready: true } };
      break;
    case "choose-visual":
      if (!visual || !visual.ready || !visual.order.includes(event.value) || visual.choices.length >= VISUAL_CHOICE_LIMIT) return state;
      next = { ...entry, visual: { ...visual, choices: [...visual.choices, { value: event.value, presentation: visual.presentations }] } };
      break;
    case "capture-drawing": {
      const captures = drawing?.captures ?? [];
      if (!event.paths.length || event.paths.length > DRAWING_PATH_LIMIT || captures.length >= DRAWING_CAPTURE_LIMIT) return state;
      next = { ...entry, drawing: { captures: [...captures, [...event.paths]] } };
      break;
    }
    case "open-challenge":
      next = { ...entry, challenge: challenge
        ? { ...challenge, presentations: challenge.presentations + 1 }
        : { kind: event.kind, presentations: 1, round: 1, revealed: false, choices: [] } };
      break;
    case "choose-challenge":
      if (!challenge || (challenge.kind === "wrong" && challenge.choices.length)) return state;
      next = { ...entry, challenge: { ...challenge, choices: [...challenge.choices, { round: challenge.round, value: event.value }] } };
      break;
    case "next-challenge":
      if (challenge?.kind !== "switch" || challenge.round !== 1) return state;
      next = { ...entry, challenge: { ...challenge, round: 2 } };
      break;
    case "reveal-challenge":
      if (challenge?.kind !== "wrong" || challenge.revealed || !challenge.choices.length) return state;
      next = { ...entry, challenge: { ...challenge, revealed: true } };
      break;
    case "remove": {
      const value = sequence?.final.at(-1);
      if (!sequence || !value) return state;
      next = { ...entry, sequence: { ...sequence, final: sequence.final.slice(0, -1), removed: [...sequence.removed, { value, presentation: sequence.presentations }] } };
      break;
    }
  }
  return { ...state, [stepId]: next };
}

export type InteractionEvent = Event;
