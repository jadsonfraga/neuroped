/**
 * NeuroPed COGNITIVA — conteúdo autoral das 21 atividades P0, gerado por
 * nível de idade (0 = 3 anos … 7 = 18–19 anos) com semente reproduzível.
 *
 * Todo estímulo é emoji, texto ou forma desenhada pelo próprio app. Nenhum
 * item, estímulo, nome ou layout de bateria protegida foi reproduzido. Os
 * parâmetros (quantidade, tempo, tamanho) são propostas experimentais à
 * espera de revisão clínica; não há norma por trás deles.
 */
import { cognitivaActivity, cognitivaBandForMonths, type CognitivaMechanic } from "@shared/cognitiva";
import { mulberry32, shuffleWith } from "@/features/cognitive-lab/stats";

export interface Glyph {
  display: string;
  label: string;
  /** Cor do desenho (formas da Fábrica de Poções e Ordens do Capitão). */
  color?: string;
  size?: "sm" | "md" | "lg";
}

export interface ChoiceItem {
  id: string;
  prompt: string;
  stimulus?: Glyph;
  options: Array<Glyph & { id: string }>;
  answer: string;
  timeLimitMs?: number;
}

export type Plan =
  | { mechanic: "observe"; items: string[]; materials: string; guidance: string }
  | {
      mechanic: "stream";
      stimuli: Array<Glyph & { target: boolean }>;
      stimulusMs: number;
      isiMs: [number, number];
      button: Glyph;
      blocks: number;
      /** Pega-Vagalume: o estímulo some ao toque (tempo de reação simples). */
      untilResponse?: boolean;
    }
  | { mechanic: "search"; rounds: Array<{ cells: Array<Glyph & { target: boolean }>; columns: number }>; timeLimitMs: number; target: Glyph }
  | {
      mechanic: "choice";
      items: ChoiceItem[];
      story?: { title: string; cards: Glyph[]; narration: string[] };
      confidence?: boolean;
      prediction?: boolean;
    }
  | {
      mechanic: "switch";
      bins: [SwitchCard, SwitchCard];
      phases: Array<{ rule: "cor" | "forma"; cards: SwitchCard[]; announce: string }>;
    }
  | { mechanic: "span"; positions: number; startLength: number; maxLength: number; backward: boolean; showMs: number }
  | { mechanic: "recall"; list: Glyph[]; distractors: Glyph[]; blocks: number; showMs: number }
  | { mechanic: "sequence"; puzzles: Array<{ title: string; steps: Glyph[] }> }
  | {
      mechanic: "shelves";
      list: Glyph[];
      shelves: Array<{ items: Glyph[]; coupon: boolean }>;
      showMs: number;
    };

export interface SwitchCard {
  shape: "estrela" | "lua";
  color: "vermelho" | "azul";
}

export interface ActivityPlan {
  title: string;
  /** Instrução curta, falada e escrita para a criança. */
  instruction: string;
  /** Orientação para o profissional (inclui critérios de interrupção). */
  adultNote: string;
  plan: Plan;
}

const g = (display: string, label: string, extra: Partial<Glyph> = {}): Glyph => ({ display, label, ...extra });
const pick = <T,>(list: readonly T[], level: number): T => list[Math.min(level, list.length - 1)];
const STOP =
  "Interrompa se houver recusa persistente, sinais de cansaço ou desregulação, ou se a criança não compreender após uma demonstração. Registre o motivo.";

// ───────────────────────────── observação mediada ─────────────────────────────

const OBSERVE: Record<string, { materials: string; byBand: Record<string, string[]> }> = {
  "olhar-sorriso": {
    materials: "Rosto do adulto a 20–30 cm, voz, um objeto colorido que faça som suave.",
    byBand: {
      b00: ["Fixa brevemente o rosto do adulto", "Acalma-se com a voz ou com o colo", "Movimenta braços e pernas de forma variada"],
      b01: ["Fixa e acompanha o rosto por alguns segundos", "Acalma-se com a voz ou com o colo", "Reage a sons do ambiente"],
      b02: ["Sorri em resposta ao sorriso do adulto", "Acompanha o rosto que se move de um lado ao outro", "Vira a cabeça na direção de uma voz"],
      b03: ["Alterna o olhar entre o adulto e um objeto", "Vocaliza em troca com o adulto", "Busca o adulto com o olhar quando algo novo acontece"],
      b04: ["Responde ao próprio nome com olhar ou gesto", "Alterna o olhar entre o adulto e um objeto", "Participa de brincadeira de esconder o rosto"],
    },
  },
  "caixa-descobertas": {
    materials: "Caixa com 4 a 6 objetos seguros (chocalho, bloco, copo, pano, escova, bola).",
    byBand: {
      b03: ["Pega o objeto oferecido e o explora", "Passa o objeto de uma mão para a outra", "Procura o objeto parcialmente escondido sob o pano"],
      b04: ["Procura o objeto escondido sob o pano", "Bate dois objetos um no outro", "Imita um gesto simples (bater palmas, dar tchau)"],
      b05: ["Procura o objeto totalmente escondido", "Imita um gesto simples", "Usa o objeto de acordo com a função (copo, escova)"],
      b06: ["Coloca e tira objetos da caixa", "Usa o objeto de acordo com a função", "Empilha dois blocos"],
      b07: ["Encaixa uma peça grande no lugar, com ou sem ajuda", "Empilha três ou mais blocos", "Imita uma sequência curta de duas ações"],
    },
  },
  "brincar-junto": {
    materials: "Bola, boneco, colher, copo e um livro com figuras.",
    byBand: {
      b05: ["Atende quando chamado pelo nome", "Aponta para pedir algo", "Mostra um objeto ao adulto para compartilhar"],
      b06: ["Atende quando chamado pelo nome", "Segue o olhar ou o apontar do adulto", "Mostra um objeto ao adulto para compartilhar"],
      b07: ["Segue o apontar do adulto", "Entende um pedido simples sem gesto (pegue a bola)", "Brinca de faz de conta simples (dar comida ao boneco)"],
      b08: ["Segue um pedido de duas etapas", "Reveza a vez numa brincadeira curta", "Aponta figuras conhecidas quando solicitado"],
    },
  },
};

// ───────────────────────────── geradores por atividade ─────────────────────────────

