import { test } from "node:test";
import assert from "node:assert/strict";
import { examExamples } from "../../client/src/data/clinicalAssistantGuide";
import { assistantConduct } from "../../client/src/data/assistantConduct";

test("as 17 faixas e 34 atividades têm execução e exemplos observáveis próprios", () => {
  const titles = Object.values(examExamples).flat().map(row => row.title);
  assert.equal(titles.length, 34);
  assert.deepEqual(Object.keys(assistantConduct), titles);
  const passages = new Set<string>();
  for (const entry of Object.values(assistantConduct)) {
    for (const value of [entry.run, entry.response, entry.support, entry.pause]) {
      assert.ok(value.length > 25 && !passages.has(value));
      assert.doesNotMatch(value, /resposta correta|deveria|esperado para a idade|compatível com transtorno/i);
      passages.add(value);
    }
  }
});
