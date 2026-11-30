import assert from "node:assert/strict";
import { test } from "node:test";
import { clinicalEventInputSchema } from "../../shared/clinical-core";
import { childOpeningEventKeys, childOpeningSchema } from "../../shared/child-encounter-opening";

test("separa a expressão da criança da interpretação independente do acompanhante", () => {
  const opening = {
    child: { mode: "symbols", symbols: ["Menos barulho"] },
    support: { source: "clinician", description: "Mostrei a prancha." },
    interpretation: { source: "caregiver", description: "Acho que é o recreio." },
  };
  assert.deepEqual(childOpeningSchema.parse(opening), opening);
  assert.equal(childOpeningSchema.safeParse({ ...opening, interpretation: { ...opening.interpretation, source: "patient" } }).success, false);
  const parsed = clinicalEventInputSchema.parse({
    patientId: "patient-a", eventType: "observation", occurredAt: "2026-11-29T15:00:00.000Z",
    encounterId: childOpeningEventKeys("appt-a")?.encounterId,
    provenance: { kind: "documented", source: "clinician" },
    data: { domain: "other", findingStatus: "not_assessed", childOpening: opening },
  });
  assert.deepEqual(parsed.data, { domain: "other", findingStatus: "not_assessed", childOpening: opening });
  assert.equal(clinicalEventInputSchema.safeParse({ ...parsed, data: { ...parsed.data, findingStatus: "present" } }).success, false);
  assert.equal(clinicalEventInputSchema.safeParse({ ...parsed, data: { ...parsed.data, domain: "mood_affect" } }).success, false);
  assert.equal(clinicalEventInputSchema.safeParse({ ...parsed, data: { ...parsed.data, valueText: "Resumo não atribuído" } }).success, false);
});

test("passar é uma escolha, não uma expressão ou evidência de ausência", () => {
  assert.deepEqual(childOpeningSchema.parse({ child: { mode: "pass" } }), { child: { mode: "pass" } });
  assert.equal(childOpeningSchema.safeParse({ child: { mode: "pass", expression: "Sem queixa" } }).success, false);
  assert.equal(childOpeningSchema.safeParse({ child: { mode: "speech", expression: " " } }).success, false);
  assert.equal(childOpeningSchema.safeParse({ child: { mode: "symbols", symbols: [] } }).success, false);
  assert.ok(childOpeningEventKeys("appt-A"));
  assert.equal(childOpeningEventKeys("José Silva"), null);
  assert.equal(childOpeningEventKeys(""), null);
});
