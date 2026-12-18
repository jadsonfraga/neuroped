/**
 * Idade corrigida (lacuna 4): cálculo puro, Filtro de Escalas e flag.
 * Dados sintéticos; nenhuma norma, corte ou escore é criado.
 *
 * Rodar: node --import tsx tests/unit/idade-corrigida.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  approximateCorrectedMonths,
  completedMonthsBetween,
  correctedAgeFromBirth,
  idadeCorrigidaEnabled,
  parseGestationalWeeks,
  suggestedMilestoneBand,
} from "../../shared/correctedAge";
import { applyCorrectedFilterAge, parseExactFilterAge } from "../../client/src/lib/filterClinicalInput";

// ── Flag desligada por padrão ────────────────────────────────────────────────
for (const off of [undefined, "", "0", "false", "TRUE", "yes", 1, true]) assert.equal(idadeCorrigidaEnabled(off), false, String(off));
assert.equal(idadeCorrigidaEnabled("1"), true);
assert.equal(idadeCorrigidaEnabled("true"), true);

// ── Semanas de gestação ──────────────────────────────────────────────────────
assert.equal(parseGestationalWeeks(""), null);
assert.equal(parseGestationalWeeks("  "), null);
assert.equal(parseGestationalWeeks("32"), 32);
for (const bad of ["21", "43", "32.5", "32,5", "-30", "abc", "300"]) assert.equal(parseGestationalWeeks(bad), "invalid", bad);

// ── Meses completos ──────────────────────────────────────────────────────────
assert.equal(completedMonthsBetween("2026-01-31", "2026-02-28"), 0);
assert.equal(completedMonthsBetween("2026-01-15", "2026-07-15"), 6);
assert.equal(completedMonthsBetween("2026-01-15", "2026-07-14"), 5);
assert.equal(completedMonthsBetween("2026-07-15", "2026-01-15"), null, "referência antes do nascimento");
assert.equal(completedMonthsBetween("2026-02-30", "2026-07-15"), null, "data inexistente");

// ── Idade corrigida exata (data de nascimento) ──────────────────────────────
{
  // Nasceu com 32 semanas: faltaram 8 semanas (56 dias) para 40.
  const r = correctedAgeFromBirth("2026-01-01", "2026-07-01", 32)!;
  assert.equal(r.chronologicalMonths, 6);
  assert.equal(r.correctedMonths, 4, "a contagem começa em 26/02, data das 40 semanas");
  assert.equal(r.beforeTermDate, false);
  // A termo (≥ 37 semanas) ou sem semanas: sem correção.
  assert.equal(correctedAgeFromBirth("2026-01-01", "2026-07-01", 38)!.correctedMonths, null);
  assert.equal(correctedAgeFromBirth("2026-01-01", "2026-07-01", null)!.correctedMonths, null);
  assert.equal(correctedAgeFromBirth("2026-01-01", "2026-07-01", 37)!.correctedMonths, null, "37 semanas é termo");
  assert.equal(correctedAgeFromBirth("2026-01-01", "2026-07-01", 36)!.correctedMonths, 5);
  // A partir de 24 meses: sem correção.
  assert.equal(correctedAgeFromBirth("2024-01-01", "2026-01-01", 28)!.correctedMonths, null);
  assert.equal(correctedAgeFromBirth("2024-01-02", "2026-01-01", 28)!.correctedMonths, 21, "23 meses ainda corrige (contagem desde 26/03/2024)");
  // Antes da data das 40 semanas: 0 e sinalizado.
  const early = correctedAgeFromBirth("2026-06-01", "2026-07-01", 28)!;
  assert.equal(early.correctedMonths, 0);
  assert.equal(early.beforeTermDate, true);
  assert.equal(correctedAgeFromBirth("2026-13-01", "2026-07-01", 30), null);
}

// ── Aproximada (Filtro) ──────────────────────────────────────────────────────
assert.equal(approximateCorrectedMonths(6, 32), 4, "6 meses − 56 dias ≈ 4,2 → 4");
assert.equal(approximateCorrectedMonths(6, 36), 5, "6 − 28 dias ≈ 5,1 → 5");
assert.equal(approximateCorrectedMonths(1, 24), 0, "nunca negativa");
assert.equal(approximateCorrectedMonths(24, 28), null);
assert.equal(approximateCorrectedMonths(6, 38), null);
assert.equal(approximateCorrectedMonths(6, null), null);

// ── Faixa de marcos sugerida ─────────────────────────────────────────────────
const bands = [2, 4, 6, 9, 12, 15, 18, 24, 30, 36, 48, 60];
assert.equal(suggestedMilestoneBand(4, bands), 4);
assert.equal(suggestedMilestoneBand(5, bands), 4);
assert.equal(suggestedMilestoneBand(0, bands), 2, "abaixo da menor faixa usa a menor");
assert.equal(suggestedMilestoneBand(80, bands), 60);

// ── Filtro: só idade exata < 24 meses e < 37 semanas ────────────────────────
{
  const six = parseExactFilterAge({ years: "", months: "6" });
  const unchanged = applyCorrectedFilterAge(six, "");
  assert.deepEqual(unchanged, six, "sem semanas a idade não muda");
  const corrected = applyCorrectedFilterAge(six, "32");
  assert.equal(corrected.status, "exact");
  assert.equal(corrected.ageMonths, 4);
  assert.match(corrected.label, /idade corrigida/);
  assert.match(corrected.message, /Idade cronológica 6 meses/);
  assert.match(corrected.message, /aproximada/);
  assert.deepEqual(applyCorrectedFilterAge(six, "39"), six, "a termo não corrige");
  const older = parseExactFilterAge({ years: "3", months: "" });
  assert.deepEqual(applyCorrectedFilterAge(older, "30"), older, "≥ 24 meses não corrige");
  assert.equal(applyCorrectedFilterAge(six, "50").status, "invalid", "semanas inválidas falham fechado");
  const empty = parseExactFilterAge({ years: "", months: "" });
  assert.deepEqual(applyCorrectedFilterAge(empty, "32"), empty, "sem idade exata não inventa idade");
}

// ── Telas: tudo atrás da flag ────────────────────────────────────────────────
{
  const marcos = readFileSync("client/src/pages/marcos-desenvolvimento.tsx", "utf8");
  assert.match(marcos, /idadeCorrigidaEnabled\(import\.meta\.env\?\.VITE_IDADE_CORRIGIDA\)/);
  assert.match(marcos, /\{correctedAgeOn && <IdadeParaFaixa/);
  assert.match(marcos, /useState\("12m"\)/, "faixa inicial continua 12 meses");
  assert.doesNotMatch(marcos, /localStorage|sessionStorage|fetch\(/, "nada é guardado nem enviado");
  const filtro = readFileSync("client/src/pages/filtro-engine.tsx", "utf8");
  assert.match(filtro, /correctedAgeOn \? applyCorrectedFilterAge\(base, gestationalWeeks\) : base/);
  assert.match(filtro, /gestationalWeeks=\{correctedAgeOn \?/);
  const deploy = readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8");
  // Ligada no build de produção por decisão do titular (17/12/2026).
  assert.match(deploy, /^ {10}VITE_IDADE_CORRIGIDA: "1"$/m, "flag ligada só no build de produção");
}

console.log("idade-corrigida: OK");
