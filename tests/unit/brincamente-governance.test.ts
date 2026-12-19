import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { ALFA, BETA, fixture } from "./_multiclinic-fixture";
import { collectTenantExportPayload, countExportUncoveredRows } from "../../functions/api/tenant/_exportPayload";

import { encryptClinicalJson } from "../../functions/api/tenant/_crypto";

async function prepareExport(f: Awaited<ReturnType<typeof fixture>>, clinicId: string, patientId: string) {
  const profile = await encryptClinicalJson(f.env, clinicId, `patient-profile:${patientId}`, {name:"Paciente fictício"});
  f.raw.prepare("UPDATE live_patients SET profile_encrypted=? WHERE id=? AND clinic_id=?").run(profile,patientId,clinicId);
  f.raw.prepare("INSERT OR IGNORE INTO tenant_lifecycle (clinic_id,status) VALUES (?,'active')").run(clinicId);
}

test("dados BrincaMente não viram exportação completa ou apagamento silencioso antes da integração LGPD", async () => {
  const f = await fixture();
  try {
    f.raw.prepare("INSERT INTO live_brincamente_assignments(id,clinic_id,patient_id,activity_id,created_at) VALUES(?,?,?,?,?)")
      .run("ativ-ficticia",ALFA,"paciente-alfa","lembra-duas","2026-12-19T08:00:00.000Z");
    const counts = await countExportUncoveredRows(f.env.DB, ALFA);
    assert.equal(counts.live_brincamente_assignments, 1);
    assert.equal((await countExportUncoveredRows(f.env.DB, BETA)).live_brincamente_assignments, 0);
    await prepareExport(f, ALFA, "paciente-alfa");
    await prepareExport(f, BETA, "paciente-beta");
    const alpha = await collectTenantExportPayload(f.env.DB,f.env,ALFA,{enforceSyncLimits:false});
    assert.ok(alpha.ok);
    assert.equal(alpha.complete,false);
    assert.deepEqual(alpha.uncoveredCounts,{live_brincamente_assignments:1});
    const beta = await collectTenantExportPayload(f.env.DB,f.env,BETA,{enforceSyncLimits:false});
    assert.ok(beta.ok && beta.complete);
    assert.deepEqual(beta.uncoveredCounts,{});
    const purge = readFileSync("functions/api/live/governance/_purge.ts", "utf8");
    const guard = purge.slice(purge.indexOf("const UNREACHABLE_PATIENT_TABLES"), purge.indexOf("const RETENTION_FLOOR_TABLES"));
    assert.match(guard, /table: "live_brincamente_assignments", tenantScoped: true/);
    assert.match(guard, /table: "live_brincamente_sessions", tenantScoped: true/);
  } finally { f.raw.close(); }
});

test("export antes da migração passa, mas tabela nova entre descoberta e snapshot interrompe a coleta", async () => {
  const f = await fixture();
  const {DB} = f.env;
  try {
    await prepareExport(f,ALFA,"paciente-alfa");
    f.raw.exec("DROP TABLE live_brincamente_family_audit; DROP TABLE live_brincamente_sessions; DROP TABLE live_brincamente_assignments;");
    const legacy = await collectTenantExportPayload(DB,f.env,ALFA,{enforceSyncLimits:false});
    assert.ok(legacy.ok && legacy.complete);
    const migrating = {
      prepare: DB.prepare.bind(DB),
      batch(statements: D1PreparedStatement[]) {
        f.raw.exec(readFileSync("db/migrations/0056_brincamente.sql", "utf8"));
        return DB.batch(statements);
      },
    } as unknown as D1Database;
    const raced = await collectTenantExportPayload(migrating,f.env,ALFA,{enforceSyncLimits:false});
    assert.ok(!raced.ok && raced.code === "TENANT_EXPORT_COVERAGE_FAILED");
  } finally { f.raw.close(); }
});
