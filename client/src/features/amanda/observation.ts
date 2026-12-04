import { hasScreenResponse, type StepInteraction } from "./interaction";

export const amandaOutcomes = [
  "Observado após convite", "Observado espontaneamente", "Observado com apoio",
  "Não demonstrou nesta oportunidade", "Sem oportunidade de observar", "Barreira de acesso à resposta",
  "Interrompido antes de concluir", "Preferiu parar ou não realizar", "Não aplicado · etapa pulada",
] as const;
export const amandaObservedOutcomes = ["Observado após convite", "Observado espontaneamente", "Observado com apoio"] as const;
export const amandaNotDemonstrated = "Não demonstrou nesta oportunidade";
export const amandaUnderstandingConfirmed = "Compreensão suficiente nesta tarefa";
export const amandaSkippedOutcome = "Não aplicado · etapa pulada";
/** Agrupa só para facilitar a leitura na tela; todos os desfechos continuam neutros e sem pontuação. */
export const amandaOutcomeGroups = [
  { label: "Observei", options: ["Observado após convite", "Observado espontaneamente", "Observado com apoio"] },
  { label: "Não observei nesta vez", options: ["Não demonstrou nesta oportunidade", "Sem oportunidade de observar", "Barreira de acesso à resposta", "Interrompido antes de concluir"] },
  { label: "Respeitar a escolha", options: ["Preferiu parar ou não realizar"] },
] as const;
export type AmandaObservation = { outcome: string; format: string; access: string; support: string; note: string };
export const blankAmandaObservation: AmandaObservation = { outcome: "", format: "", access: "", support: "", note: "" };
export const hasAmandaRecord = (entry?: AmandaObservation) => Boolean(entry && Object.values(entry).some(value => value.trim() !== ""));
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

/**
 * Pendências que impedem um registro de entrar na prévia do laudo. Não bloqueiam a aplicação:
 * a aplicadora pode seguir, e a revisão médica mostra o que falta.
 */
export function amandaRecordIssues(entry?: AmandaObservation): string[] {
  if (!entry?.outcome) return [];
  const issues: string[] = [];
  const observed = (amandaObservedOutcomes as readonly string[]).includes(entry.outcome);
  if (observed && !entry.note.trim()) issues.push("Descreva o que a criança fez: um fato observável.");
  if (entry.outcome === "Observado com apoio" && (!entry.support || entry.support === "Sem apoio adicional")) {
    issues.push("Registre qual apoio foi oferecido.");
  }
  if (entry.outcome === amandaNotDemonstrated && entry.access !== amandaUnderstandingConfirmed) {
    issues.push("Confirme a compreensão da instrução; se não foi possível, registre barreira de acesso ou ausência de oportunidade.");
  }
  if (entry.outcome === amandaNotDemonstrated && !entry.note.trim()) issues.push("Descreva a oportunidade oferecida e o que ocorreu.");
  return issues;
}

/** Só observação com fato descrito, ou não demonstração com oportunidade e compreensão confirmadas, vira achado elegível. */
export function amandaFindingEligible(entry?: AmandaObservation): boolean {
  if (!entry?.outcome) return false;
  const kind = (amandaObservedOutcomes as readonly string[]).includes(entry.outcome) || entry.outcome === amandaNotDemonstrated;
  return kind && amandaRecordIssues(entry).length === 0;
}

const sentence = (text: string) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t ? (/[.!?]$/.test(t) ? t : t + ".") : "";
};

/**
 * Texto de prévia de um achado para revisão médica: atividade, desfecho, fato descrito, forma de resposta,
 * apoio, compreensão, autoria e limite de interpretação. Sem rótulo diagnóstico, escore ou generalização.
 */
export function amandaFindingText(step: { title: string; source: string }, entry: AmandaObservation, screenEventsWithoutAuthor = false): string {
  const parts = [
    `${step.title} (${step.source}): ${entry.outcome.charAt(0).toLowerCase()}${entry.outcome.slice(1)}.`,
    sentence(entry.note),
    entry.format ? `Forma de resposta: ${entry.format.toLowerCase()}.` : "",
    entry.support ? `Apoio: ${entry.support.toLowerCase()}.` : "",
    entry.access ? `Compreensão da instrução: ${entry.access.toLowerCase()}.` : "",
    screenEventsWithoutAuthor ? "Toques na tela sem autor confirmado não foram atribuídos à criança." : "",
    "Observação da equipe neste encontro; a frequência em outros contextos permanece indeterminada.",
  ];
  return parts.filter(Boolean).join(" ");
}
