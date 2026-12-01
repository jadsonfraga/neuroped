import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { onRequestPost } from "../../functions/api/live/events/index";
import { ALFA, BETA, fixture } from "./_multiclinic-fixture";

test("reconhece a mesma tentativa de salvar e não confirma outro conteúdo ou outro tenant", async () => {
  const f = await fixture();
  try {
    const original = {
      clinicId: ALFA, patientId: "paciente-alfa", eventType: "observation",
      occurredAt: "2026-01-12T12:00:00.000Z", encounterId: "nppr-v1-anamnese-queixaPrincipal",
      provenanceKind: "documented", provenanceSource: "clinician",
      sourceRecordReference: "nppr-save-v1-0dfdee00-0000-4000-8000-000000000007",
      payload: { domain: "other", findingStatus: "present", valueText: "Primeiro registro fictício" },
    };
    const save = (data: typeof original) => f.call("owner-a", onRequestPost as never, "/api/live/events", "POST", data, data.clinicId);
    const first = await save(original);
    assert.equal(first.status, 201, await first.clone().text());
    const { id } = await first.json() as { id: string };
    const repeated = await save(original);
    assert.equal(repeated.status, 200);
    assert.deepEqual(await repeated.json(), { id, duplicate: true });
    const notSame = await save({ ...original, payload: { ...original.payload, valueText: "Outro texto fictício" } });
    assert.equal(notSame.status, 409);
    assert.equal((await notSame.json() as { code: string }).code, "PRONTUARIO_REPLAY_CONFLICT");
    assert.equal((await save({ ...original, clinicId: BETA, patientId: "paciente-beta" })).status, 403);
    assert.equal((f.raw.prepare("SELECT count(*) AS count FROM live_clinical_events WHERE source_record_hash IS NOT NULL").get() as { count: number }).count, 1);
  } finally { f.raw.close(); }
});

test("serializa a primeira gravação, respeita o alias legado e não sobrescreve uma versão ativa concorrente", async () => {
  const f = await fixture();
  try {
    const key = "nppr-v1-anamnese-queixaPrincipal";
    const root = {
      clinicId: ALFA, patientId: "paciente-alfa", eventType: "observation",
      occurredAt: "2026-01-12T12:00:00.000Z", encounterId: key,
      provenanceKind: "documented", provenanceSource: "clinician",
      sourceRecordReference: "nppr-save-v1-teste-alfa-a",
      payload: { domain: "other", findingStatus: "present", valueText: "Registro sintético A" },
    };
    const save = (data: typeof root & { supersedesEventId?: string }, author = "owner-a") =>
      f.call(author, onRequestPost as never, "/api/live/events", "POST", data, data.clinicId);
    const alternative = { ...root, sourceRecordReference: "nppr-save-v1-teste-alfa-b" };
    const competing = await Promise.all([save(root), save(alternative)]);
    assert.deepEqual(competing.map(r => r.status).sort(), [201, 409]);
    const [winner, loser] = competing[0].status === 201 ? competing : competing.toReversed();
    const { id } = await winner.json() as { id: string };
    assert.equal((await loser.json() as { code: string }).code, "PRONTUARIO_SLOT_CONFLICT");
    f.raw.prepare("UPDATE live_clinical_events SET encounter_id=? WHERE id=?").run("anamnese:queixaPrincipal", id);
    assert.equal((await save({ ...root, sourceRecordReference: "nppr-save-v1-after-legacy" })).status, 409);
    const wrongSlot = await save({ ...root, encounterId: "nppr-v1-anamnese-gestacional", supersedesEventId: id, sourceRecordReference: "nppr-save-v1-wrong-slot" });
    assert.equal(wrongSlot.status, 409);
    const correction = { ...root, supersedesEventId: id, sourceRecordReference: "nppr-save-v1-revise-legacy" };
    const corrected = await save(correction);
    assert.equal(corrected.status, 201);
    const { id: activeId } = await corrected.json() as { id: string };
    assert.deepEqual(await (await save(correction)).json(), { id: activeId, duplicate: true });
    assert.equal((await save({ ...correction, sourceRecordReference: "nppr-save-v1-stale-correction" })).status, 409);
    const neighbor = await save({ ...root, clinicId: BETA, patientId: "paciente-beta", sourceRecordReference: "nppr-save-v1-other-clinic" }, "owner-b");
    assert.equal(neighbor.status, 201);
    assert.equal(f.raw.prepare("SELECT COUNT(*) AS count FROM live_clinical_events WHERE clinic_id=? AND patient_id=? AND status='active' AND encounter_id=?").get(ALFA, root.patientId, key)?.count, 1);
    assert.equal(f.raw.prepare("SELECT COUNT(*) AS count FROM saas_audit_log WHERE clinic_id=? AND action='live_clinical_event_create'").get(ALFA)?.count, 2);
  } finally { f.raw.close(); }
});

test("auditoria de publicação reúne aliases sem misturar pacientes, clínicas ou versões corrigidas", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE live_clinical_events (clinic_id TEXT, patient_id TEXT, encounter_id TEXT, status TEXT);
      INSERT INTO live_clinical_events VALUES
        ('alfa', 'paciente-a', 'nppr-v1-anamnese-queixaPrincipal', 'active'),
        ('alfa', 'paciente-a', 'anamnese:queixaPrincipal', 'corrected'),
        ('alfa', 'paciente-b', 'anamnese:queixaPrincipal', 'active'),
        ('beta', 'paciente-a', 'anamnese:queixaPrincipal', 'active'),
        ('alfa', 'paciente-a', 'encounter', 'active');
    `);
    const query = readFileSync(new URL("../../db/audits/prontuario-active-duplicate-groups.sql", import.meta.url), "utf8");
    const audit = db.prepare(query);
    assert.equal(audit.get()?.duplicate_active_groups, 0);
    db.exec("INSERT INTO live_clinical_events VALUES ('alfa', 'paciente-a', 'anamnese:queixaPrincipal', 'active')");
    assert.equal(audit.get()?.duplicate_active_groups, 1);
    db.exec("INSERT INTO live_clinical_events VALUES ('alfa', 'paciente-a', 'encounter', 'active')");
    assert.equal(audit.get()?.duplicate_active_groups, 2);
  } finally { db.close(); }
});
