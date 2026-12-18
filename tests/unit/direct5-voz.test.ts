import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../client/src/features/direct5/Direct5.tsx", import.meta.url), "utf8");

test("DIRECT-5 lê em voz alta exatamente o enunciado exibido à criança", () => {
  assert.match(src, /import \{ useSpeech \} from "@\/hooks\/useSpeech"/);
  assert.match(src, /data-testid="direct5-ouvir"/);
  assert.match(src, /speak\(cueText, 0\.8\)/);
  assert.match(src, /data-testid="direct5-child-cue"[^>]*>\s*\{cueText\}/);
});

test("a voz para ao pausar ou trocar de tarefa e não comenta acerto ou erro", () => {
  assert.match(src, /useEffect\(\(\) => cancel, \[cancel, task\.id\]\)/);
  assert.match(src, /if \(paused\) cancel\(\)/);
  const block = src.slice(src.indexOf("const cueText"), src.indexOf("return <Dialog.Root"));
  assert.doesNotMatch(block, /acert|errou|correto|parab/i);
});

test("toque mostra só qual opção foi escolhida, sem indicar acerto", () => {
  assert.match(src, /data-last-tap=\{lastTap === choice \? "true" : undefined\}/);
  assert.doesNotMatch(src, /lastTap === task\.(answer|correct)/);
});

test("o indicador de regra na tela da criança não escreve a cor-alvo", () => {
  const line = src.split("\n").find((l) => l.includes('data-testid="direct5-rule"')) ?? "";
  assert.match(line, /Regra \{rule\.current\}<\/p>/);
  assert.doesNotMatch(line, /vermelho|azul/i);
});
