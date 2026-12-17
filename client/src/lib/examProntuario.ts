import type { ScaleResponseItem } from "@/lib/scaleResponseReport";

/**
 * Converte os registros que os exames guiados já mostram em "Revisar e
 * encerrar" em perguntas e respostas por extenso para o prontuário. Copia o
 * texto da tela sem resumir, pontuar ou concluir. Itens não examinados não
 * entram e não viram normalidade.
 */
export const EXAME_POR_IDADE_PRONTUARIO = {
  toolName: "Exame neurológico e mental por idade",
  instrumentId: "exame-por-idade",
  instrumentVersion: "roteiro-observacional-v1.4",
} as const;

export const EXAME_VIA_ASSISTENTE_PRONTUARIO = {
  toolName: "Exame via assistente",
  instrumentId: "exame-via-assistente",
  instrumentVersion: "assistente-observacional-v1",
} as const;

export interface ExamDescriptiveRecord {
  title: string;
  lines: string[];
}

export interface ExamStepRecord {
  step: string;
  status: string;
  note: string;
}

export function buildExamePorIdadeProntuarioItems(input: {
  ageLabel: string;
  descriptive: readonly ExamDescriptiveRecord[];
  records: readonly ExamStepRecord[];
}): ScaleResponseItem[] {
  const items: ScaleResponseItem[] = [];
  for (const { title, lines } of input.descriptive) {
    if (lines.length === 0) continue;
    items.push({ question: `Atividade guiada · ${title}`, answer: lines.join("\n") });
  }
  for (const record of input.records) {
    items.push({
      question: `Ficha médica · ${record.step}`,
      answer: record.note ? `${record.status}\n${record.note}` : record.status,
    });
  }
  if (items.length === 0) return [];
  return [{ question: "Faixa etária do roteiro", answer: input.ageLabel }, ...items];
}

export function buildExameViaAssistenteProntuarioItems(input: {
  ageLabel: string;
  mode: "presence" | "tablet";
  records: readonly ExamDescriptiveRecord[];
}): ScaleResponseItem[] {
  const items = input.records
    .filter(({ lines }) => lines.length > 0)
    .map(({ title, lines }) => ({ question: title, answer: lines.join("\n") }));
  if (items.length === 0) return [];
  return [
    { question: "Faixa etária do roteiro", answer: input.ageLabel },
    { question: "Modo de aplicação", answer: input.mode === "tablet" ? "Só tablet" : "Presencial com assistente" },
    ...items,
  ];
}
