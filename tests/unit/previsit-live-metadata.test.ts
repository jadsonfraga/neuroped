// Handlers reais com middleware e SQLite descartável. Apenas dados fictícios.
import assert from "node:assert/strict";
import test from "node:test";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";
import { encryptClinicalJson } from "../../functions/api/tenant/_crypto";
import { onRequestGet as intakeGet, onRequestPatch as intakeReview } from "../../functions/api/live/intake/index";
import { onRequestGet as diaryGet, onRequestPost as diaryPost, onRequestPatch as diaryPatch } from "../../functions/api/live/diaries/index";

const view = "previsit-summary";
const alpha = "paciente-alfa";
const beta = "paciente-beta";
const note = "CONTEÚDO SINTÉTICO QUE NÃO COMPÕE METADADOS";
const intake = "/api/live/intake";
const diaries = "/api/live/diaries";
const date = "2026-09-10T12:00:00.000Z";
const request = (path: string, clinicId = ALFA, patientId = alpha, extra = "") =>
  `${path}?clinicId=${clinicId}&patientId=${patientId}&view=${view}${extra}`;

async function addSubmission(f: Awaited<ReturnType<typeof fixture>>, id: string, clinicId: string, patientId: string, user: string, status = "pending") {
  const invitation = "invite-" + id;
  const form = "remote-intake:pre_consulta:v1";
  f.raw.prepare(`INSERT INTO live_intake_invitations
    (id, clinic_id, patient_id, created_by_user_id, respondent_kind, form_kind, form_id, token_hash, status, expires_at)
    VALUES (?, ?, ?, ?, 'family', 'pre_consulta', ?, ?, 'submitted', ?)`)
    .run(invitation, clinicId, patientId, user, form, "hash-" + id, date);
  const payload = await encryptClinicalJson(f.env, clinicId, `remote-intake-submission:${id}`, { responses: { chief_complaint: note } });
  f.raw.prepare(`INSERT INTO live_intake_submissions
    (id, invitation_id, clinic_id, patient_id, respondent_kind, form_kind, form_id,
     payload_encrypted, encryption_version, consent_notice_version, consented_at, review_status, submitted_at)
    VALUES (?, ?, ?, ?, 'family', 'pre_consulta', ?, ?, 'k-mc-1', 'consent-v1', ?, ?, ?)`)
    .run(id, invitation, clinicId, patientId, form, payload, date, status, date);
}

async function addDiary(f: Awaited<ReturnType<typeof fixture>>, entryDate: string, diaryId: string, clinicId = ALFA, patientId = alpha, user = "prof-a") {
  const response = await f.call(user, diaryPost as never, diaries, "POST", {
    clinicId, patientId, diaryId, entryDate, reportedBy: "family", fields: { notes: note },
  }, clinicId);
  assert.equal(response.status, 201, await response.clone().text());
  return await response.json() as { id: string };
}

test("pré-consulta: pendências sem conteúdo, respostas revisadas não voltam", async () => {
  const f = await fixture();
  try {
    await addSubmission(f, "pendente-alfa", ALFA, alpha, "prof-a");
    await addSubmission(f, "revisado-alfa", ALFA, alpha, "prof-a", "accepted");
    await addSubmission(f, "pendente-beta", BETA, beta, "prof-b");
    const read = () => f.call("prof-a", intakeGet as never, request(intake), "GET", undefined, ALFA);
    const before = await read();
    assert.equal(before.status, 200);
    assert.match(before.headers.get("cache-control") ?? "", /no-store/);
    const payload = await before.json() as Record<string, unknown>;
    assert.doesNotMatch(JSON.stringify(payload), /CONTEÚDO SINTÉTICO|payload|token|revisado-alfa|pendente-beta/i);
    assert.deepEqual(payload, { view, clinicId: ALFA, patientId: alpha, data: [{ id: "pendente-alfa", respondentKind: "family", formKind: "pre_consulta", submittedAt: date }], hasMore: false });

    const reviewed = await f.call("prof-a", intakeReview as never, intake, "PATCH",
      { clinicId: ALFA, patientId: alpha, submissionId: "pendente-alfa", action: "reject" }, ALFA);
    assert.equal(reviewed.status, 200, await reviewed.clone().text());
    assert.deepEqual(await (await read()).json(), { view, clinicId: ALFA, patientId: alpha, data: [], hasMore: false });

    // O painel de revisão mantém o contrato completo quando nenhuma projeção é pedida.
    const existing = await f.call("prof-a", intakeGet as never, `${intake}?clinicId=${ALFA}&patientId=${alpha}`, "GET", undefined, ALFA);
    assert.equal(existing.status, 200);
    assert.match(await existing.text(), /CONTEÚDO SINTÉTICO/);
  } finally { f.raw.close(); }
});

