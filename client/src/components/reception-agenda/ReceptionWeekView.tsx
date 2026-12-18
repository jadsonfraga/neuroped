import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { readAgendaJson, agendaFailureReason } from "@/lib/agendaResponses";
import { addDaysToLocalDate, appointmentStatusLabel } from "@shared/operations";
import { buildWeek, checkReceptionWeek, receptionWeekUrl, weekStartOf, type ReceptionWeek } from "@shared/receptionAgenda";

const WEEKDAY_LABEL = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function shortDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}

/**
 * Visão da semana (segunda a domingo) da agenda da recepção. Só leitura:
 * marcar, remarcar e mudar a situação continuam na aba Agenda. Clicar no dia
 * abre a grade daquele dia.
 */
export function ReceptionWeekView(props: {
  today: string;
  providerId: string | null;
  onOpenDay: (date: string) => void;
}) {
  const [weekStart, setWeekStart] = useState(() => weekStartOf(props.today));
  const [showClosed, setShowClosed] = useState(false);
  const url = receptionWeekUrl(weekStart, props.providerId);
  const query = useQuery<ReceptionWeek>({
    queryKey: [url],
    queryFn: ({ signal }) => readAgendaJson(url, (value) => checkReceptionWeek(value, weekStart), signal),
    networkMode: "always",
    retry: false,
  });
  const week = useMemo(
    () => buildWeek(weekStart, query.data?.appointments ?? [], query.data?.blocks ?? [], showClosed),
    [weekStart, query.data, showClosed],
  );
  const weekEnd = addDaysToLocalDate(weekStart, 6);
  const total = week.reduce((sum, day) => sum + day.appointments.length, 0);

  return (
    <Card data-testid="reception-week">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Semana de {shortDate(weekStart)} a {shortDate(weekEnd)}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">{total} consulta(s) nesta semana. Clique no dia para abrir a grade e marcar.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" aria-label="Semana anterior" onClick={() => setWeekStart((current) => addDaysToLocalDate(current, -7))}><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="outline" onClick={() => setWeekStart(weekStartOf(props.today))}>Esta semana</Button>
            <Button size="sm" variant="outline" aria-label="Próxima semana" onClick={() => setWeekStart((current) => addDaysToLocalDate(current, 7))}><ChevronRight className="h-4 w-4" /></Button>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <input type="checkbox" checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} />
              Mostrar canceladas e faltas
            </label>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {query.isLoading && <p className="text-xs text-muted-foreground" role="status">Carregando a semana…</p>}
        {query.isError && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <span>Não foi possível ler a semana: {agendaFailureReason(query.error)}. Nenhum dado foi simulado.</span>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void query.refetch()}><RefreshCw className="h-3.5 w-3.5" />Tentar novamente</Button>
          </div>
        )}
        {query.data?.truncated && <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-muted-foreground">Semana com mais consultas do que a tela mostra; abra cada dia para ver todas.</p>}
        {query.data && <div className="grid gap-2 md:grid-cols-7">
          {week.map((day) => (
            <section
              key={day.date}
              data-testid="reception-week-day"
              aria-label={`${WEEKDAY_LABEL[day.weekday]} ${shortDate(day.date)}`}
              className={`flex min-h-32 flex-col gap-1.5 rounded-xl border p-2 ${day.date === props.today ? "border-primary/50 bg-primary/[0.04]" : ""}`}
            >
              <button
                type="button"
                className="flex items-baseline justify-between rounded-md text-left text-xs font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => props.onOpenDay(day.date)}
              >
                <span>{WEEKDAY_LABEL[day.weekday].slice(0, 3)} {shortDate(day.date)}</span>
                <span className="text-muted-foreground">{day.appointments.length}</span>
              </button>
              {day.blocks.map((block) => (
                <p key={block.id} className="rounded-md bg-muted px-1.5 py-1 text-[11px] text-muted-foreground">
                  Bloqueado {block.startsAtLocal.slice(0, 10) < day.date ? "00:00" : block.startsAtLocal.slice(11, 16)}–{block.endsAtLocal.slice(0, 10) > day.date ? "24:00" : block.endsAtLocal.slice(11, 16)}{block.reason ? ` · ${block.reason}` : ""}
                </p>
              ))}
              {day.appointments.length === 0 && day.blocks.length === 0 && <p className="text-[11px] text-muted-foreground">Sem consultas</p>}
              {day.appointments.map((apt) => (
                <div key={apt.id} className="rounded-md border px-1.5 py-1 text-[11px]">
                  <p className="font-mono font-semibold">{apt.startsAtLocal.slice(11, 16)}</p>
                  <p className="truncate">{apt.patientName || "Paciente não informado"}</p>
                  <p className="truncate text-muted-foreground">{apt.serviceName || "Serviço"}</p>
                  <Badge variant="outline" className="mt-0.5 px-1 py-0 text-[10px]">{appointmentStatusLabel[apt.status]}</Badge>
                </div>
              ))}
            </section>
          ))}
        </div>}
      </CardContent>
    </Card>
  );
}
