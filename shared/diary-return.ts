/** Recorte descritivo para o retorno. Semântica do relato, não da revisão clínica. */
export const DIARY_RETURN_LIMIT = 8;
export const DIARY_RETURN_VIEW = "return-evidence";
export const DIARY_RETURN_TITLES = {
  "diario-escola": "Diário Escolar",
  "diario-aderencia": "Diário de aderência",
} as const;
export type ReturnDiaryId = keyof typeof DIARY_RETURN_TITLES;
export const DIARY_RETURN_STATUS = {
  "recorded": "Observação registrada",
  "not-observed": "Marcado como não observado",
  "outcome-missing": "Desfecho não informado",
} as const;
export interface DiaryReturnEvidence {
  id: string;
  diaryId: ReturnDiaryId;
  source: string;
  authorUserId: string;
  observedOn: string;
  recordedAt: string;
  status: keyof typeof DIARY_RETURN_STATUS;
  facts: { label: string; value: string }[];
}

const school = { ocorrencias: "Ocorrências", antecedente: "O que veio antes", intervencao: "Apoio da escola", notes: "Observações" };
const adherence = { plano: "Tipo de combinado", combinado: "Descrição do combinado", horario: "Horário observado", motivo: "Barreira relatada", notes: "Observações" };
const adherenceResponses = ["seguiu", "seguiu em parte", "não seguiu", "não observado"];

export function projectDiaryReturn(record: {
  id: string; diaryId: string; reportedBy: string; authorUserId: string;
  entryDate: string; createdAt: string; fields: Record<string, unknown>;
}): DiaryReturnEvidence {
  const isSchool = record.diaryId === "diario-escola";
  const facts = Object.entries(isSchool ? school : adherence).flatMap(([key, label]) => {
    const input = record.fields[key];
    return typeof input === "string" && input.trim() ? [{ label, value: input.trim() }] : [];
  });
  const allowedStatus = typeof record.fields.cumprimento === "string" && adherenceResponses.includes(record.fields.cumprimento);
  const outcome = !isSchool && allowedStatus ? String(record.fields.cumprimento) : "";
  if (outcome) facts.unshift({ label: "O que aconteceu", value: outcome });
  // Pontuações escolares, plano sem desfecho e valores antigos desconhecidos
  // não permitem afirmar observação positiva, negativa ou oportunidade ausente.
  const hasSchoolObservation = isSchool && facts.some(fact => fact.label === school.ocorrencias || fact.label === school.notes);
  return {
    id: record.id,
    diaryId: isSchool ? "diario-escola" : "diario-aderencia",
    source: record.reportedBy,
    authorUserId: record.authorUserId,
    observedOn: record.entryDate,
    recordedAt: record.createdAt,
    status: outcome === "não observado" ? "not-observed" : (hasSchoolObservation || outcome) ? "recorded" : "outcome-missing",
    facts,
  };
}
