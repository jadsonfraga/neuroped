import assert from "node:assert/strict";
import test from "node:test";
import { parseChildOpeningBoard } from "../../client/src/lib/childOpeningBoard";

test("preserva ordem, espaços internos e repetições da prancha sem importar histórico", () => {
  const first = [["🔊", "BARULHO", "muito barulho"], ["⏸️", "PAUSA", "quero uma pausa"], ["🔊", "BARULHO", "muito barulho"]];
  const next = [["💧", "ÁGUA", "água"]];
  assert.deepEqual(parseChildOpeningBoard(JSON.stringify({
    board: { Rotina: { items: first }, Lanche: { items: next } },
    hist: ["omitido"], messages: [{ message: "omitido" }], favs: ["omitido"],
  })), [{ name: "Rotina", cards: first }, { name: "Lanche", cards: next }]);
});

test("recusa a prancha inteira se não puder preservar posições válidas", () => {
  for (const value of [
    { board: {} },
    { board: { Rotina: { items: [] } } },
    { board: { Rotina: { items: [["⏸️", "PAUSA", "pausa"], ["🔊", "", "barulho"]] } } },
    { board: { Rotina: { items: [["⏸️", "x".repeat(161), "pausa"]] } } },
  ]) {
    assert.throws(() => parseChildOpeningBoard(JSON.stringify(value)));
  }
});
