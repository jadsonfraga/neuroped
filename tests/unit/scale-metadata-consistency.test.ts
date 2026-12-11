/**
 * Consistência de metadados de escalas (falha média de 2026-12-11): a mesma
 * escala aparecia com faixa etária/tempo diferentes conforme a tela
 * (SNAP-IV 3–14, 6–17 e 6–18 anos; testes diretos divergentes entre
 * "recomendados" e catálogo). O catálogo é a fonte canônica; as listas de
 * recomendação espelham ageMin/ageMax/tempo por id.
 *
 * Rodar: node --import tsx --test tests/unit/scale-metadata-consistency.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { scales } from "../../client/src/data/scaleFilter";
import { supplementalFilterableInstruments } from "../../client/src/data/filterableCatalogBase";
import { testesPaisRecommendations } from "../../client/src/data/testesPaisRecommendations";
import { testesDiretosRecommendations } from "../../client/src/data/testesDiretosRecommendations";

const catalogById = new Map(
  [...scales, ...supplementalFilterableInstruments].map((entry) => [
    entry.id,
    entry,
  ]),
);

test("SNAP-IV: recomendação para pais espelha o catálogo (6–17 anos, 10 min)", () => {
  const catalog = catalogById.get("snap");
  assert.ok(catalog, "SNAP-IV ausente do catálogo");
  const recommendation = testesPaisRecommendations.find(
    (entry) => entry.id === "snap-iv",
  );
  assert.ok(recommendation, "SNAP-IV ausente das recomendações para pais");
  assert.equal(recommendation.ageMin, catalog.ageMin);
  assert.equal(recommendation.ageMax, catalog.ageMax);
  assert.equal(recommendation.tempo, catalog.tempo);
});

test("testes diretos recomendados espelham o catálogo por id", () => {
  let checked = 0;
  for (const recommendation of testesDiretosRecommendations) {
    const catalog = catalogById.get(recommendation.id);
    if (!catalog) continue;
    checked += 1;
    assert.equal(
      recommendation.ageMin,
      catalog.ageMin,
      `${recommendation.id}: ageMin diverge do catálogo`,
    );
    assert.equal(
      recommendation.ageMax,
      catalog.ageMax,
      `${recommendation.id}: ageMax diverge do catálogo`,
    );
    assert.equal(
      recommendation.tempo,
      catalog.tempo,
      `${recommendation.id}: tempo diverge do catálogo`,
    );
  }
  assert.ok(checked >= 10, `esperava cruzar ao menos 10 testes, cruzou ${checked}`);
});

test("tela de aplicação do SNAP-IV usa a faixa do catálogo", () => {
  const snapPage = readFileSync("client/src/pages/snap.tsx", "utf8");
  assert.match(snapPage, /Escala de TDAH — 6 a 17 anos/);
  assert.doesNotMatch(snapPage, /6 a 18 anos|6-18 anos/);
});

test("contador de escalas mundiais é calculado, não hardcoded", () => {
  const filterPage = readFileSync("client/src/pages/filtro-engine.tsx", "utf8");
  assert.doesNotMatch(filterPage, /incluindo 100 escalas mundiais/);
  assert.match(filterPage, /\$\{dedupedWorld\.length\} escalas mundiais/);
});
