import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { makeRecognitionDeck } from "../../client/src/lib/numerosReconhecimento";

test("faixas completas, sem repetição, fora de ordem e diferentes a cada rodada", () => {
  for (const upper of [9, 20] as const) {
    const complete = Array.from({ length: upper + 1 }, (_, index) => index);
    const first = makeRecognitionDeck(upper, undefined, () => 0.9999);
    const next = makeRecognitionDeck(upper, first, () => 0.9999);
    for (const round of [first, next]) {
      assert.deepEqual([...round].sort((a, b) => a - b), complete);
      assert.notDeepEqual(round, complete);
    }
    assert.notDeepEqual(first, next);
  }
});

test("Números é uma rota própria com a mesma política de Alfabeto", () => {
  const read = (filename: string) => readFileSync(filename, "utf8");
  assert.match(read("client/src/App.tsx"), /path="\/numeros" component=\{Numeros\}/);
  assert.match(read("client/src/data/navigation.ts"), /href: "\/numeros", label: "Números"/);
  assert.match(read("client/src/security/knownRoutes.ts"), /"\/numeros"/);
  assert.match(read("client/src/security/routeGuardPolicy.ts"), /route: "\/numeros", roles: DIRECT_TEST_ROLES/);
});
