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
export type AmandaObservation = { outcome: string; format: string; access: string; support: string; note: string };
export const blankAmandaObservation: AmandaObservation = { outcome: "", format: "", access: "", support: "", note: "" };
export const hasAmandaRecord = (entry?: AmandaObservation) => Boolean(entry && Object.values(entry).some(value => value.trim() !== ""));
/** `captured`: a tela infantil registrou toques ou ações nesta etapa, mesmo sem anotação da aplicadora. */
export function amandaRecordState(entry: AmandaObservation | undefined, visited = true, captured = false): string {
  return entry?.outcome || (hasAmandaRecord(entry) || captured ? "Anotação parcial · desfecho não registrado" : visited ? "Sem registro nesta etapa" : "Etapa não alcançada");
}

export type AmandaTally = { total: number; recorded: number; skipped: number; partial: number; missing: number; ahead: number };
/** Contagem de preenchimento do registro pela aplicadora. Não é escore, nem avalia a criança. */
/** `captured`: ids de etapas em que a tela infantil registrou algo, mesmo sem anotação da aplicadora. */
export function amandaTally(stepIds: readonly string[], records: Record<string, AmandaObservation>, furthest: number, captured: readonly string[] = []): AmandaTally {
  const tally: AmandaTally = { total: stepIds.length, recorded: 0, skipped: 0, partial: 0, missing: 0, ahead: 0 };
  stepIds.forEach((id, position) => {
    const entry = records[id];
    if (entry?.outcome === amandaSkippedOutcome) tally.skipped++;
    else if (entry?.outcome) tally.recorded++;
    else if (hasAmandaRecord(entry) || captured.includes(id)) tally.partial++;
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
