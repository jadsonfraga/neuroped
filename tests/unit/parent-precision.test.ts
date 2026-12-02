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
