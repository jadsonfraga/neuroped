/**
 * Circuito Amanda 60 — treino da aplicadora com exemplos 100% sintéticos.
 *
 * Antes da primeira aplicação real, a assistente classifica situações fictícias nos
 * oito desfechos do circuito. O gabarito fixa a definição operacional de cada
 * desfecho, para que o mesmo comportamento gere o mesmo registro com qualquer
 * aplicadora (reprodutibilidade entre aplicadores no nível da definição).
 *
 * Status: PROPOSTA aguardando aprovação do Dr. Jadson. As situações descrevem só
 * como registrar o apoio; não trazem marco, norma, idade esperada nem critério clínico.
 * A "concordância" mede o treino da aplicadora, nunca a criança.
 */
import { GOVERNANCE_OUTCOMES, type GovernanceOutcome } from "./circuito60Governanca";

export const TRAINING_STATUS = "proposta aguardando aprovação do Dr. Jadson" as const;
export const TRAINING_VERSION = "treino-0.1.0";

/** Definição operacional de cada desfecho, em comportamento visível. */
export const OUTCOME_DEFINITIONS: Record<GovernanceOutcome, string> = {
  "demonstrou-espontaneamente": "Fez depois do convite, sem nenhuma ajuda além do convite literal da estação.",
  "demonstrou-com-apoio-verbal": "Só fez depois que você repetiu, reformulou ou deu uma dica falada.",
  "demonstrou-com-modelo-ou-gesto": "Só fez depois que você mostrou como fazer ou apontou/gesticulou.",
  "demonstrou-com-ajuda-fisica": "Só fez com você tocando, guiando ou segurando a mão ou o corpo.",
  "nao-demonstrou-nesta-oportunidade": "Estava disponível e participou, mas não fez nesta vez, mesmo com o apoio permitido.",
  "recusou": "Mostrou que não queria fazer (disse não, empurrou, virou-se, chorou) e você respeitou.",
  "sem-oportunidade": "A estação não pôde ser oferecida: faltou material, tempo ou contexto. Escreva o motivo.",
  "nao-alcancado": "A sessão terminou antes de chegar a esta estação.",
};

export type TrainingCase = { id: string; situation: string; expected: GovernanceOutcome; why: string };

/** Situações fictícias: nenhuma criança, nome, idade ou dado real. */
export const TRAINING_CASES: readonly TrainingCase[] = [
  { id: "t01", situation: "Você diz o convite da estação uma vez. A criança faz o que foi pedido logo em seguida.", expected: "demonstrou-espontaneamente", why: "Bastou o convite literal." },
  { id: "t02", situation: "A criança não responde ao convite. Você repete com outras palavras e então ela faz.", expected: "demonstrou-com-apoio-verbal", why: "A resposta veio depois da reformulação falada." },
  { id: "t03", situation: "Depois do convite, você faz a ação primeiro para a criança ver. Ela então imita.", expected: "demonstrou-com-modelo-ou-gesto", why: "Houve modelo antes da resposta." },
  { id: "t04", situation: "Você aponta para onde está a resposta e a criança toca ali.", expected: "demonstrou-com-modelo-ou-gesto", why: "O apontamento da aplicadora é apoio gestual." },
  { id: "t05", situation: "Você leva a mão da criança até o objeto e ela completa o movimento.", expected: "demonstrou-com-ajuda-fisica", why: "Houve condução física." },
  { id: "t06", situation: "A criança olha, sorri, participa, mas não faz o pedido mesmo depois do apoio permitido. Não demonstra querer parar.", expected: "nao-demonstrou-nesta-oportunidade", why: "Disponível e sem recusa, mas não fez nesta vez." },
  { id: "t07", situation: "A criança diz \"não quero\" e afasta o material duas vezes. Você passa para a próxima estação.", expected: "recusou", why: "Recusa é estado próprio, não falha." },
  { id: "t08", situation: "A caixa de material não tem o item da estação e não há alternativa na sala.", expected: "sem-oportunidade", why: "Faltou material; escreva o motivo." },
  { id: "t09", situation: "O acompanhante precisou sair com a criança e a sessão foi encerrada antes desta estação.", expected: "nao-alcancado", why: "A estação não foi alcançada." },
  { id: "t10", situation: "Durante a estação, a sala ficou barulhenta por obras e não foi possível oferecer a atividade.", expected: "sem-oportunidade", why: "Faltou contexto; escreva o motivo." },
];

export type TrainingResult = {
  total: number;
  agreed: number;
  /** Treino concluído só com concordância total; cada divergência volta com a definição. */
  passed: boolean;
  mismatches: { id: string; chosen: GovernanceOutcome | null; expected: GovernanceOutcome; definition: string; why: string }[];
};

export function checkTraining(answers: Readonly<Record<string, GovernanceOutcome | undefined>>): TrainingResult {
  const mismatches: TrainingResult["mismatches"] = [];
  for (const item of TRAINING_CASES) {
    const chosen = answers[item.id] ?? null;
    if (chosen !== item.expected) {
      mismatches.push({ id: item.id, chosen, expected: item.expected, definition: OUTCOME_DEFINITIONS[item.expected], why: item.why });
    }
  }
  return { total: TRAINING_CASES.length, agreed: TRAINING_CASES.length - mismatches.length, passed: mismatches.length === 0, mismatches };
}

/** Cobertura do treino: todo desfecho do circuito aparece em pelo menos uma situação. */
export function trainingCoverage(): GovernanceOutcome[] {
  return GOVERNANCE_OUTCOMES.filter((outcome) => !TRAINING_CASES.some((item) => item.expected === outcome));
}
