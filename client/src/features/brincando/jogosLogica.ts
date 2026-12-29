/**
 * Regras dos jogos de verdade do Brincando e Aprendendo (29/12/2026).
 *
 * Antes, "Jogo da memória" e "Caça aos Erros" eram perguntas de múltipla
 * escolha que citavam uma cena ou um cartão que nunca aparecia na tela
 * ("Na cena, qual objeto mudou de lugar?"). Aqui ficam as regras puras, sem
 * React, para o jogo da memória, as duas cenas com diferenças e a pausa de
 * respiração. Atividade livre: não registra nada, não mede desempenho e não
 * envia dados.
 */

export type FaixaBrincando = "3-5" | "6-8" | "9-12";

// ── Jogo da memória ─────────────────────────────────────────────────────────

/** Figuras simples e reconhecíveis, todas do Unicode 11 ou anterior. */
export const FIGURAS_MEMORIA = ["🐶", "🐱", "🐸", "🦁", "🐼", "🐵", "🐢", "🦋"] as const;

export const PARES_POR_FAIXA: Record<FaixaBrincando, number> = {
  "3-5": 3,
  "6-8": 4,
  "9-12": 6,
};

export const COLUNAS_MEMORIA: Record<FaixaBrincando, number> = {
  "3-5": 3,
  "6-8": 4,
  "9-12": 4,
};

export type CartaMemoria = { id: number; figura: string };

