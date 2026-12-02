import { getFilterSignalsForQueixas } from "../../client/src/data/filterSignalState";
import assert from "node:assert/strict";
import test from "node:test";
import { parentInventoryBank, resolveParentInventoryAge, selectParentInventories } from "../../client/src/lib/parentInventorySelector";
import { allScalesComFichas, queixas } from "../../client/src/data/scaleFilter";

const exact = (months: number, complaints: string[] = []) =>
  selectParentInventories({ age: { kind: "exact", months }, complaints });

test("os dois lotes somam 152 fichas únicas e 456 perguntas para os pais sem promoção ao catálogo clínico", () => {
  const bank = parentInventoryBank.inventories;
  assert.equal(bank.length, 152);
  assert.equal(parentInventoryBank.activated, false);
  const compiled = new Set(allScalesComFichas.map(row => row.id));
  assert.equal(new Set(bank.map(row => row.id)).size, 152);
  assert.equal(new Set(bank.map(row => row.filterSignal.id)).size, 152);
  const questions = bank.flatMap(row => row.questions);
  assert.equal(new Set(questions).size, 456);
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
    const band = parentInventoryBank.ageGroups.find(group => months >= group.minMonths && months <= group.maxMonths)!;
    const additional = new Map([[60,1],[84,2],[108,1],[132,1],[156,1],[180,1],[204,1]]).get(band.minMonths) ?? 0;
    assert.equal(list.length, (months >= 204 ? 14 : 13) + additional);
    for (const x of list) {
      assert.ok(months >= x.age.minMonths && months <= x.age.maxMonths);
      covered.add(x.id);
    }
  }
  assert.equal(covered.size, 152);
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

test("lote complementar não repete rótulos, mantém comparadores do catálogo e metadado de contexto", () => {
  const sourceById = new Map(allScalesComFichas.map(scale => [scale.id,scale]));
  const norm = (value:string) => value.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu," ").trim();
  const canonical = new Set(getFilterSignalsForQueixas(queixas.map(q=>q.id)).map(s=>norm(s.label)));
  const fromFirstLot = new Set(parentInventoryBank.inventories.slice(0,100).map(i=>norm(i.filterSignal.label)));
  const added = parentInventoryBank.inventories.slice(100);
  assert.equal(added.length,52);
  for (const row of added) {
    assert.ok(!canonical.has(norm(row.filterSignal.label)),row.id);
    assert.ok(!fromFirstLot.has(norm(row.filterSignal.label)),row.id);
    assert.ok("setting" in row && ["casa","escola","comunidade","saude"].includes(row.setting),row.id);
    assert.ok(row.overlapReview.catalogComparators.length>0,row.id);
    for (const comparator of row.overlapReview.catalogComparators) {
      const current = sourceById.get(comparator.id);
      assert.ok(current && current.ageMin<=row.age.maxMonths && current.ageMax>=row.age.minMonths,comparator.id);
    }
  }
});
