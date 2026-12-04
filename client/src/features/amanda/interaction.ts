export type DirectInteraction = {
  presentations: number;
  round: 1 | 2;
  taps: { rodada: 1 | 2; valor: string; ordem: number; presentation: number }[];
};
export type SequenceInteraction = {
  presentations: number;
  first: string | null;
  final: string[];
  removed: { value: string; presentation: number }[];
};
export type StepInteraction = { direct?: DirectInteraction; sequence?: SequenceInteraction };
type Event = { type: "open-direct" | "second-rule" | "open-sequence" | "remove" } | { type: "tap" | "add"; value: string };

export function amendInteraction(state: Record<string, StepInteraction>, stepId: string, event: Event): Record<string, StepInteraction> {
  const entry = state[stepId] ?? {};
  const direct = entry.direct;
  const sequence = entry.sequence;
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
      next = { ...entry, sequence: { first: sequence?.first ?? null, final: sequence?.final ?? [], removed: sequence?.removed ?? [], presentations: (sequence?.presentations ?? 0) + 1 } };
      break;
    case "add":
      if (!sequence || sequence.final.includes(event.value) || sequence.final.length >= 24) return state;
      next = { ...entry, sequence: { ...sequence, first: sequence.first ?? event.value, final: [...sequence.final, event.value] } };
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