/** Embaralhamento Fisher–Yates com fonte de acaso injetável (testes). */
export function embaralhar<T>(itens: readonly T[], acaso: () => number = Math.random): T[] {
  const copia = [...itens];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(acaso() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export function montarBaralho(faixa: FaixaBrincando, acaso: () => number = Math.random): CartaMemoria[] {
  const figuras = FIGURAS_MEMORIA.slice(0, PARES_POR_FAIXA[faixa]);
  return embaralhar([...figuras, ...figuras], acaso).map((figura, id) => ({ id, figura }));
}

export function formamPar(baralho: readonly CartaMemoria[], a: number, b: number): boolean {
  return a !== b && baralho[a]?.figura !== undefined && baralho[a].figura === baralho[b]?.figura;
}

// ── Caça aos Erros: duas cenas lado a lado ──────────────────────────────────

export type CenaDiferencas = {
  id: string;
  titulo: string;
  /** 16 figuras em ordem de leitura (4×4). As faixas menores usam o começo. */
  base: readonly string[];
  /** Ordem importa: as primeiras cabem nas grades menores. */
  diferencas: readonly { posicao: number; figura: string }[];
};

export const CENAS_DIFERENCAS: Record<string, CenaDiferencas> = {
  "cena-1": {
    id: "cena-1",
    titulo: "O quarto do herói",
    base: ["🛏️", "🧸", "🏆", "📚", "🎒", "🪀", "🧦", "🖍️", "🕰️", "🌵", "🚂", "⚽", "🧩", "🎨", "🔦", "🏀"],
    diferencas: [
      { posicao: 0, figura: "🛋️" },
      { posicao: 4, figura: "👟" },
      { posicao: 8, figura: "⏰" },
      { posicao: 2, figura: "🖼️" },
      { posicao: 10, figura: "🚗" },
      { posicao: 13, figura: "🎸" },
      { posicao: 15, figura: "🪁" },
    ],
  },
  "cena-2": {
    id: "cena-2",
    titulo: "Diversão no parque",
    base: ["🌳", "🎠", "🦆", "🌻", "🐿️", "🎈", "🪁", "⛲", "🐕", "🚲", "🍦", "🌷", "🐦", "☁️", "🦋", "🧺"],
    diferencas: [
      { posicao: 0, figura: "🌲" },
      { posicao: 4, figura: "🐇" },
      { posicao: 8, figura: "🐈" },
      { posicao: 2, figura: "🦢" },
      { posicao: 10, figura: "🍭" },
      { posicao: 13, figura: "🌈" },
      { posicao: 15, figura: "🐞" },
    ],
  },
};

export const GRADE_DIFERENCAS: Record<FaixaBrincando, { casas: number; colunas: number; diferencas: number }> = {
  "3-5": { casas: 9, colunas: 3, diferencas: 3 },
  "6-8": { casas: 12, colunas: 4, diferencas: 5 },
  "9-12": { casas: 16, colunas: 4, diferencas: 7 },
};

export type ParDeCenas = {
  titulo: string;
  colunas: number;
  original: string[];
  mudada: string[];
  /** Posições que mudaram, na ordem em que a dica as mostra. */
  posicoes: number[];
};

export function montarParDeCenas(cenaId: string, faixa: FaixaBrincando): ParDeCenas {
  const cena = CENAS_DIFERENCAS[cenaId] ?? CENAS_DIFERENCAS["cena-1"];
  const grade = GRADE_DIFERENCAS[faixa];
  const original = cena.base.slice(0, grade.casas);
  const escolhidas = cena.diferencas.filter((d) => d.posicao < grade.casas).slice(0, grade.diferencas);
  const mudada = [...original];
  for (const d of escolhidas) mudada[d.posicao] = d.figura;
  return {
    titulo: cena.titulo,
    colunas: grade.colunas,
    original,
    mudada,
    posicoes: escolhidas.map((d) => d.posicao),
  };
}

// ── Respira, herói ──────────────────────────────────────────────────────────

/** Ritmo simples e igual para todas as idades: entra 4 s, sai 4 s, sem prender o ar. */
export const PASSOS_RESPIRACAO = [
  { id: "inspira", segundos: 4, texto: "Cheire a flor", detalhe: "Puxe o ar devagar pelo nariz", figura: "🌸" },
  { id: "solta", segundos: 4, texto: "Sopre a vela", detalhe: "Solte o ar devagar pela boca", figura: "🕯️" },
] as const;

export const RODADAS_RESPIRACAO = 5;

/** Avança um segundo. Devolve o estado seguinte e se a pausa terminou. */
export function proximoTique(estado: { rodada: number; passo: number; restante: number }): {
  rodada: number;
  passo: number;
  restante: number;
  terminou: boolean;
} {
  if (estado.restante > 1) return { ...estado, restante: estado.restante - 1, terminou: false };
  const proximoPasso = estado.passo + 1;
  if (proximoPasso < PASSOS_RESPIRACAO.length) {
    return { rodada: estado.rodada, passo: proximoPasso, restante: PASSOS_RESPIRACAO[proximoPasso].segundos, terminou: false };
  }
  const proximaRodada = estado.rodada + 1;
  if (proximaRodada > RODADAS_RESPIRACAO) {
    return { rodada: RODADAS_RESPIRACAO, passo: PASSOS_RESPIRACAO.length - 1, restante: 0, terminou: true };
  }
  return { rodada: proximaRodada, passo: 0, restante: PASSOS_RESPIRACAO[0].segundos, terminou: false };
}

// ── Siga a sequência (NOVO, 29/12/2026) ─────────────────────────────────────
// A criança olha uma fileira de figuras, avisa quando guardou e repete a
// ordem tocando nos botões. Sem cronômetro e sem animação: quem decide a hora
// de esconder é a criança (ou o adulto ao lado). A fileira cresce uma figura
// a cada acerto, até o teto da faixa. Nada é registrado.

export const FIGURAS_SEQUENCIA = ["🍎", "⭐", "🚗", "🐟", "🎈", "🌙"] as const;

export const SEQUENCIA_POR_FAIXA: Record<FaixaBrincando, { inicio: number; teto: number; opcoes: number }> = {
  "3-5": { inicio: 2, teto: 4, opcoes: 4 },
  "6-8": { inicio: 3, teto: 5, opcoes: 5 },
  "9-12": { inicio: 4, teto: 7, opcoes: 6 },
};

/** Rodadas certas para terminar a partida. */
export const ACERTOS_PARA_TERMINAR = 4;

export function opcoesDaSequencia(faixa: FaixaBrincando): string[] {
  return FIGURAS_SEQUENCIA.slice(0, SEQUENCIA_POR_FAIXA[faixa].opcoes);
}

/** Tamanho da fileira depois de `acertos` rodadas certas. */
export function tamanhoDaSequencia(faixa: FaixaBrincando, acertos: number): number {
  const { inicio, teto } = SEQUENCIA_POR_FAIXA[faixa];
  return Math.min(inicio + Math.max(0, acertos), teto);
}

/** Sorteia a fileira sem repetir a mesma figura duas vezes seguidas. */
export function sortearSequencia(faixa: FaixaBrincando, tamanho: number, acaso: () => number = Math.random): string[] {
  const opcoes = opcoesDaSequencia(faixa);
  const fileira: string[] = [];
  while (fileira.length < tamanho) {
    const candidata = opcoes[Math.floor(acaso() * opcoes.length)];
    if (candidata !== fileira[fileira.length - 1]) fileira.push(candidata);
  }
  return fileira;
}

export type ResultadoToque = "certo" | "errado" | "completo";

/** Confere o toque seguinte contra a fileira, dado o que já foi tocado. */
export function conferirToque(fileira: readonly string[], tocadas: readonly string[], figura: string): ResultadoToque {
  const posicao = tocadas.length;
  if (fileira[posicao] !== figura) return "errado";
  return posicao + 1 === fileira.length ? "completo" : "certo";
}
