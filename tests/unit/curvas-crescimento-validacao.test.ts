/**
 * Item 12 do dossiê 11/12/2026 — curvas de crescimento aceitavam extremos
 * (25a+99m, 999 kg, 999 cm, PC 999 cm → percentil/IMC calculados) e
 * negativos/zero sumiam sem erro.
 *
 * Os limites são de PLAUSIBILIDADE DE ENTRADA (sanidade de digitação),
 * generosos, documentados — não são norma clínica nem ponto de corte.
 * Rodar: node --import tsx --test tests/unit/curvas-crescimento-validacao.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  GROWTH_INPUT_LIMITS,
  validateGrowthInputs,
} from "../../client/src/lib/curvasCrescimento";

const empty = { years: "", months: "", weight: "", height: "", hc: "" };

test("extremos do dossiê são bloqueados com erro por campo", () => {
  const r = validateGrowthInputs({
    years: "25",
    months: "99",
    weight: "999",
    height: "999",
    hc: "999",
  });
  assert.equal(r.ageMonths, null, "25a+99m não vira 33a3m");
  assert.match(r.errors.years ?? "", /18/);
  assert.match(r.errors.months ?? "", /11/);
  assert.match(r.errors.weight ?? "", /250/);
  assert.match(r.errors.height ?? "", /250/);
  assert.match(r.errors.hc ?? "", /80/);
  assert.equal(r.weightKg, null);
  assert.equal(r.heightCm, null);
  assert.equal(r.hcCm, null);
  assert.equal(r.bmi, null, "sem IMC com dado inválido");
});

test("negativos e zero geram erro visível, não somem", () => {
  const r = validateGrowthInputs({
    years: "5",
    months: "0",
    weight: "-10",
    height: "0",
    hc: "-1",
  });
  assert.equal(r.ageMonths, 60);
  assert.ok(r.errors.weight);
  assert.ok(r.errors.height);
  assert.ok(r.errors.hc);
  assert.equal(r.bmi, null);
});

test("idade incoerente: meses ≥12, anos fracionários, total acima de 18a", () => {
  assert.ok(validateGrowthInputs({ ...empty, years: "2", months: "12" }).errors.months);
  assert.ok(validateGrowthInputs({ ...empty, years: "2,5" }).errors.years);
  assert.ok(validateGrowthInputs({ ...empty, years: "18", months: "1" }).errors.years);
  assert.equal(
    validateGrowthInputs({ ...empty, years: "18", months: "0" }).ageMonths,
    216,
  );
  assert.equal(
    validateGrowthInputs({ ...empty, years: "0", months: "0" }).ageMonths,
    0,
    "recém-nascido explícito é idade válida",
  );
  assert.equal(validateGrowthInputs(empty).ageMonths, null, "idade vazia não é 0");
  assert.deepEqual(validateGrowthInputs(empty).errors, {}, "vazio não é erro");
});

test("valores plausíveis passam, com vírgula decimal, e IMC só com peso+altura válidos", () => {
  const r = validateGrowthInputs({
    years: "8",
    months: "6",
    weight: "25,5",
    height: "128",
    hc: "",
  });
  assert.deepEqual(r.errors, {});
  assert.equal(r.ageMonths, 102);
  assert.equal(r.weightKg, 25.5);
  assert.ok(r.bmi !== null && Math.abs(r.bmi - 25.5 / 1.28 ** 2) < 1e-9);

  const semAltura = validateGrowthInputs({ ...empty, years: "8", weight: "25" });
  assert.equal(semAltura.bmi, null);
  assert.equal(semAltura.weightKg, 25, "peso válido isolado continua utilizável");
});

test("tetos generosos documentados (sanidade, não norma clínica)", () => {
  assert.equal(GROWTH_INPUT_LIMITS.maxAgeMonths, 216);
  assert.equal(GROWTH_INPUT_LIMITS.maxWeightKg, 250);
  assert.equal(GROWTH_INPUT_LIMITS.maxHeightCm, 250);
  assert.equal(GROWTH_INPUT_LIMITS.maxHcCm, 80);
  // Adolescente com obesidade grave / estatura muito alta não é bloqueado:
  const r = validateGrowthInputs({
    years: "17",
    months: "0",
    weight: "180",
    height: "205",
    hc: "62",
  });
  assert.deepEqual(r.errors, {});
});

test("altura em metros digitada por engano é sinalizada (faixa em cm)", () => {
  const r = validateGrowthInputs({ ...empty, years: "8", height: "1,28" });
  assert.match(r.errors.height ?? "", /cm/);
  assert.equal(r.heightCm, null);
});

test("página exibe erros e faixas, e só calcula com dado válido", () => {
  const page = readFileSync(
    new URL("../../client/src/pages/curvas-crescimento.tsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /validateGrowthInputs/);
  assert.match(page, /data-testid="growth-input-errors"/);
  assert.match(page, /faixas aceitas/i);
  assert.match(page, /aria-invalid/);
  // PC acima de 5 anos continua apenas com a nota de referência (preservado):
  assert.match(page, /referência OMS disponível até 5 anos/);
});
