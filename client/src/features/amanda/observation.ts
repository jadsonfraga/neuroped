import type { EonMission } from "@/features/eon-digital/protocol";
import { advanceEonPlay, eonSinglePlay, type EonSingleEvent } from "@/features/eon-digital/singleMission";

export const amandaOutcomes = [
  "Observado após convite", "Observado espontaneamente", "Observado com apoio",
  "Não demonstrou nesta oportunidade", "Sem oportunidade de observar",
  "Preferiu parar ou não realizar", "Não aplicado · etapa pulada",
] as const;

type Notes = Readonly<Record<string, string>>;
export type AmandaAttempt =
  | { kind: "eon"; mission: EonMission; events: readonly EonSingleEvent[]; notes?: Notes }
  | { kind: "direct"; conditions: readonly (readonly string[])[]; twoConditions?: boolean; notes?: Notes }
  | { kind: "drawing"; paths: readonly string[]; notes?: Notes }
  | { kind: "visual"; order: readonly string[]; choices: readonly string[]; ready?: boolean; notes?: Notes };

export type AmandaObservation = {
  outcome: string; format: string; access: string; support: string; note: string;
  probes?: Notes; attempts?: readonly AmandaAttempt[];
};
export type AmandaNoteField = "outcome" | "format" | "access" | "support" | "note";
export const blankAmandaObservation: AmandaObservation = { outcome: "", format: "", access: "", support: "", note: "" };

export function addAmandaEonEvent(attempt: AmandaAttempt, event: EonSingleEvent): AmandaAttempt {
  if (attempt.kind !== "eon") return attempt;
  const play = eonSinglePlay(attempt.mission, attempt.events);
  if (advanceEonPlay(attempt.mission, play, event) === play) return attempt;
  return { ...attempt, events: [...attempt.events, event] };
}

export function addAmandaDirectTap(attempt: AmandaAttempt, choice: string): AmandaAttempt {
  if (attempt.kind !== "direct") return attempt;
  const last = attempt.conditions.at(-1);
  if (!last || last.length >= 24) return attempt;
  return { ...attempt, conditions: [...attempt.conditions.slice(0, -1), [...last, choice]] };
}

export function showAmandaSecondCondition(attempt: AmandaAttempt): AmandaAttempt {
  if (attempt.kind !== "direct" || !attempt.twoConditions || attempt.conditions.length !== 1) return attempt;
  return { ...attempt, conditions: [...attempt.conditions, []] };
}

export function hasAmandaRecord(entry?: AmandaObservation): boolean {
  return Boolean(entry && ([entry.outcome, entry.format, entry.access, entry.support, entry.note,
    ...Object.values(entry.probes ?? {})].some(value => value.trim() !== "") || entry.attempts?.length));
}

export function amandaRecordState(entry: AmandaObservation | undefined, visited = true): string {
  return entry?.outcome || (hasAmandaRecord(entry) ? "Anotação parcial · desfecho não registrado" : visited ? "Sem registro nesta etapa" : "Etapa não alcançada");
}
