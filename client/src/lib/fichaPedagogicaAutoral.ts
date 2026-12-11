// A rota e o ID normalizado historicamente persistido não mudam com a redação.
export const PEDAGOGICAL_TITLE = "Ficha pedagógica autoral";
export const PEDAGOGICAL_LIMITS =
  "Observação descritiva de leitura, escrita e matemática. Ficha autoral, não padronizada, sem escore normativo.";
export const PEDAGOGICAL_INSTRUMENT_ID = "tde-2-adaptado";
export const PEDAGOGICAL_INSTRUMENT_VERSION = "ficha-pedagogica-v2";

export type PedagogicalAnswer = 0 | 1 | 2 | "not_observed";
export const PEDAGOGICAL_ANSWERS = [0, 1, 2, "not_observed"] as const;
const labels: Record<PedagogicalAnswer, string> = {
  0: "Não consegue",
  1: "Com dificuldade",
  2: "Consegue",
  not_observed: "Não observado",
};

export function pedagogicalAnswerLabel(answer: PedagogicalAnswer | undefined): string {
  return answer === undefined ? "Sem registro nesta aplicação" : labels[answer];
}

export function canReviewPedagogicalAnswers(answers: Readonly<Record<string, PedagogicalAnswer>>): boolean {
  // Zero é uma resposta válida e distinta da ausência de observação.
  return Object.values(answers).some(answer => PEDAGOGICAL_ANSWERS.some(option => option === answer));
}

// ── Idade cronológica, faixa do material e escolaridade (PED-01) ──

/** A ficha cobre de 4 a 14 anos, do primeiro ao último material. */
export const PEDAGOGICAL_AGE_COVERAGE = { min: 4, max: 14 } as const;

export interface AgeBand {
  min: number;
  max: number;
}

/** Aceita "7", " 7 anos " e "7a". Recusa decimais, texto e valores fora de 0–120. */
export function parseChildAgeYears(raw: string): number | null {
  const match = /^\s*(\d{1,3})\s*(anos?|a)?\s*$/i.exec(raw);
  if (!match) return null;
  const years = Number(match[1]);
  return years <= 120 ? years : null;
}

export function isAgeWithinBand(ageYears: number, band: AgeBand): boolean {
  return ageYears >= band.min && ageYears <= band.max;
}

export type StartBlockReason = "idade_ausente" | "idade_fora_da_ficha" | "faixa_incompativel";

/**
 * Motivo que impede iniciar a aplicação. A faixa do material não é decidida em
 * silêncio: se a idade cronológica cair fora dela, é preciso justificar por escrito.
 */
export function startBlockReason(input: {
  ageYears: number | null;
  band: AgeBand;
  justification: string;
}): StartBlockReason | null {
  if (input.ageYears === null) return "idade_ausente";
  if (input.ageYears < PEDAGOGICAL_AGE_COVERAGE.min || input.ageYears > PEDAGOGICAL_AGE_COVERAGE.max) {
    return "idade_fora_da_ficha";
  }
  if (!isAgeWithinBand(input.ageYears, input.band) && input.justification.trim() === "") {
    return "faixa_incompativel";
  }
  return null;
}

// ── Origem da informação por item ──

export const PEDAGOGICAL_ORIGINS = ["observada", "relatada_familia", "relatada_escola", "relatada_outra"] as const;
export type PedagogicalOrigin = (typeof PEDAGOGICAL_ORIGINS)[number];

const originLabels: Record<PedagogicalOrigin, string> = {
  observada: "Observada pelo profissional",
  relatada_familia: "Relatada pela família",
  relatada_escola: "Relatada pela escola",
  relatada_outra: "Relatada por outra fonte",
};

export function pedagogicalOriginLabel(origin: PedagogicalOrigin): string {
  return originLabels[origin];
}

/** Respostas pontuadas (0, 1, 2) dizem de onde veio a informação. "Não observado" não pontua. */
export function requiresOrigin(answer: PedagogicalAnswer | undefined): boolean {
  return answer === 0 || answer === 1 || answer === 2;
}

/** Revisão parcial é permitida, mas toda resposta pontuada precisa de origem. */
export function canReviewPedagogicalRecord(
  answers: Readonly<Record<string, PedagogicalAnswer>>,
  origins: Readonly<Record<string, PedagogicalOrigin | undefined>>,
): boolean {
  if (!canReviewPedagogicalAnswers(answers)) return false;
  return Object.entries(answers).every(([key, answer]) => !requiresOrigin(answer) || origins[key] !== undefined);
}

/** Sufixo gravado no texto do item. A origem só acompanha respostas pontuadas. */
export function answerOriginSuffix(
  answer: PedagogicalAnswer | undefined,
  origin: PedagogicalOrigin | undefined,
): string {
  if (!requiresOrigin(answer) || origin === undefined) return "";
  return ` · origem: ${originLabels[origin].toLowerCase()}`;
}

// ── Contexto do registro ──

export interface PedagogicalContextRow {
  question: string;
  answer: string;
}

/** Idade, faixa e escolaridade viram linhas próprias do registro, nunca um campo misturado. */
export function pedagogicalContextRows(input: {
  ageYears: number;
  bandLabel: string;
  justification: string;
  schooling: string;
}): PedagogicalContextRow[] {
  const justification = input.justification.trim();
  const bandText = justification
    ? `${input.bandLabel} · idade fora da faixa · justificativa: ${justification}`
    : input.bandLabel;
  return [
    { question: "Contexto · idade cronológica", answer: `${input.ageYears} anos` },
    { question: "Contexto · faixa do material", answer: bandText },
    { question: "Contexto · escolaridade", answer: input.schooling.trim() || "Não informada" },
  ];
}

/**
 * Registros da ficha salvos antes da versão com origem por item. A origem deles
 * não pode ser inferida: ficam marcados como não registrada, sem presumir observação.
 */
export function fichaOriginLabel(
  instrumentId: string | null | undefined,
  instrumentVersion: string | null | undefined,
): string | null {
  if (instrumentId !== PEDAGOGICAL_INSTRUMENT_ID) return null;
  return instrumentVersion === PEDAGOGICAL_INSTRUMENT_VERSION ? null : "Origem não registrada";
}
