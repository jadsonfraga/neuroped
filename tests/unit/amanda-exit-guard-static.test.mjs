/**
 * Saída da Amanda (falha média de 2026-12-11): durante o roteiro, clicar em
 * Início não fazia nada e não explicava — a guarda cancelava a navegação em
 * silêncio quando o confirm nativo era dispensado. Agora o cancelamento
 * avisa na tela (aria-live) e a proteção de recarga (beforeunload) segue.
 *
 * Rodar: node --test tests/unit/amanda-exit-guard-static.test.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const guard = readFileSync("client/src/hooks/useSondaExitGuard.ts", "utf8");
const amanda = readFileSync("client/src/features/amanda/Amanda.tsx", "utf8");

test("guarda avisa ao bloquear clique e navegação por URL", () => {
  assert.match(guard, /onBlocked\?: \(\) => void/);
  const blockedCalls = guard.match(/onBlocked\?\.\(\)/g) ?? [];
  assert.equal(blockedCalls.length, 2, "clique e hash/popstate devem avisar");
  assert.match(guard, /beforeunload/);
});

test("Amanda mostra explicação visível e dispensável ao bloquear a saída", () => {
  assert.match(amanda, /data-testid="amanda-exit-blocked"/);
  assert.match(amanda, /aria-live="polite"/);
  assert.match(amanda, /Você continua no roteiro/);
  assert.match(amanda, /showExitBlocked/);
});
