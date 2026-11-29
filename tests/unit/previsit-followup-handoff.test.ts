import assert from "node:assert/strict";
import test from "node:test";
import * as handoff from "../../client/src/lib/previsitFollowupHandoff";

const scope = { userId: "conta-teste", clinicId: "clinica-teste", patientId: "paciente-alpha", sessionEpoch: 3 };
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
  clock.mock.mockImplementation(() => now + 60_001);
  assert.equal(handoff.consumePrevisitFollowupDraft(scope), null);
});
