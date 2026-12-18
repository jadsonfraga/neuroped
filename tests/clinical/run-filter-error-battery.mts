/**
 * Medidor da bateria de erros evitáveis do Filtro (não é um teste de portão):
 * roda os casos de filter-error-battery.cases.json contra as funções puras
 * que alimentam o motor (inferComplaintIds + resolveFilterAge) e conta,
 * por conjunto e por tipo de falha, quantos casos têm saída diferente da
 * esperada — esperada registrada ANTES, no JSON. Uso:
 *   node --import tsx tests/clinical/run-filter-error-battery.mts
 * Exit 0 sempre: quem julga a meta (−50% na bateria independente) é o relatório.
 */
import { readFileSync } from "node:fs";
import { inferComplaintIds, resolveFilterAge } from "../../client/src/lib/filterClinicalInput.ts";
import { queixas, faixasEtarias } from "../../client/src/data/scaleFilter.ts";

interface BatteryCase {
  id: string;
  set: string;
  type: string;
  query: string;
  fields?: { years: string; months: string };
  band?: string;
  expectedComplaints: string[];
  expectedAgeStatus?: string;
  expectedAgeMonths?: number;
}

const { cases } = JSON.parse(
  readFileSync(new URL("./filter-error-battery.cases.json", import.meta.url), "utf8"),
) as { cases: BatteryCase[] };

const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && [...a].sort().join(",") === [...b].sort().join(",");

let errorCases = 0;
const bySet = new Map<string, { total: number; errors: number }>();
const byType = new Map<string, { total: number; errors: number }>();
const failures: string[] = [];

for (const c of cases) {
  const gotComplaints = inferComplaintIds(c.query, queixas);
  let failed = !sameSet(gotComplaints, c.expectedComplaints);
  let detail = `queixas=${JSON.stringify(gotComplaints)} esperado=${JSON.stringify(c.expectedComplaints)}`;
  if (c.expectedAgeStatus) {
    const age = resolveFilterAge(c.fields, c.band ?? null, c.query, faixasEtarias);
    const ageFailed =
      age.status !== c.expectedAgeStatus ||
      (c.expectedAgeMonths !== undefined && age.ageMonths !== c.expectedAgeMonths);
    if (ageFailed) {
      failed = true;
      detail += ` | idade=${age.status}/${age.ageMonths} esperado=${c.expectedAgeStatus}/${c.expectedAgeMonths ?? "—"}`;
    }
  }
  for (const [map, key] of [[bySet, c.set], [byType, c.type]] as const) {
    const entry = map.get(key) ?? { total: 0, errors: 0 };
    entry.total += 1;
    if (failed) entry.errors += 1;
    map.set(key, entry);
  }
  if (failed) {
    errorCases += 1;
    failures.push(`${c.id} [${c.set}/${c.type}] "${c.query}" → ${detail}`);
  }
}

console.log(`[bateria-filtro] casos=${cases.length} com erro evitável=${errorCases}`);
for (const [set, v] of bySet) console.log(`  conjunto ${set}: ${v.errors}/${v.total} com erro`);
for (const [type, v] of byType) console.log(`  tipo ${type}: ${v.errors}/${v.total} com erro`);
if (failures.length) {
  console.log("  falhas:");
  for (const f of failures) console.log(`    - ${f}`);
}
