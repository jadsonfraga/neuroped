import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  buildExamePorIdadeProntuarioItems,
  buildExameViaAssistenteProntuarioItems,
} from "../../client/src/lib/examProntuario";

test("exame por idade: copia o que a revisão mostra, sem inventar normalidade", () => {
  assert.deepEqual(buildExamePorIdadeProntuarioItems({ ageLabel: "2 a 3 anos", descriptive: [], records: [] }), []);
  const items = buildExamePorIdadeProntuarioItems({
    ageLabel: "2 a 3 anos",
    descriptive: [{ title: "Torre de blocos", lines: ["Montou com apoio.", "Olhar compartilhado presente."] }, { title: "Vazia", lines: [] }],
    records: [
      { step: "Marcha", status: "Observado diretamente", note: "Marcha fictícia." },
      { step: "Tônus", status: "Sem oportunidade de avaliar", note: "" },
    ],
  });
  assert.deepEqual(items, [
    { question: "Faixa etária do roteiro", answer: "2 a 3 anos" },
    { question: "Atividade guiada · Torre de blocos", answer: "Montou com apoio.\nOlhar compartilhado presente." },
    { question: "Ficha médica · Marcha", answer: "Observado diretamente\nMarcha fictícia." },
    { question: "Ficha médica · Tônus", answer: "Sem oportunidade de avaliar" },
  ]);
});

test("exame via assistente: modo e observações por extenso", () => {
  assert.deepEqual(buildExameViaAssistenteProntuarioItems({ ageLabel: "4 anos", mode: "presence", records: [] }), []);
  const items = buildExameViaAssistenteProntuarioItems({
    ageLabel: "4 anos",
    mode: "tablet",
    records: [{ title: "Encaixe", lines: ["Tocou a peça certa."] }],
  });
  assert.equal(items[1].answer, "Só tablet");
  assert.deepEqual(items[2], { question: "Encaixe", answer: "Tocou a peça certa." });
});

test("as páginas gravam pela ponte única; dentro da consulta segue a ponte da visita", () => {
  const porIdade = readFileSync("client/src/pages/exame-por-idade.tsx", "utf8");
  const assistente = readFileSync("client/src/pages/exame-via-assistente.tsx", "utf8");
  const block = readFileSync("client/src/components/SaveToolToProntuario.tsx", "utf8");
  assert.match(porIdade, /<SaveToolToProntuario \{\.\.\.EXAME_POR_IDADE_PRONTUARIO\}/);
  assert.match(assistente, /onReviewText \?[\s\S]*<SaveToolToProntuario \{\.\.\.EXAME_VIA_ASSISTENTE_PRONTUARIO\}/);
  assert.match(block, /<SaveToPatient[\s\S]*existingPatientsOnly[\s\S]*observational/);
  assert.doesNotMatch(porIdade + assistente, /O app não salva nem envia/);
});
