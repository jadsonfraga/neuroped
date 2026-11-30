import { examBands } from "@/data/exame-por-idade";
import { mulberry32, shuffleWith } from "./stats";
import type { LabSession, LabTask } from "@shared/cognitive-lab";

// The existing neurological examination is the authority for age labels.
export const functionalBands = examBands.filter((b) =>
  [
    "12 a 14 meses",
    "15 a 17 meses",
    "18 a 23 meses",
    "2 anos",
    "3 anos",
    "4 anos",
    "5 anos",
    "6 a 8 anos",
    "9 a 11 anos",
    "12 a 14 anos",
    "15 a 17 anos",
    "18 a 19 anos",
  ].includes(b.age),
);
export const bandLimits = [
  [12, 14],
  [15, 17],
  [18, 23],
  [24, 35],
  [36, 47],
  [48, 59],
  [60, 71],
  [72, 107],
  [108, 143],
  [144, 179],
  [180, 215],
  [216, 239],
] as const;
export function functionalBandForAge(months: number) {
  return bandLimits.findIndex(([min, max]) => months >= min && months <= max);
}
export const functionalCatalog: Record<
  LabTask,
  {
    title: string;
    construct: string;
    prerequisites: string;
    confounders: string;
    foundation: string;
    recording: string;
  }
> = {
  sensorimotor: {
    title: "Exploração sensório-motora mediada",
    construct:
      "Permanência do objeto, imitação, causa e efeito e coordenação em atividade física.",
    prerequisites:
      "Objetos grandes e seguros, acesso motor e mediador disponível.",
    confounders:
      "Visão, mobilidade, familiaridade com objetos, sono e oportunidade de brincar.",
    foundation:
      "Harvard, Activities Guide (2014); WHO, Guidelines under 5 (2019).",
    recording:
      "Observação humana ou relato familiar; nunca inferir habilidade por cliques do adulto.",
  },
  attention: {
    title: "Atenção e controle inibitório",
    construct: "Seleção de estímulo e resposta sob uma regra explícita.",
    prerequisites:
      "Discriminar os estímulos, compreender a regra e dispor de resposta acessível.",
    confounders:
      "Compreensão, acuidade visual, tempo motor, dispositivo, distrações e fadiga.",
    foundation:
      "Diamond (2013), Executive Functions, doi:10.1146/annurev-psych-113011-143750.",
    recording:
      "Acertos, erros de resposta, omissões e latência do software; não mede intenção nem diagnostica TDAH.",
  },
  memory: {
    title: "Memória operacional espacial",
    construct:
      "Manutenção de posições e, em variantes avançadas, manipulação da ordem.",
    prerequisites:
      "Compreender sequência, reconhecer posições e responder por seleção ou apontamento.",
    confounders:
      "Codificação, visão, compreensão, ajuda, repetição e familiaridade. Erro não localiza falha de memória.",
    foundation: "Diamond (2013); Harvard, Activities Guide (2014).",
    recording:
      "Sequência apresentada e resposta reconstruíveis pela versão e seed; apoio e repetições separados.",
  },
  planning: {
    title: "Planejamento e flexibilidade",
    construct:
      "Organização de percurso, revisão de movimentos e adaptação a obstáculos.",
    prerequisites:
      "Compreender vizinhança no tabuleiro e objetivo; para adolescentes, ponto intermediário.",
    confounders:
      "Visão, coordenação, experiência com tabuleiros, instrução e assistência.",
    foundation: "Diamond (2013); Harvard, Activities Guide (2014).",
    recording:
      "Movimentos e desfazer observáveis; estratégias e perseveração somente anotadas pelo examinador.",
  },
  reasoning: {
    title: "Raciocínio e resolução de problemas",
    construct:
      "Associação, regularidade e dedução de transformação em exemplos originais.",
    prerequisites:
      "Discriminar formas; leitura de quantidades apenas nas variantes que a exigem.",
    confounders:
      "Escolarização, oportunidades, cultura, linguagem, visão e conhecimento prévio.",
    foundation:
      "AERA/APA/NCME, Standards (2014), capítulo de validade; Harvard (2014).",
    recording:
      "Escolha e explicação humana; sem QI, idade mental, percentil ou classificação de altas habilidades.",
  },
};
const shapes = ["●", "▲", "■", "◆"];
export interface FunctionalTrial {
  kind: "physical" | "attention" | "memory" | "planning" | "reasoning";
  instruction: string;
  stimulus: string;
  choices: string[];
  expected: number[];
  grid: number;
  blocked: number[];
  waypoint: number | null;
  reverse: boolean;
}

