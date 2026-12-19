import assert from "node:assert/strict";
import test from "node:test";
import { readBrincaSubmission, ageMonthsForBrinca } from "../../functions/api/brincamente/_shared";

const sample = {assignmentId: "atividade-sintetica", requestId: "registro-sintetico-0001", outcome: "não observado", engagementSeconds: null, observation: null};
test("BrincaMente aceita taxonomia literal, nulo distinto de zero e nenhum campo extra", () => {
  for (const outcome of ["fez sem apoio", "fez com apoio", "recusou", "sem oportunidade", "não observado"]) {
    assert.deepEqual(readBrincaSubmission({...sample, outcome}), {...sample, outcome});
  }
  assert.equal(readBrincaSubmission({...sample, engagementSeconds:0})?.engagementSeconds, 0);
  assert.equal(readBrincaSubmission({...sample, observation:" "})?.observation, null);
  for (const invalid of [
    {...sample, patientId:"identidade-ficticia"}, {...sample, score:5}, {...sample,outcome:"aprovado"},
    {...sample,engagementSeconds:-1}, {...sample,engagementSeconds:1.5}, {...sample,engagementSeconds:3601},
    {...sample,observation:"x".repeat(501)}, {...sample,observation:"\u0000"}, {...sample,requestId:"x"},
  ]) assert.equal(readBrincaSubmission(invalid), null);
});
test("idade em meses completos é derivada de uma data real e não arredondada", () => {
  assert.equal(ageMonthsForBrinca("2021-08-17","2026-12-16"), 63);
  assert.equal(ageMonthsForBrinca("2021-08-17","2026-12-17"), 64);
  assert.equal(ageMonthsForBrinca("2021-02-29","2026-12-17"), null);
  assert.equal(ageMonthsForBrinca("2029-02-28","2026-12-17"), null);
});
