import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Acréscimo lúdico de 23/12/2026: o glossário ganha atalhos de busca, filtro
// por tema e uma busca vazia ilustrada. Nenhum termo ou definição muda.
const page = readFileSync(new URL("../../../client/src/pages/glossario.tsx", import.meta.url), "utf8");
const art = readFileSync(new URL("../../../client/src/components/illustrations/GlossarioBuscaIllustration.tsx", import.meta.url), "utf8");

const termos = [...page.matchAll(/\{ termo: "([^"]+)"/g)].map((m) => m[1]);

test("os 20 termos continuam no glossário", () => {
  assert.equal(termos.length, 20);
});

test("atalhos de busca existem nos próprios termos", () => {
  const sugestoes = page.match(/SUGESTOES_BUSCA = \[([^\]]+)\]/)[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1));
  const corpus = page.slice(page.indexOf("const TERMOS"), page.indexOf("const GRUPOS")).toLowerCase();
  for (const s of sugestoes) assert.ok(corpus.includes(s.toLowerCase()), `atalho "${s}" acha algum termo`);
});

test("filtro por tema acessível e busca com rótulo", () => {
  assert.match(page, /role="group" aria-label="Filtrar por tema"/);
  assert.match(page, /aria-pressed=\{grupo === g\}/);
  assert.match(page, /aria-label="Buscar no glossário"/);
});

test("busca vazia ilustrada, com saída", () => {
  assert.match(page, /data-testid="glossario-busca-vazia"/);
  assert.match(page, /<GlossarioBuscaIllustration \/>/);
  assert.match(page, /Ver todos os termos/);
  assert.match(art, /aria-hidden="true"/);
  assert.doesNotMatch(art, /<image|href=|#[0-9a-fA-F]{3,8}\b|rgba?\(/);
});

test("rodapé de identidade preservado", () => {
  assert.match(page, /CRM-PE 25227 · RQE 17756/);
  assert.match(page, /não é instrumento clínico nem substitui avaliação profissional/);
});