function physicalInstruction(s: LabSession): string {
  const b = s.config.functionalBand;
  const level = s.level;
  const infant: Record<LabTask, string[]> = {
    sensorimotor: [
      "Cubra parcialmente um objeto grande com um pano. Convide a procurá-lo, sem indicar onde está.",
      "Demonstre bater um bloco grande sobre a mesa. Ofereça o bloco e aguarde uma imitação.",
      "Ofereça um recipiente aberto e objetos grandes. Observe exploração, colocar e retirar.",
    ],
    attention: [
      "Ofereça um objeto de cada vez. Observe orientação ao objeto e ao convite do adulto.",
      "Apresente dois objetos grandes; convide a alcançar o objeto que você nomeia.",
      "Durante brincadeira compartilhada, faça uma pausa e aguarde a iniciativa. Não exija contato ocular.",
    ],
    memory: [
      "Esconda um objeto grande sob um pano, à vista da criança. Observe se procura.",
      "Coloque o objeto sob um de dois panos. Após uma pausa breve, convide a procurar.",
      "Faça duas ações simples com um objeto e ofereça a oportunidade de repetir.",
    ],
    planning: [
      "Coloque um brinquedo parcialmente atrás de uma caixa aberta. Observe exploração de maneiras de alcançá-lo.",
      "Ofereça recipiente aberto e tampa grande. Observe como explora as partes, sem exigir solução.",
      "Coloque um obstáculo baixo e seguro diante do brinquedo, ao alcance. Observe tentativas alternativas.",
    ],
    reasoning: [
      "Apresente dois objetos grandes iguais e um diferente. Observe exploração e possíveis associações.",
      "Mostre um objeto e ofereça duas opções grandes para associação. Não exija nomeação.",
      "Ofereça dois recipientes de formas distintas e objetos grandes compatíveis; observe tentativas.",
    ],
  };
  if (b <= 2 || s.config.ageMonths < 24)
    return infant[s.task][s.trials.length % 3];
  if (s.task !== "sensorimotor")
    return `Use objetos físicos ou cartões grandes para: ${functionalCatalog[s.task].construct} Demonstre uma oportunidade, adapte ao meio de comunicação e descreva literalmente a resposta. Complexidade proposta ${level}; sem pontuação automática.`;
  if (b <= 4)
    return [
      "Demonstre dar comida a um boneco com uma colher vazia; ofereça os objetos e observe brincadeira funcional ou simbólica.",
      "Faça uma torre de dois blocos grandes. Convide a reproduzir com seus próprios blocos.",
      "Ofereça duas formas grandes e seus recipientes. Convide a experimentar os encaixes.",
    ][s.trials.length % 3];
  if (b <= 6)
    return `Construa um modelo de ${level + 2} blocos grandes em dois eixos. Convide a reproduzir e a explicar ou apontar como fez. Observe coordenação e revisão.`;
  if (b <= 8)
    return `Mostre uma sequência de ${level + 2} gestos sem significado convencional. Convide a reproduzir, depois a criar uma sequência própria. Descreva cada gesto e a ajuda.`;
  return `Proponha montar com papel e blocos uma estrutura que sustente uma folha, usando ${level + 2} peças. Solicite um plano, observe a construção e uma revisão. Registre adaptações motoras e materiais exatos.`;
}

