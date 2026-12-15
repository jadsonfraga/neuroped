import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildPreConsultaProntuarioItems,
  PRE_CONSULTA_PRONTUARIO_ITEM_IDS,
} from "../../client/src/lib/preConsultaProntuario";
import { createPreConsultaRecord, recommendPreConsultaScales } from "../../client/src/lib/preConsultaCore";

const record = createPreConsultaRecord({
  paciente: "Criança Fictícia Teste",
  idadeMeses: 52,
  queixa: "tea",
  respondente: "pais",
  contexto: "primeira-consulta",
  observacoes: "  Relato fictício de teste.  ",
});

test("pré-consulta vira perguntas e respostas por extenso, sem o nome digitado", () => {
  const items = buildPreConsultaProntuarioItems(record, recommendPreConsultaScales(record), {
    respondente: "Pais/cuidadores",
    contexto: "Primeira consulta",
  });
  assert.equal(items.length, PRE_CONSULTA_PRONTUARIO_ITEM_IDS.length);
  assert.equal(new Set(PRE_CONSULTA_PRONTUARIO_ITEM_IDS).size, items.length);
  const byQuestion = Object.fromEntries(items.map((item) => [item.question, item.answer]));
  assert.equal(byQuestion["Queixa principal"], "Suspeita de TEA");
  assert.equal(byQuestion["Respondente"], "Pais/cuidadores");
  assert.equal(byQuestion["Contexto do atendimento"], "Primeira consulta");
  assert.equal(byQuestion["Observações da recepção/família"], "Relato fictício de teste.");
  assert.match(byQuestion["Idade informada"], /4 anos/);
  assert.ok(items.every((item) => item.answer.trim().length > 0));
  assert.ok(!JSON.stringify(items).includes("Criança Fictícia Teste"));
  assert.ok(!/escore|pontua|classifica|diagn[oó]stico confirmado/i.test(JSON.stringify(items)));
});

test("sem observações nem sugestões, o registro declara a lacuna em vez de deixar vazio", () => {
  const items = buildPreConsultaProntuarioItems({ ...record, observacoes: "" }, [], {
    respondente: "Professor",
    contexto: "Retorno",
  });
  const byQuestion = Object.fromEntries(items.map((item) => [item.question, item.answer]));
  assert.equal(byQuestion["Observações da recepção/família"], "Não informadas.");
  assert.match(byQuestion["Questionários sugeridos pelo Filtro Inteligente"], /Nenhuma opção liberada/);
});

test("prévia livre do PRÉ não tem ação de prontuário e imprime rascunho sem assinatura", () => {
  const page = readFileSync("client/src/pages/pre-consulta.tsx", "utf8");
  assert.doesNotMatch(page, /<SaveToPatient\b|saveToolToProntuario|printCurrentPageWithOwnerFacsimile/);
  assert.match(page, /RASCUNHO · NÃO LIBERADO/);
  assert.match(page, /printPlainTextDocument\(\{[\s\S]*?includeOwnerFacsimile: false/);
  // O salvamento de rascunho local existente segue bloqueado no LIVE.
  assert.match(page, /localPersistenceEnabled\s*&&\s*\([\s\S]*Salvar pré-consulta/);
});
