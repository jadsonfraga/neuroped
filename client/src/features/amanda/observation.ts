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
  { label: "Não observei nesta vez", options: ["Não demonstrou nesta oportunidade", "Sem oportunidade de observar"] },
  { label: "Aplicação não concluída", options: ["Barreira de acesso à resposta", "Interrompido antes de concluir"] },
  { label: "Respeitar a escolha", options: ["Preferiu parar ou não realizar"] },
] as const;
/** Nova tentativa, com apoio, registrada à parte para nunca se misturar à tentativa inicial. */
export type AmandaRetry = { outcome: string; support: string; note: string };
export const amandaRetryOutcomes = ["Observado com apoio", "Não observado com apoio"] as const;
export const amandaNoSupport = "Sem apoio adicional";
export type AmandaObservation = { outcome: string; format: string; access: string; support: string; note: string; responseTiming?: string; retry?: AmandaRetry;
  /** Anotações das oportunidades de observação do bloco, por identificador. */
  probes?: Readonly<Record<string, string>>;
};
export const blankAmandaObservation: AmandaObservation = { outcome: "", format: "", access: "", support: "", note: "" };
export const blankAmandaRetry: AmandaRetry = { outcome: "", support: "", note: "" };
const hasRetryRecord = (retry?: AmandaRetry) => Boolean(retry && Object.values(retry).some(value => value.trim() !== ""));
export const hasAmandaRecord = (entry?: AmandaObservation) => Boolean(entry && (
  [entry.outcome, entry.format, entry.access, entry.support, entry.note, entry.responseTiming ?? "", ...Object.values(entry.probes ?? {})].some(value => value.trim() !== "") || hasRetryRecord(entry.retry)
));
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

export const amandaHasSupport = (support: string) => support !== "" && support !== amandaNoSupport;
const hasSupport = amandaHasSupport;
const lower = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** Pendências da tentativa inicial, independentes da nova tentativa. */
export function amandaInitialIssues(entry?: AmandaObservation): string[] {
  if (!entry?.outcome) return [];
  const issues: string[] = [];
  const observed = (amandaObservedOutcomes as readonly string[]).includes(entry.outcome);
  if (observed && !entry.note.trim()) issues.push("Descreva o que a criança fez: um fato observável.");
  if (entry.outcome === "Observado com apoio" && !hasSupport(entry.support)) issues.push("Registre qual apoio foi oferecido.");
  if (entry.outcome === "Observado espontaneamente" && hasSupport(entry.support)) {
    issues.push("Desfecho espontâneo não combina com apoio oferecido: ajuste o desfecho ou o apoio.");
  }
  if (entry.outcome === "Observado após convite" && hasSupport(entry.support)) {
    if (!entry.responseTiming || entry.responseTiming === "Não foi possível determinar") issues.push("Concilie desfecho, apoio e momento da resposta: indique se a resposta veio antes ou depois do apoio.");
    else if (entry.responseTiming === "Depois do apoio") issues.push("O desfecho observado após convite não combina com resposta depois do apoio: revise o desfecho ou o momento da resposta.");
  }
  if (entry.outcome === "Observado com apoio" && entry.responseTiming === "Antes do apoio") {
    issues.push("O desfecho observado com apoio não combina com resposta antes do apoio: revise o desfecho ou o momento da resposta.");
  }
  if (observed && entry.format === "Sem resposta") {
    issues.push("Fato observado não combina com a forma de resposta «Sem resposta»: ajuste uma das duas.");
  }
  if (entry.outcome === amandaNotDemonstrated && entry.access !== amandaUnderstandingConfirmed) {
    issues.push("Confirme a compreensão da instrução; se não foi possível, registre barreira de acesso ou ausência de oportunidade.");
  }
  if (entry.outcome === amandaNotDemonstrated && !entry.note.trim()) issues.push("Descreva a oportunidade oferecida e o que ocorreu.");
  return issues;
}

/** Pendências da nova tentativa, independentes da elegibilidade da inicial. */
export function amandaRetryIssues(entry?: AmandaObservation): string[] {
  const retry = entry?.retry;
  if (!entry || !hasRetryRecord(retry) || !retry) return [];
  const issues: string[] = [];
  if (!entry.outcome) issues.push("Registre a tentativa inicial antes da nova tentativa com apoio.");
  if (entry.outcome === amandaSkippedOutcome) issues.push("A etapa está registrada como não aplicada: não há tentativa inicial para reapresentar.");
  if (entry.outcome === "Preferiu parar ou não realizar") {
    issues.push("A tentativa inicial registra recusa («Preferiu parar ou não realizar»): para respeitar a recusa, a nova tentativa fica fora da prévia e segue visível na revisão para decisão médica.");
  }
  if (!retry.outcome) issues.push("Escolha o desfecho da nova tentativa com apoio.");
  if (!hasSupport(retry.support)) issues.push("Registre qual apoio foi oferecido na nova tentativa.");
  if (retry.outcome === "Observado com apoio" && !retry.note.trim()) issues.push("Descreva o fato observado na nova tentativa.");
  return issues;
}

