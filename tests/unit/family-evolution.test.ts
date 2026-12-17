// Gráfico da criança: agregação pura do histórico registrado. Dados fictícios.
// Regra dura: comentários descrevem dados e tendências — sem diagnóstico,
// classificação, idade de desenvolvimento ou conclusão clínica.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findForbiddenInterpretation } from "../../shared/family-portal";
import {
  EVOLUTION_FAMILY_NOTE,
  buildEvolutionChart,
  type EvolutionInput,
} from "../../shared/family-evolution";

const base: EvolutionInput = {
  consultations: ["2025-02-10", "2025-08-12", "2026-02-09"],
  attendance: { completed: 3, noShow: 1, cancelled: 0 },
  scaleSubmissions: [
    { date: "2025-02-08", label: "Questionário A (fictício)" },
    { date: "2026-02-01", label: "Questionário B (fictício)" },
  ],
  diaryEntries: [
    { entryDate: "2026-01-05", medicationTaken: true },
    { entryDate: "2026-01-06", medicationTaken: true },
    { entryDate: "2026-01-07", medicationTaken: false },
    { entryDate: "2026-02-02", medicationTaken: null },
  ],
  anthropometry: [
    { date: "2025-02-10", weightKg: 12.0, heightCm: 86.0, hcCm: 47.0 },
    { date: "2026-02-09", weightKg: 14.3, heightCm: 95.5, hcCm: 48.2 },
  ],
};

describe("buildEvolutionChart", () => {
  it("ordena as consultas por data e monta a série acumulada", () => {
    const chart = buildEvolutionChart({
      ...base,
      consultations: ["2026-02-09", "2025-02-10", "2025-08-12"],
    });
    const series = chart.series.find((s) => s.id === "consultas");
    assert.deepEqual(series?.points, [
      { date: "2025-02-10", value: 1 },
      { date: "2025-08-12", value: 2 },
      { date: "2026-02-09", value: 3 },
    ]);
  });
  it("séries de antropometria usam só o que foi medido", () => {
    const chart = buildEvolutionChart(base);
    assert.deepEqual(chart.series.find((s) => s.id === "peso")?.points, [
      { date: "2025-02-10", value: 12.0 },
      { date: "2026-02-09", value: 14.3 },
    ]);
    assert.equal(
      chart.series.find((s) => s.id === "perimetro-cefalico")?.points.length,
      2,
    );
    const semPc = buildEvolutionChart({
      ...base,
      anthropometry: [{ date: "2025-02-10", weightKg: 12 }],
    });
    assert.equal(
      semPc.series.find((s) => s.id === "perimetro-cefalico"),
      undefined,
    );
    assert.equal(
      semPc.series.find((s) => s.id === "altura"),
      undefined,
    );
  });
  it("diário vira série mensal de registros", () => {
    const chart = buildEvolutionChart(base);
    assert.deepEqual(chart.series.find((s) => s.id === "diario")?.points, [
      { date: "2026-01-01", value: 3 },
      { date: "2026-02-01", value: 1 },
    ]);
  });
  it("comentário de delta bate com os números (peso +2,3 kg)", () => {
    const chart = buildEvolutionChart(base);
    assert.ok(
      chart.comments.some(
        (c) =>
          c ===
          "Peso: +2,3 kg entre a 1ª e a última medição (10/02/2025 → 09/02/2026).",
      ),
      chart.comments.join(" | "),
    );
    assert.ok(chart.comments.some((c) => c.startsWith("Altura: +9,5 cm")));
    assert.ok(
      chart.comments.some((c) => c.startsWith("Perímetro cefálico: +1,2 cm")),
    );
  });
  it("comentários de consultas, intervalo, comparecimento, questionários e diário", () => {
    const chart = buildEvolutionChart(base);
    assert.ok(
      chart.comments.some((c) => c.includes("3 consultas registradas")),
      chart.comments.join(" | "),
    );
    assert.ok(
      chart.comments.some((c) =>
        c.includes("Intervalo médio entre consultas: 6,0 meses"),
      ),
      chart.comments.join(" | "),
    );
    assert.ok(
      chart.comments.some((c) => c.includes("1 falta")),
      chart.comments.join(" | "),
    );
    assert.ok(
      chart.comments.some((c) => c.includes("2 questionários respondidos")),
      chart.comments.join(" | "),
    );
    assert.ok(
      chart.comments.some((c) => c.includes("tomado em 2 de 3 registros")),
      chart.comments.join(" | "),
    );
  });
  it("NENHUM comentário passa no filtro de interpretação clínica proibida", () => {
    const chart = buildEvolutionChart(base);
    for (const comment of chart.comments) {
      assert.equal(findForbiddenInterpretation(comment), null, comment);
    }
    assert.match(EVOLUTION_FAMILY_NOTE, /interpretação.*médico/i);
  });
  it("histórico vazio: sem séries, comentário honesto", () => {
    const chart = buildEvolutionChart({
      consultations: [],
      attendance: { completed: 0, noShow: 0, cancelled: 0 },
      scaleSubmissions: [],
      diaryEntries: [],
    });
    assert.deepEqual(chart.series, []);
    assert.deepEqual(chart.comments, [
      "Ainda não há registros suficientes para montar o gráfico de evolução.",
    ]);
  });
  it("uma única consulta não gera intervalo nem delta", () => {
    const chart = buildEvolutionChart({
      ...base,
      consultations: ["2026-02-09"],
      anthropometry: [{ date: "2026-02-09", weightKg: 14.3 }],
    });
    assert.equal(
      chart.comments.some((c) => c.includes("Intervalo médio")),
      false,
    );
    assert.equal(
      chart.comments.some((c) => c.includes("Peso:")),
      false,
    );
  });
});
