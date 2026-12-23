/**
 * Dossiê 11/12/2026, P0 item 4: travas estruturais da calculadora de dose.
 * Nenhum valor de dose, faixa ou teto muda; este teste também trava isso.
 *
 * Rodar: node --import tsx tests/unit/calculadora-dose-travas.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DOSE_BASE_META,
  ageLock,
  ageRestrictionYears,
  calcResult,
  doseCalculationSummary,
  doseKindLabel,
  formatAgeYears,
  medicationReviewStatus,
  maxDosePerKg,
  medications,
  parseAge,
  roundVolumeForDisplay,
} from "../../client/src/lib/calculadoraDose";

const med = (name: string) => {
  const found = medications.find((m) => m.name === name);
  assert.ok(found, name);
  return found;
};

// Idade obrigatória, com vírgula e meses.
assert.deepEqual(parseAge("", "anos"), { ok: false, reason: "vazio" });
assert.deepEqual(parseAge("abc", "anos"), { ok: false, reason: "invalido" });
assert.deepEqual(parseAge("8", "anos"), { ok: true, years: 8 });
assert.deepEqual(parseAge("18", "meses"), { ok: true, years: 1.5 });
assert.deepEqual(parseAge("1,5", "anos"), { ok: true, years: 1.5 });
assert.deepEqual(parseAge("40", "anos"), { ok: false, reason: "fora_da_faixa" });

// A restrição de idade vem da observação da própria base.
const valproato = med("Valproato de Sódio");
assert.equal(ageRestrictionYears(valproato), 2);
assert.equal(ageRestrictionYears(med("Metilfenidato")), 6);
assert.equal(ageRestrictionYears(med("Prometazina")), 2);
assert.equal(ageRestrictionYears(med("Levetiracetam")), null);
assert.equal(ageLock(valproato, 1).blocked, true);
assert.equal(ageLock(valproato, 2).blocked, false);
assert.equal(ageLock(med("Levetiracetam"), 0.5).blocked, false);

// Caso do dossiê: valproato 20 kg → 400 mg/dia; 3,47 mL/tomada → 3,5 mL na tela.
const r = calcResult(20, valproato);
assert.ok(r);
assert.equal(r.dailyDose, 400);
const bid = r.intakes.find((i) => i.timesPerDay === 2);
assert.ok(bid && bid.volumePerIntake !== null);
assert.ok(Math.abs(bid.volumePerIntake - 3.472) < 0.001, "o cálculo continua exato");
assert.equal(roundVolumeForDisplay(bid.volumePerIntake, "mL"), 3.5);
assert.equal(roundVolumeForDisplay(3.333, "gota"), 3.333, "gotas não são arredondadas a 0,1");

// Teto também em mg/kg/dia e tipo de dose declarado.
assert.equal(maxDosePerKg(valproato, 20), 150);
assert.match(doseCalculationSummary(20, valproato, r).join(" "), /equivalem a 150 mg\/kg\/dia/);
assert.match(doseKindLabel(valproato), /não especificado/);

// Pontos contraditórios marcados para revisão, sem tocar no texto da base.
assert.ok(valproato.reviewFlags?.some((f) => /contradizem/.test(f)));
assert.match(valproato.notes, /Contraindicado em < 2 anos \(uso criterioso\)/);
assert.equal(DOSE_BASE_META.status, "em-revisao");
assert.equal(DOSE_BASE_META.reviewedAt, null, "revisão só vale com a assinatura do Dr. Jadson");

// Nenhuma dose, faixa ou teto mudou nesta rodada (soma de controle da base).
const fingerprint = medications
  .map((m) => `${m.name}:${m.dosePerKg}:${m.maxDose}:${m.liquid?.mgPer ?? "-"}:${m.liquid?.unit ?? "-"}:${m.fixedDose ?? "-"}`)
  .join("|");
const baseline = readFileSync(new URL("./fixtures/calculadora-dose-base-2026-12-12.txt", import.meta.url), "utf8").trim();
assert.equal(fingerprint, baseline, "valor de dose mudou: só com revisão assinada do Dr. Jadson");

// Auditoria 23/12/2026, P0: fonte e revisão por fármaco. Nenhum fármaco pode
// aparecer com fonte ou revisão inventada; só a revisão assinada as preenche.
for (const m of medications) {
  assert.equal(m.review, undefined, `${m.name}: fonte/revisão só entra pela revisão assinada`);
  const st = medicationReviewStatus(m);
  assert.equal(st.reviewed, false, `${m.name} não pode constar como revisado`);
  assert.equal(st.sourceLabel, "Fonte deste fármaco: não registrada");
}
assert.equal(medicationReviewStatus(valproato).openFlags, 3);
assert.equal(medicationReviewStatus(valproato).reviewLabel, "Revisão médica pendente · 3 pendências abertas");
assert.equal(medicationReviewStatus(med("Levetiracetam")).reviewLabel, "Revisão médica pendente");
// Fonte, revisor e data completos e sem pendência: só aí conta como revisado.
const revisado = { ...med("Levetiracetam"), review: { source: "S", reviewedBy: "R", reviewedAt: "2027-01-01" } };
assert.equal(medicationReviewStatus(revisado).reviewed, true);
assert.equal(medicationReviewStatus({ ...revisado, review: { ...revisado.review, reviewedAt: null } }).reviewed, false);
assert.equal(medicationReviewStatus({ ...valproato, review: revisado.review }).reviewed, false, "pendência aberta impede revisado");
assert.equal(formatAgeYears(1), "1 ano");
assert.equal(formatAgeYears(1 / 12), "1 mês");
assert.equal(formatAgeYears(8), "8 anos");

// A página exige a idade e mostra a trava.
const page = readFileSync(new URL("../../client/src/pages/calculadora-dose.tsx", import.meta.url), "utf8");
assert.match(page, /data-testid="input-age"/);
assert.match(page, /!ageInput\.ok\) return null/);
assert.match(page, /data-testid="dose-age-lock"/);
assert.match(page, /data-testid="dose-base-meta"/);
assert.match(page, /roundVolumeForDisplay\(intake\.volumePerIntake/);
assert.match(page, /data-testid="med-review-status"/);
assert.match(page, /data-testid="dose-review-status"/);

console.log("calculadora-dose-travas: idade obrigatória, trava por idade da base, mg/kg do teto, volume 0,1 mL, base versionada e valores intactos OK");
