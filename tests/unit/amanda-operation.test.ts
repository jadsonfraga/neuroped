import assert from "node:assert/strict";
import test from "node:test";
import { amandaPlan, amandaCompatibleSwaps, amandaStageAccess } from "../../client/src/features/amanda/plan";
import { amandaPreparationText } from "../../client/src/features/amanda/observation";

test("each configured stage tells the applicator its purpose, essential material and observable response", () => {
  for (let months = 0; months < 240; months++) {
    for (const neonatal of months === 0 ? ["early", "later"] as const : [""] as const) {
      const plan = amandaPlan(String(months), neonatal)!;
      for (const stage of plan.steps) {
        assert.ok(stage.purpose?.trim(), `${months} ${stage.id}: purpose`);
        assert.ok(stage.material?.trim(), `${months} ${stage.id}: material`);
        assert.ok(stage.response?.trim(), `${months} ${stage.id}: response`);
      }
    }
  }
});

test("review carries explicitly absent resources without treating unchecked ones as absent", () => {
  assert.match(amandaPreparationText("", [], ["Tablet carregado, com brilho confortável"]), /Recursos indisponíveis: tablet carregado/);
  assert.doesNotMatch(amandaPreparationText("", [], []), /indisponíveis/);
});

test("resource alternatives retain the original observation domain and presentation mode", () => {
  for (const months of [24, 35, 36, 47, 48, 59, 60, 71, 72, 216]) {
    const plan = amandaPlan(String(months))!;
    for (const { slot, alternative } of amandaCompatibleSwaps(plan)) {
      const original = plan.steps.find(step => step.id === slot)!;
      assert.equal(alternative.domain, original.domain, `${months} ${slot}: domain`);
      assert.equal(alternative.mode, original.mode, `${months} ${slot}: mode`);
    }
  }
});

test("unknown resources stay unknown and an explicitly absent tablet explains the barrier", () => {
  const plan = amandaPlan("48")!;
  const visual = plan.steps.find(step => step.id === "visual")!;
  assert.equal(amandaStageAccess(visual, [], [], "").state, "unknown");
  const unavailable = amandaStageAccess(visual, [], ["Tablet carregado, com brilho confortável"], "");
  assert.equal(unavailable.state, "barrier");
  assert.match(unavailable.reason, /tablet/i);
  assert.equal(amandaStageAccess(visual, ["Tablet carregado, com brilho confortável"], [], "").state, "ready");
});
