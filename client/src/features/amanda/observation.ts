export const amandaOutcomes = [
  "Observado após convite", "Observado espontaneamente", "Observado com apoio",
  "Não demonstrou nesta oportunidade", "Sem oportunidade de observar",
  "Preferiu parar ou não realizar", "Não aplicado · etapa pulada",
] as const;
export type AmandaObservation = { outcome: string; format: string; access: string; support: string; note: string };
export const blankAmandaObservation: AmandaObservation = { outcome: "", format: "", access: "", support: "", note: "" };
export const hasAmandaRecord = (entry?: AmandaObservation) => Boolean(entry && Object.values(entry).some(value => value.trim() !== ""));
export function amandaRecordState(entry?: AmandaObservation): string {
  return entry?.outcome || (hasAmandaRecord(entry) ? "Anotação parcial · desfecho não registrado" : "Sem registro nesta etapa");
}
