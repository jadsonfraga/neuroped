import assert from "node:assert/strict";
import { authorialDrive2026OperationalItems } from "../../client/src/data/interactiveScaleItemsDrive2026Autorais.ts";

for (const id of ["idafeni", "einpi-drj-v1"]) {
  const domains = authorialDrive2026OperationalItems[id].domains;
  const sentinels = domains.at(-1).items;
  assert.equal(sentinels.length, id === "idafeni" ? 7 : 8);

  for (const position of [1, 2]) {
    const item = sentinels[position];
    assert.equal(typeof item, "object", `${id}: item ${position + 1}`);
    assert.deepEqual(item.sentinel?.positiveOptionIndexes, [1, 2, 3], `${id}: item ${position + 1} deve interromper a aplicação`);
    assert.match(item.sentinel?.label ?? "", /morte|autolesão|suicídio/i);
  }

  assert.equal(sentinels[0].sentinel, undefined, `${id}: regressão exige orientação específica, não mensagem de suicídio`);
}
