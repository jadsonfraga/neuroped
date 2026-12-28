import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — Lote B, causa (a): fileira de abas do /filtro.
// Na medição-base, a fileira media 66 px em 1440 (rótulo de 2 linhas com
// py-3 e line-height padrão) e as abas de 1 linha esticavam à mesma altura:
// vão morto desproporcional (I3) e densidade ornamental disputando com o
// dado (R4). Contrato: respiro compacto (px-3 py-2) e leading-tight,
// preservando a centralização vertical da Fase 2 (flex items-center),
// o alvo mínimo (min-h-12 ≥ 44 px) e toda a semântica de abas.

const filtro = fs.readFileSync("client/src/pages/filtro.tsx", "utf8");
const tabButton = filtro.slice(filtro.indexOf('role="tab"'));

assert.match(
  tabButton,
  /flex min-h-12 items-center/,
  "abas: centralização vertical (Fase 2) e alvo mínimo min-h-12 devem permanecer",
);
assert.match(
  tabButton,
  /px-3 py-2/,
  "abas: respiro compacto px-3 py-2 (a fileira de 66 px é desproporcional — I3/R4)",
);
assert.doesNotMatch(
  tabButton,
  /px-4 py-3/,
  "abas: o respiro antigo px-4 py-3 não pode voltar",
);
assert.match(
  tabButton,
  /leading-tight/,
  "abas: line-height compacto para o rótulo de 2 linhas não inflar a fileira",
);
assert.match(tabButton, /aria-selected={active === tab.key}/, "abas: aria-selected preservado");
assert.match(tabButton, /"ArrowLeft"/, "abas: navegação por teclado preservada");
assert.match(tabButton, /rounded-2xl border/, "abas: forma do sistema preservada");

console.log("✓ Visual V2 Lote B (a): abas do filtro compactas, alvo e semântica preservados");
