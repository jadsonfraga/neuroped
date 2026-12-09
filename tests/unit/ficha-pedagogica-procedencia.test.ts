import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import * as ficha from "../../client/src/lib/fichaPedagogicaAutoral";

const band12a14 = { min: 12, max: 14 };
const band6a7 = { min: 6, max: 7 };

test("idade cronológica é separada da faixa do material: idade fora da faixa bloqueia o início sem justificativa", () => {
  assert.equal(ficha.parseChildAgeYears("7"), 7);
  assert.equal(ficha.parseChildAgeYears(" 7 anos "), 7);
  assert.equal(ficha.parseChildAgeYears(""), null);
  assert.equal(ficha.parseChildAgeYears("sete"), null);
  assert.equal(ficha.parseChildAgeYears("7,5"), null);
  assert.equal(ficha.isAgeWithinBand(7, band12a14), false);
  assert.equal(ficha.isAgeWithinBand(13, band12a14), true);
  assert.equal(ficha.startBlockReason({ ageYears: 7, band: band12a14, justification: "" }), "faixa_incompativel");
  assert.equal(ficha.startBlockReason({ ageYears: 7, band: band12a14, justification: "   " }), "faixa_incompativel");
  assert.equal(ficha.startBlockReason({ ageYears: 7, band: band12a14, justification: "Leitura em nível de 1º ano" }), null);
  assert.equal(ficha.startBlockReason({ ageYears: 7, band: band6a7, justification: "" }), null);
  assert.equal(ficha.startBlockReason({ ageYears: null, band: band6a7, justification: "" }), "idade_ausente");
  assert.equal(ficha.startBlockReason({ ageYears: 3, band: { min: 4, max: 5 }, justification: "" }), "idade_fora_da_ficha");
  assert.equal(ficha.startBlockReason({ ageYears: 15, band: band12a14, justification: "" }), "idade_fora_da_ficha");
});

test("origem é obrigatória para respostas pontuadas; 'não observado' e item sem registro não pedem origem", () => {
  assert.equal(ficha.requiresOrigin(0), true);
  assert.equal(ficha.requiresOrigin(1), true);
  assert.equal(ficha.requiresOrigin(2), true);
  assert.equal(ficha.requiresOrigin("not_observed"), false);
  assert.equal(ficha.requiresOrigin(undefined), false);
  assert.deepEqual([...ficha.PEDAGOGICAL_ORIGINS], ["observada", "relatada_familia", "relatada_escola", "relatada_outra"]);
  assert.equal(ficha.pedagogicalOriginLabel("relatada_familia"), "Relatada pela família");
  assert.equal(ficha.canReviewPedagogicalRecord({}, {}), false);
  assert.equal(ficha.canReviewPedagogicalRecord({ "0-0": 0 }, {}), false);
  assert.equal(ficha.canReviewPedagogicalRecord({ "0-0": 0 }, { "0-0": "observada" }), true);
  assert.equal(ficha.canReviewPedagogicalRecord({ "0-0": "not_observed", "0-1": 2 }, { "0-1": "relatada_familia" }), true);
  assert.equal(ficha.canReviewPedagogicalRecord({ "0-0": 1, "0-1": 2 }, { "0-0": "observada" }), false);
});

test("sufixo de origem acompanha só respostas pontuadas e fica no texto gravado do item", () => {
  assert.equal(ficha.answerOriginSuffix(2, "observada"), " · origem: observada pelo profissional");
  assert.equal(ficha.answerOriginSuffix(0, "relatada_escola"), " · origem: relatada pela escola");
  assert.equal(ficha.answerOriginSuffix("not_observed", undefined), "");
  assert.equal(ficha.answerOriginSuffix(undefined, undefined), "");
});

test("registro novo separa idade, faixa do material e escolaridade em linhas próprias", () => {
  const rows = ficha.pedagogicalContextRows({
    ageYears: 7, bandLabel: "12–14 anos", justification: "Leitura em nível de 1º ano", schooling: "2º ano",
  });
  assert.deepEqual(rows.map(row => row.question), [
    "Contexto · idade cronológica",
    "Contexto · faixa do material",
    "Contexto · escolaridade",
  ]);
  assert.equal(rows[0].answer, "7 anos");
  assert.equal(rows[1].answer, "12–14 anos · idade fora da faixa · justificativa: Leitura em nível de 1º ano");
  assert.equal(rows[2].answer, "2º ano");
  const semJustificativa = ficha.pedagogicalContextRows({ ageYears: 9, bandLabel: "8–9 anos", justification: "", schooling: "" });
  assert.equal(semJustificativa[1].answer, "8–9 anos");
  assert.equal(semJustificativa[2].answer, "Não informada");
});

test("registros antigos da ficha ficam com origem não registrada, sem inferir observação", () => {
  assert.equal(ficha.fichaOriginLabel("tde-2-adaptado", "client-v1"), "Origem não registrada");
  assert.equal(ficha.fichaOriginLabel("tde-2-adaptado", undefined), "Origem não registrada");
  assert.equal(ficha.fichaOriginLabel("tde-2-adaptado", ficha.PEDAGOGICAL_INSTRUMENT_VERSION), null);
  assert.equal(ficha.fichaOriginLabel("outro-instrumento", "client-v1"), null);
});

test("página usa as regras novas e não tem efeito que grave automaticamente; leitura do paciente marca registros antigos", () => {
  const tde2 = readFileSync(new URL("../../client/src/pages/tde2.tsx", import.meta.url), "utf8");
  for (const token of [
    /startBlockReason\(/,
    /canReviewPedagogicalRecord\(/,
    /pedagogicalContextRows\(/,
    /answerOriginSuffix\(/,
    /instrumentVersion=\{PEDAGOGICAL_INSTRUMENT_VERSION\}/,
  ]) assert.match(tde2, token);
  assert.doesNotMatch(tde2, /useEffect\(/);
  const detalhe = readFileSync(new URL("../../client/src/pages/paciente-detalhe.tsx", import.meta.url), "utf8");
  assert.match(detalhe, /fichaOriginLabel\(/);
});
