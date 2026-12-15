import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const root = "client/src/features/alfabetizacao";
const read = path => readFileSync(path, "utf8");

test("as duas coleções preservam 50 atividades, ordem e páginas, com mediação separada", () => {
  const data = JSON.parse(read(root + "/colecoes.json"));
  for (const [collection, size, offset] of [[data.fichas,20,6],[data.missoes,30,2]]) {
    assert.deepEqual(collection.map(x => x.id), Array.from({length:size}, (_, i) => i+1));
    assert.equal(new Set(collection.map(x => x.title)).size, size);
    for (const [index, activity] of collection.entries()) {
      assert.equal(activity.page, index+1+offset);
      assert.ok(activity.adult?.length >= 1);
      assert.ok(activity.steps.length >= 2);
      assert.ok(activity.steps.every(s => s.instructions.length >= 2));
    }
  }
  assert.deepEqual(data.missoes.filter(a=>a.revisit).map(a=>a.id),[6,12,18,24,30]);
  assert.ok(data.fichas[8].steps.every(step=>!step.tiles?.length));
  assert.ok(data.fichas[8].adult.some(line=>line.includes("FILA")));
  assert.deepEqual(data.fichas[4].steps.map(s=>s.reveal),["MA","MI","FA"]);
});
test("o Portal liga à rota educativa exata, sem ampliar acesso clínico", () => {
  const route = "/portal-familia/alfabetizacao";
  for (const file of ["client/src/lib/publicRoutes.ts","client/src/security/knownRoutes.ts","client/src/App.tsx","client/src/pages/portal-familia.tsx"])
    assert.ok(read(file).includes(JSON.stringify(route)),file);
  const file = read("client/src/pages/alfabetizacao-familia.tsx");
  assert.doesNotMatch(file,/localStorage|sessionStorage|indexedDB|fetch\(|apiRequest|useAuth|speechSynthesis|<iframe|dangerouslySetInnerHTML/);
});
