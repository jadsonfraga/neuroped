import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { getClinicalTiers } from "../../client/src/data/clinicalRanking";
import { supplementalFilterableInstruments } from "../../client/src/data/filterableCatalogBase";
import { selectSpecificClinicalChoices } from "../../client/src/data/filterSpecificChoice";
import { selectPodium } from "../../client/src/data/filterPodium";
import type { RefinedScaleMatch } from "../../client/src/data/advancedFilterLogic";

const fiche = supplementalFilterableInstruments.find(s => s.id === "tde2-adaptado")!;
test("ficha pedagógica é identificada como autoral, visível no catálogo, sem medalha automática", () => {
  assert.match(fiche.name, /ficha pedagógica autoral/i);
  assert.equal(fiche.appRoute, "/tde2");
  assert.equal(fiche.licencaUso, "autoral");
  assert.equal(fiche.manualSelectionOnly, true);
  for (const age of [72, 96, 120]) {
    const tiers = getClinicalTiers("aprendizagem", age);
    assert.ok(tiers, String(age));
    assert.ok(![tiers.ouro, tiers.prata, tiers.bronze].includes(fiche.id));
  }
  const candidate = {scale: {...fiche, verifiedItemCount:15}, relevanceScore:100, implementationStatus:"complete", applicationMode:"teste_direto_crianca"} as RefinedScaleMatch;
  assert.ok(Object.values(selectPodium([candidate], null, {selectedQueixas:["aprendizagem"], ageMonths:96})).every(slot=>!slot));
  const exact = selectSpecificClinicalChoices([candidate], {
    ageMonths: 96, ageBand: null, respondente: "clinico", selectedSignals:["dificuldade-leitura"],
    queixas:["aprendizagem"], assessmentUse:"triagem", isLiterate:null, isVerbal:null,
  });
  assert.deepEqual(exact.choices,[]);
});

test("novo formulário aceita conclusão parcial e diferencia ausência de observação de ausência de resposta", async () => {
  const relative = "../../client/src/lib/fichaPedagogicaAutoral";
  const m = await import(relative);
  assert.deepEqual([0,1,2].map(m.pedagogicalAnswerLabel),["Não consegue","Com dificuldade","Consegue"]);
  assert.equal(m.pedagogicalAnswerLabel("not_observed"),"Não observado");
  assert.equal(m.pedagogicalAnswerLabel(undefined),"Sem registro nesta aplicação");
  assert.equal(m.canReviewPedagogicalAnswers({}),false);
  assert.equal(m.canReviewPedagogicalAnswers({"0-0":0}),true);
  assert.equal(m.canReviewPedagogicalAnswers({"0-0":"not_observed"}),true);
  assert.equal(m.PEDAGOGICAL_INSTRUMENT_ID,"tde-2-adaptado");
  assert.notEqual(m.PEDAGOGICAL_INSTRUMENT_VERSION,"client-v1");
  const page = readFileSync(new URL("../../client/src/pages/tde2.tsx",import.meta.url),"utf8");
  assert.match(page,/instrumentId=\{PEDAGOGICAL_INSTRUMENT_ID\}/);
  assert.match(page,/instrumentVersion=\{PEDAGOGICAL_INSTRUMENT_VERSION\}/);
  assert.match(page,/pedagogicalAnswerLabel\(answer\)/);
  assert.match(page,/scaleFullName=\{PEDAGOGICAL_LIMITS\}/);
  assert.doesNotMatch(page,/disabled=\{!allAnswered\}/);
});
