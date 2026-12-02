import assert from "node:assert/strict";
import test from "node:test";
import { parentInventoryBank, resolveParentInventoryAge, selectParentInventories } from "../../client/src/lib/parentInventorySelector";
import { allScalesComFichas } from "../../client/src/data/scaleFilter";

const exact = (months: number, complaints: string[] = []) =>
  selectParentInventories({ age: { kind: "exact", months }, complaints });

test("100 fichas únicas e 300 perguntas para os pais sem promoção ao catálogo clínico", () => {
  const bank = parentInventoryBank.inventories;
  assert.equal(bank.length, 100);
  assert.equal(parentInventoryBank.activated, false);
  const compiled = new Set(allScalesComFichas.map(row => row.id));
  assert.equal(new Set(bank.map(row => row.id)).size, 100);
  assert.equal(new Set(bank.map(row => row.filterSignal.id)).size, 100);
  const questions = bank.flatMap(row => row.questions);
  assert.equal(new Set(questions).size, 300);
  assert.ok(questions.every(row => row.startsWith("Seu filho ou sua filha") && row.endsWith("?")));
  for (const row of bank) {
    assert.ok(!compiled.has(row.id));
    assert.equal(row.filterSignal.eligibleForAutomaticRanking, false);
    assert.equal(row.scoringEnabled, false);
    assert.equal(row.screeningEnabled, false);
    assert.equal(row.externalShareEnabled, false);
    assert.ok(row.referenceKeys.every(key => Object.keys(parentInventoryBank.references).includes(key)));
  }
});

test("todos os instrumentos são alcançáveis apenas na faixa correspondente", () => {
  const covered = new Set<string>();
  for (let months = 12; months <= 239; months++) {
    const list = exact(months);
    assert.equal(list.length, months >= 204 ? 10 : 9);
    for (const x of list) {
      assert.ok(months >= x.age.minMonths && months <= x.age.maxMonths);
      covered.add(x.id);
    }
  }
  assert.equal(covered.size, 100);
  for (const m of [11, 240, -1, NaN, 17.5]) assert.deepEqual(exact(m), []);
  assert.deepEqual(selectParentInventories({age:{kind:"unspecified"},complaints:[]}), []);
  assert.deepEqual(exact(13, ["epilepsia"]), []);
  const bad = resolveParentInventoryAge({years:"3",months:"12"}, "12");
  assert.equal(bad.kind, "invalid");
  assert.deepEqual(selectParentInventories({age:bad,complaints:[]}), []);
  const band = resolveParentInventoryAge({years:"",months:""}, "24");
  assert.ok(selectParentInventories({age:band,complaints:[]}).every(x => x.age.minMonths===24 && x.age.maxMonths===35));
});

test("idade e queixa eliminam sinais incompatíveis; busca não relaxa filtros", () => {
  const infant = exact(13, ["alimentacao"]);
  assert.equal(infant.length, 1);
  assert.match(infant[0].title, /mamada/i);
  const id = infant[0].filterSignal.id;
  assert.deepEqual(selectParentInventories({age:{kind:"exact",months:239},complaints:[],signal:id}), []);
  assert.deepEqual(selectParentInventories({age:{kind:"exact",months:13},complaints:["sono"],search:"mamada"}), []);
  const matched = selectParentInventories({age:{kind:"exact",months:71},complaints:["autonomia"],search:"lancheira"});
  assert.equal(matched.length, 1);
  assert.match(matched[0].questions.join(" "), /lancheira/);
});
