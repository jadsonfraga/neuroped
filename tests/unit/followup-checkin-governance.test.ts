import assert from "node:assert/strict";
import test from "node:test";
import { ALFA, BETA, fixture } from "./_multiclinic-fixture";
import { collectTenantExportPayload } from "../../functions/api/tenant/_exportPayload";
import { encryptClinicalJson } from "../../functions/api/tenant/_crypto";

test("manifesto acusa programa e resposta ainda ausentes do conteúdo exportado, só na clínica de origem", async () => {
  const f = await fixture();
  try {
    for (const [clinic, patient] of [[ALFA, "paciente-alfa"], [BETA, "paciente-beta"]]) {
      const profile = await encryptClinicalJson(f.env, clinic, "patient-profile:" + patient, { name: "Teste sintético" });
      f.raw.prepare("UPDATE live_patients SET profile_encrypted=? WHERE clinic_id=? AND id=?").run(profile, clinic, patient);
      f.raw.prepare("INSERT OR IGNORE INTO tenant_lifecycle (clinic_id,status) VALUES (?,'active')").run(clinic);
    }
    const now = "2026-12-20T00:00:00.000Z";
    f.raw.prepare(`INSERT INTO live_followup_programs
      (id,clinic_id,patient_id,physician_id,frequency,access_proof,created_at,next_due_at)
      VALUES ('p',?,'paciente-alfa','prof-a','weekly','prova-sintetica',?,?)`).run(ALFA, now, now);
    const answers = await encryptClinicalJson(f.env, ALFA, "followup-checkin:p:r", { observacoes: "Observação sintética." });
    f.raw.prepare(`INSERT INTO live_followup_checkins
      (id,program_id,clinic_id,patient_id,period_key,answers_encrypted,submitted_at)
      VALUES ('r','p',?,'paciente-alfa',?,?,?)`).run(ALFA, now, answers, now);
    for (const enforceSyncLimits of [true, false]) {
      const alpha = await collectTenantExportPayload(f.env.DB, f.env, ALFA, { enforceSyncLimits });
      assert.ok(alpha.ok);
      assert.equal(alpha.complete, false);
      assert.deepEqual(alpha.uncoveredCounts, { live_followup_programs: 1, live_followup_checkins: 1 });
      assert.doesNotMatch(JSON.stringify(alpha.data), /prova-sintetica/);
      const beta = await collectTenantExportPayload(f.env.DB, f.env, BETA, { enforceSyncLimits });
      assert.ok(beta.ok && beta.complete);
    }
  } finally {
    f.raw.close();
  }
});
