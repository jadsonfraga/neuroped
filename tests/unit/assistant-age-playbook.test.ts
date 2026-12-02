import assert from "node:assert/strict";
import { test } from "node:test";
import { examExamples } from "../../client/src/data/clinicalAssistantGuide";
import { assistantAgePlaybooks } from "../../client/src/data/assistantAgePlaybook";

test("a preparação orienta cada faixa existente e cada ano entre 6 e 19", () => {
  assert.deepEqual(Object.keys(assistantAgePlaybooks), Object.keys(examExamples));
  const entries = Object.values(assistantAgePlaybooks).flat();
  assert.equal(entries.length, 26);
  assert.deepEqual(entries.flatMap(x => x.years == null ? [] : [x.years]), Array.from({ length: 14 }, (_, i) => i + 6));
  for (const field of ["start", "adapt", "note", "limit"] as const) {
    assert.equal(new Set(entries.map(x => x[field])).size, 26);
    assert.ok(entries.every(x => x[field].trim().length > 35));
  }
});
