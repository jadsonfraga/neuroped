import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PUBLIC_SEARCH_TERMS, withPublicSearchTerms } from "../../client/src/data/publicSearchTerms";
import { isPublicRoute } from "../../client/src/lib/publicRoutes";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("busca pública: toda palavra da família aponta para rota pública", () => {
  for (const href of Object.keys(PUBLIC_SEARCH_TERMS)) assert.ok(isPublicRoute(href), href);
});

test("busca pública: glossário entra e rota clínica nunca entra", () => {
  const pages = withPublicSearchTerms([{ href: "/prontuario", label: "Prontuário", icon: null as never }]);
  const hrefs = pages.map((page) => page.href);
  assert.ok(hrefs.includes("/glossario"));
  assert.ok(!hrefs.includes("/prontuario"));
});

test("login: o destino anterior não é aninhado no próximo", () => {
  assert.match(read("client/src/components/RouteGuard.tsx"), /params\.delete\("next"\)/);
});

test("Missão Saúde não oferece horários ao público", () => {
  assert.doesNotMatch(read("client/src/pages/missao-saude.tsx"), /Ver horários/);
});

test("Brincando: fim de jogo sem frase quebrada e Júpiter sem figura de Saturno", () => {
  const page = read("client/src/pages/brincando-e-aprendendo.tsx");
  assert.doesNotMatch(page, /superpoder em \{/);
  const jupiter = page.split("\n").find((line) => line.includes("maior planeta do Sistema Solar?"));
  assert.ok(jupiter && !jupiter.includes("🪐"));
});

test("Do som à leitura: nenhuma prática traz o título da prática seguinte no texto do adulto", () => {
  const data = JSON.parse(read("client/src/features/alfabetizacao/colecoes.json"));
  let checked = 0;
  for (const group of ["fichas", "missoes"]) {
    const list = Array.isArray(data[group]) ? data[group] : Object.values(data[group]).find(Array.isArray);
    for (const item of list as { id: number; title: string; adult: string[] }[]) {
      const next = (list as { id: number; title: string }[]).find((other) => other.id === item.id + 1);
      if (next) assert.ok(!item.adult.join(" ").includes(`${next.id} ${next.title}`), `${group} ${item.id}`);
      checked += 1;
    }
  }
  assert.equal(checked, 50);
});
