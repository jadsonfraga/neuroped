import type { ScaleResponseItem } from "@/lib/scaleResponseReport";

/**
 * Converte o pré-retorno familiar em perguntas e respostas por extenso para a
 * ponte única de gravação no prontuário (SaveToPatient). Grava só o relato da
 * família, campo a campo, como foi escolhido na tela. O paciente é a ficha
 * escolhida no seletor; o nome digitado livremente não é copiado. Os pontos de
 * alerta e positivos do resumo são apoio de leitura da tela e não entram aqui.
 */
export const PRE_RETORNO_PRONTUARIO_INSTRUMENT_ID = "pre-retorno-familiar";
export const PRE_RETORNO_PRONTUARIO_INSTRUMENT_VERSION = "pre-retorno-v1";
export const PRE_RETORNO_PRONTUARIO_TITLE = "Pré-retorno familiar";

export interface PreRetornoProntuarioInput {
  idade: string;
  ultimaConsulta: string;
  motivo: string;
  evolucao: string;
  sono: string;
  comportamento: string;
  escola: string;
  alimentacao: string;
  comunicacao: string;
  crises: string;
  medicacao: string;
  sintomasTratamento?: string;
  duvida: string;
  prioridade: string;
  observacoes: string;
}

const FIELDS: ReadonlyArray<{ id: string; key: keyof PreRetornoProntuarioInput; question: string; empty: string }> = [
  { id: "idade", key: "idade", question: "Idade informada", empty: "Não informada" },
  { id: "ultima-consulta", key: "ultimaConsulta", question: "Última consulta", empty: "Não informada" },
  { id: "motivo", key: "motivo", question: "Motivo do retorno", empty: "Não informado" },
  { id: "evolucao", key: "evolucao", question: "Evolução geral", empty: "Não informada" },
  { id: "sono", key: "sono", question: "Sono", empty: "Não informado" },
  { id: "comportamento", key: "comportamento", question: "Comportamento", empty: "Não informado" },
  { id: "escola", key: "escola", question: "Escola", empty: "Não informada" },
  { id: "alimentacao", key: "alimentacao", question: "Alimentação", empty: "Não informada" },
  { id: "comunicacao", key: "comunicacao", question: "Comunicação", empty: "Não informada" },
  { id: "crises", key: "crises", question: "Crises epilépticas", empty: "Não informado" },
  { id: "medicacao", key: "medicacao", question: "Medicação", empty: "Não informado" },
  { id: "sintomas-tratamento", key: "sintomasTratamento", question: "Sintomas ou efeitos percebidos pela família", empty: "Não informado" },
  { id: "duvida", key: "duvida", question: "Dúvida principal da família", empty: "Não informada" },
  { id: "prioridade", key: "prioridade", question: "Prioridade de hoje", empty: "Não informada" },
  { id: "observacoes", key: "observacoes", question: "Observações livres", empty: "Sem observações adicionais." },
];

export const PRE_RETORNO_PRONTUARIO_ITEM_IDS: readonly string[] = [...FIELDS.map((field) => field.id), "natureza"];

export function buildPreRetornoProntuarioItems(record: PreRetornoProntuarioInput): ScaleResponseItem[] {
  return [
    ...FIELDS.map((field) => {
      const value = String(record[field.key] ?? "").trim();
      return { question: field.question, answer: value || field.empty };
    }),
    {
      question: "Natureza do registro",
      answer: "Relato familiar pré-retorno; não substitui avaliação médica nem orienta ajuste de dose.",
    },
  ];
}
