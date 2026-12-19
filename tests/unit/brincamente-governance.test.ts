import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { ALFA, BETA, fixture } from "./_multiclinic-fixture";
import { countExportUncoveredRows } from "../../functions/api/tenant/_exportPayload";

test("dados BrincaMente não viram exportação completa ou apagamento silencioso antes da integração LGPD", async () => {
  const f = await fixture();
  try {
    f.raw.prepare("INSERT INTO live_brincamente_assignments(id,clinic_id,patient_id,activity_id,created_at) VALUES(?,?,?,?,?)")
      .run("ativ-ficticia",ALFA,"paciente-alfa","lembra-duas","2026-12-19T08:00:00.000Z");
    const counts = await countExportUncoveredRows(f.env.DB, ALFA);
    assert.equal(counts.live_brincamente_assignments, 1);
    assert.equal((await countExportUncoveredRows(f.env.DB, BETA)).live_brincamente_assignments, 0);
    const purge = readFileSync("functions/api/live/governance/_purge.ts", "utf8");
    const guard = purge.slice(purge.indexOf("const UNREACHABLE_PATIENT_TABLES"), purge.indexOf("const RETENTION_FLOOR_TABLES"));
    assert.match(guard, /table: "live_brincamente_assignments", tenantScoped: true/);
    assert.match(guard, /table: "live_brincamente_sessions", tenantScoped: true/);
  } finally { f.raw.close(); }
});
