// Calculadora: fármacos suspensos até a revisão do Dr. (28/12/2026).
// Nenhuma dose muda; o cálculo deixa de ser exibido.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CALCULO_SUSPENSO_ATE_REVISAO_DO_DR,
  calcResult,
  medicationSuspension,
  medications,
} from "../../client/src/lib/calculadoraDose";

const esperados = [
  "Periciazina", "Fenobarbital", "Diazepam Retal", "Carbamazepina", "Imipramina",
  "Amantadina", "Clobazam", "Lamotrigina", "Nitrazepam",
];
assert.deepEqual(Object.keys(CALCULO_SUSPENSO_ATE_REVISAO_DO_DR).sort(), [...esperados].sort());

// Os valores da base ficam exatamente como estavam antes da suspensão.
const congelados: Record<string, [number, number, number | undefined]> = {
  Periciazina: [0.2, 15, 1],
  Fenobarbital: [3, 300, 4],
  "Diazepam Retal": [0.5, 20, undefined],
  Carbamazepina: [15, 1200, 20],
  Imipramina: [1, 200, undefined],
  Amantadina: [5, 300, undefined],
  Clobazam: [0.5, 40, undefined],
  Lamotrigina: [5, 400, undefined],
  Nitrazepam: [0.3, 10, undefined],
};
for (const nome of esperados) {
  const med = medications.find((m) => m.name === nome);
  assert.ok(med, `${nome} continua na base`);
  const [porKg, teto, liquido] = congelados[nome];
  assert.equal(med.dosePerKg, porKg, `${nome}: mg/kg intacto`);
  assert.equal(med.maxDose, teto, `${nome}: teto intacto`);
  assert.equal(med.liquid?.mgPer, liquido, `${nome}: concentração intacta`);
  assert.ok(medicationSuspension(med), `${nome} suspenso`);
  assert.equal(calcResult(20, med), null, `${nome} não calcula`);
}

// Fora da lista, o cálculo segue igual.
const levetiracetam = medications.find((m) => m.name === "Levetiracetam")!;
assert.equal(medicationSuspension(levetiracetam), null);
assert.equal(calcResult(20, levetiracetam)?.cappedDailyDose, 600);

const page = readFileSync("client/src/pages/calculadora-dose.tsx", "utf8");
assert.match(page, /data-testid="dose-suspended"/);
assert.match(page, /!med\.fixedDose && !suspension &&/);
console.log("calculadora-suspensos-revisao: OK");
