// Inventário reproduzível do Amanda: percorre prepareAmandaPlan + amandaSwaps para 0–239 meses
// (dois ramos neonatais no mês 0) e grava uma linha por etapa e por alternativa.
// Uso: npx tsx scripts/amanda-matrix.mts [saida.csv]  (padrão: docs/clinical/amanda-matriz.csv)
import { writeFileSync } from "node:fs";
import { AMANDA_VERSION, amandaSwaps, prepareAmandaPlan, type AmandaStep } from "../client/src/features/amanda/plan";

const out = process.argv[2] ?? "docs/clinical/amanda-matriz.csv";
const cols = ["meses", "ramo_neonatal", "faixa", "posicao", "slot", "tipo", "origem", "titulo", "dominio", "modo", "minutos", "recurso_id", "estimulo", "convite"];
const esc = (v: unknown) => { const s = String(v ?? ""); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const resource = (s: AmandaStep) => s.mission?.id ?? s.directTask?.id ?? s.card?.title ?? (s.visualTrial ? `visual:${s.visualTrial.targetId}` : "");
const stimulus = (s: AmandaStep) => (s.stimulus ?? s.directTask?.preview ?? (s.visualTrial ? [s.visualTrial.targetId, ...s.visualTrial.optionIds] : [])).join(" | ");
const rows: string[] = [cols.join(",")];
let configs = 0;
for (let m = 0; m <= 239; m++) {
  for (const n of (m === 0 ? ["early", "later"] : [""]) as Array<"" | "early" | "later">) {
    const plan = prepareAmandaPlan(String(m), n).plan;
    if (!plan) throw new Error(`Sem roteiro aos ${m} meses ${n}`);
    configs++;
    const line = (pos: number | string, s: AmandaStep, tipo: string, slot = s.id) =>
      rows.push([m, n, plan.band, pos, slot, tipo, s.source, s.title, s.domain ?? "", s.mode, s.minutes, resource(s), stimulus(s), s.prompt].map(esc).join(","));
    plan.steps.forEach((s, i) => line(i + 1, s, "padrao"));
    for (const swap of amandaSwaps(plan)) line("alt", swap.alternative, "alternativa", swap.slot);
  }
}
if (prepareAmandaPlan("240").plan) throw new Error("240 meses deveria ser rejeitado");
writeFileSync(out, rows.join("\n") + "\n");
console.log(`${AMANDA_VERSION}: ${configs} configurações, ${rows.length - 1} linhas em ${out}`);
