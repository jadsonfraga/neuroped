import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildPreRetornoProntuarioItems,
  PRE_RETORNO_PRONTUARIO_ITEM_IDS,
} from "../../client/src/lib/preRetornoProntuario";

const base = {
  idade: "6 anos",
  ultimaConsulta: "setembro",
  motivo: "Retorno fictício",
  evolucao: "melhorou",
  sono: "igual",
  comportamento: "oscilando",
  escola: "sem informação",
  alimentacao: "igual",
  comunicacao: "melhorou",
  crises: "não tem",
  medicacao: "usando corretamente",
  sintomasTratamento: "",
  duvida: "  Dúvida fictícia  ",
  prioridade: "",
  observacoes: "",
};

test("pré-retorno grava cada campo como foi escolhido, sem análise derivada", () => {
  const items = buildPreRetornoProntuarioItems(base);
  assert.equal(items.length, PRE_RETORNO_PRONTUARIO_ITEM_IDS.length);
  assert.equal(new Set(PRE_RETORNO_PRONTUARIO_ITEM_IDS).size, items.length);
  const map = Object.fromEntries(items.map((item) => [item.question, item.answer]));
  assert.equal(map["Evolução geral"], "melhorou");
  assert.equal(map["Comportamento"], "oscilando");
  assert.equal(map["Medicação"], "usando corretamente");
  assert.equal(map["Dúvida principal da família"], "Dúvida fictícia");
  assert.equal(map["Prioridade de hoje"], "Não informada");
  assert.equal(map["Sintomas ou efeitos percebidos pela família"], "Não informado");
  assert.ok(items.every((item) => item.answer.length > 0));
  assert.ok(!/Pontos de alerta|Pontos positivos|escore|pontua/i.test(JSON.stringify(items)));
});

test("a página grava pela ponte única, só em paciente existente, sem tocar o salvamento local", () => {
  const page = readFileSync("client/src/pages/pre-retorno.tsx", "utf8");
  assert.match(page, /<SaveToPatient[\s\S]*existingPatientsOnly[\s\S]*\/>/);
  assert.match(page, /responseItemIds=\{PRE_RETORNO_PRONTUARIO_ITEM_IDS\}/);
  assert.match(page, /localPersistenceEnabled\s*&&\s*\([\s\S]*Salvar pré-retorno/);
});