function stream(level: number, rng: () => number, spec: { target: Glyph; others: Glyph[]; ratio: number; counts: number[]; stim: number[]; isi: [number, number]; button: Glyph; untilResponse?: boolean }): Plan {
  const count = pick(spec.counts, level);
  const targets = Math.round(count * spec.ratio);
  const list: Array<Glyph & { target: boolean }> = [];
  for (let i = 0; i < count; i++) {
    const target = i < targets;
    list.push(target ? { ...spec.target, target } : { ...spec.others[i % spec.others.length], target });
  }
  return {
    mechanic: "stream",
    stimuli: shuffleWith(list, rng),
    stimulusMs: pick(spec.stim, level),
    isiMs: spec.isi,
    button: spec.button,
    blocks: 3,
    untilResponse: spec.untilResponse,
  };
}

function patterns(level: number, rng: () => number): ChoiceItem[] {
  const colors = ["🔴", "🔵", "🟡", "🟢", "🟣"];
  const arrows = ["⬆️", "➡️", "⬇️", "⬅️"];
  const items: ChoiceItem[] = [];
  const total = level <= 1 ? 8 : 10;
  for (let n = 0; n < total; n++) {
    const kind = level <= 1 ? n % 2 : level <= 3 ? n % 4 : 2 + (n % 4);
    const c = shuffleWith(colors, rng);
    let seq: string[];
    let answer: string;
    if (kind === 0) {
      seq = [c[0], c[1], c[0], c[1], c[0]];
      answer = c[1];
    } else if (kind === 1) {
      seq = [c[0], c[1], c[1], c[0], c[1]];
      answer = c[1];
    } else if (kind === 2) {
      seq = [c[0], c[1], c[2], c[0], c[1]];
      answer = c[2];
    } else if (kind === 3) {
      const base = Math.floor(rng() * 4);
      seq = [0, 1, 2, 3].map((k) => arrows[(base + k) % 4]);
      answer = arrows[(base + 4) % 4];
    } else if (kind === 4) {
      const start = 1 + Math.floor(rng() * 2);
      seq = [0, 1, 2].map((k) => c[0].repeat(start + k));
      answer = c[0].repeat(start + 3);
    } else {
      const base = Math.floor(rng() * 4);
      seq = [0, 1, 2].map((k) => arrows[(base + k) % 4] + c[k % 2]);
      answer = arrows[(base + 3) % 4] + c[1];
    }
    const distractorPool = kind === 3
      ? arrows.filter((a) => a !== answer)
      : kind === 4
        ? [c[0].repeat(Math.max(1, answer.length / 2 - 1)), c[1].repeat(answer.length / 2), c[0].repeat(answer.length / 2 + 1)].filter((d) => d !== answer)
        : kind === 5
          ? [arrows[(arrows.indexOf(answer.slice(0, 2)) + 1) % 4] + c[1], answer.slice(0, 2) + c[0], arrows[(arrows.indexOf(answer.slice(0, 2)) + 2) % 4] + c[0]]
          : c.filter((x) => x !== answer);
    const optionCount = level <= 1 ? 3 : 4;
    const options = shuffleWith([answer, ...shuffleWith(distractorPool, rng).slice(0, optionCount - 1)], rng);
    items.push({
      id: `padrao-${n + 1}`,
      prompt: "Qual peça completa a fileira?",
      stimulus: g([...seq, "❓"].join(" "), `fileira ${n + 1}`),
      options: options.map((value, i) => ({ id: value, display: value, label: `opção ${i + 1}` })),
      answer,
    });
  }
  return items;
}

function numbers(level: number, rng: () => number): ChoiceItem[] {
  const items: ChoiceItem[] = [];
  const total = level === 0 ? 6 : 10;
  const icons = ["🐟", "🍎", "⭐", "🐞", "🎈"];
  const int = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  const numericOptions = (answer: number, spread: number) => {
    const set = new Set<number>([answer]);
    while (set.size < 3) set.add(Math.max(0, answer + int(-spread, spread)));
    return shuffleWith([...set], rng).map((value) => ({ id: String(value), display: String(value), label: String(value) }));
  };
  for (let n = 0; n < total; n++) {
    const icon = icons[n % icons.length];
    if (level === 0) {
      const a = int(1, 3);
      let b = int(1, 4);
      if (b === a) b = a + 1;
      items.push({
        id: `mais-${n}`, prompt: "Onde tem MAIS?",
        options: shuffleWith([a, b], rng).map((value) => ({ id: String(value), display: icon.repeat(value), label: `${value} figuras` })),
        answer: String(Math.max(a, b)),
      });
    } else if (level === 1) {
      const a = int(2, 5);
      items.push({ id: `conta-${n}`, prompt: "Quantos tem?", stimulus: g(icon.repeat(a), `${a} figuras`), options: numericOptions(a, 1), answer: String(a) });
    } else if (level === 2) {
      if (n % 2 === 0) {
        const a = int(4, 10);
        items.push({ id: `conta-${n}`, prompt: "Quantos tem?", stimulus: g(icon.repeat(a), `${a} figuras`), options: numericOptions(a, 2), answer: String(a) });
      } else {
        const a = int(1, 9);
        let b = int(1, 9);
        if (b === a) b = a === 9 ? 8 : a + 1;
        items.push({ id: `maior-${n}`, prompt: "Qual número é MAIOR?", options: shuffleWith([a, b], rng).map((v) => ({ id: String(v), display: String(v), label: String(v) })), answer: String(Math.max(a, b)) });
      }
    } else if (level === 3) {
      const a = int(3, 12);
      const b = int(1, 8);
      const add = n % 2 === 0;
      const answer = add ? a + b : Math.max(a, b) - Math.min(a, b);
      items.push({ id: `conta-${n}`, prompt: "Quanto dá?", stimulus: g(add ? `${a} + ${b}` : `${Math.max(a, b)} − ${Math.min(a, b)}`, "conta"), options: numericOptions(answer, 3), answer: String(answer) });
    } else if (level === 4) {
      const a = int(3, 9);
      const b = int(2, 9);
      if (n % 3 === 2) {
        items.push({ id: `div-${n}`, prompt: "Quanto dá?", stimulus: g(`${a * b} ÷ ${b}`, "conta"), options: numericOptions(a, 3), answer: String(a) });
      } else {
        items.push({ id: `mult-${n}`, prompt: "Quanto dá?", stimulus: g(`${a} × ${b}`, "conta"), options: numericOptions(a * b, 6), answer: String(a * b) });
      }
    } else {
      const base = [20, 40, 60, 80, 200][int(0, 4)];
      const pct = [10, 25, 50][int(0, 2)];
      const answer = (base * pct) / 100;
      if (n % 2 === 0) {
        items.push({ id: `pct-${n}`, prompt: "Quanto é?", stimulus: g(`${pct}% de ${base}`, "porcentagem"), options: numericOptions(answer, Math.max(2, Math.round(answer / 2))), answer: String(answer) });
      } else {
        const price = int(2, 9);
        const qty = int(3, 7);
        items.push({ id: `prob-${n}`, prompt: `Um lápis custa R$ ${price}. Quanto custam ${qty} lápis?`, options: numericOptions(price * qty, 5), answer: String(price * qty) });
      }
    }
  }
  return items;
}

