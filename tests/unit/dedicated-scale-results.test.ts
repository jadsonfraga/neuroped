import assert from "node:assert/strict";
import test from "node:test";
import { gad7Score, snapRawTotals } from "../../client/src/lib/dedicatedScaleResults";

test("SNAP-IV só soma respostas brutas por domínio, sem classificação", () => {
  const answers = Object.fromEntries(Array.from({ length: 18 }, (_, index) => [index, index < 9 ? 1 : 2]));
  assert.deepEqual(snapRawTotals(answers), { inattention: 9, hyperactivity: 18, total: 27 });
  assert.deepEqual(snapRawTotals({}), { inattention: 0, hyperactivity: 0, total: 0 });
});

test("GAD-7 conserva os limites já definidos na página, sem persistir resultado", () => {
  for (const [score, classification] of [[0, "Ansiedade Mínima"], [5, "Ansiedade Leve"], [10, "Ansiedade Moderada"], [15, "Ansiedade Grave"]] as const) {
    const answers = Object.fromEntries(Array.from({ length: 7 }, (_, index) => [`0-${index}`, Math.max(0, Math.min(3, score - index * 3))]));
    assert.equal(gad7Score(answers).total, score);
    assert.equal(gad7Score(answers).classification, classification);
  }
});
