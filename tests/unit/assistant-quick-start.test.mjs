import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("../../client/src/pages/exame-via-assistente.tsx", import.meta.url), "utf8");

test("atalho vem logo depois da idade e só abre/foca o cartão", () => {
  const quickStart = source.indexOf('data-testid="assistant-quick-start"');
  assert.ok(quickStart > source.indexOf('id="assistant-exam-age"'));
  assert.ok(quickStart < source.indexOf("<AssistantScope"));
  const transition = source.slice(source.indexOf("  function openActivity"), source.indexOf("  function finish"));
  assert.match(transition, /card\.open = true/);
  assert.match(transition, /\.focus\(/);
  assert.doesNotMatch(transition, /setNotes|setBand|showModal|localStorage/);
});
