import { hasScreenResponse, type StepInteraction } from "./interaction";

export const amandaOutcomes = [
  "Observado após convite", "Observado espontaneamente", "Observado com apoio",
  "Não demonstrou nesta oportunidade", "Sem oportunidade de observar",
  "Preferiu parar ou não realizar", "Não aplicado · etapa pulada",
] as const;
export const amandaSkippedOutcome = "Não aplicado · etapa pulada";
/** Agrupa só para facilitar a leitura na tela; todos os desfechos continuam neutros e sem pontuação. */
export const amandaOutcomeGroups = [
  { label: "Observei", options: ["Observado após convite", "Observado espontaneamente", "Observado com apoio"] },
  { label: "Não observei nesta vez", options: ["Não demonstrou nesta oportunidade", "Sem oportunidade de observar"] },
  { label: "Respeitar a escolha", options: ["Preferiu parar ou não realizar"] },
] as const;
export type AmandaObservation = {
  outcome: string; format: string; access: string; support: string; note: string;
  /** Anotações das oportunidades de observação do bloco, por identificador. */
  probes?: Readonly<Record<string, string>>;
};
export type AmandaNoteField = "outcome" | "format" | "access" | "support" | "note";
export const blankAmandaObservation: AmandaObservation = { outcome: "", format: "", access: "", support: "", note: "" };
export const hasAmandaRecord = (entry?: AmandaObservation) => Boolean(entry && [entry.outcome, entry.format, entry.access, entry.support, entry.note,
  ...Object.values(entry.probes ?? {})].some(value => value.trim() !== ""));
export function amandaRecordState(entry: AmandaObservation | undefined, visited = true, screen?: StepInteraction): string {
  return entry?.outcome || (hasAmandaRecord(entry) || hasScreenResponse(screen) ? "Anotação parcial · desfecho não registrado" : visited ? "Sem registro nesta etapa" : "Etapa não alcançada");
}

export type AmandaTally = { total: number; recorded: number; skipped: number; partial: number; missing: number; ahead: number };
/** Contagem de preenchimento da etapa, incluindo registros da tela. Não é escore, nem avalia a criança. */
export function amandaTally(stepIds: readonly string[], records: Record<string, AmandaObservation>, furthest: number, interactions: Readonly<Record<string, StepInteraction>> = {}): AmandaTally {
  const tally: AmandaTally = { total: stepIds.length, recorded: 0, skipped: 0, partial: 0, missing: 0, ahead: 0 };
  stepIds.forEach((id, position) => {
    const entry = records[id];
    if (entry?.outcome === amandaSkippedOutcome) tally.skipped++;
    else if (entry?.outcome) tally.recorded++;
    else if (hasAmandaRecord(entry) || hasScreenResponse(interactions[id])) tally.partial++;
    else if (position <= furthest) tally.missing++;
    else tally.ahead++;
  });
  return tally;
}
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export function amandaTallyLabel(t: AmandaTally): string {
  return [
    plural(t.recorded, "etapa com desfecho", "etapas com desfecho"),
    t.skipped && plural(t.skipped, "pulada", "puladas"),
    t.partial && plural(t.partial, "com anotação parcial", "com anotação parcial"),
    t.missing && plural(t.missing, "sem registro", "sem registro"),
    t.ahead && plural(t.ahead, "ainda por vir", "ainda por vir"),
  ].filter(Boolean).join(" · ");
}
