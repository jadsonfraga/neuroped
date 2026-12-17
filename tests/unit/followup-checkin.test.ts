import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkinDue,
  checkinHighlights,
  nextDueAt,
  validateCheckinAnswers,
} from "../../shared/followup-checkin";

const full = {
  sono: { level: "mais_ou_menos", note: "Acordou duas vezes na noite." },
  comportamento: { level: "bem" },
  medicacao: { adherence: "esqueceu_doses", missedDoses: 2, adverseEffect: "sim", adverseNote: "Ficou sonolento de manhã." },
  linguagemEscola: { level: "dificil", note: "Reclamou da tarefa de leitura." },
  crises: { occurred: "sim", count: 1, durationNote: "Menos de um minuto." },
  observacoes: "Semana de prova na escola.",
};

test("aceita o conjunto completo sintético com diário de crises ligado", () => {
  const out = validateCheckinAnswers(full, { seizureDiary: true });
  assert.ok(out);
  assert.equal(out.medicacao.missedDoses, 2);
  assert.equal(out.crises?.occurred, "sim");
  assert.equal(out.observacoes, "Semana de prova na escola.");
});

test("sem diário de crises: crises ausente é aceito; crises presente é recusado", () => {
  const { crises: _omit, ...semCrises } = full;
  assert.ok(validateCheckinAnswers(semCrises, { seizureDiary: false }));
  assert.equal(validateCheckinAnswers(full, { seizureDiary: false }), null);
});

test("com diário ligado, crises é obrigatório", () => {
  const { crises: _omit, ...semCrises } = full;
  assert.equal(validateCheckinAnswers(semCrises, { seizureDiary: true }), null);
});

test("recusa enums fora do fechado, chaves desconhecidas e tipos errados", () => {
  assert.equal(validateCheckinAnswers({ ...full, sono: { level: "ótimo" } }, { seizureDiary: true }), null);
  assert.equal(validateCheckinAnswers({ ...full, extra: 1 }, { seizureDiary: true }), null);
  assert.equal(validateCheckinAnswers({ ...full, medicacao: { ...full.medicacao, missedDoses: "2" } }, { seizureDiary: true }), null);
  assert.equal(validateCheckinAnswers(null, { seizureDiary: true }), null);
  assert.equal(validateCheckinAnswers("texto", { seizureDiary: false }), null);
});

test("medicação: esqueceu_doses exige missedDoses >= 1; tomou_tudo zera o campo", () => {
  const semContagem = { ...full, medicacao: { adherence: "esqueceu_doses", adverseEffect: "nao" } };
  assert.equal(validateCheckinAnswers(semContagem, { seizureDiary: true }), null);
  const tomouTudo = validateCheckinAnswers(
    { ...full, medicacao: { adherence: "tomou_tudo", missedDoses: 5, adverseEffect: "nao" } },
    { seizureDiary: true },
  );
  assert.ok(tomouTudo);
  assert.equal(tomouTudo.medicacao.missedDoses, undefined);
});

test("efeito percebido 'sim' exige descrição curta", () => {
  const semDescricao = { ...full, medicacao: { adherence: "tomou_tudo", adverseEffect: "sim" } };
  assert.equal(validateCheckinAnswers(semDescricao, { seizureDiary: true }), null);
});

test("recusa texto acima do limite e caracteres de controle", () => {
  const longo = { ...full, observacoes: "a".repeat(1001) };
  assert.equal(validateCheckinAnswers(longo, { seizureDiary: true }), null);
  const controle = { ...full, sono: { level: "bem", note: "okfim" } };
  assert.equal(validateCheckinAnswers(controle, { seizureDiary: true }), null);
});

test("destaques objetivos: doses esquecidas, efeito relatado e crise registrada", () => {
  const out = validateCheckinAnswers(full, { seizureDiary: true });
  assert.ok(out);
  const kinds = checkinHighlights(out).map((h) => h.kind);
  assert.deepEqual(kinds, ["missed_doses", "adverse_effect", "seizure"]);
});

test("sem relatos relevantes, nenhum destaque é gerado", () => {
  const tranquilo = {
    sono: { level: "bem" },
    comportamento: { level: "bem" },
    medicacao: { adherence: "tomou_tudo", adverseEffect: "nao" },
    linguagemEscola: { level: "bem" },
    crises: { occurred: "nao" },
  };
  const out = validateCheckinAnswers(tranquilo, { seizureDiary: true });
  assert.ok(out);
  assert.deepEqual(checkinHighlights(out), []);
});

test("medicação não tomada também é destaque objetivo", () => {
  const out = validateCheckinAnswers(
    { ...full, medicacao: { adherence: "nao_tomou", adverseEffect: "nao" }, crises: { occurred: "nao" } },
    { seizureDiary: true },
  );
  assert.ok(out);
  assert.deepEqual(checkinHighlights(out).map((h) => h.kind), ["missed_doses"]);
});

test("agenda: semanal soma 7 dias, quinzenal soma 14", () => {
  assert.equal(nextDueAt("2026-12-17T12:00:00.000Z", "weekly"), "2026-12-24T12:00:00.000Z");
  assert.equal(nextDueAt("2026-12-17T12:00:00.000Z", "biweekly"), "2026-12-31T12:00:00.000Z");
});

test("vencimento: devido exatamente na data prevista", () => {
  assert.equal(checkinDue("2026-12-24T12:00:00.000Z", "2026-12-24T12:00:00.000Z"), true);
  assert.equal(checkinDue("2026-12-24T11:59:59.000Z", "2026-12-24T12:00:00.000Z"), false);
});
