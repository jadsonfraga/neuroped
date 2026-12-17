import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Decisão do Dr. em 16/12/2026: a NeuroPad Arena é instrumento de pré-consulta.
// A tela da criança não oferece pista da resposta nem aviso de erro.
const src = readFileSync(new URL("../../client/src/pages/neuropad-arena.tsx", import.meta.url), "utf8");
const field = src.slice(src.indexOf("function PlayField"));

test("a tela da criança não tem botão de lanterna nem pista da resposta", () => {
  assert.doesNotMatch(src, />Lanterna</);
  assert.doesNotMatch(src, /onLantern|withLantern|lantern[A-Z]/);
  assert.doesNotMatch(field, /data-hint|step\.answer|A lanterna aponta/);
});

test("a constelação não mostra estrelas apagadas por erro durante a jogada", () => {
  assert.doesNotMatch(field, /constelacao-estrelas|play\.stars/);
});

test("o retorno de cada letra é neutro", () => {
  const effects = src.slice(src.indexOf("const EFFECT_TEXT"), src.indexOf("};", src.indexOf("const EFFECT_TEXT")));
  const values = [...effects.matchAll(/:\s*"([^"]*)"/g)].map((m) => m[1]).join(" | ");
  assert.doesNotMatch(values, /estrela|apagou|céu|errou/i);
  assert.match(effects, /apagou: "Letra registrada\."/);
  assert.match(effects, /acesa: "Letra registrada\."/);
});
