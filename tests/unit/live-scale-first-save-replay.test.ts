import assert from "node:assert/strict";
import { test } from "node:test";
import { ALFA, fixture } from "./_multiclinic-fixture";
import { onRequestPost } from "../../functions/api/live/assessments/index";

test("reenvio da mesma escala confirma a avaliação original, não grava outra", async () => {
  const f = await fixture();
  try {
    const body = {
      clinicId: ALFA, patientId: "paciente-alfa", instrumentId: "escala-sintetica", instrumentVersion: "v1",
      appliedAt: "2026-11-28T22:00:00.000Z", provenanceSource: "instrument",
      operationId: "9f16ea8c-6b26-4f15-87ea-42bc8479fbee", payload: { title: "Exemplo" },
      responses: [{ itemId: "i-1", itemPosition: 0, value: { answer: "Fictício" } }],
    };
    const submit = (value: unknown, user = "owner-a") =>
      f.call(user, onRequestPost, "/api/live/assessments", "POST", value, ALFA);
    const first = await submit(body);
    assert.equal(first.status, 201);
    const original = await first.json();
    const repeated = await submit(body);
    assert.equal(repeated.status, 200);
    assert.deepEqual(await repeated.json(), original);
    const conflict = await submit({ ...body, payload: { title: "Alterado" } });
    assert.equal(conflict.status, 409);
    assert.equal((await conflict.json()).code, "ASSESSMENT_OPERATION_CONFLICT");
    const noTimestamp = await submit({ ...body, appliedAt: undefined });
    assert.equal(noTimestamp.status, 400);
    const noSuperseding = await submit({ ...body, supersedesAssessmentId: original.id });
    assert.equal(noSuperseding.status, 400);
    const independent = await submit({ ...body, operationId: "9f16ea8c-6b26-4f15-87ea-42bc8479fbef" });
    assert.equal(independent.status, 201);
    assert.notEqual((await independent.json()).id, original.id);
    const denied = await submit(body, "owner-b");
    assert.equal(denied.status, 403);
    const concurrentRequest = { ...body, operationId: "9f16ea8c-6b26-4f15-87ea-42bc8479fbed" };
    const parallel = await Promise.all([submit(concurrentRequest), submit(concurrentRequest)]);
    assert.deepEqual(parallel.map(response => response.status).sort(), [200, 201]);
    const ids = await Promise.all(parallel.map(async response => (await response.json()).id));
    assert.equal(ids[0], ids[1]);
    assert.equal(f.raw.prepare("SELECT count(*) AS n FROM live_assessments WHERE clinic_id=? AND patient_id=?").get(ALFA,"paciente-alfa")?.n, 3);
    assert.equal(f.raw.prepare("SELECT count(*) AS n FROM live_assessment_responses WHERE clinic_id=? AND assessment_id=?").get(ALFA,original.id)?.n, 1);
    assert.equal(f.raw.prepare("SELECT count(*) AS n FROM saas_audit_log WHERE clinic_id=? AND action='live_assessment_create' AND target_id=?").get(ALFA,original.id)?.n, 1);
  } finally { f.raw.close(); }
});
