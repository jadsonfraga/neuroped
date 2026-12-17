/**
 * Gráfico da criança (evolução) — agregação pura do histórico JÁ registrado.
 *
 * Regras duras:
 *  - só entra o que o prontuário registrou de forma estruturada; série que o
 *    modelo de dados não tem NÃO é inventada (ex.: antropometria hoje vive em
 *    texto livre do exame físico — quando houver fonte estruturada, basta
 *    alimentar `anthropometry` e as séries/comentários aparecem);
 *  - os comentários são resumos automáticos dos números plotados: deltas,
 *    intervalos, contagens. SEM diagnóstico, classificação, idade de
 *    desenvolvimento, conclusão ou recomendação — interpretar é do médico,
 *    na consulta. Os testes garantem que cada comentário passa no filtro de
 *    interpretação proibida do Portal da Família (shared/family-portal);
 *  - presença de escala/questionário é CONTAGEM de envios registrados, nunca
 *    escore: o conteúdo pontuado não é lido aqui.
 */

export const EVOLUTION_FAMILY_NOTE =
  "Os comentários abaixo do gráfico são resumos automáticos dos dados registrados no sistema (datas, medidas e contagens). " +
  "Eles não são uma interpretação clínica: a interpretação dos dados é feita pelo médico na consulta.";

export interface EvolutionPoint {
  date: string;
  value: number;
}

export interface EvolutionSeries {
  id: string;
  label: string;
  unit?: string;
  points: EvolutionPoint[];
}

export interface EvolutionScaleSubmission {
  date: string;
  label: string;
}

export interface EvolutionDiaryEntry {
  entryDate: string;
  medicationTaken: boolean | null;
}

export interface EvolutionAnthropometryPoint {
  date: string;
  weightKg?: number | null;
  heightCm?: number | null;
  hcCm?: number | null;
}

export interface EvolutionInput {
  consultations: ReadonlyArray<string>;
  attendance: { completed: number; noShow: number; cancelled: number };
  scaleSubmissions: ReadonlyArray<EvolutionScaleSubmission>;
  diaryEntries: ReadonlyArray<EvolutionDiaryEntry>;
  anthropometry?: ReadonlyArray<EvolutionAnthropometryPoint>;
}

export interface EvolutionChart {
  series: EvolutionSeries[];
  comments: string[];
  period: { first: string; last: string } | null;
}

function dayOf(value: string): string {
  return typeof value === "string" ? value.slice(0, 10) : "";
}

function validDay(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  );
}

function fmtDay(day: string): string {
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}

function fmtNum(value: number, digits = 1): string {
  return value.toFixed(digits).replace(".", ",");
}