const opt = (id: string, display: string, label = id) => ({ id, display, label });

function rhymes(level: number, rng: () => number): ChoiceItem[] {
  if (level <= 2) {
    const base: Array<[string, string, [string, string, string][]]> = [
      ["Qual rima com PÃO?", "cao", [["cao", "🐶", "cão"], ["gato", "🐱", "gato"], ["bola", "⚽", "bola"]]],
      ["Qual rima com ANEL?", "papel", [["papel", "📄", "papel"], ["casa", "🏠", "casa"], ["sapo", "🐸", "sapo"]]],
      ["Qual rima com JANELA?", "panela", [["panela", "🍲", "panela"], ["cavalo", "🐴", "cavalo"], ["sol", "☀️", "sol"]]],
      ["Qual rima com MELÃO?", "aviao", [["aviao", "✈️", "avião"], ["cadeira", "🪑", "cadeira"], ["uva", "🍇", "uva"]]],
      ["Qual começa com o mesmo som de BOLA?", "bota", [["bota", "👢", "bota"], ["gato", "🐱", "gato"], ["sol", "☀️", "sol"]]],
      ["Qual começa com o mesmo som de MACACO?", "mala", [["mala", "🧳", "mala"], ["pato", "🦆", "pato"], ["dado", "🎲", "dado"]]],
      ["Qual rima com CHAPÉU?", "ceu", [["ceu", "☁️", "céu"], ["mesa", "🪑", "mesa"], ["peixe", "🐟", "peixe"]]],
      ["Qual começa com o mesmo som de FOCA?", "faca", [["faca", "🔪", "faca"], ["lua", "🌙", "lua"], ["rato", "🐭", "rato"]]],
    ];
    return base.map(([prompt, answer, list], i) => ({ id: `fono-${i}`, prompt, answer, options: shuffleWith(list.map(([id, display, label]) => opt(id, `${display}\n${label}`, label)), rng) }));
  }
  if (level === 3) {
    const base: Array<[string, string, string[]]> = [
      ["Quantas partes tem BOR-BO-LE-TA?", "4", ["3", "4", "5"]],
      ["Quantas partes tem SA-PA-TO?", "3", ["2", "3", "4"]],
      ["Qual palavra começa com MA?", "macaco", ["macaco", "sapato", "janela"]],
      ["Qual palavra termina com TO?", "gato", ["gato", "casa", "bolo"]],
      ["Se tirar o S de SAPO, fica…", "apo", ["apo", "sapa", "pos"]],
      ["Qual palavra tem o som do X de XÍCARA?", "chuva", ["chuva", "cama", "lua"]],
      ["Leia: A BOLA É AZUL. De que cor é a bola?", "azul", ["azul", "verde", "vermelha"]],
      ["Leia: O GATO DORME NA CAMA. Onde o gato dorme?", "cama", ["cama", "mesa", "rua"]],
    ];
    return base.map(([prompt, answer, list], i) => ({ id: `fono-${i}`, prompt, answer, options: shuffleWith(list.map((value) => opt(value, value)), rng) }));
  }
  const base: Array<[string, string, string[]]> = level <= 4
    ? [
        ["Leia: O menino guardou o guarda-chuva porque o sol apareceu. Por que ele guardou?", "parou de chover", ["parou de chover", "estava com frio", "perdeu a chave"]],
        ["Leia: Bia chegou cedo, mas a porta da escola ainda estava fechada. O que Bia fez?", "esperou abrir", ["esperou abrir", "jantou", "dormiu na sala"]],
        ["Qual palavra está escrita certo?", "cachorro", ["cachorro", "caxorro", "cachoro"]],
        ["Qual palavra tem 3 sílabas?", "janela", ["janela", "sol", "borboleta"]],
        ["Leia: Léo regou a planta todo dia. Depois de uma semana, ela… ", "cresceu", ["cresceu", "voou", "virou pedra"]],
        ["Qual palavra combina com 'muito feliz'?", "radiante", ["radiante", "cansado", "zangado"]],
        ["Qual frase está na ordem certa?", "O pássaro voou alto.", ["O pássaro voou alto.", "Voou o alto pássaro.", "Alto pássaro o voou."]],
        ["Leia: Carla esqueceu o casaco e tremia no recreio. Como estava o dia?", "frio", ["frio", "quente", "chuvoso e quente"]],
      ]
    : [
        ["Leia: Apesar do cansaço, Rafael terminou a corrida. O que 'apesar do' indica?", "algo que poderia impedir", ["algo que poderia impedir", "a causa da vitória", "um lugar"]],
        ["Leia: A reunião foi adiada para quinta. A reunião vai acontecer…", "mais tarde do que o previsto", ["mais tarde do que o previsto", "hoje", "nunca"]],
        ["Qual palavra tem sentido OPOSTO a 'escassez'?", "abundância", ["abundância", "falta", "pobreza"]],
        ["Leia: Os resultados foram promissores, mas inconclusivos. Isso quer dizer que…", "parecem bons, mas não são definitivos", ["parecem bons, mas não são definitivos", "são ruins e finais", "não houve resultado"]],
        ["Qual frase usa a vírgula corretamente?", "Comprei maçã, pera e uva.", ["Comprei maçã, pera e uva.", "Comprei, maçã pera e uva.", "Comprei maçã pera, e, uva."]],
        ["Leia: Mesmo sabendo nadar, Lia não entrou no mar agitado. Por quê?", "por prudência", ["por prudência", "porque não sabia nadar", "porque estava calmo"]],
        ["Qual palavra completa: 'Ele foi ___ para a prova.' (bem preparado)", "preparado", ["preparado", "preparando", "prepará-lo"]],
        ["Leia: O texto defende que dormir bem melhora a memória. Qual é a ideia principal?", "sono ajuda a memória", ["sono ajuda a memória", "memória atrapalha o sono", "dormir é chato"]],
      ];
  return base.map(([prompt, answer, list], i) => ({ id: `leitura-${i}`, prompt, answer, options: shuffleWith(list.map((value) => opt(value, value)), rng) }));
}

