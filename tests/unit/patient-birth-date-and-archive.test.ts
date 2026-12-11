/**
 * Pacientes LIVE: data de nascimento futura e cadastro arquivado.
 *
 * 1) Nascimento: a API LIVE aceitava qualquer AAAA-MM-DD real, inclusive 2099
 *    (o cadastro fictício de teste em produção chegou assim). A API local já
 *    recusava o futuro; a regra agora está em shared/patientBirthDate.ts e vale
 *    para criação, edição e formulário.
 * 2) Arquivamento: a listagem e a busca LIVE escondiam só `merged`, então o
 *    paciente arquivado continuava aparecendo. A ação dizia "Excluir cadastro" e
 *    o diálogo prometia "Não pode ser desfeita", mas a API só arquiva: o registro
 *    continua no banco. Agora arquivado sai da lista e da busca, e a tela diz o
 *    que acontece. Exclusão definitiva é processo separado (LGPD), fora desta tela.
 *
 * Dados fictícios. Rodar: node --import tsx tests/unit/patient-birth-date-and-archive.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fixture, ALFA } from "./_multiclinic-fixture";
import { onRequestGet, onRequestPost } from "../../functions/api/live/patients/index";
import { onRequestPatch } from "../../functions/api/live/patients/[id]";
import { decryptClinicalJson, encryptClinicalJson } from "../../functions/api/tenant/_crypto";
import { isAcceptableBirthDate, todayIsoUtc } from "../../shared/patientBirthDate";

type Profile = { name: string; birthDate: string | null; guardianName: string | null; guardianPhone: string | null; diagnosisCode: string | null; notes: string | null };

function profileOf(name: string, birthDate: string | null = null): Profile {
  return { name, birthDate, guardianName: null, guardianPhone: null, diagnosisCode: null, notes: null };
}

test("regra de nascimento: vazio, hoje e data passada passam; futuro, dia inexistente e formato errado não", () => {
  const hoje = "2026-12-11";
  assert.equal(isAcceptableBirthDate(null, hoje), true);
  assert.equal(isAcceptableBirthDate("", hoje), true);
  assert.equal(isAcceptableBirthDate("2026-12-11", hoje), true, "nascimento hoje é aceito");
  assert.equal(isAcceptableBirthDate("2019-03-04", hoje), true);
  assert.equal(isAcceptableBirthDate("2026-12-12", hoje), false, "amanhã é recusado");
  assert.equal(isAcceptableBirthDate("2099-01-01", hoje), false, "2099 é recusado");
  assert.equal(isAcceptableBirthDate("2019-02-30", hoje), false, "dia inexistente é recusado");
  assert.equal(isAcceptableBirthDate("04/03/2019", hoje), false, "fora de AAAA-MM-DD é recusado");
  assert.equal(isAcceptableBirthDate(20190304, hoje), false, "tipo não textual é recusado");
  assert.equal(todayIsoUtc(new Date("2026-12-11T23:30:00Z")), "2026-12-11");
});

test("criação LIVE recusa nascimento futuro e não grava nada", async () => {
  const f = await fixture();
  try {
    const count = () => (f.raw.prepare("SELECT COUNT(*) AS n FROM live_patients WHERE clinic_id = ?").get(ALFA) as { n: number }).n;
    const before = count();
    const url = `/api/live/patients?clinicId=${ALFA}`;

    const future = await f.call("owner-a", onRequestPost as never, url, "POST", { clinicId: ALFA, name: "Paciente Fictício Futuro", birthDate: "2099-01-01" }, ALFA);
    assert.equal(future.status, 400, "2099 precisa ser recusado pela API");
    assert.equal(count(), before, "nenhum registro gravado");

    const impossible = await f.call("owner-a", onRequestPost as never, url, "POST", { clinicId: ALFA, name: "Paciente Fictício Dia Inexistente", birthDate: "2019-02-30" }, ALFA);
    assert.equal(impossible.status, 400);
    assert.equal(count(), before);

    const today = await f.call("owner-a", onRequestPost as never, url, "POST", { clinicId: ALFA, name: "Paciente Fictício Hoje", birthDate: todayIsoUtc() }, ALFA);
    assert.ok(today.ok, `nascimento de hoje deve ser aceito (status ${today.status})`);
    assert.equal(count(), before + 1);
  } finally {
    f.raw.close();
  }
});

test("edição LIVE recusa nascimento futuro e preserva a ficha", async () => {
  const f = await fixture();
  try {
    const id = "cadastro-sintetico-edicao";
    f.raw.exec("DELETE FROM live_patients");
    f.raw.prepare("INSERT INTO live_patients(id,clinic_id,created_by_user_id,profile_encrypted,status,created_at) VALUES(?,?,?,?,?,?)")
      .run(id, ALFA, "owner-a", await encryptClinicalJson(f.env, ALFA, `patient-profile:${id}`, profileOf("Cadastro Sintético")), "active", "2025-01-01 00:00:00");
    const patchAs = (patientId: string) => (ctx: Record<string, unknown>) => onRequestPatch({ ...ctx, params: { id: patientId } } as never);
    const path = `/api/live/patients/${id}?clinicId=${ALFA}`;

    const rejected = await f.call("owner-a", patchAs(id) as never, path, "PATCH", { clinicId: ALFA, birthDate: "2099-01-01" }, ALFA);
    assert.equal(rejected.status, 400);
    const row = f.raw.prepare("SELECT profile_encrypted FROM live_patients WHERE id = ?").get(id) as { profile_encrypted: string };
    const stored = await decryptClinicalJson<Profile>(f.env, ALFA, `patient-profile:${id}`, row.profile_encrypted);
    assert.equal(stored.birthDate, null, "a ficha não pode receber a data futura");

    const accepted = await f.call("owner-a", patchAs(id) as never, path, "PATCH", { clinicId: ALFA, birthDate: "2015-05-10" }, ALFA);
    assert.equal(accepted.status, 200, "data passada real continua aceita na edição");
  } finally {
    f.raw.close();
  }
});

test("lista e busca LIVE não mostram cadastro arquivado; o registro continua no banco", async () => {
  const f = await fixture();
  try {
    f.raw.exec("DELETE FROM live_patients");
    const insert = f.raw.prepare("INSERT INTO live_patients(id,clinic_id,created_by_user_id,profile_encrypted,status,created_at) VALUES(?,?,?,?,?,?)");
    for (const [id, name, status] of [
      ["cadastro-ativo-1", "Cadastro Sintético Ativo", "active"],
      ["cadastro-arquivado", "Cadastro Sintético Arquivado", "archived"],
      ["cadastro-ativo-2", "Outro Cadastro Sintético", "active"],
    ] as const) {
      insert.run(id, ALFA, "owner-a", await encryptClinicalJson(f.env, ALFA, `patient-profile:${id}`, profileOf(name)), status, "2025-01-01 00:00:00");
    }
    const get = (q = "") => f.call("owner-a", onRequestGet as never, `/api/live/patients?${new URLSearchParams({ clinicId: ALFA, q })}`, "GET", undefined, ALFA);

    const listed = await get();
    assert.equal(listed.status, 200);
    const all = await listed.json() as { data: Array<{ id: string }> };
    assert.deepEqual(all.data.map((row) => row.id).sort(), ["cadastro-ativo-1", "cadastro-ativo-2"]);

    const searched = await (await get("arquivado")).json() as { data: Array<{ id: string }> };
    assert.deepEqual(searched.data, [], "busca não pode devolver o arquivado");

    const kept = f.raw.prepare("SELECT status FROM live_patients WHERE id = 'cadastro-arquivado'").get() as { status: string };
    assert.equal(kept.status, "archived", "arquivar não apaga o registro");
  } finally {
    f.raw.close();
  }
});

test("formulário e diálogo: nascimento limitado a hoje e texto honesto no modo LIVE", () => {
  const page = readFileSync("client/src/pages/pacientes.tsx", "utf8");
  assert.match(page, /max=\{maxBirthDate\}/, "o seletor de nascimento não aceita data futura");
  assert.match(page, /isAcceptableBirthDate\(formBirth, maxBirthDate\)/, "o envio confere a data antes de chamar a API");
  assert.match(page, /aria-label=\{isRemoteClinical \? `Arquivar cadastro de/, "o botão LIVE se chama arquivar");
  assert.match(page, /title=\{isRemoteClinical \? "Arquivar cadastro"/);
  assert.match(
    page,
    /description=\{\s*isRemoteClinical\s*\?\s*"[^"]*Nenhum dado é apagado[^"]*"\s*:\s*"Esta ação remove[^"]*Não pode ser desfeita\."\s*\}/,
    "no LIVE o diálogo diz que nada é apagado; a frase de exclusão irreversível fica só no modo local",
  );
});
