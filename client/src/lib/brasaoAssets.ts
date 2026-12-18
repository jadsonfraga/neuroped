/**
 * Camada Brasão — as sete peças oficiais aprovadas pelo Dr. Jadson em
 * 2026-12-17, já otimizadas em `client/public/brand/`.
 *
 * Os JPGs de origem têm fundo composto: aqui entram como blocos de
 * composição (capa, cabeçalhos, placas), nunca fingindo transparência.
 * As únicas peças com alfa real são as derivadas monoline (chave de
 * luminância sobre o contorno dourado), usadas como marca d'água.
 *
 * A sétima peça — a manuscrita — NÃO vive aqui: ela fica isolada no seu
 * ativo decorativo próprio, só na página Sobre, sem validade documental
 * (trava com teste estático próprio, que veda até a menção ao identificador
 * dela fora do Sobre).
 */
export const BRASAO = {
  /** Peça 1 — escudo bordô limpo: marca compacta (sidebar) e base dos ícones PWA. */
  escudo: "/brand/brasao-escudo.webp",
  /** Peça 2 — vertical azul-marinho ornada: composição principal da capa de entrada. */
  capaEscura: "/brand/brasao-capa-escura.webp",
  /** Peça 3 — vertical creme: boas-vindas do Espaço das Famílias. */
  familiasClara: "/brand/brasao-familias-clara.webp",
  /** Peça 4 — horizontal azul-marinho: cabeçalho largo de /sobre-neuroped. */
  largoAzul: "/brand/brasao-largo-azul.webp",
  /** Peça 5 — horizontal creme com moldura dourada: placa de credibilidade do Sobre. */
  largoCreme: "/brand/brasao-largo-creme.webp",
  /** Peça 6 — monoline dourada sobre azul-marinho (bloco). */
  monoline: "/brand/brasao-monoline.webp",
  /** Peça 6 derivada — monoline com alfa real: marca d'água discreta. */
  monolineMarca: "/brand/brasao-monoline-marca.webp",
  /** Peça 6 derivada — só o escudo monoline com alfa: detalhe da sidebar. */
  monolineEscudo: "/brand/brasao-monoline-escudo.webp",
} as const;