/**
 * Pendências que impedem um registro de entrar na prévia do laudo. Não bloqueiam a aplicação:
 * a aplicadora pode seguir, e a revisão médica mostra o que falta.
 */
export function amandaRecordIssues(entry?: AmandaObservation): string[] {
  return [...amandaInitialIssues(entry), ...amandaRetryIssues(entry)];
}

/** Só observação com fato descrito, ou não demonstração com oportunidade e compreensão confirmadas, vira achado elegível. */
export function amandaFindingEligible(entry?: AmandaObservation): boolean {
  if (!entry?.outcome) return false;
  const kind = (amandaObservedOutcomes as readonly string[]).includes(entry.outcome) || entry.outcome === amandaNotDemonstrated;
  return kind && amandaInitialIssues(entry).length === 0;
}

/**
 * A nova tentativa é avaliada por si: precisa de tentativa inicial registrada (não órfã), apoio real e fato descrito.
 * Não depende da elegibilidade da inicial e não diz nada sobre ela.
 */
export function amandaRetryEligible(entry?: AmandaObservation): boolean {
  const retry = entry?.retry;
  return Boolean(retry && retry.outcome === "Observado com apoio" && amandaRetryIssues(entry).length === 0);
}

const sentence = (text: string) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t ? (/[.!?]$/.test(t) ? t : t + ".") : "";
};

const LIMIT = "Observação da equipe neste encontro; a frequência em outros contextos permanece indeterminada.";
const NOTE_LABEL = "Anotação livre da aplicadora";
const TOUCH_CAVEAT = "Toques na tela sem autor confirmado não foram atribuídos à criança.";

/**
 * Texto de prévia de um achado para revisão médica: atividade, desfecho, anotação livre (rotulada como tal),
 * forma de resposta, apoio, compreensão, autoria e limite de interpretação. Sem rótulo diagnóstico, escore ou generalização.
 */
export function amandaFindingText(step: { title: string; source: string }, entry: AmandaObservation, screenEventsWithoutAuthor = false): string {
  const note = sentence(entry.note);
  const parts = [
    `${step.title} (${step.source}): ${lower(entry.outcome)}.`,
    note && `${NOTE_LABEL}: ${note}`,
    entry.format ? `Forma de resposta: ${entry.format.toLowerCase()}.` : "",
    entry.support ? `Apoio: ${entry.support.toLowerCase()}.` : "",
    entry.responseTiming ? `Momento da resposta: ${entry.responseTiming.toLowerCase()}.` : "",
    entry.access ? `Compreensão da instrução: ${entry.access.toLowerCase()}.` : "",
    screenEventsWithoutAuthor ? TOUCH_CAVEAT : "",
    LIMIT,
  ];
  return parts.filter(Boolean).join(" ");
}

function retryFindingText(step: { title: string; source: string }, retry: AmandaRetry, screenEventsWithoutAuthor: boolean): string {
  const note = sentence(retry.note);
  return [
    `${step.title} (${step.source}): nova tentativa, com apoio: ${lower(retry.outcome)}.`,
    `Apoio: ${retry.support.toLowerCase()}.`,
    note && `${NOTE_LABEL}: ${note}`,
    "Este achado descreve apenas a reapresentação e não descreve a tentativa inicial.",
    screenEventsWithoutAuthor ? TOUCH_CAVEAT : "",
    LIMIT,
  ].filter(Boolean).join(" ");
}

export type AmandaFinding = { id: string; title: string; text: string };
const retryTitle = (title: string) => `${title} · nova tentativa com apoio`;
/** Achados elegíveis da etapa, por tentativa: a inicial e, à parte, a nova tentativa com apoio. */
export function amandaFindings(step: { id: string; title: string; source: string }, entry: AmandaObservation | undefined, screenEventsWithoutAuthor = false): AmandaFinding[] {
  if (!entry) return [];
  const found: AmandaFinding[] = [];
  if (amandaFindingEligible(entry)) found.push({ id: step.id, title: step.title, text: amandaFindingText(step, entry, screenEventsWithoutAuthor) });
  if (entry.retry && amandaRetryEligible(entry)) {
    found.push({ id: `${step.id}:apoio`, title: retryTitle(step.title), text: retryFindingText(step, entry.retry, screenEventsWithoutAuthor) });
  }
  return found;
}

