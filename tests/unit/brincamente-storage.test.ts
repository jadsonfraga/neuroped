import assert from "node:assert/strict";
import { test } from "node:test";
import { ALFA, BETA, fixture } from "./_multiclinic-fixture";
import { createFamilySession, generateFamilyCredential, resolveFamilySession } from "../../functions/api/family-access/_shared";
import {
  listFamilyBrinca, listStaffBrinca, releaseBrinca, revokeBrinca, saveFamilyBrinca,
} from "../../functions/api/brincamente/_storage";

const FIRST = "paciente-alfa";
const SECOND = "paciente-alfa-dois";
const OTHER = "paciente-beta";
const ACTIVITY = "lembra-duas";
const ELIGIBLE = [ACTIVITY];
const PROFILE = "cifrado-ficticio";
const OUTCOMES = ["fez sem apoio", "fez com apoio", "recusou", "sem oportunidade", "não observado"] as const;
const A = { clinicId: ALFA, patientId: FIRST, userId: "prof-a" };

async function setup() {
  const f = await fixture();
  f.raw.prepare("INSERT INTO live_patients(id,clinic_id,created_by_user_id,profile_encrypted) VALUES(?,?,?,?)")
    .run(SECOND, ALFA, "prof-a", "cifrado-ficticio");
  async function family(clinicId: string, patientId: string, userId: string) {
    const { id } = await generateFamilyCredential(f.env.DB, f.env, {
      clinicId, patientId, createdByUserId: userId, consultationDate: new Date().toISOString().slice(0, 10),
    });
    const row = await f.env.DB.prepare("SELECT * FROM family_access_credentials WHERE id=?").bind(id)
      .first<Parameters<typeof createFamilySession>[2]>();
    assert.ok(row);
    const created = await createFamilySession(f.env.DB, f.env, row);
    const resolved = await resolveFamilySession(f.env.DB, f.env,
      new Request("https://synthetic.invalid", { headers: { Authorization: "Family " + created.token } }));
    assert.ok(resolved.ok);
    return resolved.value;
  }
  return { ...f, family };
}

test("liberação e revogação atômicas; famílias recebem apenas atividade ativa da criança", async () => {
  const f = await setup();
  try {
    const [first, second, other] = await Promise.all([
      f.family(ALFA, FIRST, "prof-a"), f.family(ALFA, SECOND, "prof-a"), f.family(BETA, OTHER, "prof-b"),
    ]);
    assert.deepEqual(await listFamilyBrinca(f.env.DB, first), []);
    const released = await releaseBrinca(f.env.DB, A, ACTIVITY, PROFILE);
    assert.ok(released);
    assert.deepEqual(await releaseBrinca(f.env.DB, A, ACTIVITY, PROFILE), released);
    assert.equal(await releaseBrinca(f.env.DB, { ...A, clinicId: BETA }, ACTIVITY, PROFILE), null);
    assert.deepEqual(await listFamilyBrinca(f.env.DB, first), [{ ...released, activityId: ACTIVITY }]);
    assert.deepEqual(await listFamilyBrinca(f.env.DB, second), []);
    assert.deepEqual(await listFamilyBrinca(f.env.DB, other), []);
    assert.equal(await revokeBrinca(f.env.DB, { ...A, patientId: SECOND }, released.id), false);
    assert.equal(await revokeBrinca(f.env.DB, A, released.id), true);
    assert.deepEqual(await listFamilyBrinca(f.env.DB, first), []);
    assert.equal(await revokeBrinca(f.env.DB, A, released.id), false);
    const audit = f.raw.prepare("SELECT action,metadata_json FROM saas_audit_log WHERE action LIKE 'brincamente.%' ORDER BY rowid").all();
    assert.deepEqual(audit.map(x => [x.action, x.metadata_json]), [["brincamente.release", null], ["brincamente.revoke", null]]);
  } finally { f.raw.close(); }
});