function fmtDelta(value: number, unit: string): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${fmtNum(Math.abs(value))} ${unit}`;
}

function cumulative(days: string[]): EvolutionPoint[] {
  return days.map((date, index) => ({ date, value: index + 1 }));
}

export function buildEvolutionChart(input: EvolutionInput): EvolutionChart {
  const series: EvolutionSeries[] = [];
  const comments: string[] = [];

  const consultations = [
    ...new Set(input.consultations.map(dayOf).filter(validDay)),
  ].sort();
  if (consultations.length > 0) {
    series.push({
      id: "consultas",
      label: "Consultas registradas (acumulado)",
      points: cumulative(consultations),
    });
    comments.push(
      `${consultations.length} consulta${consultations.length > 1 ? "s" : ""} registrada${consultations.length > 1 ? "s" : ""} entre ${fmtDay(consultations[0])} e ${fmtDay(consultations[consultations.length - 1])}.`,
    );
    if (consultations.length > 1) {
      const gaps: number[] = [];
      for (let i = 1; i < consultations.length; i += 1) {
        gaps.push(
          (Date.parse(`${consultations[i]}T00:00:00Z`) -
            Date.parse(`${consultations[i - 1]}T00:00:00Z`)) /
            86_400_000,
        );
      }
      const avgMonths = gaps.reduce((a, b) => a + b, 0) / gaps.length / 30.4375;
      comments.push(
        `Intervalo médio entre consultas: ${fmtNum(avgMonths)} meses.`,
      );
    }
  }

  const { completed, noShow, cancelled } = input.attendance;
  if (completed + noShow + cancelled > 0) {
    comments.push(
      `Comparecimento registrado: ${completed} consulta${completed === 1 ? "" : "s"} concluída${completed === 1 ? "" : "s"}, ${noShow} falta${noShow === 1 ? "" : "s"} e ${cancelled} cancelamento${cancelled === 1 ? "" : "s"}.`,
    );
  }

  const scales = [...input.scaleSubmissions]
    .filter((s) => validDay(dayOf(s.date)))
    .sort((a, b) => dayOf(a.date).localeCompare(dayOf(b.date)));
  if (scales.length > 0) {
    series.push({
      id: "questionarios",
      label: "Questionários respondidos (acumulado)",
      points: cumulative(scales.map((s) => dayOf(s.date))),
    });
    comments.push(
      `${scales.length} questionário${scales.length > 1 ? "s" : ""} respondido${scales.length > 1 ? "s" : ""} entre ${fmtDay(dayOf(scales[0].date))} e ${fmtDay(dayOf(scales[scales.length - 1].date))}.`,
    );
  }

  const diary = [...input.diaryEntries]
    .filter((e) => validDay(e.entryDate))
    .sort((a, b) => a.entryDate.localeCompare(b.entryDate));
  if (diary.length > 0) {
    const byMonth = new Map<string, number>();
    for (const entry of diary) {
      const month = `${entry.entryDate.slice(0, 7)}-01`;
      byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
    }
    series.push({
      id: "diario",
      label: "Registros do diário da família (por mês)",
      points: [...byMonth.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, value]) => ({ date, value })),
    });
    comments.push(
      `Diário da família: ${diary.length} registro${diary.length > 1 ? "s" : ""} entre ${fmtDay(diary[0].entryDate)} e ${fmtDay(diary[diary.length - 1].entryDate)}.`,
    );
    const withMedication = diary.filter((e) => e.medicationTaken !== null);
    if (withMedication.length > 0) {
      const taken = withMedication.filter(
        (e) => e.medicationTaken === true,
      ).length;
      comments.push(
        `Diário: medicamento marcado como tomado em ${taken} de ${withMedication.length} registros com medicação anotada.`,
      );
    }
  }

  const anthro = [...(input.anthropometry ?? [])]
    .filter((p) => validDay(dayOf(p.date)))
    .sort((a, b) => dayOf(a.date).localeCompare(dayOf(b.date)));
  const anthroSeries: Array<{
    id: string;
    label: string;
    unit: string;
    pick: (p: EvolutionAnthropometryPoint) => number | null | undefined;
  }> = [
    { id: "peso", label: "Peso", unit: "kg", pick: (p) => p.weightKg },
    { id: "altura", label: "Altura", unit: "cm", pick: (p) => p.heightCm },
    {
      id: "perimetro-cefalico",
      label: "Perímetro cefálico",
      unit: "cm",
      pick: (p) => p.hcCm,
    },
  ];
  for (const def of anthroSeries) {
    const points = anthro
      .map((p) => ({ date: dayOf(p.date), value: def.pick(p) }))
      .filter(
        (p): p is EvolutionPoint =>
          typeof p.value === "number" && Number.isFinite(p.value),
      );
    if (points.length === 0) continue;
    series.push({ id: def.id, label: def.label, unit: def.unit, points });
    if (points.length > 1) {
      const first = points[0];
      const last = points[points.length - 1];
      comments.push(
        `${def.label}: ${fmtDelta(last.value - first.value, def.unit)} entre a 1ª e a última medição (${fmtDay(first.date)} → ${fmtDay(last.date)}).`,
      );
    }
  }

  if (series.length === 0) {
    return {
      series,
      comments: [
        "Ainda não há registros suficientes para montar o gráfico de evolução.",
      ],
      period: null,
    };
  }
  const allDays = series.flatMap((s) => s.points.map((p) => p.date)).sort();
  return {
    series,
    comments,
    period: { first: allDays[0], last: allDays[allDays.length - 1] },
  };
}
