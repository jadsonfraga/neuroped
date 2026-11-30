import { writeFile } from "node:fs/promises";
import { newLabSession, labTasks } from "../../shared/cognitive-lab";
import {
  functionalBands,
  bandLimits,
  functionalCatalog,
  functionalTrial,
} from "../../client/src/features/cognitive-lab/functionalCatalog";
const lines = [
  "# Matriz implementada — Cognitive Lab 0.1.0",
  "",
  "Gerada do catálogo executável. As faixas são as já existentes no exame por idade. Não são normas, idades mentais ou recomendações validadas. A escolha funcional pode diferir da idade cronológica; abaixo de 24 meses a aplicação é física mediada em qualquer faixa. Faixas vizinhas ainda compartilham famílias de tarefas. Esta tabela torna essa limitação explícita.",
  "",
  "Cada linha mostra uma proposta de nível 1 e a mudança no nível 4, não uma bateria normativa. O nível funcional é configurável. Toque/teclado são mensuração direta; apontamento/CAA são registro pelo adulto sem atribuir latência à criança. Para relato domiciliar, todas as propostas são físicas e a fonte é familiar.",
  "",
  "| Faixa e meses | Habilidade / objetivo | Pré-requisitos | Modalidade padrão | Nível 1: proposta executável | Nível 4: mudança |",
  "|---|---|---|---|---|---|",
];
const clean = (s: string) => s.replaceAll("|", "/").replaceAll("\n", " ");
for (let band = 0; band < functionalBands.length; band++)
  for (const task of labTasks) {
    const [min, max] = bandLimits[band];
    const config = {
      ageMonths: min,
      functionalBand: band,
      mode: "clinic" as const,
      companion: "mediador sintético",
      conditions: "Matriz sintética",
      responseMode: min < 24 ? ("physical" as const) : ("touch" as const),
      lowStimulation: true,
      reference: true,
      seed: 42,
      initialLevel: 1,
      deadlineMs: 4000,
      advanceAfter: 3,
      reduceAfter: 2,
    };
    const s = newLabSession(
      "44444444-4444-4444-8444-444444444444",
      task,
      config,
      "2026-11-29T12:00:00.000Z",
    );
    const one = functionalTrial(s),
      four = functionalTrial({ ...s, level: 4 });
    const describe = (t: typeof one) =>
      `${t.instruction}${t.kind === "memory" ? ` Sequência de ${t.expected.length} posições.` : t.stimulus ? ` Estímulo: ${t.stimulus}.` : ""}`;
    lines.push(
      `| ${functionalBands[band].age} (${min}–${max}) | ${clean(functionalCatalog[task].title)}: ${clean(functionalCatalog[task].construct)} | ${clean(functionalCatalog[task].prerequisites)} | ${one.kind === "physical" ? "Física, mediada" : "Toque/teclado; apontamento/CAA com registro humano"} | ${clean(describe(one))} | ${clean(describe(four))} |`,
    );
  }
await writeFile(
  "docs/audits/cognitive-lab-2026-11-29/MATRIZ.md",
  lines.join("\n") + "\n",
);
