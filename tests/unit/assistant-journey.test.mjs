import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
const read = path => readFileSync(new URL("../../client/src/" + path, import.meta.url), "utf8");

test("a trilha ilustrada se limita ao exame via assistente", () => {
  const page = read("pages/exame-via-assistente.tsx");
  const trail = read("components/ExamSessionTrail.tsx");
  assert.match(page, /<ExamSessionTrail illustrated/);
  assert.match(trail, /data-testid="assistant-journey"/);
  assert.match(trail, /aria-current=/);
  assert.doesNotMatch(trail, /onNote|localStorage|sessionStorage|setTimeout/);
});
test("ilustração de condução não vaza para o convite e o bebê segue sem tela", () => {
  const card = read("components/ClinicalAssistantCards.tsx");
  const page = read("pages/exame-via-assistente.tsx");
  assert.match(card, /<AssistantActivityArt icon=\{example.icon\}/);
  assert.doesNotMatch(card.slice(card.indexOf("<dialog"), card.indexOf("</dialog>")), /AssistantActivityArt|conduct\.response/);
  assert.match(page, /canPresent=\{band >= 8\}/);
});