function social(level: number, rng: () => number): ChoiceItem[] {
  const faces = { alegre: opt("alegre", "😀", "alegre"), triste: opt("triste", "😢", "triste"), bravo: opt("bravo", "😠", "bravo"), medo: opt("medo", "😨", "com medo"), surpreso: opt("surpreso", "😮", "surpreso") };
  if (level <= 1) {
    const base: Array<[string, string, string, (keyof typeof faces)[]]> = [
      ["Ganhou um presente. Como a criança se sente?", "🧒🎁", "alegre", ["alegre", "triste", "bravo"]],
      ["O sorvete caiu no chão. Como ela se sente?", "🧒🍦⬇️", "triste", ["alegre", "triste", "medo"]],
      ["Um cachorro grande latiu muito alto. Como ela se sente?", "🧒🐕💥", "medo", ["alegre", "medo", "bravo"]],
      ["Pegaram o brinquedo dela sem pedir. Como ela se sente?", "🧒🧸✋", "bravo", ["bravo", "alegre", "surpreso"]],
      ["Abriu a porta e era uma festa! Como ela se sente?", "🧒🎉", "surpreso", ["surpreso", "triste", "medo"]],
      ["A vovó chegou para visitar. Como ela se sente?", "🧒👵", "alegre", ["alegre", "bravo", "triste"]],
    ];
    return base.map(([prompt, stim, answer, list], i) => ({ id: `emocao-${i}`, prompt, stimulus: g(stim, "cena"), answer, options: shuffleWith(list.map((key) => faces[key]), rng) }));
  }
  const base: Array<[string, string, string[]]> = level <= 3
    ? [
        ["A torre de blocos da Ana caiu quando o irmão passou correndo. O que o irmão pode dizer?", "Desculpa, eu te ajudo a montar.", ["Desculpa, eu te ajudo a montar.", "Quero lanche.", "Que torre feia!"]],
        ["Téo perdeu o jogo e ficou de cabeça baixa. O que um amigo pode fazer?", "Chamar para jogar de novo.", ["Chamar para jogar de novo.", "Rir dele.", "Ir embora sem falar."]],
        ["Na fila, Maria pisou no pé de João sem querer. João está…", "com dor e surpreso", ["com dor e surpreso", "muito feliz", "com sono"]],
        ["A professora disse: 'Quem já terminou pode pegar um livro.' Lia ainda não terminou. O que Lia faz?", "Continua a tarefa.", ["Continua a tarefa.", "Pega um livro.", "Vai para casa."]],
        ["Pedro ganhou uma meia de presente e disse 'Obrigado!'. Por que ele agradeceu?", "Para ser gentil.", ["Para ser gentil.", "Porque odiou.", "Porque estava com frio."]],
        ["O amigo está chorando no recreio. O que você pode perguntar?", "O que aconteceu?", ["O que aconteceu?", "Cadê meu lanche?", "Quer brigar?"]],
        ["Sofia escondeu o presente atrás das costas antes da festa. Por quê?", "Para fazer surpresa.", ["Para fazer surpresa.", "Porque estava sujo.", "Para jogar fora."]],
        ["Na sala, todos estão quietos fazendo prova. Como falar com o colega?", "Esperar a prova acabar.", ["Esperar a prova acabar.", "Gritar o nome dele.", "Cantar alto."]],
      ]
    : [
        ["Choveu no dia do passeio e Pedro disse: 'Que dia perfeito!'. O que Pedro quis dizer?", "Que o dia estava ruim (ironia).", ["Que o dia estava ruim (ironia).", "Que adora passeios na chuva.", "Que o sol apareceu."]],
        ["Ao ver o quarto bagunçado, a mãe perguntou: 'Você vai arrumar agora?'. O que ela quer?", "Que o quarto seja arrumado.", ["Que o quarto seja arrumado.", "Saber a hora.", "Elogiar o quarto."]],
        ["Júlia elogiou o desenho de Caio, mas olhava para o celular. Caio pode pensar que…", "o elogio não foi sincero", ["o elogio não foi sincero", "ela adorou muito", "ela desenha melhor"]],
        ["Um colega novo almoça sozinho e evita olhar para a turma. O que é mais provável?", "Ele se sente deslocado.", ["Ele se sente deslocado.", "Ele está bravo com todos.", "Ele não gosta de comida."]],
        ["No grupo, alguém disse: 'Nossa, que pontual!' para quem chegou 40 minutos atrasado. Isso é…", "uma crítica disfarçada", ["uma crítica disfarçada", "um elogio sincero", "uma pergunta"]],
        ["Marina contou um segredo a Lucas. Mais tarde, outros sabiam. Como Marina deve se sentir?", "Traída e chateada.", ["Traída e chateada.", "Orgulhosa.", "Indiferente e feliz."]],
        ["Na entrevista, perguntaram: 'Qual seu maior defeito?'. A melhor estratégia é…", "citar algo real e como lida com ele", ["citar algo real e como lida com ele", "dizer que não tem defeitos", "mudar de assunto"]],
        ["O amigo respondeu 'tá bom' bem seco depois de uma brincadeira. Isso pode indicar…", "que ele ficou chateado", ["que ele ficou chateado", "que achou muita graça", "que não leu"]],
      ];
  return base.map(([prompt, answer, list], i) => ({ id: `social-${i}`, prompt, answer, options: shuffleWith(list.map((value) => opt(value, value)), rng) }));
}

