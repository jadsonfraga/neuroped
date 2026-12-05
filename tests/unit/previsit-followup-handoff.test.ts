import assert from "node:assert/strict";
import test from "node:test";
import * as handoff from "../../client/src/lib/previsitFollowupHandoff";

const scope = { userId: "conta-teste", clinicId: "clinica-teste", patientId: "paciente-alpha", appointmentId: null, sessionEpoch: 3 };
const localDate = new Date(Date.now() + 86_400_000);
const localDateInput = new Date(localDate.getTime() - localDate.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const draft = { question: "Quantos lembretes para terminar?", respondent: "family", dueDate: localDateInput } as const;

test("rascunho transferido em memória só uma vez para o mesmo escopo", () => {
  assert.equal(handoff.stagePrevisitFollowupDraft(scope, draft), true);
  assert.deepEqual(handoff.consumePrevisitFollowupDraft(scope), draft);
  assert.equal(handoff.consumePrevisitFollowupDraft(scope), null);
});

test("escopo diferente limpa a transferência, sem expor a pergunta", () => {
  for (const key of ["patientId", "clinicId", "userId"] as const) {
    assert.equal(handoff.stagePrevisitFollowupDraft(scope, draft), true);
    assert.equal(handoff.consumePrevisitFollowupDraft({ ...scope, [key]: "outro" }), null);
    assert.equal(handoff.consumePrevisitFollowupDraft(scope), null);
  }
});

test("mesma conta relogada não herda uma transferência da sessão anterior", () => {
  assert.equal(handoff.stagePrevisitFollowupDraft(scope, draft), true);
  assert.equal(handoff.consumePrevisitFollowupDraft({ ...scope, sessionEpoch: 4 }), null);
  assert.equal(handoff.consumePrevisitFollowupDraft(scope), null);
});

test("data inválida, pergunta vazia e escopo incompleto não armam transferência", () => {
  assert.equal(handoff.stagePrevisitFollowupDraft(scope, { ...draft, dueDate: "2026-11-31T11:30" }), false);
  assert.equal(handoff.stagePrevisitFollowupDraft(scope, { ...draft, question: "   " }), false);
  assert.equal(handoff.stagePrevisitFollowupDraft({ ...scope, clinicId: "" }, draft), false);
  assert.equal(handoff.consumePrevisitFollowupDraft(scope), null);
});

test("janela encerrada não revela a pergunta mesmo no mesmo escopo", (ctx) => {
  const now = Date.now();
  const clock = ctx.mock.method(Date, "now", () => now);
  assert.equal(handoff.stagePrevisitFollowupDraft(scope, draft), true);
  clock.mock.mockImplementation(() => now + 60_000);
  assert.equal(handoff.consumePrevisitFollowupDraft(scope), null);
});


test("consulta nula não equivale à identificada e consultas distintas não são intercambiáveis", () => {
  for (const [from, to] of [[null, "consulta-a"], ["consulta-a", null], ["consulta-a", "consulta-b"]]) {
    assert.equal(handoff.stagePrevisitFollowupDraft({ ...scope, appointmentId: from }, draft), true);
    assert.equal(handoff.inspectPrevisitFollowupDraft({ ...scope, appointmentId: to }), null);
    assert.equal(handoff.consumePrevisitFollowupDraft({ ...scope, appointmentId: from }), null);
  }
});

test("inspeções não retornam conteúdo nem renovam o TTL", ctx => {
  const now = Date.now();
  const clock = ctx.mock.method(Date, "now", () => now);
  assert.equal(handoff.stagePrevisitFollowupDraft(scope, draft), true);
  for (const elapsed of [1_000, 40_000, 59_999]) {
    clock.mock.mockImplementation(() => now + elapsed);
    assert.deepEqual(handoff.inspectPrevisitFollowupDraft(scope), { expiresAt: now + 60_000 });
  }
  clock.mock.mockImplementation(() => now + 60_000);
  assert.equal(handoff.inspectPrevisitFollowupDraft(scope), null);
  assert.equal(handoff.consumePrevisitFollowupDraft(scope), null);
});

test("invalidação explícita e substituição não restauram uma transferência antiga", ctx => {
  ctx.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
  assert.equal(handoff.stagePrevisitFollowupDraft(scope, draft), true);
  ctx.mock.timers.tick(55_000);
  handoff.clearPrevisitFollowupDraft();
  assert.equal(handoff.consumePrevisitFollowupDraft(scope), null);
  const fresh = { ...draft, question: "Nova pergunta sintética" };
  assert.equal(handoff.stagePrevisitFollowupDraft(scope, fresh), true);
  ctx.mock.timers.tick(5_000);
  assert.deepEqual(handoff.consumePrevisitFollowupDraft(scope), fresh);
});
