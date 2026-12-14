/**
 * Regras puras do Ditado e Leitura (Por Faixa Etária), sem React.
 *
 * LEI-01: o que a criança vê não depende do desfecho. A criança só produz uma
 * resposta (toque, letras ou fala registrada pelo aplicador). O desfecho é uma
 * classificação validada pelo aplicador na revisão, nunca um efeito do toque.
 * Ausências (não respondeu, recusou, sem oportunidade, problema técnico) não são
 * erro e ficam fora do denominador dos itens efetivamente avaliados.
 *
 * LEI-02: progresso é tudo o que a sessão ainda não entregou ao registro. A tela
 * usa hasSessionProgress para decidir quando pedir confirmação.
 */

export const OUTCOMES = [
  "correspondente",
  "diferente",
  "nao_respondeu",
  "recusou",
  "sem_oportunidade",
  "problema_tecnico",
] as const;
export type Outcome = (typeof OUTCOMES)[number];

export const OUTCOME_LABELS: Record<Outcome, string> = {
  correspondente: "Correspondente",
  diferente: "Diferente",
  nao_respondeu: "Não respondeu",
  recusou: "Recusou",
  sem_oportunidade: "Sem oportunidade (não aplicado)",
  problema_tecnico: "Problema técnico ou de acesso",
};

/** Retorno à criança: o mesmo texto, ícone, cor e som para qualquer resposta. */
export const CHILD_FEEDBACK = { icon: "🌟", text: "Resposta guardada. Vamos para o próximo." } as const;

export interface ItemRecord {
  id: string;
  kind: "tap" | "say" | "build";
  /** Toque da interface (alternativa ou palavra montada). Não é registro validado. */
  touch: string | null;
  /** Fala registrada pelo aplicador em item de fala. Também não é desfecho. */
  spoken: boolean;
  /** Classificação validada pelo aplicador na revisão; null = pendente. */
  outcome: Outcome | null;
}

/** Retorno infantil: nunca depende do desfecho. */
export function childFeedbackFor(_record: ItemRecord): typeof CHILD_FEEDBACK {
  return CHILD_FEEDBACK;
}

/** Só correspondente e diferente são itens efetivamente avaliados. */
export function isEvaluated(outcome: Outcome | null): boolean {
  return outcome === "correspondente" || outcome === "diferente";
}

export interface RecordSummary {
  total: number;
  avaliados: number;
  acertos: number;
  naoAcertos: number;
  ausencias: number;
  pendentes: number;
}

export function summarizeRecords(records: readonly ItemRecord[]): RecordSummary {
  let acertos = 0;
  let naoAcertos = 0;
  let ausencias = 0;
  let pendentes = 0;
  for (const record of records) {
    if (record.outcome === null) pendentes += 1;
    else if (record.outcome === "correspondente") acertos += 1;
    else if (record.outcome === "diferente") naoAcertos += 1;
    else ausencias += 1;
  }
  return { total: records.length, avaliados: acertos + naoAcertos, acertos, naoAcertos, ausencias, pendentes };
}

/** A revisão só conclui quando cada item tem classificação validada. */
export function canConcludeReview(records: readonly ItemRecord[]): boolean {
  return records.length > 0 && records.every(record => record.outcome !== null);
}

/** Há progresso quando alguma resposta foi dada ou algum bloco foi validado. */
export function hasSessionProgress(blocks: readonly { records: readonly ItemRecord[]; validated: boolean }[]): boolean {
  return blocks.some(block => block.validated || block.records.some(record => record.touch !== null || record.spoken));
}
