import assert from "node:assert/strict";
import test from "node:test";
import { recommendParentReview, selectParentInventories } from "../../client/src/lib/parentInventorySelector";

const age = (months: number) => ({ kind: "exact" as const, months });
const fixedCases = [
  { name: "sinônimo familiar", criteria: { age: age(13), complaints: ["alimentacao"], search: "volta a sugar" }, expected: "fam-neuroped-006" },
  { name: "acordar no meio da noite não equivale a adormecer", criteria: { age: age(80), complaints: ["sono"], search: "acorda várias vezes" }, expected: undefined },
  { name: "excluir contexto incompatível", criteria: { age: age(13), complaints: ["alimentacao"], search: "mamada", setting: "escola" }, expected: undefined },
  { name: "excluir respondente incompatível", criteria: { age: age(13), complaints: ["alimentacao"], search: "mamada", respondent: "professor" }, expected: undefined },
  { name: "não recomendar rascunho para rastreio", criteria: { age: age(13), complaints: ["alimentacao"], search: "mamada", purpose: "rastreio" }, expected: undefined },
  { name: "sem fallback fora da idade", criteria: { age: age(11), complaints: ["alimentacao"], search: "mamada" }, expected: undefined },
  { name: "sem instrumento para alerta no banco de rascunhos", criteria: { age: age(168), complaints: ["suicidio"], search: "mamada" }, expected: undefined },
  { name: "insônia inicial", criteria: { age: age(80), complaints: ["sono"], search: "demora a dormir" }, expected: "fam-neuroped-145" },
  { name: "despertar precoce", criteria: { age: age(80), complaints: ["sono"], search: "acorda muito cedo" }, expected: "fam-neuroped-120" },
  { name: "despertar no meio da noite com ajuda", criteria: { age: age(90), complaints: ["sono"], search: "acorda várias vezes" }, expected: "fam-neuroped-052" },
  { name: "não iniciar sem lembrete", criteria: { age: age(90), complaints: ["comportamento","funcionalidade"], search: "não inicia sozinho" }, expected: "fam-neuroped-146" },
  { name: "tentar e não executar", criteria: { age: age(90), complaints: ["comportamento","funcionalidade"], search: "tenta mas não consegue fazer" }, expected: "fam-neuroped-147" },
] as const;

for (const c of fixedCases) test(c.name, () => {
  assert.equal(selectParentInventories(c.criteria)[0]?.id, c.expected);
});

test("mostra o ganho marginal e preserva lacunas em perfis com mais de uma queixa", () => {
  const result = recommendParentReview({age:age(90), complaints:["comportamento","funcionalidade"], search:"não inicia sozinho"});
  assert.deepEqual(result.choices.map(x=>x.id),["fam-neuroped-146"]);
  assert.equal(result.questionCount,3);
  assert.deepEqual(result.uncovered,["funcionalidade"]);
});

test("queixa aguda coexistente não recebe uma prévia substituta", () => {
  const result = recommendParentReview({age:age(170), complaints:["sono","psicose"], search:"cochila involuntariamente em atividade diurna"});
  assert.equal(result.choices.length,0);
});

test("o formulário sugerido indaga o resultado da tentativa sem ajuda", () => {
  const [form] = selectParentInventories({age:age(90), complaints:["comportamento","funcionalidade"], search:"tenta mas não consegue fazer"});
  assert.equal(form?.id,"fam-neuroped-147");
  assert.match(form.title,/conclusão do primeiro passo/i);
  assert.ok(form.questions.some(question => /tentou.*sem ajuda.*conseguiu concluí-lo/i.test(question)));
});

test("sinais distintos da mesma queixa são selecionados sem cobrir artificialmente o que não cabe na idade", () => {
  const result = recommendParentReview({
    age: age(80), complaints: ["sono"], signals: ["fam-sinal-145", "fam-sinal-120", "fam-sinal-052", "fam-sinal-145"],
  });
  assert.deepEqual(result.choices.map(x => x.id), ["fam-neuroped-145", "fam-neuroped-120"]);
  assert.equal(result.questionCount, 6);
  assert.deepEqual(result.uncoveredSignals, ["fam-sinal-052"]);
});

