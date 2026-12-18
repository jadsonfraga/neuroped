import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../client/src/pages/super-neuropad-game.tsx", import.meta.url), "utf8");
const stage = src.slice(src.indexOf("function JudgeStage"), src.indexOf("function BuildStage"));

test("a resposta-alvo do item julgado fica num bloco fechado da aplicadora", () => {
  const open = stage.indexOf('<details className="mt-2" data-testid="super-neuropad-criterion">');
  const close = stage.indexOf("</details>");
  assert.ok(open > 0 && close > open, "critério dentro de <details>");
  const block = stage.slice(open, close);
  assert.match(block, /\{item\.expected\}/);
  assert.match(block, /\{item\.gesture\}/);
  assert.doesNotMatch(block, /<details[^>]*\bopen\b/, "não abre por padrão");
  assert.equal(stage.split("{item.expected}").length, 2, "resposta-alvo aparece só uma vez, dentro do bloco");
});

test("JudgeStage remonta a cada item, então o critério volta fechado", () => {
  assert.equal((src.match(/<JudgeStage key=\{item\.id\}/g) ?? []).length, 2);
});
