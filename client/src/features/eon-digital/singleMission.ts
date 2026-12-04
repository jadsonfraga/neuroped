import type { EonKind, EonMission, EonOption } from "./protocol";

export type EonSingleEvent =
  | { kind: "select" | "adult"; label: string }
  | { kind: "reveal" | "remove" | "next" };

export type EonPlay = {
  round: 0 | 1; selected: EonOption | null; assembled: EonOption[];
  revealed: boolean; hidden: boolean; adultTurn: boolean; strokes: string[];
};

export const emptyEonPlay = (): EonPlay => ({
  round: 0, selected: null, assembled: [], revealed: false, hidden: false, adultTurn: false, strokes: [],
});

const embeddedKinds: ReadonlySet<EonKind> = new Set(["turn", "reveal", "sequence", "wrong", "switch", "choice"]);
export const canEmbedEonMission = (mission: EonMission) => {
  if (!embeddedKinds.has(mission.kind) || !mission.options.length) return false;
  if (mission.kind === "wrong") return mission.options.length >= 2;
  if (mission.kind === "sequence") return new Set(mission.options.map(option => option.label)).size === mission.options.length;
  return mission.kind === "choice" || mission.second.length > 0;
};

export function advanceEonPlay(mission: EonMission, play: EonPlay, event: EonSingleEvent): EonPlay {
  switch (event.kind) {
    case "select": {
      if (play.adultTurn || (mission.kind === "reveal" && !play.revealed) ||
          (mission.kind === "wrong" && play.selected) ||
          (mission.kind === "sequence" && play.assembled.some(option => option.label === event.label))) return play;
      const options = play.round && mission.second.length ? mission.second : mission.options;
      const option = options.find(item => item.label === event.label);
      if (!option) return play;
      const builds = mission.kind === "sequence" || mission.kind === "turn";
      return { ...play, selected: option, adultTurn: mission.kind === "turn",
        assembled: builds ? [...play.assembled, option] : play.assembled };
    }
    case "adult": {
      if (mission.kind !== "turn" || !play.adultTurn) return play;
      const option = mission.second.find(item => item.label === event.label);
      return option ? { ...play, adultTurn: false, assembled: [...play.assembled, option] } : play;
    }
    case "reveal":
      return !play.revealed && (mission.kind === "reveal" || (mission.kind === "wrong" && play.selected))
        ? { ...play, revealed: true } : play;
    case "remove":
      return play.assembled.length ? { ...play, assembled: play.assembled.slice(0, -1), selected: null, adultTurn: false } : play;
    case "next":
      return !play.round && mission.second.length && (mission.kind === "choice" || mission.kind === "switch")
        ? { ...play, round: 1, selected: null } : play;
  }
}

export function eonSinglePlay(mission: EonMission, events: readonly EonSingleEvent[]): EonPlay {
  return events.reduce((play, event) => advanceEonPlay(mission, play, event), emptyEonPlay());
}

export function presentEonMission(mission: EonMission, random = Math.random): EonMission {
  if (mission.kind !== "sequence") return mission;
  const options = [...mission.options];
  // Sorteio uma vez por apresentação. Pausa e renderização preservam a ordem.
  for (let index = options.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [options[index], options[other]] = [options[other], options[index]];
  }
  return { ...mission, options };
}
