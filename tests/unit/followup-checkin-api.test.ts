import assert from "node:assert/strict";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";
import { onRequestGet as proGet, onRequestPost as proPost, onRequestPatch as proPatch } from "../../functions/api/live/followup-checkin-programs";
import { onRequestGet as pubGet, onRequestPost as pubPost } from "../../functions/api/public-followup-checkin";

const f = await fixture();
const env = Object.assign(f.env, { FOLLOWUP_CHECKIN_ENABLED: "true" });
const path = "/api/live/followup-checkin-programs";
const scope = { clinicId: ALFA, patientId: "paciente-alfa" };
const clinicianPath = path + "?" + new URLSearchParams(scope);

const answers = {
  sono: { level: "mal", note: "Acordou muitas vezes." },
  comportamento: { level: "mais_ou_menos" },
  medicacao: { adherence: "esqueceu_doses", missedDoses: 3, adverseEffect: "sim", adverseNote: "Muito sono de manhã." },
  linguagemEscola: { level: "bem" },
  crises: { occurred: "sim", count: 2, durationNote: "Cerca de um minuto." },
  observacoes: "Texto livre sintético da família.",
};

async function publicCall(handler: typeof pubGet, method: string, token: string, code: string, body?: unknown) {
  return handler({
    request: new Request("https://test.invalid/api/public-followup-checkin", {
      method,
      headers: { Authorization: "FollowupCheckin " + token + "." + code, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  } as never);
}

// Criação do programa pelo médico da clínica ALFA.
const created = await f.call("prof-a", proPost, path, "POST", { ...scope, frequency: "weekly", seizureDiary: true, authorized: true });
assert.equal(created.status, 201);
const invite = await created.json();
assert.ok(invite.token && invite.code && invite.data?.id);
assert.equal(invite.data.frequency, "weekly");
assert.equal(invite.data.seizureDiary, true);

// Sem autorização expressa da clínica, não cria.
assert.equal((await f.call("prof-a", proPost, path, "POST", { ...scope, frequency: "weekly", authorized: false })).status, 400);
// Assistente não cria programa clínico.
assert.equal((await f.call("sec-a", proPost, path, "POST", { ...scope, frequency: "weekly", authorized: true })).status, 403);
// Paciente de outra clínica: anti-enumeração.
assert.equal((await f.call("prof-a", proPost, path, "POST", { clinicId: ALFA, patientId: "paciente-beta", frequency: "weekly", seizureDiary: true, authorized: true })).status, 404);
// Programa duplicado aberto para o mesmo paciente/médico é recusado.
assert.equal((await f.call("prof-a", proPost, path, "POST", { ...scope, frequency: "biweekly", seizureDiary: false, authorized: true })).status, 409);

// Lado público: código errado -> 410 genérico; código certo -> só metadados do programa.
assert.equal((await publicCall(pubGet, "GET", invite.token, "0".repeat(16))).status, 410);
const pubData = await (await publicCall(pubGet, "GET", invite.token, invite.code)).json();
assert.deepEqual(Object.keys(pubData).sort(), ["due", "frequency", "lastSubmittedAt", "nextDueAt", "seizureDiary"]);
assert.equal(pubData.due, true);
assert.equal(pubData.seizureDiary, true);
assert.equal(pubData.lastSubmittedAt, null);

// Envio válido do check-in (com consentimento).
const submitted = await publicCall(pubPost, "POST", invite.token, invite.code, { answers, consent: true });
assert.equal(submitted.status, 201);
// Segundo envio no mesmo período é recusado (período já respondido).
assert.equal((await publicCall(pubPost, "POST", invite.token, invite.code, { answers, consent: true })).status, 409);
// Sem consentimento, nada é gravado.
assert.equal((await publicCall(pubPost, "POST", invite.token, invite.code, { answers, consent: false })).status, 400);
// Resposta inválida (crises sem contagem) é recusada.
const invalidAnswers = { ...answers, crises: { occurred: "sim" } };
assert.equal((await publicCall(pubPost, "POST", invite.token, invite.code, { answers: invalidAnswers, consent: true })).status, 400);

// Após o envio, o status público mostra a próxima data e due=false.
const pubAfter = await (await publicCall(pubGet, "GET", invite.token, invite.code)).json();
assert.equal(pubAfter.due, false);
assert.ok(pubAfter.lastSubmittedAt);
assert.ok(Date.parse(pubAfter.nextDueAt) > Date.parse(pubData.nextDueAt));

// Lado profissional: médico lê check-in descriptografado com destaques objetivos.
const proData = await (await f.call("prof-a", proGet, clinicianPath)).json();
assert.equal(proData.data.programs.length, 1);
assert.equal(proData.data.checkins.length, 1);
assert.deepEqual(proData.data.checkins[0].answers, answers);
assert.deepEqual(proData.data.checkins[0].highlights.map((h: { kind: string }) => h.kind), ["missed_doses", "adverse_effect", "seizure"]);
assert.equal(proData.data.checkins[0].reviewedAt, null);
// Outro médico da mesma clínica não lê o programa deste médico; outra clínica, idem.
assert.equal((await f.call("admin-a", proGet, clinicianPath)).status, 200); // clinic_admin com escrita clínica? verificado abaixo via conteúdo
const adminData = await (await f.call("admin-a", proGet, clinicianPath)).json();
assert.equal(adminData.data.programs.length, 0);
assert.equal((await f.call("prof-b", proGet, path + "?" + new URLSearchParams({ clinicId: BETA, patientId: "paciente-beta" }))).status, 200);

// Marcar como visto.
const checkinId = proData.data.checkins[0].id;
assert.equal((await f.call("prof-a", proPatch, path, "PATCH", { ...scope, action: "review_checkin", checkinId })).status, 200);
const proAfter = await (await f.call("prof-a", proGet, clinicianPath)).json();
assert.ok(proAfter.data.checkins[0].reviewedAt);

// Pausar o programa bloqueia o acesso público com 410 genérico.
assert.equal((await f.call("prof-a", proPatch, path, "PATCH", { ...scope, action: "pause", id: invite.data.id })).status, 200);
assert.equal((await publicCall(pubGet, "GET", invite.token, invite.code)).status, 410);

// Nada de texto clínico, segredo ou código em claro na tabela crua.
const rawPrograms = JSON.stringify(f.raw.prepare("SELECT * FROM live_followup_programs").all());
const rawCheckins = JSON.stringify(f.raw.prepare("SELECT * FROM live_followup_checkins").all());
for (const secret of [invite.token.split(".")[1], invite.code, "Muito sono de manhã", "Texto livre sintético", "Acordou muitas vezes"]) {
  assert.ok(!rawPrograms.includes(secret), `programas vazou: ${secret}`);
  assert.ok(!rawCheckins.includes(secret), `checkins vazou: ${secret}`);
}

// Sem a flag, tudo falha fechado.
delete (env as Record<string, unknown>).FOLLOWUP_CHECKIN_ENABLED;
assert.equal((await publicCall(pubGet, "GET", invite.token, invite.code)).status, 503);
assert.equal((await f.call("prof-a", proGet, clinicianPath)).status, 503);

console.log("followup-checkin-api ok");
