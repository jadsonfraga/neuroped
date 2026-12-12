import assert from "node:assert/strict";
import test from "node:test";
import { prepareAmandaPlan } from "../../client/src/features/amanda/plan";
import { circuitMatrix, circuitReview, circuitDomains } from "../../client/src/features/amanda/circuito60";

const representatives = [0, 1, 3, 6, 9, 12, 15, 18, 24, 36, 48, 60, 72, 108, 144, 180, 216];

test("matriz explicita cinco domínios em cada uma das 17 faixas sem inventar atividades", () => {
  for (const months of representatives) {
    const plan = prepareAmandaPlan(String(months), months === 0 ? "early" : "").plan;
    assert.ok(plan);
    const matrix = circuitMatrix(plan);
    assert.deepEqual(matrix.map(row => row.domain), circuitDomains);
    assert.ok(plan.minutes <= 60);
    for (const row of matrix) {
      for (const activity of row.activities) assert.ok(plan.steps.some(step => step.id === activity.id));
      if (!row.activities.length) assert.equal(row.status, "aguardando decisão clínica do Dr. Jadson");
    }
  }
});

test("mapa separa apoio, não demonstração e falta de oportunidade sem escore", () => {
  const plan = prepareAmandaPlan("48").plan;
  assert.ok(plan);
  const first = plan.steps[0];
  const second = plan.steps[1];
  const report = circuitReview(plan, {
    [first.id]: { outcome: "Observado com apoio", format: "Gesto ou olhar", access: "", support: "Demonstração", note: "Apontou após gesto" },
    [second.id]: { outcome: "Sem oportunidade de observar", format: "", access: "", support: "", note: "Sem material" },
  });
  assert.ok(report.entries.some(entry => entry.outcome === "Observado com apoio" && entry.support === "Demonstração"));
  assert.ok(report.entries.some(entry => entry.outcome === "Sem oportunidade de observar"));
  assert.ok(report.entries.some(entry => entry.outcome === "Etapa não alcançada"));
  assert.equal("score" in report, false);
});