test("pré-consulta: lista de pendências é limitada e sinaliza que há mais", async () => {
  const f = await fixture();
  try {
    for (let i = 0; i < 7; i++) await addSubmission(f, "ficticio-" + i, ALFA, alpha, "prof-a");
    const { data, hasMore } = await (await f.call("prof-a", intakeGet as never, request(intake), "GET", undefined, ALFA)).json() as { data: Array<{ id: string }>; hasMore: boolean };
    assert.equal(hasMore, true);
    assert.deepEqual(data.map(row => row.id), ["ficticio-6", "ficticio-5", "ficticio-4", "ficticio-3", "ficticio-2"]);
  } finally { f.raw.close(); }
});

test("pré-consulta: último diário ativo entre todas as categorias, sem conteúdo", async () => {
  const f = await fixture();
  try {
    await addDiary(f, "2026-09-09", "diario-escola");
    const latest = await addDiary(f, "2026-09-10", "diario-sono");
    const voided = await addDiary(f, "2026-09-11", "diario-aderencia");
    const voidedResponse = await f.call("prof-a", diaryPatch as never, diaries, "PATCH", { clinicId: ALFA, patientId: alpha, id: voided.id, action: "void" }, ALFA);
    assert.equal(voidedResponse.status, 200, await voidedResponse.clone().text());
    await addDiary(f, "2026-09-12", "diario-alimentar", BETA, beta, "prof-b");
    const response = await f.call("prof-a", diaryGet as never, request(diaries), "GET", undefined, ALFA);
    assert.equal(response.status, 200, await response.clone().text());
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    const data = await response.json() as { data: { id: string; createdAt: string } };
    assert.doesNotMatch(JSON.stringify(data), /CONTEÚDO SINTÉTICO|fields|payload|authorUserId/i);
    assert.deepEqual(data, {
      view, clinicId: ALFA, patientId: alpha, data: { id: latest.id, diaryId: "diario-sono", entryDate: "2026-09-10", reportedBy: "family", createdAt: data.data.createdAt },
    });
    assert.ok(Number.isFinite(Date.parse(data.data.createdAt)));
  } finally { f.raw.close(); }
});

test("projeções mantêm os mesmos gates de clínica/papel/billing e não aceitam filtros ambíguos", async () => {
  const f = await fixture();
  try {
    for (const [path, handler] of [[intake, intakeGet], [diaries, diaryGet]] as const) {
      assert.equal((await f.call("prof-a", handler as never, request(path), "GET", undefined, ALFA)).status, 200);
      assert.equal((await f.call("sec-a", handler as never, request(path), "GET", undefined, ALFA)).status, 403);
      assert.equal((await f.call("fin-a", handler as never, request(path), "GET", undefined, ALFA)).status, 403);
      assert.equal((await f.call("prof-b", handler as never, request(path), "GET", undefined, BETA)).status, 403);
      assert.equal((await f.call("prof-a", handler as never, request(path, ALFA, beta), "GET", undefined, ALFA)).status, 404);
      assert.equal((await f.call("prof-a", handler as never, request(path, ALFA, alpha, "&view=previsit-summary"), "GET", undefined, ALFA)).status, 400);
    }
    f.raw.prepare("UPDATE billing_customers SET status = 'past_due', grace_ends_at = NULL WHERE clinic_id = ?").run(ALFA);
    for (const [path, handler] of [[intake, intakeGet], [diaries, diaryGet]] as const) {
      const regular = await f.call("prof-a", handler as never, `${path}?clinicId=${ALFA}&patientId=${alpha}`, "GET", undefined, ALFA);
      assert.equal(regular.status, 402);
      assert.equal((await f.call("prof-a", handler as never, request(path), "GET", undefined, ALFA)).status, regular.status);
    }
  } finally { f.raw.close(); }
});
