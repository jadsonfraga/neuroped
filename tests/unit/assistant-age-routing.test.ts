import assert from "node:assert/strict";
import test from "node:test";
import { examBandForCompletedMonths } from "../../client/src/data/assistantAgeRouting";
import { examExamples } from "../../client/src/data/clinicalAssistantGuide";
import { examBands } from "../../client/src/data/exame-por-idade";

test("respeita todos os limites do catálogo sem estimar dia de vida", () => {
  const expected = [[1,2],[3,5],[6,8],[9,11],[12,14],[15,17],[18,23],[24,35],[36,47],[48,59],[60,71],[72,107],[108,143],[144,179],[180,215],[216,239]];
  const labels = Object.keys(examExamples);
  assert.deepEqual(labels, examBands.map(band => band.age));
  for (const [i, [min,max]] of expected.entries()) {
    for(let month = min; month <= max; month++) assert.equal(examBandForCompletedMonths(String(month)), labels[i+1]);
  }
  for (const value of ["0", "", " ", "1.5", "-1", "240", "2e1", "999", " 48 "]) {
    assert.equal(examBandForCompletedMonths(value), null, value);
  }
});
