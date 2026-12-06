// Medições objetivas e reproduzíveis da Amanda para comparar duas árvores do código (publicada x candidata)
// nos mesmos cenários sintéticos. Não pontua a rubrica 0–2: ela exige avaliadores humanos independentes.
// Uso: npx tsx scripts/amanda-evidence.mts <raiz-do-repositório> > saida.json
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(process.argv[2] ?? ".");
const load = (file: string) => import(pathToFileURL(join(root, "client/src/features/amanda", file)).href);
const plan = await load("plan.ts");
const obs = await load("observation.ts");
const ui = readFileSync(join(root, "client/src/features/amanda/AmandaUi.tsx"), "utf8");
const blank = obs.blankAmandaObservation;
const step = { id: "tablet", title: "Atividade sintética", source: "Só tablet" };
const text = (entry: object, screen = false) => obs.amandaFindingEligible({ ...blank, ...entry })
  ? obs.amandaFindingText(step, { ...blank, ...entry }, screen) : null;

const scenarios = {
  "C1 espontâneo com apoio oferecido entra na prévia": text({ outcome: "Observado espontaneamente", note: "Apontou.", support: "Demonstração" }) !== null,
  "C2 fato observado com 'Sem resposta' entra na prévia": text({ outcome: "Observado após convite", note: "Apontou.", format: "Sem resposta" }) !== null,
  "C3 'com apoio' sem apoio informado entra na prévia": text({ outcome: "Observado com apoio", note: "Apontou." }) !== null,
  "C4 texto livre sem rótulo de procedência na prévia": !/Anotação livre da aplicadora/.test(text({ outcome: "Observado após convite", note: "Apontou." }) ?? ""),
  "C5 toque sem autor sem ressalva na prévia": !/sem autor confirmado/.test(text({ outcome: "Observado após convite", note: "Apontou." }, true) ?? ""),
  "C6 sem campo para segunda tentativa com apoio": typeof obs.amandaFindings !== "function",
  "C7 estrela por toque na tela da criança": /amanda-stars/.test(ui),
};
const bands: Record<string, unknown> = {};
for (let m = 0; m <= 239; m++) for (const n of (m === 0 ? ["early", "later"] : [""])) {
  const p = plan.amandaPlan(String(m), n);
  const key = `${p.band} (${m} meses${n ? ", " + n : ""})`;
  bands[key] = { band: p.band, minutes: p.minutes, steps: p.steps.map((s: any) => [s.id, s.title, s.prompt, s.setup, s.limit]) };
}
console.log(JSON.stringify({ root, scenarios, bands }));