function orders(level: number, rng: () => number): ChoiceItem[] {
  const animals = [g("🐶", "cachorro"), g("🐱", "gato"), g("🐟", "peixe"), g("🐦", "passarinho"), g("🐢", "tartaruga"), g("🐰", "coelho")];
  const items: ChoiceItem[] = [];
  for (let n = 0; n < 8; n++) {
    const pool = shuffleWith(animals, rng).slice(0, level === 0 ? 3 : 4);
    const target = pool[0];
    if (level === 0) {
      items.push({ id: `ordem-${n}`, prompt: `Toque no ${target.label}.`, options: shuffleWith(pool, rng).map((a) => ({ ...a, id: a.label })), answer: target.label });
    } else if (level === 1) {
      const colorize = n % 2 === 0;
      if (colorize) {
        const opts = [
          { id: "estrela-azul", display: "★", label: "estrela azul", color: "var(--cg-switch-blue)" },
          { id: "estrela-vermelha", display: "★", label: "estrela vermelha", color: "var(--cg-switch-red)" },
          { id: "lua-azul", display: "☾", label: "lua azul", color: "var(--cg-switch-blue)" },
        ];
        const answer = opts[Math.floor(rng() * opts.length)];
        items.push({ id: `ordem-${n}`, prompt: `Toque na ${answer.label}.`, options: shuffleWith(opts, rng), answer: answer.id });
      } else {
        const big = rng() < 0.5;
        items.push({
          id: `ordem-${n}`, prompt: `Toque na bola ${big ? "GRANDE" : "PEQUENA"}.`,
          options: shuffleWith([{ id: "grande", display: "⚽", label: "bola", size: "lg" as const }, { id: "pequena", display: "⚽", label: "bola", size: "sm" as const }], rng),
          answer: big ? "grande" : "pequena",
        });
      }
    } else if (level === 2) {
      const flyers = new Set(["passarinho"]);
      const pool2 = shuffleWith([animals[3], ...shuffleWith(animals.filter((a) => a.label !== "passarinho"), rng).slice(0, 3)], rng);
      if (n % 2 === 0) {
        items.push({ id: `ordem-${n}`, prompt: "Toque no animal que VOA.", options: pool2.map((a) => ({ ...a, id: a.label })), answer: "passarinho" });
      } else {
        const nonFlyers = pool2.filter((a) => !flyers.has(a.label));
        const options = [animals[3], nonFlyers[0]].map((a) => ({ ...a, id: a.label }));
        items.push({ id: `ordem-${n}`, prompt: "Toque no animal que NÃO voa.", options: shuffleWith(options, rng), answer: nonFlyers[0].label });
      }
    } else {
      const star = rng() < 0.5;
      const pool3 = [animals[2], animals[1], animals[0], animals[5]].map((a) => ({ ...a, id: a.label }));
      items.push({
        id: `ordem-${n}`,
        prompt: n % 2 === 0
          ? "Se aparecer uma ESTRELA, toque no peixe. Se NÃO aparecer, toque no gato."
          : "Toque no animal que NÃO é o cachorro e NÃO é o peixe, mas que mia.",
        stimulus: n % 2 === 0 ? g(star ? "⭐" : "☁️", star ? "estrela" : "nuvem") : undefined,
        options: shuffleWith(pool3, rng),
        answer: n % 2 === 0 ? (star ? "peixe" : "gato") : "gato",
      });
    }
  }
  return items;
}

function oddOneOut(level: number, rng: () => number): ChoiceItem[] {
  const base: Array<[string, string[]]> = level <= 3
    ? [["🚗", ["🍎", "🍌", "🍇", "🚗"]], ["🐟", ["🐶", "🐱", "🐰", "🐟"]], ["⚽", ["👕", "👖", "🧦", "⚽"]], ["🌙", ["🌧️", "⛈️", "🌨️", "🌙"]], ["9", ["2", "4", "6", "9"]], ["🔺", ["🔵", "🟢", "🟡", "🔺"]], ["🥾", ["✏️", "🖍️", "🖊️", "🥾"]], ["🐢", ["🦅", "🐦", "🦆", "🐢"]]]
    : [["15", ["4", "8", "16", "15"]], ["violino", ["cenoura", "batata", "beterraba", "violino"]], ["27", ["11", "13", "17", "27"]], ["Brasil", ["Recife", "Salvador", "Natal", "Brasil"]], ["triângulo", ["quadrado", "retângulo", "losango", "triângulo"]], ["Júpiter", ["Lua", "Fobos", "Titã", "Júpiter"]], ["vagaroso", ["veloz", "rápido", "ligeiro", "vagaroso"]], ["0,5", ["1/4", "2/8", "25%", "0,5"]]];
  return base.map(([answer, options], i) => {
    return { id: `intruso-${i}`, prompt: "Qual NÃO combina com os outros?", answer, options: shuffleWith(options.map((value) => opt(value, value)), rng) };
  });
}

