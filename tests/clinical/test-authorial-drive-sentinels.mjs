import assert from "node:assert/strict";
import { authorialDrive2026OperationalItems } from "../../client/src/data/interactiveScaleItemsDrive2026Autorais.ts";
import { sentinelGuidance } from "../../client/src/lib/scaleSentinelGuidance.ts";

const riskTypes = ["developmental_regression", "self_harm", "self_harm", "seizure", "acute_neurological", "severe_aggression", "suspected_abuse", "psychotic_symptoms"];

for (const id of ["idafeni", "einpi-drj-v1"]) {
  const domains = authorialDrive2026OperationalItems[id].domains;
  const sentinels = domains.at(-1).items;
  assert.equal(sentinels.length, id === "idafeni" ? 7 : 8);

  for (let position = 0; position < sentinels.length; position += 1) {
    const item = sentinels[position];
    assert.equal(typeof item, "object", `${id}: item ${position + 1}`);
    assert.deepEqual(item.sentinel?.positiveOptionIndexes, [1, 2, 3], `${id}: item ${position + 1} deve interromper a aplicação`);
    assert.equal(item.sentinel?.riskType, riskTypes[position], `${id}: categoria do item ${position + 1}`);
    assert.ok(sentinelGuidance(item.sentinel.riskType).length > 50, `${id}: orientação própria do item ${position + 1}`);
  }
}
