import { getFilterSignalsForQueixas } from "../../client/src/data/filterSignalState";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import firstLot from "../../client/src/data/parentInventoryDrafts.json";
import secondLot from "../../client/src/data/parentInventorySecondLot.json";
import { parentInventoryBank, resolveParentInventoryAge, selectParentInventories } from "../../client/src/lib/parentInventorySelector";
import { allScalesComFichas, queixas } from "../../client/src/data/scaleFilter";

const exact = (months: number, complaints: string[] = []) =>
  selectParentInventories({ age: { kind: "exact", months }, complaints });

test("os três manifestos somam 200 fichas únicas e 600 perguntas para os pais sem promoção ao catálogo clínico", () => {
  const bank = parentInventoryBank.inventories;
  assert.equal(bank.length, 200);
  assert.equal(parentInventoryBank.activated, false);
  const compiled = new Set(allScalesComFichas.map(row => row.id));
  assert.equal(new Set(bank.map(row => row.id)).size, 200);
  assert.equal(new Set(bank.map(row => row.filterSignal.id)).size, 200);
  const questions = bank.flatMap(row => row.questions);
  assert.equal(new Set(questions).size, 600);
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
    assert.equal(list.length, (months >= 204 ? 22 : 17) + additional);
    for (const x of list) {
      assert.ok(months >= x.age.minMonths && months <= x.age.maxMonths);
      covered.add(x.id);
    }
  }
  assert.equal(covered.size, 200);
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
  const added = parentInventoryBank.inventories.slice(100,152);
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

test("as 48 propostas novas são rastreáveis e ficam fora de usos clínicos", () => {
  // Public fixture checksums; SHA-512 avoids the reserved PIN SHA-256 signature.
  const sha = (file: string) => createHash("sha512")
    .update(readFileSync(new URL("../../client/src/data/" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n")).digest("hex");
  assert.equal(sha("parentInventoryDrafts.json"), "5cca95cf279e5dd3535bf3f9e1b7fc7515418c379d587966429d9aaee61f886e3d8ad4e0be7313d433720f65779c0debbc4451bb688cde7694f09db070cb1987");
  assert.equal(sha("parentInventorySecondLot.json"), "2680ad00fa2608c53ec85db6a59e3325be2630526e438d1a17b5c60a7a5c5bfaba56b62c814c5d1ce528a6549a5a3205bd1c1b7c8d7410dbe33c2b912fee7b24");
  const references: Readonly<Record<string, { url: string }>> = parentInventoryBank.references;
  for (const [key, source] of Object.entries({ ...firstLot.references, ...secondLot.references })) {
    assert.deepEqual(references[key], source, `Referência histórica ${key}`);
  }
  assert.equal(references.COSMINCONTENT?.url, "https://doi.org/10.1007/s11136-018-1829-0");
  const added = parentInventoryBank.inventories.slice(152);
  assert.equal(added.length, 48);
  const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}+/gu,"").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const seen = new Set(parentInventoryBank.inventories.slice(0,152)
    .flatMap(row => [row.title, row.filterSignal.label, ...row.questions]).map(normalize));
  const sourceById = new Map(allScalesComFichas.map(row => [row.id, row]));
  const canonical = new Set(getFilterSignalsForQueixas(queixas.map(q => q.id)).map(row => normalize(row.label)));
  for (const [i, row] of added.entries()) {
    assert.equal(row.id, "fam-neuroped-" + (153 + i));
    assert.equal(row.filterSignal.id, "fam-sinal-" + (153 + i));
    assert.equal(row.questions.length, 3);
    assert.ok(row.referenceKeys.length > 0, row.id);
    for (const key of row.referenceKeys) {
      assert.ok(references[key]?.url, `${row.id}: referência ${key}`);
    }
    assert.ok(row.overlapReview.difference.length > 75, row.id);
    assert.ok(row.overlapReview.closestFirstLotId, row.id);
    assert.equal(row.filterSignal.exactCatalogMatch, null);
    assert.ok(!canonical.has(normalize(row.filterSignal.label)), row.id);
    assert.ok(row.overlapReview.catalogComparators.length > 0, row.id);
    for (const comparator of row.overlapReview.catalogComparators) {
      const current = sourceById.get(comparator.id);
      assert.ok(current && current.ageMin <= row.age.maxMonths && current.ageMax >= row.age.minMonths, comparator.id);
    }
    assert.match(row.contextNote, /observ/iu);
    assert.match(row.contextNote, /oportunidade/iu);
    const input = {
      age: {kind:"exact" as const, months:row.age.minMonths},
      complaints: [row.filterSignal.complaintId],
      signal: row.filterSignal.id, setting: row.setting, respondent: "pais", purpose:"revisao",
    };
    assert.deepEqual(selectParentInventories(input).map(x => x.id),[row.id]);
    for(const purpose of ["triagem", "diagnostico", "monitorizacao", "seguimento"])
      assert.deepEqual(selectParentInventories({...input,purpose}),[]);
    assert.deepEqual(selectParentInventories({...input,respondent:"professor"}),[]);
    assert.deepEqual(selectParentInventories({...input,setting:row.setting==="casa"?"escola":"casa"}),[]);
    assert.deepEqual(selectParentInventories({...input,age:{kind:"exact",months:row.age.maxMonths+1}}),[]);
    if(row.age.maxMonths>=216) assert.match(row.contextNote,/concordância/iu);
    for(const value of [row.title, row.filterSignal.label, ...row.questions]) {
      assert.ok(!seen.has(normalize(value)), row.id + ": " + value);
      seen.add(normalize(value));
    }
  }
});
