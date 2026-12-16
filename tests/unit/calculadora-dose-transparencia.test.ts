/**
 * Item 19 do dossiê 11/12/2026 — calculadora de dose: o resultado não
 * declarava o mg/kg usado (25,5 kg → 765 mg/dia sem dizer 30 mg/kg/dia),
 * nem teto aplicado/arredondamento; busca sem resultado não avisava.
 * Nenhuma dose/regra existente muda — só transparência do cálculo.
 * Rodar: node --import tsx --test tests/unit/calculadora-dose-transparencia.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  calcResult,
  doseCalculationSummary,
  filterMedications,
  medications,
} from "../../client/src/lib/calculadoraDose";

const med = (name: string) => {
  const found = medications.find((m) => m.name === name);
  assert.ok(found, name);
  return found;
};

test("resultado declara mg/kg/dia, peso e teto não atingido (caso do dossiê)", () => {
  const levetiracetam = med("Levetiracetam");
  const result = calcResult(25.5, levetiracetam);
  assert.ok(result);
  assert.equal(result.dailyDose, 765);
  const lines = doseCalculationSummary(25.5, levetiracetam, result).join("\n");
  assert.match(lines, /30 mg\/kg\/dia × 25,5 kg = 765 mg\/dia/);
  assert.match(lines, /[Tt]eto de 3\.000 mg\/dia não atingido/);
  assert.match(lines, /arredondad/i);
});

test("teto aplicado é declarado quando a dose calculada excede o máximo", () => {
  const aripiprazol = med("Aripiprazol"); // 0,1 mg/kg/dia, máx 15 mg/dia
  const result = calcResult(200, aripiprazol);
  assert.ok(result?.exceedsMax);
  const lines = doseCalculationSummary(200, aripiprazol, result).join("\n");
  assert.match(lines, /0,1 mg\/kg\/dia × 200 kg = 20 mg\/dia/);
  assert.match(lines, /[Tt]eto aplicado: máximo de 15 mg\/dia/);
});

test("busca de medicamento sem resultado retorna lista vazia (UI avisa)", () => {
  assert.deepEqual(filterMedications("xyz-inexistente"), []);
  assert.ok(filterMedications("levetira").some((m) => m.name === "Levetiracetam"));
  assert.ok(
    filterMedications("cisteina").some((m) => m.name.includes("N-Acetilcisteína")),
    "busca sem acento encontra nome com acento",
  );
  assert.equal(filterMedications("").length, medications.length);
});

test("página exibe o resumo do cálculo e o aviso de nenhum medicamento", () => {
  const page = readFileSync(
    new URL("../../client/src/pages/calculadora-dose.tsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /doseCalculationSummary/);
  assert.match(page, /data-testid="dose-calculation-summary"/);
  assert.match(page, /[Nn]enhum medicamento encontrado/);
  assert.match(page, /data-testid="medication-not-found"/);
});