export type AmandaGap = { id: string; title: string; reason: string };
/** Desfechos em que a aplicação não terminou como proposta; a anotação livre é observação parcial, não desfecho. */
const partialOutcomes = ["Interrompido antes de concluir", "Preferiu parar ou não realizar", "Barreira de acesso à resposta"];
const PARTIAL_NOTICE = "Há observação parcial no texto livre da aplicadora; ela não altera o desfecho da aplicação.";
/** Lacunas por tentativa: a inicial e a reapresentação aparecem separadas, cada uma com o próprio motivo. */
export function amandaAttemptGaps(step: { id: string; title: string }, entry: AmandaObservation | undefined, visited = true, screen?: StepInteraction): AmandaGap[] {
  const gaps: AmandaGap[] = [];
  if (!amandaFindingEligible(entry)) {
    const issues = amandaInitialIssues(entry);
    let reason = issues.length ? issues.join(" ") : amandaRecordState(entry, visited, screen);
    if (!issues.length && entry?.outcome && partialOutcomes.includes(entry.outcome) && entry.note.trim()) {
      reason += " · há observação parcial da aplicadora na revisão da etapa; ela não entra na prévia.";
    }
    gaps.push({ id: step.id, title: step.title, reason });
  }
  if (entry && hasRetryRecord(entry.retry) && !amandaRetryEligible(entry)) {
    const issues = amandaRetryIssues(entry);
    gaps.push({ id: `${step.id}:apoio`, title: retryTitle(step.title), reason: issues.length ? issues.join(" ") : `${entry.retry?.outcome}: fica fora da prévia.` });
  }
  return gaps;
}

export type AmandaReviewFact = { label: string; text: string };
/** O que ficou sem observação em cada desfecho, sem afirmar que nada foi observado. */
const unobserved: Record<string, string> = {
  [amandaNotDemonstrated]: "A ação proposta não foi demonstrada nesta oportunidade",
  "Sem oportunidade de observar": "A ação proposta, por falta de oportunidade nesta vez",
  "Barreira de acesso à resposta": "A resposta pela via proposta, por barreira de acesso",
  "Interrompido antes de concluir": "A conclusão da atividade, interrompida antes do fim",
  "Preferiu parar ou não realizar": "A atividade completa, por escolha da criança, respeitada",
  [amandaSkippedOutcome]: "A etapa, que não foi aplicada",
};
/** A forma de resposta e a autoria dos toques descrevem informações distintas da sessão. */
export function amandaReviewFacts(entry: AmandaObservation | undefined, screenEventsWithoutAuthor = false): AmandaReviewFact[] {
  const facts: AmandaReviewFact[] = [
    { label: "O que aconteceu", text: entry?.outcome || "Sem registro nesta etapa" },
    { label: "Forma de resposta", text: entry?.format || "Não registrada" },
    { label: "Com que apoio", text: entry?.support || "Não registrado" },
  ];
  if (screenEventsWithoutAuthor) facts.push({ label: "Autoria dos toques", text: "Toques na tela compartilhada não identificam quem tocou." });
  const partial = Boolean(entry?.outcome && partialOutcomes.includes(entry.outcome));
  // Interrupção, recusa e barreira: o desfecho da aplicação e a observação parcial são informações distintas.
  if (partial && entry) facts.push({ label: "Desfecho da aplicação", text: entry.outcome });
  if (partial && entry?.note.trim()) facts.push({ label: "Observação parcial", text: PARTIAL_NOTICE });
  if (entry?.outcome && unobserved[entry.outcome]) facts.push({ label: "O que não pôde ser observado", text: `${unobserved[entry.outcome]} (${entry.outcome}).` });
  if (entry?.responseTiming) facts.push({ label: "Momento da resposta", text: entry.responseTiming });
  if (entry?.access) facts.push({ label: "Compreensão da instrução", text: entry.access });
  if (entry?.note.trim()) facts.push({ label: "Texto livre da aplicadora", text: entry.note });
  const retry = entry?.retry;
  if (retry && hasRetryRecord(retry)) {
    facts.push({ label: "Nova tentativa, com apoio", text: [retry.outcome || "Desfecho não registrado", retry.support && `Apoio: ${retry.support}`, retry.note.trim() && `Texto livre: ${retry.note.trim()}`].filter(Boolean).join(" · ") });
  }
  return facts;
}

/** Contexto de acesso informado na preparação. Logística, não desempenho; sem equivalência entre vias. */
export const amandaHabitualModes = ["Fala", "Gesto ou olhar", "Apontar ou tocar", "CAA habitual", "Escrita", "Ainda não sei"] as const;
export const amandaResources = [
  "Tablet carregado, com brilho confortável",
  "Cuidador presente",
  "Dispositivo de CAA habitual da criança",
  "Papel e lápis para resposta escrita",
  "Espaço calmo, sem outras telas",
] as const;
export function amandaPreparationText(mode: string, resources: readonly string[], unavailable: readonly string[] = []): string {
  if (!mode && !resources.length && !unavailable.length) return "Não informado na preparação.";
  return [
    mode && `Modo de resposta habitual informado: ${mode}.`,
    resources.length && `Recursos disponíveis: ${resources.map(r => r.charAt(0).toLowerCase() + r.slice(1)).join("; ")}.`,
    unavailable.length && `Recursos indisponíveis: ${unavailable.map(r => r.charAt(0).toLowerCase() + r.slice(1)).join("; ")}.`,
    "Contexto de acesso informado antes da aplicação; não é desempenho.",
  ].filter(Boolean).join(" ");
}
