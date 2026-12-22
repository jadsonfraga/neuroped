import assert from "node:assert/strict";
import test from "node:test";
import { brincamenteEnabled, releasedBrincaActivities } from "../../shared/brincamente";

test("BrincaMente só habilita por opção explícita; idade não substitui liberação", () => {
  for (const flag of [undefined, "", "false", "TRUE", "1"]) {
    assert.equal(brincamenteEnabled({ BRINCAMENTE_ENABLED: flag }), false);
  }
  assert.equal(brincamenteEnabled({ BRINCAMENTE_ENABLED: "true" }), true);
  const all = ["iguais-da-sala", "letras-e-numeros-escolhas", "nao-existe", "iguais-da-sala"];
  for (const age of [-1, 4, 23, 24.5, NaN, 216]) assert.deepEqual(releasedBrincaActivities(age, all), []);
  assert.deepEqual(releasedBrincaActivities(24, []).map(a => a.id), []);
  assert.deepEqual(releasedBrincaActivities(24, all).map(a => a.id), ["iguais-da-sala"]);
  assert.deepEqual(releasedBrincaActivities(71, all).map(a => a.id), ["iguais-da-sala"]);
  assert.deepEqual(releasedBrincaActivities(72, all).map(a => a.id), ["letras-e-numeros-escolhas"]);
});
