/**
 * Provas novas do Cogteste (onda 3 do relatório "Provas inspiradas no
 * CogniFit para o NeuroPed"), dirigidas pelo mesmo runner de estímulo e
 * resposta: Coração e flor, Separa por cor e forma e Qual é maior?.
 *
 * Paradigmas clássicos de literatura aberta, com estímulos, nomes e textos
 * próprios do NeuroPed; nada vem do CogniFit:
 * - Coração e flor: Hearts and Flowers (Davidson et al., 2006,
 *   doi:10.1016/j.neuropsychologia.2006.02.006).
 * - Separa por cor e forma: Dimensional Change Card Sort (Zelazo, 2006,
 *   doi:10.1038/nprot.2006.46).
 * - Qual é maior?: Stroop numérico (Henik e Tzelgov, 1982,
 *   doi:10.3758/bf03202431).
 *
 * Relatório sempre DESCRITIVO, sem norma. Textos de instrução são novos e
 * aguardam a revisão clínica do Dr. Jadson.
 */
import { shuffleWith } from "./stats";
import type { CognitiveTaskConfig, TrialSpec } from "./types";

// ------------------------------------------------------- Coração e flor
// Coração: tocar do MESMO lado. Flor: tocar do lado CONTRÁRIO. Misturado,
// com tags coracao/flor (inibição espacial) e repeticao/troca (alternância).
export const coracaoFlor: CognitiveTaskConfig = {
  id: "coracao-flor",
  name: "Coração e flor",
  fullName: "Coração e flor NeuroPed — inibição e troca de regra",
  emoji: "💗",
  domain: "Inibição e troca de regra",
  ageLabel: "4–8 anos",
  durationLabel: "≈4 min",
  description:
    "Coração aparece de um lado: toque do mesmo lado. Flor aparece: toque do lado contrário. Descreve acertos e tempos em coração, flor, repetições e trocas.",
  instructions:
    "Quando aparecer um CORAÇÃO, toque no botão do MESMO lado do coração. Quando aparecer uma FLOR, toque no botão do OUTRO lado.",
  tutorial: [
    { text: "Coração na esquerda → toque na ESQUERDA, do mesmo lado.", stimulus: { display: "💗", position: "left", ariaLabel: "coração à esquerda" }, demoResponse: "esquerda" },
    { text: "Flor na esquerda → toque na DIREITA, do outro lado.", stimulus: { display: "🌸", position: "left", ariaLabel: "flor à esquerda" }, demoResponse: "direita" },
    { text: "Flor na direita → toque na ESQUERDA.", stimulus: { display: "🌸", position: "right", ariaLabel: "flor à direita" }, demoResponse: "esquerda" },
  ],
  responses: [
    { id: "esquerda", key: "ArrowLeft", label: "Esquerda", emoji: "👈" },
    { id: "direita", key: "ArrowRight", label: "Direita", emoji: "👉" },
  ],
  fixationMs: 500,
  stimulusMs: 0,
  isiMs: [700, 1100],
  deadlineMs: 3000,
  practiceTrials: 8,
  blocks: 2,
  trialsPerBlock: 20,
  validity: { minResponseRate: 0.6, maxAnticipationRate: 0.2, minPracticeAccuracy: 0.5 },
  makeTrials: (count, rng) => {
    const list: TrialSpec[] = [];
    let previous: "coracao" | "flor" | null = null;
    for (let i = 0; i < count; i++) {
      const kind: "coracao" | "flor" = rng() < 0.5 ? "coracao" : "flor";
      const side: "left" | "right" = rng() < 0.5 ? "left" : "right";
      const same = side === "left" ? "esquerda" : "direita";
      const opposite = side === "left" ? "direita" : "esquerda";
      list.push({
        stimulus: {
          display: kind === "coracao" ? "💗" : "🌸",
          position: side,
          ariaLabel: `${kind === "coracao" ? "coração" : "flor"} à ${side === "left" ? "esquerda" : "direita"}`,
        },
        correctResponse: kind === "coracao" ? same : opposite,
        tags: [kind, previous === null || previous === kind ? "repeticao" : "troca"],
      });
      previous = kind;
    }
    return list;
  },
};