const STORIES = [
  {
    title: "O Piquenique do Coelho",
    cards: [g("🐰🌳", "coelho no parque"), g("🧺🍎🥕", "cesta com maçã e cenoura"), g("☔", "começou a chover"), g("🏠", "voltou para casa")],
    narration: ["O coelho foi passear no parque.", "Ele levou uma cesta com maçã e cenoura.", "De repente, começou a chover.", "Então o coelho voltou correndo para casa."],
    items: [
      ["Quem foi ao parque?", "coelho", [["coelho", "🐰"], ["urso", "🐻"], ["gato", "🐱"]]],
      ["O que tinha na cesta?", "maca", [["maca", "🍎🥕"], ["banana", "🍌🍇"], ["pao", "🍞🧀"]]],
      ["O que aconteceu no meio do passeio?", "chuva", [["chuva", "☔"], ["neve", "❄️"], ["arco", "🌈"]]],
      ["Para onde ele foi no final?", "casa", [["casa", "🏠"], ["escola", "🏫"], ["praia", "🏖️"]]],
    ],
  },
  {
    title: "A Bicicleta da Lia",
    cards: [g("🎂🚲", "bicicleta de aniversário"), g("🚲🏫", "pedalou até a escola"), g("🥖💥", "pneu furou perto da padaria"), g("👴🔧", "o vizinho ajudou")],
    narration: ["Lia ganhou uma bicicleta azul no aniversário.", "Na segunda-feira, foi pedalando para a escola.", "Perto da padaria, o pneu furou.", "Seu Tonico, o vizinho, ajudou a consertar, e Lia chegou um pouco atrasada."],
    items: [
      ["De que cor era a bicicleta?", "azul", [["azul", "azul"], ["vermelha", "vermelha"], ["verde", "verde"]]],
      ["Onde o pneu furou?", "padaria", [["padaria", "perto da padaria"], ["praca", "na praça"], ["escola", "dentro da escola"]]],
      ["Quem ajudou Lia?", "vizinho", [["vizinho", "o vizinho"], ["professora", "a professora"], ["irmao", "o irmão"]]],
      ["Por que Lia chegou atrasada?", "pneu", [["pneu", "o pneu furou"], ["dormiu", "dormiu demais"], ["chuva", "estava chovendo"]]],
      ["O que aconteceu PRIMEIRO?", "ganhou", [["ganhou", "ganhou a bicicleta"], ["furou", "o pneu furou"], ["chegou", "chegou na escola"]]],
    ],
  },
  {
    title: "O Mapa do Laboratório",
    cards: [g("🗺️", "mapa"), g("🌧️🧥", "chuva e casaco"), g("🔒🔢", "cadeado com código"), g("🧪✨", "experimento")],
    narration: [
      "Davi recebeu um mapa para encontrar o laboratório escondido da escola.",
      "Como o céu estava escuro, ele guardou o mapa no bolso de dentro do casaco.",
      "Na porta havia um cadeado; o código era o número de salas que ele tinha atravessado: três.",
      "Lá dentro, a turma o esperava para começar o experimento das cores.",
    ],
    items: [
      ["Por que Davi guardou o mapa no bolso de dentro?", "chuva", [["chuva", "para não molhar"], ["perder", "para esconder do professor"], ["frio", "porque estava quente"]]],
      ["Qual era o código do cadeado?", "tres", [["tres", "3"], ["cinco", "5"], ["dois", "2"]]],
      ["De onde vinha o número do código?", "salas", [["salas", "das salas atravessadas"], ["mapa", "da data do mapa"], ["turma", "da turma"]]],
      ["Quem esperava Davi?", "turma", [["turma", "a turma"], ["ninguem", "ninguém"], ["diretor", "o diretor"]]],
      ["Qual seria um bom título alternativo?", "caminho", [["caminho", "O caminho até o experimento"], ["praia", "Férias na praia"], ["jogo", "O jogo de futebol"]]],
    ],
  },
] as const;

const ROBOTS: Array<{ title: string; steps: Glyph[] }> = [
  { title: "Monte o robô de baixo para cima", steps: [g("🛞", "rodas"), g("🟫", "base"), g("🟦", "corpo"), g("🤖", "cabeça"), g("📡", "antena")] },
  { title: "Plante uma árvore", steps: [g("🕳️", "cavar o buraco"), g("🌰", "pôr a semente"), g("🪣", "regar"), g("🌱", "nasce o broto"), g("🌳", "árvore crescida")] },
  { title: "Envie uma carta", steps: [g("✍️", "escrever"), g("✉️", "fechar o envelope"), g("📮", "pôr na caixa do correio"), g("🚚", "transporte"), g("📬", "chegou")] },
  { title: "Do menor para o maior", steps: [g("1/4", "um quarto"), g("1/3", "um terço"), g("1/2", "metade"), g("2/3", "dois terços"), g("3/4", "três quartos"), g("5/6", "cinco sextos")] },
];

const FAIR = [g("🍎", "maçã"), g("🍌", "banana"), g("🥕", "cenoura"), g("🍇", "uva"), g("🥚", "ovo"), g("🧀", "queijo"), g("🍞", "pão"), g("🍅", "tomate"), g("🥦", "brócolis"), g("🍋", "limão"), g("🐟", "peixe"), g("🥛", "leite"), g("🍉", "melancia"), g("🌽", "milho"), g("🥔", "batata"), g("🍓", "morango"), g("🍐", "pera"), g("🧅", "cebola"), g("🍍", "abacaxi"), g("🥥", "coco")];

// ───────────────────────────── montagem ─────────────────────────────