test("registro idempotente e escopado; notas cifradas; nulo não vira zero", async () => {
  const f = await setup();
  try {
    const first = await f.family(ALFA, FIRST, "prof-a");
    const second = await f.family(ALFA, SECOND, "prof-a");
    const other = await f.family(BETA, OTHER, "prof-b");
    const assignment = await releaseBrinca(f.env.DB, A, ACTIVITY, PROFILE);
    assert.ok(assignment);
    const input = {
      assignmentId: assignment.id, requestId: crypto.randomUUID(), outcome: "fez com apoio" as const,
      engagementSeconds: null, observation: "Paciente inteiramente fictício: voltou depois do intervalo.",
    };
    for (const session of [second, other]) {
      assert.deepEqual(await saveFamilyBrinca(f.env.DB, f.env, session, input, ELIGIBLE, PROFILE), { status: "missing" });
    }
    assert.deepEqual(await saveFamilyBrinca(f.env.DB, f.env, first, input, [], PROFILE), { status: "missing" });
    const [one, two] = await Promise.all([
      saveFamilyBrinca(f.env.DB, f.env, first, input, ELIGIBLE, PROFILE),
      saveFamilyBrinca(f.env.DB, f.env, first, input, ELIGIBLE, PROFILE),
    ]);
    assert.ok("id" in one && "id" in two);
    assert.equal(one.id, two.id);
    assert.deepEqual([one.status, two.status].sort(), ["replayed", "saved"]);
    assert.deepEqual(await saveFamilyBrinca(f.env.DB, f.env, first, { ...input, engagementSeconds: 0 }, ELIGIBLE, PROFILE), { status: "conflict" });
    assert.deepEqual(await saveFamilyBrinca(f.env.DB, f.env, first, { ...input, observation: input.observation.toUpperCase() }, ELIGIBLE, PROFILE), { status: "conflict" });
    const row = f.raw.prepare("SELECT observation_encrypted FROM live_brincamente_sessions").get();
    assert.ok(row && typeof row.observation_encrypted === "string");
    assert.equal(row.observation_encrypted.includes(input.observation), false);
    const status = await listStaffBrinca(f.env.DB, f.env, A);
    assert.equal(status.sessions.length, 1);
    assert.deepEqual({ ...status.sessions[0], createdAt: undefined }, {
      id: one.id, activityId: ACTIVITY, outcome: "fez com apoio", engagementSeconds: null,
      observation: input.observation, createdAt: undefined,
    });
    assert.deepEqual((await listStaffBrinca(f.env.DB, f.env, { ...A, patientId: SECOND })).sessions, []);
    assert.deepEqual((await listStaffBrinca(f.env.DB, f.env, { ...A, clinicId: BETA })).sessions, []);
    for (const outcome of OUTCOMES) {
      const result = await saveFamilyBrinca(f.env.DB, f.env, first, {
        ...input, requestId: crypto.randomUUID(), outcome, observation: null, engagementSeconds: 0,
      }, ELIGIBLE, PROFILE);
      assert.equal(result.status, "saved");
    }
    const rows = (await listStaffBrinca(f.env.DB,f.env,A)).sessions;
    assert.deepEqual(rows.filter(x => x.observation === null).map(x => x.outcome).sort(), [...OUTCOMES].sort());
    assert.equal(rows.filter(x => x.engagementSeconds === 0).length, 5);
    const accepted = f.raw.prepare("SELECT count(*) AS n FROM live_brincamente_family_audit").get();
    assert.equal(accepted?.n, 6);
    const auditColumns = f.raw.prepare("PRAGMA table_info(live_brincamente_family_audit)").all();
    assert.deepEqual(auditColumns.map(x => x.name), ["session_id", "clinic_id", "accepted_at"]);
  } finally { f.raw.close(); }
});

test("mudança de perfil após apurar a faixa não passa na escrita final", async () => {
  const f = await setup();
  try {
    const family = await f.family(ALFA, FIRST, "prof-a");
    const assignment = await releaseBrinca(f.env.DB, A, ACTIVITY, PROFILE);
    assert.ok(assignment);
    f.raw.prepare("UPDATE live_patients SET profile_encrypted=? WHERE id=?").run("novo-cifrado-ficticio", FIRST);
    assert.equal(await releaseBrinca(f.env.DB, A, "outra-atividade", PROFILE), null);
    assert.equal(await releaseBrinca(f.env.DB, A, ACTIVITY, PROFILE), null);
    const result = await saveFamilyBrinca(f.env.DB, f.env, family, {
      assignmentId: assignment.id, requestId: crypto.randomUUID(), outcome: "não observado",
      engagementSeconds: null, observation: null,
    }, ELIGIBLE, PROFILE);
    assert.deepEqual(result, { status: "missing" });
    assert.equal(f.raw.prepare("SELECT count(*) AS n FROM live_brincamente_sessions").get()?.n, 0);
  } finally { f.raw.close(); }
});

test("uma credencial expirada entre resolução e gravação não registra; deleção não deixa sessões órfãs", async () => {
  const f = await setup();
  try {
    const first = await f.family(ALFA, FIRST, "prof-a");
    const assignment = await releaseBrinca(f.env.DB, A, ACTIVITY, PROFILE);
    assert.ok(assignment);
    const input = { assignmentId: assignment.id, requestId: crypto.randomUUID(), outcome: "não observado" as const,
      engagementSeconds: null, observation: null };
    assert.equal((await saveFamilyBrinca(f.env.DB,f.env,first,input,ELIGIBLE,PROFILE)).status, "saved");
    f.raw.prepare("UPDATE family_access_sessions SET expires_at=? WHERE id=?").run("2020-01-01T00:00:00.000Z", first.session.id);
    assert.deepEqual(await listFamilyBrinca(f.env.DB, first), []);
    assert.deepEqual(await saveFamilyBrinca(f.env.DB,f.env,first,{ ...input, requestId: crypto.randomUUID() },ELIGIBLE,PROFILE), { status: "missing" });
    f.raw.prepare("DELETE FROM live_patients WHERE id=?").run(FIRST);
    for (const table of ["live_brincamente_assignments", "live_brincamente_sessions", "live_brincamente_family_audit"]) {
      assert.equal(f.raw.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n, 0);
    }
  } finally { f.raw.close(); }
});