// -------------------------------------------- Separa por cor e forma (DCCS)
// Cartas-alvo fixas: esquerda = círculo vermelho, direita = quadrado azul.
// Cartas de teste conflitantes: círculo azul e quadrado vermelho. Primeira
// metade pela COR, segunda metade pela FORMA (tags antes/depois da troca).
const DCCS_CARDS = [
  { display: "🔵", label: "círculo azul", cor: "direita", forma: "esquerda" },
  { display: "🟥", label: "quadrado vermelho", cor: "esquerda", forma: "direita" },
] as const;
export const separaCorForma: CognitiveTaskConfig = {
  id: "separa-cor-forma",
  name: "Separa por cor e forma",
  fullName: "Separa por cor e forma NeuroPed — troca de regra no pré-escolar",
  emoji: "🗂️",
  domain: "Flexibilidade (troca de regra)",
  ageLabel: "3–6 anos",
  durationLabel: "≈4 min",
  description:
    "Primeiro a criança separa as figuras pela COR; depois a regra muda e ela separa pela FORMA. Descreve acertos antes e depois da troca.",
  instructions:
    "O adulto lê a regra em voz alta. No jogo da COR, figura vermelha vai para o lado do vermelho e azul para o lado do azul. No jogo da FORMA, círculo vai para o círculo e quadrado para o quadrado.",
  tutorial: [
    { text: "Jogo da COR: figura azul vai para o lado do AZUL (direita).", stimulus: { display: "COR 🔵", ariaLabel: "jogo da cor, círculo azul" }, demoResponse: "direita" },
    { text: "Agora a regra muda. Jogo da FORMA: círculo vai para o lado do CÍRCULO (esquerda).", stimulus: { display: "FORMA 🔵", ariaLabel: "jogo da forma, círculo azul" }, demoResponse: "esquerda" },
  ],
  responses: [
    { id: "esquerda", key: "ArrowLeft", label: "Círculo vermelho", emoji: "🔴" },
    { id: "direita", key: "ArrowRight", label: "Quadrado azul", emoji: "🟦" },
  ],
  fixationMs: 600,
  stimulusMs: 0,
  isiMs: [900, 1300],
  deadlineMs: 6000,
  practiceTrials: 4,
  blocks: 1,
  trialsPerBlock: 12,
  validity: { minResponseRate: 0.6, maxAnticipationRate: 0.2, minPracticeAccuracy: 0.5 },
  makeTrials: (count, rng) => {
    const half = Math.ceil(count / 2);
    const sequence = shuffleWith(
      Array.from({ length: count }, (_, i) => DCCS_CARDS[i % DCCS_CARDS.length]),
      rng,
    );
    return sequence.map((card, i): TrialSpec => {
      const rule: "cor" | "forma" = i < half ? "cor" : "forma";
      return {
        stimulus: {
          display: `${rule === "cor" ? "COR" : "FORMA"} ${card.display}`,
          ariaLabel: `jogo da ${rule}, ${card.label}`,
        },
        correctResponse: rule === "cor" ? card.cor : card.forma,
        tags: [rule === "cor" ? "antes-da-troca" : "depois-da-troca"],
      };
    });
  },
};

// ------------------------------------------- Qual é maior? (Stroop numérico)
// Dois algarismos de 1 a 9; tocar no lado do MAIOR VALOR. Congruente: o maior
// valor também está impresso maior. Incongruente: impresso menor. Neutro:
// mesmo tamanho. Distância perto (1–2) ou longe (4 ou mais).
export const qualEMaior: CognitiveTaskConfig = {
  id: "qual-e-maior",
  name: "Qual é maior?",
  fullName: "Qual é maior? NeuroPed — senso numérico e interferência",
  emoji: "🔢",
  domain: "Senso numérico e interferência",
  ageLabel: "6–12 anos",
  durationLabel: "≈4 min",
  description:
    "Dois números na tela, um impresso maior que o outro. Toque no número de MAIOR VALOR, sem se enganar pelo tamanho. Descreve congruente, incongruente e neutro, e distância perto e longe.",
  instructions:
    "Toque no lado do número que VALE MAIS. Cuidado: às vezes o número que vale mais está escrito pequeno.",
  tutorial: [
    { text: "8 vale mais que 3 → toque no lado do 8 (direita).", stimulus: { display: "3 8", ariaLabel: "3 grande à esquerda, 8 pequeno à direita", pair: { left: "3", right: "8", leftLarge: true, rightLarge: false } }, demoResponse: "direita" },
    { text: "7 vale mais que 2 → esquerda, mesmo escrito do mesmo tamanho.", stimulus: { display: "7 2", ariaLabel: "7 e 2 do mesmo tamanho", pair: { left: "7", right: "2", leftLarge: true, rightLarge: true } }, demoResponse: "esquerda" },
  ],
  responses: [
    { id: "esquerda", key: "ArrowLeft", label: "Lado esquerdo", emoji: "👈" },
    { id: "direita", key: "ArrowRight", label: "Lado direito", emoji: "👉" },
  ],
  fixationMs: 500,
  stimulusMs: 0,
  isiMs: [600, 1000],
  deadlineMs: 3500,
  practiceTrials: 6,
  blocks: 2,
  trialsPerBlock: 24,
  validity: { minResponseRate: 0.6, maxAnticipationRate: 0.2, minPracticeAccuracy: 0.5 },
  makeTrials: (count, rng) => {
    const conditions = shuffleWith(
      Array.from({ length: count }, (_, i) => (["congruente", "incongruente", "neutro"] as const)[i % 3]),
      rng,
    );
    return conditions.map((condition): TrialSpec => {
      const far = rng() < 0.5;
      const distance = far ? 4 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 2);
      const small = 1 + Math.floor(rng() * (9 - distance));
      const big = small + distance;
      const bigOnLeft = rng() < 0.5;
      const left = bigOnLeft ? big : small;
      const right = bigOnLeft ? small : big;
      const bigPrintedLarge = condition !== "incongruente";
      const leftLarge = condition === "neutro" ? true : bigOnLeft ? bigPrintedLarge : !bigPrintedLarge;
      const rightLarge = condition === "neutro" ? true : bigOnLeft ? !bigPrintedLarge : bigPrintedLarge;
      return {
        stimulus: {
          display: `${left} ${right}`,
          ariaLabel: `${left} à esquerda e ${right} à direita`,
          pair: { left: String(left), right: String(right), leftLarge, rightLarge },
        },
        correctResponse: bigOnLeft ? "esquerda" : "direita",
        tags: [condition, far ? "distancia-longe" : "distancia-perto"],
      };
    });
  },
};

export const newCognitiveTasks: CognitiveTaskConfig[] = [coracaoFlor, separaCorForma, qualEMaior];
