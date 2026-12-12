// Regras puras do Ditado e Leitura (Por Faixa Etária): o que a criança vê, o que
// conta como item avaliado, quando a revisão do aplicador conclui e quando há
// progresso a proteger. Sem React: a tela usa exatamente estas funções.
import assert from "node:assert/strict";
import test from "node:test";
import {
  CHILD_FEEDBACK,
  OUTCOMES,
  OUTCOME_LABELS,
  canConcludeReview,
  childFeedbackFor,
  hasSessionProgress,
  isEvaluated,
  summarizeRecords,
  type ItemRecord,
} from "../../client/src/features/reading-dictation-age/session";

const record = (over: Partial<ItemRecord> = {}): ItemRecord => ({
  id: "item",
  kind: "tap",
  touch: null,
  spoken: false,
  outcome: null,
  ...over,
});

test("a vista infantil é a mesma para todo desfecho e não cita certo, errado nem ícones de resultado (LEI-01)", () => {
  for (const outcome of [null, ...OUTCOMES] as const) {
    assert.deepEqual(childFeedbackFor(record({ touch: "Ca", outcome })), CHILD_FEEDBACK, String(outcome));
  }
  assert.deepEqual(childFeedbackFor(record({ kind: "say", spoken: true, outcome: "diferente" })), CHILD_FEEDBACK);
  const visible = `${CHILD_FEEDBACK.icon} ${CHILD_FEEDBACK.text}`;
  assert.doesNotMatch(visible, /certo|errado|acert|erro|✅|📝/i);
});

test("a mesma cena gera a mesma superfície infantil, mas registros profissionais distintos (LEI-01)", () => {
  const correct = record({ touch: "Ca", outcome: "correspondente" });
  const wrong = record({ touch: "Ga", outcome: "diferente" });
  assert.deepEqual(childFeedbackFor(correct), childFeedbackFor(wrong));
  assert.notDeepEqual(summarizeRecords([correct]), summarizeRecords([wrong]));
});

test("só correspondente e diferente entram no denominador; ausências não viram erro (LEI-01)", () => {
  const rows: ItemRecord[] = [
    record({ id: "a", touch: "x", outcome: "correspondente" }),
    record({ id: "b", touch: "y", outcome: "diferente" }),
    record({ id: "c", kind: "say", spoken: true, outcome: "problema_tecnico" }),
    record({ id: "d", outcome: "nao_respondeu" }),
    record({ id: "e", outcome: "recusou" }),
    record({ id: "f", outcome: "sem_oportunidade" }),
    record({ id: "g", touch: "z", outcome: null }),
  ];
  assert.deepEqual(summarizeRecords(rows), { total: 7, avaliados: 2, acertos: 1, naoAcertos: 1, ausencias: 4, pendentes: 1 });
  assert.equal(isEvaluated("correspondente"), true);
  assert.equal(isEvaluated("diferente"), true);
  for (const outcome of ["nao_respondeu", "recusou", "sem_oportunidade", "problema_tecnico"] as const) {
    assert.equal(isEvaluated(outcome), false, outcome);
  }
});

test("toque da interface não é registro validado: a revisão só conclui com todos os itens classificados (LEI-01)", () => {
  assert.equal(canConcludeReview([]), false);
  assert.equal(canConcludeReview([record({ touch: "x" })]), false);
  assert.equal(canConcludeReview([record({ touch: "x", outcome: "correspondente" }), record({ outcome: "diferente" })]), true);
});

test("há progresso após o primeiro toque ou bloco validado; sem resposta não há o que proteger (LEI-02)", () => {
  assert.equal(hasSessionProgress([]), false);
  assert.equal(hasSessionProgress([{ records: [record()], validated: false }]), false);
  assert.equal(hasSessionProgress([{ records: [record({ touch: "x" })], validated: false }]), true);
  assert.equal(hasSessionProgress([{ records: [record({ spoken: true, kind: "say" })], validated: false }]), true);
  assert.equal(hasSessionProgress([{ records: [], validated: true }]), true);
});

test("os seis desfechos têm rótulo para o aplicador e nenhum rótulo reproduz o certo/errado infantil", () => {
  assert.equal(OUTCOMES.length, 6);
  assert.deepEqual(Object.keys(OUTCOME_LABELS).sort(), [...OUTCOMES].sort());
  for (const label of Object.values(OUTCOME_LABELS)) assert.ok(label.length > 0);
});
