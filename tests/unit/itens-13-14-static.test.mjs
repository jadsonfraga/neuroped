// Itens 13 e 14 do dossiê de 11/12/2026: marcos começam não avaliados e a prévia
// do catálogo filtrado alcança todos os resultados. A prova em navegador fica nos
// E2E tests/e2e/marcos-desenvolvimento-observation.mjs e filter-catalog-preview.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("item 13: marcos abrem como não avaliados, sem pré-marcar atingido", () => {
  const src = read("client/src/pages/marcos-desenvolvimento.tsx");
  assert.doesNotMatch(src, /new Set\(allIds\)/, "nenhum marco pode abrir marcado como atingido");
  assert.match(src, /observations\[milestone\.id\] \?\? "unassessed"/, "o valor inicial de cada marco é 'Não avaliado'");
  assert.match(src, /<option value="unassessed">Não avaliado<\/option>/);
  assert.match(src, /observations\[id\] === "absent"/, "alertas contam só ausências registradas");
});

test("item 14: prévia do catálogo filtrado oferece continuar além dos 24 primeiros", () => {
  const src = read("client/src/pages/filtro-engine.tsx");
  assert.doesNotMatch(src, /sortedPool\.slice\(0, 24\)/, "a prévia não pode ficar presa aos 24 primeiros");
  assert.match(src, /sortedPool\.slice\(0, previewVisibleCount\)/);
  assert.match(src, /Mostrar mais \{Math\.min\(previewRemaining, CATALOG_PREVIEW_BATCH\)\}/);
  assert.match(src, /de \$\{sortedPool\.length\}/, "o cabeçalho mostra quantos de quantos");
});
