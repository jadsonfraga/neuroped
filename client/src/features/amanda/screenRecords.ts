import type { EonSingleAction, EonSingleState } from "@/features/eon-digital/EonDigital";
import type { EonMission, EonOption } from "@/features/eon-digital/protocol";

export type DirectTap = { rodada: 1 | 2; valor: string; ordem: number };
type DirectPresentation = { kind: "direct"; twoRounds: boolean; round: 1 | 2; taps: readonly DirectTap[] };
type EonPresentation = {
  kind: "eon";
  mission: EonMission;
  play: EonSingleState;
  firstChoice: string | null;
  removals: readonly string[];
};
export type ScreenPresentation = DirectPresentation | EonPresentation;
export type ScreenRecords = Record<string, readonly ScreenPresentation[]>;

export function appendPresentation(records: ScreenRecords, stepId: string, presentation: ScreenPresentation): ScreenRecords {
  return { ...records, [stepId]: [...(records[stepId] ?? []), presentation] };
}

export function updatePresentation(records: ScreenRecords, stepId: string, index: number,
  change: (presentation: ScreenPresentation) => ScreenPresentation): ScreenRecords {
  const stored = records[stepId];
  const presentation = stored?.[index];
  if (!presentation) return records;
  const next = change(presentation);
  if (next === presentation) return records;
  return { ...records, [stepId]: stored.map((item, position) => position === index ? next : item) };
}

export const newDirectPresentation = (twoRounds: boolean): DirectPresentation => ({ kind: "direct", twoRounds, round: 1, taps: [] });
export const newEonPresentation = (mission: EonMission): EonPresentation => ({
  kind: "eon", mission, play: { round: 0, selected: null, assembled: [], revealed: false, adultTurn: false },
  firstChoice: null, removals: [],
});

export function recordDirectTap(record: ScreenPresentation, valor: string): ScreenPresentation {
  if (record.kind !== "direct" || record.taps.length >= 24) return record;
  return { ...record, taps: [...record.taps, { rodada: record.round, valor, ordem: record.taps.length + 1 }] };
}

export function startSecondRule(record: ScreenPresentation): ScreenPresentation {
  return record.kind === "direct" && record.twoRounds && record.round === 1 ? { ...record, round: 2 } : record;
}

export function recordEonAction(record: ScreenPresentation, action: EonSingleAction): ScreenPresentation {
  if (record.kind !== "eon") return record;
  const { mission, play } = record;
  const place = (option: EonOption) => [...play.assembled, option];
  switch (action.kind) {
    case "select": {
      if (play.adultTurn || play.assembled.length >= 24) return record;
      const option = mission.options.find(item => item.label === action.label);
      if (!option || (mission.kind === "sequence" && play.assembled.some(item => item.label === option.label))) return record;
      return { ...record, firstChoice: record.firstChoice ?? option.label, play: {
        ...play, selected: option, adultTurn: mission.kind === "turn",
        assembled: mission.kind === "reveal" ? play.assembled : place(option),
      } };
    }
    case "adult": {
      const option = mission.second.find(item => item.label === action.label);
      return mission.kind === "turn" && play.adultTurn && play.assembled.length < 24 && option
        ? { ...record, play: { ...play, adultTurn: false, assembled: place(option) } } : record;
    }
    case "reveal":
      return mission.kind === "reveal" && !play.revealed ? { ...record, play: { ...play, revealed: true } } : record;
    case "remove": {
      const removed = play.assembled.at(-1);
      if (!removed) return record;
      return { ...record, removals: [...record.removals, removed.label],
        play: { ...play, selected: play.assembled.at(-2) ?? null, assembled: play.assembled.slice(0, -1), adultTurn: false } };
    }
  }
}
