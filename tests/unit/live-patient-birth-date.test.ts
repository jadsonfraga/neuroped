import assert from "node:assert/strict";
import test from "node:test";
import { patientBirthDateMax } from "../../shared/patient-birth-date";
import { fixture, ALFA } from "./_multiclinic-fixture";
import { onRequestPost as create } from "../../functions/api/live/patients/index";
import { onRequestPatch as update } from "../../functions/api/live/patients/[id]";
import { encryptClinicalJson } from "../../functions/api/tenant/_crypto";

const url = "/api/live/patients";
const future = "2099-01-01";
const valid = "2020-02-29";
const id = "paciente-alfa";
const validProfile = { name: "Cadastro fictício", birthDate: valid };
const readRow = (raw: Awaited<ReturnType<typeof fixture>>["raw"]) =>
  raw.prepare("SELECT profile_encrypted, updated_at FROM live_patients WHERE id = ?").get(id);

test("LIVE: cadastro rejeita nascimento futuro e não cria registro", async () => {
  const f = await fixture();
  try {
    const count = () => f.raw.prepare("SELECT count(*) AS n FROM live_patients WHERE clinic_id = ?").get(ALFA)?.n;
    const before = count();
    const submit = (birthDate: string) => f.call("owner-a", create, url, "POST", { clinicId: ALFA, name: validProfile.name, birthDate }, ALFA);
    assert.equal((await submit(future)).status, 400);
    assert.equal(count(), before);
    assert.equal((await submit(valid)).status, 201);
    assert.equal(count(), Number(before) + 1);
  } finally { f.raw.close(); }
});

test("LIVE: edição rejeita nascimento futuro sem alterar o cadastro", async () => {
  const f = await fixture();
  try {
    const encrypted = await encryptClinicalJson(f.env, ALFA, "patient-profile:" + id, validProfile);
    f.raw.prepare("UPDATE live_patients SET profile_encrypted = ? WHERE id = ?").run(encrypted, id);
    const before = readRow(f.raw);
    const submit = (birthDate: string | null) => f.call(
      "owner-a", (context: never) => update({ ...(context as object), params: { id } } as never),
      url + "/" + id, "PATCH", { clinicId: ALFA, birthDate }, ALFA,
    );
    assert.equal((await submit(future)).status, 400);
    assert.deepEqual(readRow(f.raw), before);
    const corrected = await submit(null);
    assert.equal(corrected.status, 200);
    assert.equal((await corrected.json() as { profile: { birthDate: string | null } }).profile.birthDate, null);
  } finally { f.raw.close(); }
});

test("limite de nascimento usa a virada do dia em Recife", () => {
  assert.equal(patientBirthDateMax(new Date("2026-12-12T02:59:59Z")), "2026-12-11");
  assert.equal(patientBirthDateMax(new Date("2026-12-12T03:00:00Z")), "2026-12-12");
});