export function functionalTrial(s: LabSession): FunctionalTrial {
  const b = s.config.functionalBand,
    n = s.trials.length,
    level = s.level;
  const rng = mulberry32(s.config.seed + n * 7919 + level * 101);
  const base: FunctionalTrial = {
    kind: "physical",
    instruction: "",
    stimulus: "",
    choices: [],
    expected: [],
    grid: 3,
    blocked: [],
    waypoint: null,
    reverse: false,
  };
  if (
    s.task === "sensorimotor" ||
    s.config.ageMonths < 24 ||
    b < 3 ||
    s.config.responseMode === "physical"
  )
    return { ...base, instruction: physicalInstruction(s) };
  if (s.task === "attention") {
    const target = b >= 7 && Math.floor(n / 4) % 2 === 1 ? 1 : 0;
    const item = n % 3 === 2 ? (target + 1) % 2 : target;
    const distractor = b >= 9 && level >= 3 ? shapes[(item + 1) % 2] : "";
    return {
      ...base,
      kind: "attention",
      instruction: `Selecione quando o símbolo ${distractor ? "central " : ""}for ${shapes[target]}. Para o outro símbolo, aguarde sem selecionar.`,
      stimulus: distractor
        ? `${distractor}   ${shapes[item]}   ${distractor}`
        : shapes[item],
      choices: ["Selecionar alvo"],
      expected: item === target ? [0] : [],
    };
  }
  if (s.task === "memory") {
    const count = Math.min(b < 5 ? 2 : b < 7 ? 3 : 6, level + (b >= 7 ? 1 : 0));
    const sequence = shuffleWith([0, 1, 2, 3, 4, 5, 6, 7, 8], rng).slice(
      0,
      count,
    );
    const reverse = b >= 9 && level >= 3;
    return {
      ...base,
      kind: "memory",
      instruction: reverse
        ? "Observe a ordem das casas. Depois, selecione na ordem inversa."
        : "Observe a ordem das casas. Depois, selecione na mesma ordem.",
      stimulus: sequence.join(","),
      expected: reverse ? [...sequence].reverse() : sequence,
      reverse,
    };
  }
  if (s.task === "planning") {
    const grid = b >= 7 ? 4 : 3;
    const blocked =
      grid === 3
        ? level > 1
          ? [4]
          : []
        : n % 2 === 0
          ? [5, 6, 10]
          : [5, 9, 10];
    return {
      ...base,
      kind: "planning",
      grid,
      blocked,
      waypoint: b >= 9 && level >= 3 ? 3 : null,
      expected: [grid * grid - 1],
      instruction: `Leve a peça da primeira à última casa, movendo para uma casa vizinha por vez. Evite os blocos.${b >= 9 && level >= 3 ? " Passe pela casa marcada antes de terminar." : ""} Você pode desfazer e rever o caminho.`,
    };
  }
  const target = Math.floor(rng() * 4);
  if (b < 5)
    return {
      ...base,
      kind: "reasoning",
      instruction: "Encontre uma forma igual ao modelo.",
      stimulus: shapes[target],
      choices: shapes,
      expected: [target],
    };
  if (b < 7)
    return {
      ...base,
      kind: "reasoning",
      instruction: "Qual forma continua este padrão?",
      stimulus: `${shapes[target]} ${shapes[(target + 1) % 4]} ${shapes[target]} ?`,
      choices: shapes,
      expected: [(target + 1) % 4],
    };
  const start = Math.floor(rng() * 8) + 1;
  const step = level + 1;
  const answer =
    b < 9
      ? start + step * 3
      : b < 10
        ? start * 2 + level
        : start * (level + 1) + 2;
  const options = shuffleWith(
    [answer, answer + 1, answer + 3, answer - 1],
    rng,
  );
  return {
    ...base,
    kind: "reasoning",
    instruction:
      b < 9
        ? "Qual quantidade continua a sequência? Explique ou mostre como pensou."
        : "Descubra uma regra que funciona para os exemplos e escolha a saída. Explique ou mostre sua hipótese.",
    stimulus:
      b < 9
        ? `${start}, ${start + step}, ${start + step * 2}, ?`
        : b < 10
          ? `1 → ${2 + level}; 3 → ${6 + level}; ${start} → ?`
          : `1 → ${level + 3}; 3 → ${3 * (level + 1) + 2}; ${start} → ?`,
    choices: options.map(String),
    expected: [options.indexOf(answer)],
  };
}

export function validPlanningMove(
  path: number[],
  next: number,
  trial: FunctionalTrial,
): boolean {
  const prev = path.at(-1) ?? 0;
  return (
    Number.isInteger(next) &&
    next >= 0 &&
    next < trial.grid ** 2 &&
    !trial.blocked.includes(next) &&
    Math.abs(Math.floor(prev / trial.grid) - Math.floor(next / trial.grid)) +
      Math.abs((prev % trial.grid) - (next % trial.grid)) ===
      1
  );
}
export function correctFunctionalResponse(
  response: number[],
  trial: FunctionalTrial,
): boolean {
  if (trial.kind === "planning") {
    return (
      response.length > 0 &&
      response.every((move, index) =>
        validPlanningMove(response.slice(0, index), move, trial),
      ) &&
      response.at(-1) === trial.expected[0] &&
      (trial.waypoint === null || response.includes(trial.waypoint))
    );
  }
  return JSON.stringify(response) === JSON.stringify(trial.expected);
}
