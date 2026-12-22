import assert from "node:assert/strict";
import { fixture, ALFA } from "./_multiclinic-fixture";
import { onRequestGet as staffGet, onRequestPost as staffPost } from "../../functions/api/live/brincamente";
import { onRequestGet as familyGet, onRequestPost as familyPost } from "../../functions/api/public-brincamente";
import { onRequestPost as familyAccessPost } from "../../functions/api/public-family-access";
import { generateFamilyCredential } from "../../functions/api/family-access/_shared";
import { encryptClinicalJson } from "../../functions/api/tenant/_crypto";

/**
 * Regressão do defeito reproduzido em produção (21/12/2026): a equipe liberou
 * "Cadê o igual?" (faixa b08–b11, até 71 meses) para uma criança de 83 meses;
 * o painel confirmou "liberada", mas a família viu "Nenhuma brincadeira
 * liberada", porque o lado da família filtra pela faixa e a liberação nasceu
 * morta. Escrita e leitura precisam concordar: liberação fora da faixa da
 * criança é recusada NA LIBERAÇÃO, com mensagem clara, e nenhuma linha nasce.
 */
const f = await fixture();
const env = Object.assign(f.env, { BRINCAMENTE_ENABLED: "true" });
const db = env.DB;
const path = "/api/live/brincamente";
const CRIANCA_83 = "paciente-83-meses"; // cenário de produção
const CRIANCA_48 = "paciente-48-meses";
const CRIANCA_SEM_NASCIMENTO = "paciente-sem-nascimento";

function monthsAgo(n: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 10);
}

async function seedPatient(patientId: string, birthDate: string | null) {
  f.raw
    .prepare("INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted) VALUES (?, ?, ?, 'cifrado-ficticio')")
    .run(patientId, ALFA, "prof-a");
  const profile = birthDate ? { birthDate } : { name: "Criança fictícia" };
  const encrypted = await encryptClinicalJson(env, ALFA, `patient-profile:${patientId}`, profile);
  f.raw.prepare("UPDATE live_patients SET profile_encrypted = ? WHERE id = ?").run(encrypted, patientId);
}
await seedPatient(CRIANCA_83, monthsAgo(83));
await seedPatient(CRIANCA_48, monthsAgo(48));
await seedPatient(CRIANCA_SEM_NASCIMENTO, null);

function activeReleases(patientId: string): number {
  const row = f.raw
    .prepare("SELECT COUNT(*) AS n FROM live_brincamente_releases WHERE clinic_id = ? AND patient_id = ? AND status = 'active'")
    .get(ALFA, patientId) as { n: number };
  return row.n;
}

// ── O defeito: liberar fora da faixa não pode nascer ───────────────────────
const outOfBand = await f.call("sec-a", staffPost, path, "POST", {
  clinicId: ALFA,
  patientId: CRIANCA_83,
  activityIds: ["iguais-da-sala"], // b08–b11: até 71 meses; a criança tem 83
});
assert.equal(outOfBand.status, 400, "liberação fora da faixa deve ser recusada na escrita");
const outOfBandBody = await outOfBand.json();
assert.match(JSON.stringify(outOfBandBody), /faixa/i, "a recusa explica a faixa etária");
assert.equal(activeReleases(CRIANCA_83), 0, "nenhuma liberação morta pode ser gravada");

// Pedido misto (uma dentro, uma fora) é atômico: recusa tudo, não grava nada.
const mixed = await f.call("sec-a", staffPost, path, "POST", {
  clinicId: ALFA,
  patientId: CRIANCA_48,
  activityIds: ["iguais-da-sala", "letras-e-numeros-escolhas"], // a 2ª é b12–b15; a criança tem 48 meses
});
assert.equal(mixed.status, 400, "pedido com item fora da faixa é recusado inteiro");
assert.equal(activeReleases(CRIANCA_48), 0, "recusa atômica: nem o item da faixa é gravado");

// Sem data de nascimento, a família não veria nada: liberar também é recusado.
const noBirth = await f.call("sec-a", staffPost, path, "POST", {
  clinicId: ALFA,
  patientId: CRIANCA_SEM_NASCIMENTO,
  activityIds: ["iguais-da-sala"],
});
assert.equal(noBirth.status, 400, "sem data de nascimento não há liberação possível");
assert.equal(activeReleases(CRIANCA_SEM_NASCIMENTO), 0);

// ── O caminho certo segue intacto: dentro da faixa, libera e a família vê ──
const inBand = await f.call("sec-a", staffPost, path, "POST", {
  clinicId: ALFA,
  patientId: CRIANCA_48,
  activityIds: ["iguais-da-sala"],
});
assert.equal(inBand.status, 201);
assert.equal(activeReleases(CRIANCA_48), 1);

// A leitura da equipe informa a idade da criança (o painel marca as faixas).
const releasesView = await (
  await f.call("sec-a", staffGet, path + "?" + new URLSearchParams({ clinicId: ALFA, patientId: CRIANCA_48, view: "releases" }))
).json();
assert.equal(releasesView.data.ageMonths, 48, "a visão de liberações expõe ageMonths para o painel");

// Família da criança de 48 meses: vê a brincadeira e registra o relato.
const credential = await generateFamilyCredential(db, env, {
  clinicId: ALFA,
  patientId: CRIANCA_48,
  createdByUserId: "prof-a",
  consultationDate: new Date().toISOString().slice(0, 10),
});
const login = await familyAccessPost({
  request: new Request("https://test.invalid/api/public-family-access?view=login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: credential.login, code: credential.code }),
  }),
  env,
} as never);
assert.equal(login.status, 200);
const token = ((await login.json()) as { sessionToken: string }).sessionToken;
const area = await (
  await familyGet({
    request: new Request("https://test.invalid/api/public-brincamente", {
      headers: { Authorization: `Family ${token}` },
    }),
    env,
  } as never)
).json();
assert.equal(area.ageMonths, 48);
assert.deepEqual(area.releasedIds, ["iguais-da-sala"]);
const saved = await familyPost({
  request: new Request("https://test.invalid/api/public-brincamente", {
    method: "POST",
    headers: { Authorization: `Family ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      activityId: "iguais-da-sala",
      outcome: "fez sem apoio",
      engagementSeconds: 30,
      observation: "",
      clientRequestId: "req-faixa-0001",
    }),
  }),
  env,
} as never);
assert.equal(saved.status, 201, "o relato da brincadeira liberada dentro da faixa é aceito");

console.log("brincamente-release-band ok");
