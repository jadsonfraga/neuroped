import assert from "node:assert/strict";
import { test } from "node:test";
import { isSensorialObservationAge, sensorialAgeMonths, sensorialReview, SENSORIAL_ACTIVITIES } from "../../client/src/features/cognitive-age/sensorialObservation";

test("inclui 12–23 meses e não altera o fluxo aos 24", () => {
  assert.equal(sensorialAgeMonths("1", ""), null);
  assert.equal(sensorialAgeMonths("1", "0"), 12);
  assert.equal(sensorialAgeMonths("1", "11"), 23);
  assert.equal(sensorialAgeMonths("2", ""), 24);
  assert.equal(sensorialAgeMonths("19", "11"), 239);
  assert.equal(sensorialAgeMonths("1", "12"), null);
  assert.equal(sensorialAgeMonths("1", "-1"), null);
  assert.deepEqual([12, 23, 24, 239, 11].map(isSensorialObservationAge), [true, true, false, false, false]);
});

test("revisão mantém fontes, condições e limitações sem inferir déficit", () => {
  const result = sensorialReview(23, [
    { activityId: SENSORIAL_ACTIVITIES[0].id, status: "recorded", observed: "Levantou o pano", caregiver: "Faz em casa", support: "Demonstrei", conditions: "Objeto desconhecido" },
    { activityId: SENSORIAL_ACTIVITIES[1].id, status: "no-opportunity", observed: "", caregiver: "", support: "", conditions: "" },
  ], "interrupted");
  assert.match(result, /23 meses/);
  assert.match(result, /Observação direta: Levantou o pano/);
  assert.match(result, /Relato do acompanhante: Faz em casa/);
  assert.match(result, /Apoio oferecido: Demonstrei/);
  assert.match(result, /Condições e limites: Objeto desconhecido/);
  assert.match(result, /Sem oportunidade de observar/);
  assert.match(result, /Interrompida pelo adulto/);
  assert.doesNotMatch(result, /déficit|percentil|escore|normal para idade|falhou/i);
  assert.doesNotMatch(result, new RegExp(SENSORIAL_ACTIVITIES[2].name));
});
