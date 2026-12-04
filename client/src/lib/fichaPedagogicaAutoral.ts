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