test("reconhece dois sinais afirmados, mas não confunde uma negação com a queixa", () => {
  const criteria = {age: age(80), complaints: ["sono"]};
  assert.deepEqual(recommendParentReview({...criteria, search: "demora a dormir e acorda muito cedo"}).choices.map(x => x.id),
    ["fam-neuroped-145", "fam-neuroped-120"]);
  assert.deepEqual(recommendParentReview({...criteria, search: "não demora a dormir, mas acorda muito cedo"}).choices.map(x => x.id),
    ["fam-neuroped-120"]);
  assert.deepEqual(recommendParentReview({...criteria, search: "não demora a dormir e acorda muito cedo"}).choices, []);
});

test("não promove correspondência só por palavra e mantém teto mesmo com mais de três sinais", () => {
  assert.equal(recommendParentReview({age: age(80), complaints: ["sono"], search: "sono"}).choices.length, 0);
  const result = recommendParentReview({age: age(80), complaints: [],
    signals: ["fam-sinal-145", "fam-sinal-120", "fam-sinal-044", "fam-sinal-045"]});
  assert.equal(result.questionCount, 9);
  assert.deepEqual(result.uncoveredSignals, ["fam-sinal-045"]);
});

test("preserva o alias com contraste interno mesmo junto a outro sinal", () => {
  const criteria = {age: age(90), complaints: ["comportamento", "funcionalidade"]};
  for (const separator of ["; ", " e "]) {
    assert.deepEqual(recommendParentReview({...criteria, search: "não começa sozinho"+separator+"tenta mas não consegue fazer"}).choices.map(x=>x.id),
      ["fam-neuroped-146", "fam-neuroped-147"]);
  }
});

test("frases específicas dos itens são escolhidas apenas para o sinal e idade correspondentes", () => {
  for (const c of [
    {months:90, complaint:"sono", phrase:"chamou um adulto depois de acordar de madrugada", id:"fam-neuroped-052", outside:83},
    {months:13, complaint:"alimentacao", phrase:"voltou a mamar após uma pausa espontânea", id:"fam-neuroped-006", outside:11},
  ]) {
    const criteria = {age:age(c.months), complaints:[c.complaint]};
    assert.deepEqual(recommendParentReview({...criteria, search:c.phrase}).choices.map(x=>x.id),[c.id]);
    assert.deepEqual(recommendParentReview({...criteria, search:"não "+c.phrase}).choices,[]);
    assert.deepEqual(recommendParentReview({...criteria, age:age(c.outside), search:c.phrase}).choices,[]);
    assert.deepEqual(recommendParentReview({...criteria, search:"se "+c.phrase}).choices,[]);
  }
});

test("não indica o sinal quando há relatos afirmativo e negativo sobre o mesmo sinal", () => {
  const criteria = {age:age(80),complaints:["sono"]};
  assert.deepEqual(recommendParentReview({...criteria, search:"acorda muito cedo; não acorda muito cedo"}).choices,[]);
  assert.deepEqual(recommendParentReview({...criteria, search:"não acorda muito cedo; acorda muito cedo"}).choices,[]);
});

test("a seleção manual em conflito com o texto fica em revisão e preserva o outro sinal", () => {
  const result = recommendParentReview({
    age: age(80),
    complaints: ["sono"],
    signals: ["fam-sinal-145"],
    search: "não demora a dormir, mas acorda muito cedo",
  });
  assert.deepEqual(result.choices.map(row => row.id), ["fam-neuroped-120"]);
  assert.deepEqual(result.conflictingSignals, ["fam-sinal-145"]);
  assert.deepEqual(result.uncoveredSignals, []);
  assert.equal(result.questionCount, 3);
});

test("uma cláusula desconhecida impede sugestões por texto e preserva negação explícita separada", () => {
  for (const search of [
    "não demora a dormir, acorda muito cedo, observação por esclarecer",
    "não demora a dormir mas a família quer descrever melhor",
    "não demora a dormir e acorda muito cedo",
  ]) {
    const result = recommendParentReview({
      age: age(80),
      complaints: ["sono"],
      signals: ["fam-sinal-145"],
      search,
    });
    assert.deepEqual(result.choices, [], search);
    assert.deepEqual(result.conflictingSignals, ["fam-sinal-145"], search);
  }
});