export function buildActivityPlan(activityId: string, ageMonths: number, level: number, seed: number): ActivityPlan {
  const meta = cognitivaActivity(activityId);
  if (!meta) throw new Error("Atividade fora do catálogo.");
  const rng = mulberry32(seed);
  const L = Math.max(0, level);
  const mechanic: CognitivaMechanic = meta.mechanic;
  switch (activityId) {
    case "olhar-sorriso":
    case "caixa-descobertas":
    case "brincar-junto": {
      const band = cognitivaBandForMonths(ageMonths);
      const source = OBSERVE[activityId];
      const items = (band && source.byBand[band.id]) ?? [];
      return {
        title: meta.name,
        instruction: "Brincadeira conduzida pelo adulto, com objetos reais. A tela serve só para registrar o que foi observado.",
        adultNote: `Observação mediada, sem medida de desempenho em tela. ${STOP}`,
        plan: { mechanic: "observe", items: [...items, "Interesse e tolerância à interação"], materials: source.materials, guidance: "Ofereça cada situação até três vezes, de forma natural. Marque o que viu nesta sessão; ausência hoje não significa ausência da habilidade." },
      };
    }
    case "patrulha-espacial":
      return {
        title: meta.name,
        instruction: "Toque no botão só quando aparecer a NAVE AMIGA 🛸. Meteoros e planetas não!",
        adultNote: `Atenção sustentada e seletiva. ${STOP}`,
        plan: stream(L, rng, { target: g("🛸", "nave amiga"), others: [g("☄️", "meteoro"), g("🪐", "planeta"), g("🌑", "lua")], ratio: 0.3, counts: [24, 30, 36, 45, 54, 60, 60, 60], stim: [1600, 1500, 1300, 1100, 1000, 900, 850, 800], isi: [800, 1400], button: g("🛸", "Nave amiga!") }),
      };
    case "pega-vagalume":
      return {
        title: meta.name,
        instruction: "Quando o vagalume ✨ acender, toque o mais rápido que puder!",
        adultNote: `Tempo de reação simples e variabilidade. ${STOP}`,
        plan: stream(L, rng, { target: g("✨", "vagalume"), others: [], ratio: 1, counts: [12, 15, 18, 20, 24, 24, 24, 24], stim: [2500, 2200, 2000, 1800, 1500, 1500, 1500, 1500], isi: [1000, 2800], button: g("✨", "Peguei!"), untilResponse: true }),
      };
    case "cidade-movimento":
      return {
        title: meta.name,
        instruction: "Sinal VERDE 🟢: toque para o carro andar. Sinal VERMELHO 🔴: segure a mão!",
        adultNote: `Fazer e segurar (controle inibitório). ${STOP}`,
        plan: stream(L, rng, { target: g("🟢", "sinal verde"), others: [g("🔴", "sinal vermelho")], ratio: 0.75, counts: [24, 28, 32, 40, 48, 56, 60, 60], stim: [1500, 1400, 1200, 1000, 900, 800, 750, 700], isi: [700, 1200], button: g("🚗", "Andar!") }),
      };
    case "caca-estrelas": {
      const rounds = [0, 1].map(() => {
        const size = pick([12, 16, 20, 24, 30, 36, 40, 48], L);
        const targets = Math.max(3, Math.round(size * 0.22));
        const distract = L <= 2 ? [g("🌙", "lua"), g("☀️", "sol"), g("❄️", "floco")] : [g("🌙", "lua"), g("🌟", "estrela brilhante"), g("✴️", "brilho"), g("❄️", "floco")];
        const cells = Array.from({ length: size }, (_, i) => (i < targets ? { ...g("⭐", "estrela"), target: true } : { ...distract[i % distract.length], target: false }));
        return { cells: shuffleWith(cells, rng), columns: pick([4, 4, 5, 6, 6, 6, 8, 8], L) };
      });
      return {
        title: meta.name,
        instruction: "Encontre e toque em TODAS as estrelas ⭐. Quando achar que terminou, toque em PRONTO.",
        adultNote: `Busca visual com tempo-limite por rodada. ${STOP}`,
        plan: { mechanic: "search", rounds, timeLimitMs: pick([60_000, 60_000, 50_000, 45_000, 45_000, 40_000, 40_000, 40_000], L), target: g("⭐", "estrela") },
      };
    }
    case "corrida-iguais": {
      const symbols = L <= 3 ? ["🐞", "🦋", "🐝", "🐛", "🐜"] : ["▲", "■", "●", "◆", "✚"];
      const items: ChoiceItem[] = [];
      const total = pick([16, 16, 20, 24, 30, 30, 30, 30], L);
      const width = L <= 3 ? 1 : L <= 5 ? 3 : 4;
      for (let n = 0; n < total; n++) {
        const left = Array.from({ length: width }, () => symbols[Math.floor(rng() * symbols.length)]);
        const same = rng() < 0.5;
        const right = [...left];
        if (!same) {
          const i = Math.floor(rng() * width);
          right[i] = symbols[(symbols.indexOf(left[i]) + 1 + Math.floor(rng() * (symbols.length - 1))) % symbols.length];
        }
        items.push({
          id: `par-${n}`, prompt: "São iguais?", stimulus: g(`${left.join("")}   ${right.join("")}`, "par de figuras"),
          options: [opt("iguais", "👯 Iguais", "iguais"), opt("diferentes", "🙅 Diferentes", "diferentes")],
          answer: same ? "iguais" : "diferentes", timeLimitMs: pick([5000, 5000, 4500, 4000, 3500, 3000, 3000, 3000], L),
        });
      }
      return { title: meta.name, instruction: "Olhe as duas figuras e responda rápido: são IGUAIS ou DIFERENTES?", adultNote: `Velocidade de processamento com tempo por item. ${STOP}`, plan: { mechanic: "choice", items } };
    }
    case "troca-ceu": {
      const pairs: Array<[Glyph, Glyph]> = L <= 2 ? [[g("☀️", "sol"), g("🌙", "lua")]] : [[g("☀️", "sol"), g("🌙", "lua")], [g("🔥", "fogo"), g("💧", "água")]];
      const items: ChoiceItem[] = [];
      const total = pick([12, 16, 16, 20, 20], L);
      for (let n = 0; n < total; n++) {
        const pair = pairs[n % pairs.length];
        const showFirst = rng() < 0.5;
        const shown = showFirst ? pair[0] : pair[1];
        const other = showFirst ? pair[1] : pair[0];
        items.push({ id: `troca-${n}`, prompt: "Toque no CONTRÁRIO!", stimulus: shown, options: shuffleWith([{ ...pair[0], id: pair[0].label }, { ...pair[1], id: pair[1].label }], rng), answer: other.label, timeLimitMs: 5000 });
      }
      return { title: meta.name, instruction: L <= 2 ? "Brincadeira do contrário: apareceu o SOL ☀️, toque na LUA 🌙. Apareceu a LUA, toque no SOL!" : "Brincadeira do contrário: sol ↔ lua e fogo ↔ água. Toque sempre no par contrário!", adultNote: `Inibição de resposta dominante. ${STOP}`, plan: { mechanic: "choice", items: shuffleWith(items, rng) } };
    }
    case "fabrica-pocoes": {
      const all: SwitchCard[] = [
        { shape: "estrela", color: "azul" },
        { shape: "lua", color: "vermelho" },
      ];
      const per = pick([6, 6, 8, 8, 8, 10, 10, 10], L);
      const make = (count: number) => shuffleWith(Array.from({ length: count }, (_, i) => all[i % 2]), rng);
      const phases: Array<{ rule: "cor" | "forma"; cards: SwitchCard[]; announce: string }> = [
        { rule: "cor", cards: make(per), announce: "Regra da COR 🎨: cada ingrediente vai para o caldeirão da MESMA COR." },
        { rule: "forma", cards: make(per), announce: "Nova regra! FORMA 🔷: agora cada ingrediente vai para o caldeirão da MESMA FORMA." },
      ];
      if (L >= 3) phases.push({ rule: "cor", cards: make(per), announce: "Nova regra! De volta à COR 🎨." });
      if (L >= 5) phases.push({ rule: "forma", cards: make(per), announce: "Nova regra! FORMA 🔷 de novo." });
      return {
        title: meta.name,
        instruction: "Leve cada ingrediente ao caldeirão certo. Preste atenção: a regra vai MUDAR!",
        adultNote: `Desempenho antes e depois da mudança de regra; perseveração = seguir a regra anterior. ${STOP}`,
        plan: { mechanic: "switch", bins: [{ shape: "estrela", color: "vermelho" }, { shape: "lua", color: "azul" }], phases },
      };
    }
    case "ilha-tesouro":
      return {
        title: meta.name,
        instruction: L >= 4 ? "Veja os baús que brilham. Depois toque neles na ORDEM CONTRÁRIA (do último para o primeiro)." : "Veja os baús que brilham e toque neles na MESMA ORDEM.",
        adultNote: `Amplitude visuoespacial; sobe um baú após acerto e encerra após dois erros no mesmo tamanho. ${STOP}`,
        plan: { mechanic: "span", positions: 9, startLength: L >= 3 ? 3 : 2, maxLength: 9, backward: L >= 4, showMs: L <= 2 ? 900 : 700 },
      };
    case "cesta-feira": {
      const size = pick([5, 5, 5, 6, 8, 10, 10, 10], L);
      const pool = shuffleWith(FAIR, rng);
      return {
        title: meta.name,
        instruction: "A vovó vai mostrar o que quer da feira. Guarde na memória e depois toque em tudo o que ela pediu!",
        adultNote: `Três tentativas com a mesma lista (curva de aprendizagem). ${STOP}`,
        plan: { mechanic: "recall", list: pool.slice(0, size), distractors: pool.slice(size, size * 2), blocks: 3, showMs: L <= 3 ? 1800 : 1400 },
      };
    }
    case "historias-perdidas": {
      const story = STORIES[L <= 2 ? 0 : L <= 4 ? 1 : 2];
      const items: ChoiceItem[] = story.items.map(([prompt, answer, list], i) => ({
        id: `historia-${i}`, prompt, answer, options: shuffleWith(list.map(([id, display]) => opt(id, display, display)), rng),
      }));
      return { title: meta.name, instruction: "Veja e escute a história com atenção. Depois, responda às perguntas!", adultNote: `As cartas somem antes das perguntas. ${STOP}`, plan: { mechanic: "choice", story: { title: story.title, cards: [...story.cards], narration: [...story.narration] }, items } };
    }
    case "arquiteto-formas":
      return { title: meta.name, instruction: "Descubra o segredo da fileira e toque na peça que falta!", adultNote: `Padrões gerados pelo app, inéditos. ${STOP}`, plan: { mechanic: "choice", items: patterns(L, rng) } };
    case "oficina-robos": {
      const count = pick([3, 3, 3, 4, 5, 5, 6, 6], L);
      const puzzles = (L >= 5 ? ROBOTS : ROBOTS.slice(0, 3)).map((puzzle) => ({ title: puzzle.title, steps: puzzle.steps.slice(0, Math.min(count, puzzle.steps.length)) }));
      return { title: meta.name, instruction: "Toque nas peças na ordem certa, do começo ao fim. Errou? Use o botão Desfazer.", adultNote: `Planejamento: tentativas fora de ordem, autocorreções e tempo. ${STOP}`, plan: { mechanic: "sequence", puzzles: puzzles.slice(0, L <= 3 ? 2 : 3) } };
    }
    case "detetive-social":
      return { title: meta.name, instruction: "Seja um detetive: olhe a cena e descubra o que a pessoa sente ou quer dizer.", adultNote: `Cenas autorais. Para pragmática ampliada, use também a Pragmática animada. ${STOP}`, plan: { mechanic: "choice", items: social(L, rng) } };
    case "ordens-capitao":
      return { title: meta.name, instruction: "O Capitão vai dar uma ordem. Escute e toque na figura certa!", adultNote: `Leia a ordem em voz alta uma vez; repetição conta como auxílio. ${STOP}`, plan: { mechanic: "choice", items: orders(Math.min(L, 3), rng) } };
    case "oceano-rimas":
      return { title: meta.name, instruction: L <= 2 ? "Escute a palavra e encontre a que RIMA ou que começa com o MESMO SOM." : "Leia com calma e escolha a resposta certa.", adultNote: `Fonologia (pequenos) e leitura de frases (maiores). ${STOP}`, plan: { mechanic: "choice", items: rhymes(L, rng) } };
    case "ilha-numeros":
      return { title: meta.name, instruction: "Ajude os piratas a contar o tesouro!", adultNote: `Quantidade e cálculo por idade, gerados pelo app. ${STOP}`, plan: { mechanic: "choice", items: numbers(L, rng) } };
    case "supermercado": {
      const listSize = pick([3, 3, 3, 4, 5, 6, 6, 6], L);
      const pool = shuffleWith(FAIR, rng);
      const list = pool.slice(0, listSize);
      const others = pool.slice(listSize);
      const shelfCount = pick([4, 4, 4, 4, 5, 6, 6, 6], L);
      const shelves = Array.from({ length: shelfCount }, (_, s) => {
        const mine = list.filter((_, i) => i % shelfCount === s);
        const fill = shuffleWith(others, rng).slice(0, 6 - mine.length);
        return { items: shuffleWith([...mine, ...fill], rng), coupon: s === 1 || s === shelfCount - 1 };
      });
      return {
        title: meta.name,
        instruction: "Guarde a lista de compras! Em cada corredor, toque só no que está na lista. E quando aparecer o CUPOM 🎟️, toque no botão do cupom!",
        adultNote: `Memória prospectiva (cupom), lista de memória e itens indevidos. ${STOP}`,
        plan: { mechanic: "shelves", list, shelves, showMs: 2000 },
      };
    }
    case "como-fui":
      return { title: meta.name, instruction: "Ache o que NÃO combina. Depois de cada resposta, diga se teve CERTEZA, se ACHA ou se CHUTOU.", adultNote: `Previsão antes e confiança a cada item; sem certo/errado para a criança. ${STOP}`, plan: { mechanic: "choice", items: oddOneOut(L, rng), confidence: true, prediction: true } };
    default:
      throw new Error(`Atividade sem plano: ${activityId} (${mechanic})`);
  }
}
