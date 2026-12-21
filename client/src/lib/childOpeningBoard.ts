import type { CaaSymbol } from "../data/caaBoard";

export const CHILD_OPENING_BOARD_MAX_BYTES = 2_000_000;
export type ChildOpeningBoard = { name: string; cards: CaaSymbol[] }[];

function object(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= max && value.trim() === value;
}

// Keep the family's ordering. Reject invalid boards as a whole rather than
// silently moving or omitting cards. Never import workspace history or favorites.
export function parseChildOpeningBoard(raw: string): ChildOpeningBoard {
  const parsed: unknown = JSON.parse(raw);
  if (!object(parsed) || !object(parsed.board)) throw new Error("Prancha inválida");
  const categories = Object.entries(parsed.board);
  if (!categories.length || categories.length > 60) throw new Error("Prancha inválida");
  const board = categories.map(([name, category]) => {
    if (!text(name, 60) || !object(category) || !Array.isArray(category.items) || category.items.length > 300) {
      throw new Error("Prancha inválida");
    }
    const cards = category.items.map((item): CaaSymbol => {
      if (!Array.isArray(item) || item.length !== 3 || !text(item[0], 24) || !text(item[1], 160) || !text(item[2], 160)) {
        throw new Error("Cartão inválido");
      }
      return [item[0], item[1], item[2]];
    });
    return { name, cards };
  });
  if (!board.some(({ cards }) => cards.length)) throw new Error("Prancha vazia");
  return board;
}
