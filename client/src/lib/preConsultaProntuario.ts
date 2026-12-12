import type { ScaleResponseItem } from "@/lib/scaleResponseReport";
import {
  formatAgeLabel,
  preConsultaQueixas,
  type PreConsultaRecommendation,
  type PreConsultaRecord,
} from "@/lib/preConsultaCore";

/**
 * Transforma a pré-consulta guiada em perguntas e respostas por extenso para o
 * mecanismo único de gravação no prontuário (SaveToPatient). O paciente é
 * identificado pela ficha escolhida no seletor; o nome digitado livremente no
 * formulário não é copiado para o registro, evitando divergência de identidade.
 * Nada aqui pontua, classifica ou interpreta: é um registro preparatório.
 */
export const PRE_CONSULTA_PRONTUARIO_INSTRUMENT_ID = "pre-consulta-guiada";
export const PRE_CONSULTA_PRONTUARIO_INSTRUMENT_VERSION = "pre-consulta-v1";
export const PRE_CONSULTA_PRONTUARIO_TITLE = "Pré-consulta guiada";

export interface PreConsultaProntuarioLabels {
  respondente: string;
  contexto: string;
}

export function buildPreConsultaProntuarioItems(
  record: Pick<PreConsultaRecord, "idadeMeses" | "queixa" | "observacoes">,
  recommendations: readonly PreConsultaRecommendation[],
  labels: PreConsultaProntuarioLabels,
): ScaleResponseItem[] {
  const queixa =
    preConsultaQueixas.find((item) => item.id === record.queixa)?.label ?? record.queixa;
  const sugeridos = recommendations
    .filter((item) => item.scale)
    .map((item) => `${item.label}: ${item.scale?.name}${item.scale?.fullName ? ` — ${item.scale.fullName}` : ""}`)
    .join("\n");
  const observacoes = record.observacoes?.trim();
  return [
    { question: "Idade informada", answer: formatAgeLabel(record.idadeMeses) },
    { question: "Queixa principal", answer: queixa },
    { question: "Respondente", answer: labels.respondente },
    { question: "Contexto do atendimento", answer: labels.contexto },
    { question: "Observações da recepção/família", answer: observacoes || "Não informadas." },
    {
      question: "Questionários sugeridos pelo Filtro Inteligente",
      answer: sugeridos || "Nenhuma opção liberada para este perfil; revisar os critérios clínicos.",
    },
    {
      question: "Natureza do registro",
      answer: "Registro preparatório da pré-consulta, não diagnóstico.",
    },
  ];
}

export const PRE_CONSULTA_PRONTUARIO_ITEM_IDS = [
  "idade",
  "queixa",
  "respondente",
  "contexto",
  "observacoes",
  "questionarios-sugeridos",
  "natureza",
] as const;
