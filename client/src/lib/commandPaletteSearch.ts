/**
 * Busca global (CommandPalette) — item 20 do dossiê 11/12/2026.
 *
 * Antes: o escopo mudava por rota sem explicação ("Buscar conteúdo
 * público" nas curvas) e a paleta abria com ~400 itens sem filtro inicial.
 *
 * Agora: o escopo é declarado na UI nos dois contextos e a lista longa
 * (escalas/páginas) só aparece depois de digitar, limitada a um teto
 * contido com o total declarado — sem quebrar a busca pública legítima
 * nem o acesso por teclado (cmdk navega entre os itens renderizados).
 */

export const COMMAND_PALETTE_CAPS = {
  scales: 30,
  pages: 20,
} as const;

/** Texto de escopo exibido no topo da paleta, nos dois contextos. */
export function commandPaletteScopeText(privateToolsAllowed: boolean): string {
  return privateToolsAllowed
    ? "Escopo: área clínica — pacientes (a partir de 2 letras), escalas e páginas clínicas."
    : "Escopo: conteúdo público — páginas abertas às famílias. Pacientes, escalas e módulos clínicos só aparecem na área clínica, com login.";
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

export interface FilterAndCapResult<T> {
  shown: T[];
  /** Total de correspondências antes do teto (para declarar "X de Y"). */
  total: number;
}

/**
 * Sem digitar: nada da lista longa (total 0) — a paleta abre contida,
 * só com ações rápidas/recentes e a dica de digitar. Ao digitar, filtra
 * por todos os termos (sem exigir acento), prioriza quem começa pelo
 * termo e limita a `cap` itens renderizados.
 */
export function filterAndCap<T>(
  items: readonly T[],
  query: string,
  getText: (item: T) => string,
  cap: number,
): FilterAndCapResult<T> {
  const q = normalize(query);
  if (!q) return { shown: [], total: 0 };
  const terms = q.split(/\s+/).filter(Boolean);
  const matches = items.filter((item) => {
    const text = normalize(getText(item));
    return terms.every((term) => text.includes(term));
  });
  const ranked = [...matches].sort((a, b) => {
    const aStarts = normalize(getText(a)).startsWith(q) ? 0 : 1;
    const bStarts = normalize(getText(b)).startsWith(q) ? 0 : 1;
    return aStarts - bStarts;
  });
  return { shown: ranked.slice(0, cap), total: matches.length };
}
