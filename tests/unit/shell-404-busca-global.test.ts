/**
 * Item 20 do dossiê 11/12/2026 — shell: 404 sem voltar/início no conteúdo;
 * busca global mudava de escopo por rota sem explicar e abria ~400 itens
 * sem filtro inicial.
 * Rodar: node --import tsx --test tests/unit/shell-404-busca-global.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  COMMAND_PALETTE_CAPS,
  commandPaletteScopeText,
  filterAndCap,
} from "../../client/src/lib/commandPaletteSearch";

const read = (path: string) =>
  readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("lista inicial contida: sem digitar, nada da lista longa é renderizado", () => {
  const items = Array.from({ length: 400 }, (_, i) => ({
    label: `Escala ${i}`,
    text: `escala ${i}`,
  }));
  const empty = filterAndCap(items, "", (i) => i.text, COMMAND_PALETTE_CAPS.scales);
  assert.equal(empty.shown.length, 0);
  assert.equal(empty.total, 0);
});

test("ao digitar, resultados são filtrados e limitados com total declarado", () => {
  const items = Array.from({ length: 400 }, (_, i) => ({
    label: `Escala ${i}`,
    text: `escala numero ${i}`,
  }));
  const r = filterAndCap(items, "escala", (i) => i.text, COMMAND_PALETTE_CAPS.scales);
  assert.equal(r.total, 400);
  assert.equal(r.shown.length, COMMAND_PALETTE_CAPS.scales);
  assert.ok(COMMAND_PALETTE_CAPS.scales <= 30, "teto contido");

  const specific = filterAndCap(
    [
      { label: "SNAP-IV", text: "snap-iv tdah" },
      { label: "M-CHAT", text: "m-chat tea" },
    ],
    "snap",
    (i) => i.text,
    30,
  );
  assert.deepEqual(specific.shown.map((i) => i.label), ["SNAP-IV"]);

  const accent = filterAndCap(
    [{ label: "Avaliação", text: "avaliação clínica" }],
    "avaliacao",
    (i) => i.text,
    30,
  );
  assert.equal(accent.total, 1, "busca sem acento encontra texto com acento");
});

test("escopo da busca é explicado nos dois contextos", () => {
  assert.match(commandPaletteScopeText(true), /área clínica/i);
  assert.match(commandPaletteScopeText(true), /pacientes/i);
  assert.match(commandPaletteScopeText(false), /conteúdo público/i);
  assert.match(commandPaletteScopeText(false), /área clínica/i);
});

test("404 tem voltar e início no conteúdo", () => {
  const page = read("client/src/pages/not-found.tsx");
  assert.match(page, /data-testid="not-found-back"/);
  assert.match(page, /data-testid="not-found-home"/);
  assert.match(page, /Voltar/);
  assert.match(page, /início/i);
  assert.match(page, /history\.back\(\)/);
});

test("404 marca a página como noindex só enquanto está na tela", () => {
  const page = read("client/src/pages/not-found.tsx");
  assert.match(page, /function NoIndexWhileMounted\(\)/);
  assert.match(page, /meta\.name = "robots"/);
  assert.match(page, /meta\.content = "noindex"/);
  assert.match(page, /getElementById\(NOT_FOUND_ROBOTS_META_ID\)\?\.remove\(\)/);
  assert.match(page, /<NoIndexWhileMounted \/>/);
  // O fallback de SPA (HTTP 200 para qualquer caminho) é o que mantém os
  // links por caminho funcionando; não pode virar 404 de servidor.
  const headers = read("client/public/_headers");
  assert.doesNotMatch(headers, /X-Robots-Tag:\s*noindex/i, "o site público não pode ficar inteiro noindex");
});

test("404 não devolve o título da página anterior por cima da página nova", () => {
  // Produção 29/12/2026: abrir /rota-inexistente vindo da CAA e ir para
  // Marcos do desenvolvimento deixava a aba com o título "CAA · Vou Falar".
  // A limpeza da 404 só pode restaurar o título se ele ainda for o dela.
  const page = read("client/src/pages/not-found.tsx");
  assert.match(page, /document\.title = NOT_FOUND_TITLE;/);
  assert.match(page, /if \(document\.title === NOT_FOUND_TITLE\) document\.title = previousTitle;/);
  assert.doesNotMatch(page, /^\s*document\.title = previousTitle;\s*$/m, "restauração incondicional voltou");
  assert.doesNotMatch(page, /ainda não possui tela dedicada/, "texto técnico para a família voltou");
});

test("paleta exibe escopo, dica inicial e nota de limite sem quebrar gates", () => {
  const palette = read("client/src/components/CommandPalette.tsx");
  assert.match(palette, /commandPaletteScopeText/);
  assert.match(palette, /data-testid="command-palette-scope"/);
  assert.match(palette, /filterAndCap/);
  assert.match(palette, /Digite para buscar/);
  // Gates de privacidade existentes preservados:
  assert.match(palette, /const privateToolsAllowed = !IS_PUBLIC_ZONE && !onPublicRoute/);
  assert.match(palette, /filter\(\(page\) => isPublicRoute\(page\.href\)\)/);
});
