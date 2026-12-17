import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const alfabeto = readFileSync("client/src/pages/alfabeto.tsx", "utf8");
const expressoes = readFileSync("client/src/pages/expressoes-idiomaticas.tsx", "utf8");

test("Alfabeto mostra a trilha de letras e celebra só ao virar todas", () => {
  assert.match(alfabeto, /data-testid="alfabeto-progresso"/);
  assert.match(alfabeto, /<PartDone show=\{cursive\.size === letters\.length\}/);
  assert.doesNotMatch(alfabeto, /ListenButton|useSpeech/, "falar a letra entregaria a resposta");
});

test("Expressões lê a história, nunca o significado de referência", () => {
  assert.match(expressoes, /<ListenButton text=\{scene\[0\]\}/);
  assert.doesNotMatch(expressoes, /<ListenButton text=\{scene\[1\]\}/);
  assert.match(expressoes, /data-testid="expressoes-trilha"/);
});

test("Arena mostra a trilha das brincadeiras e celebra o fim da missão sem falar de acerto", () => {
  const arena = readFileSync("client/src/pages/neuropad-arena.tsx", "utf8");
  assert.match(arena, /data-testid="missao-trilha"/);
  assert.match(arena, /<PartDone show message="Você chegou ao fim da missão!" \/>/);
  assert.match(arena, /O céu desta rodada fechou\./, "texto anterior preservado");
});
