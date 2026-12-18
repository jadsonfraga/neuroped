import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  EVOLUTION_FAMILY_NOTE,
  type EvolutionChart,
} from "@shared/family-evolution";

/**
 * Gráfico da criança: séries do histórico registrado + comentários automáticos
 * (só dados e tendências). A interpretação é do médico na consulta — o aviso
 * abaixo do gráfico é parte fixa do componente, nas duas telas (equipe e
 * família), para nunca aparecer sem ele.
 */
export function FamilyEvolutionChart({
  chart,
  showNote = true,
}: {
  chart: EvolutionChart;
  showNote?: boolean;
}) {
  const bySeries = useMemo(
    () =>
      chart.series.map((series) => ({
        ...series,
        points: series.points.map((p) => ({
          ...p,
          label: p.date.split("-").reverse().join("/"),
        })),
      })),
    [chart],
  );
  if (chart.series.length === 0) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          {chart.comments[0] ?? "Ainda não há registros para o gráfico."}
        </p>
        {showNote && (
          <p className="text-xs text-muted-foreground">
            {EVOLUTION_FAMILY_NOTE}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {bySeries.map((series) => (
        <div key={series.id} className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {series.label}
            {series.unit ? ` (${series.unit})` : ""}
          </p>
          <div className="h-[140px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={series.points}
                margin={{ top: 6, right: 12, bottom: 0, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  width={36}
                  allowDecimals={
                    series.id === "consultas" ||
                    series.id === "questionarios" ||
                    series.id === "diario"
                      ? false
                      : true
                  }
                />
                <Tooltip
                  formatter={(value: number) => [
                    series.unit
                      ? `${String(value).replace(".", ",")} ${series.unit}`
                      : value,
                    series.label,
                  ]}
                  labelFormatter={(label: string) => `Data: ${label}`}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      ))}
      <div className="space-y-1 rounded-md bg-muted/50 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Resumo dos dados registrados
        </p>
        <ul className="list-inside list-disc space-y-0.5 text-sm">
          {chart.comments.map((comment) => (
            <li key={comment}>{comment}</li>
          ))}
        </ul>
        {showNote && (
          <p className="pt-1 text-xs text-muted-foreground">
            {EVOLUTION_FAMILY_NOTE}
          </p>
        )}
      </div>
    </div>
  );
}
