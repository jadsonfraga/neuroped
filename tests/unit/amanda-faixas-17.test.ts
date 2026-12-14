/**
 * Amanda: 17 faixas etárias × idades em meses completos 0–239 (lógica do plano, sem tela).
 *
 * Verifica: cada idade cai na faixa esperada; idade inválida ou fora de 0–239 não gera plano;
 * a faixa neonatal exige escolha explícita; abaixo de 24 meses os passos são todos de observação
 * mediada (sem estímulo, tarefa dirigida, missão ou escolha para a criança); de 18 a 19 anos
 * todos os passos saem como adultos; ids de passo não se repetem; minutos conferem com os passos.
 *
 * NÃO cobre o fluxo de tela (iniciar, pausar, retomar, registrar, descartar, sessão). Essa parte
 * não foi executada nesta entrega.
 *
 * Ponto de revisão médica: o passo mediado de 0–23 meses tem link para /testes-diretos; o teste
 * fixa esse link para que qualquer mudança seja notada. Não há decisão de conteúdo aqui.
 *
 * Rodar: node --import tsx --test tests/unit/amanda-faixas-17.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { prepareAmandaPlan, type AmandaPlan } from "../../client/src/features/amanda/plan";

type Band = { label: string; from: number; to: number };

const BANDS: readonly Band[] = [
  { label: "Nascimento a 27 dias", from: 0, to: 0 },
  { label: "28 dias a 2 meses", from: 0, to: 2 },
  { label: "3 a 5 meses", from: 3, to: 5 },
  { label: "6 a 8 meses", from: 6, to: 8 },
  { label: "9 a 11 meses", from: 9, to: 11 },
  { label: "12 a 14 meses", from: 12, to: 14 },
  { label: "15 a 17 meses", from: 15, to: 17 },
  { label: "18 a 23 meses", from: 18, to: 23 },
  { label: "2 anos", from: 24, to: 35 },
  { label: "3 anos", from: 36, to: 47 },
  { label: "4 anos", from: 48, to: 59 },
  { label: "5 anos", from: 60, to: 71 },
  { label: "6 a 8 anos", from: 72, to: 107 },
  { label: "9 a 11 anos", from: 108, to: 143 },
  { label: "12 a 14 anos", from: 144, to: 179 },
  { label: "15 a 17 anos", from: 180, to: 215 },
  { label: "18 a 19 anos", from: 216, to: 239 },
];

/** Faixa esperada para meses completos ≥ 1. Mês 0 depende da escolha neonatal. */
function expectedBand(months: number): string {
  const found = BANDS.find((band) => months >= band.from && months <= band.to);
  assert.ok(found, `sem faixa para ${months} meses`);
  return found.label;
}

function planFor(months: number, neonatal: "" | "early" | "later" = ""): AmandaPlan {
  const { plan, issue } = prepareAmandaPlan(String(months), neonatal);
  assert.ok(plan, `${months} meses (${neonatal || "sem faixa neonatal"}) sem plano; issue=${issue ?? "nenhum"}`);
  return plan;
}

test("tabela cobre 17 faixas e todas as idades 0–239 em meses completos", () => {
  assert.equal(BANDS.length, 17);
  for (let months = 1; months <= 239; months++) {
    const matches = BANDS.filter((band) => months >= band.from && months <= band.to);
    assert.equal(matches.length, 1, `${months} meses deve cair em exatamente uma faixa`);
  }
});

test("cada idade de 1 a 239 meses cai na faixa esperada, com o mês informado", () => {
  for (let months = 1; months <= 239; months++) {
    const plan = planFor(months);
    assert.equal(plan.band, expectedBand(months), `${months} meses`);
    assert.equal(plan.months, months);
  }
});

test("idade 0 exige a escolha da faixa neonatal; não inventa faixa", () => {
  assert.equal(prepareAmandaPlan("0", "").plan, null, "sem escolha, nenhum plano");
  assert.equal(planFor(0, "early").band, "Nascimento a 27 dias");
  assert.equal(planFor(0, "later").band, "28 dias a 2 meses");
});

test("entrada inválida ou fora de 0–239 meses não gera plano", () => {
  for (const input of ["240", "239.5", "-1", "abc", "", " 12", "1e2", "1000"]) {
    assert.equal(prepareAmandaPlan(input, "early").plan, null, `entrada ${JSON.stringify(input)}`);
  }
});

test("abaixo de 24 meses: todos os passos são observação mediada, sem estímulo, tarefa ou escolha para a criança", () => {
  for (let months = 0; months <= 23; months++) {
    const plan = months === 0 ? planFor(0, "early") : planFor(months);
    for (const item of plan.steps) {
      const where = `${months} meses, passo ${item.id}`;
      assert.equal(item.mode, "mediated", where);
      assert.equal(item.stimulus, undefined, `${where}: estímulo`);
      assert.equal(item.directTask, undefined, `${where}: tarefa dirigida`);
      assert.equal(item.mission, undefined, `${where}: missão`);
      assert.equal(item.choiceMode, undefined, `${where}: escolha para a criança`);
    }
  }
  // Mesmo plano neonatal "later" tem o mesmo critério.
  for (const item of planFor(0, "later").steps) assert.equal(item.mode, "mediated", `later, passo ${item.id}`);
});

test("link atual nos passos de 0–23 meses fica registrado para revisão médica", () => {
  const hrefs = new Set<string>();
  for (let months = 0; months <= 23; months++) {
    for (const item of (months === 0 ? planFor(0, "early") : planFor(months)).steps) {
      if (item.href) hrefs.add(item.href);
    }
  }
  assert.deepEqual([...hrefs].sort(), ["/observacao-motora", "/testes-diretos"], "se o link mudar, confirmar que a página não apresenta tarefa digital a menor de 24 meses");
});

test("de 18 a 19 anos todos os passos saem como adultos", () => {
  for (let months = 216; months <= 239; months++) {
    const plan = planFor(months);
    for (const item of plan.steps) assert.equal(item.adult, true, `${months} meses, passo ${item.id}`);
  }
});

test("em todas as idades válidas, ids de passo não se repetem e os minutos conferem", () => {
  for (let months = 0; months <= 239; months++) {
    const plan = months === 0 ? planFor(0, "early") : planFor(months);
    const ids = plan.steps.map((item) => item.id);
    assert.equal(new Set(ids).size, ids.length, `${months} meses: ids repetidos ${ids.join(",")}`);
    assert.equal(plan.minutes, plan.steps.reduce((total, item) => total + item.minutes, 0), `${months} meses: minutos`);
    assert.ok(plan.steps.length > 0, `${months} meses sem passos`);
  }
});
