import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, MessageCircle, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { readAgendaJson, agendaFailureReason } from "@/lib/agendaResponses";
import { daysBetween, whatsappNumber, type ReturnDueItem } from "@shared/receptionAgenda";

const SAFE_ID = /^[A-Za-z0-9_-]{1,100}$/;
/** Filtros de tempo desde a última consulta; nenhum presume o intervalo de retorno. */
const FILTERS = [0, 30, 60, 90, 180] as const;

interface ReturnsDueResponse {
  nowLocal: string;
  items: ReturnDueItem[];
  truncated: boolean;
}

function returnsUrl(providerId: string | null): string {
  const params = new URLSearchParams({ resource: "returns_due" });
  if (providerId && SAFE_ID.test(providerId)) params.set("provider", providerId);
  return `/api/operations?${params.toString()}`;
}

function checkReturns(value: unknown): ReturnsDueResponse {
  const body = value as Partial<ReturnsDueResponse> | null;
  if (!body || typeof body.nowLocal !== "string" || !Array.isArray(body.items) || typeof body.truncated !== "boolean") {
    throw new Error("Resposta dos retornos em formato inesperado.");
  }
  return body as ReturnsDueResponse;
}

function brDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

/**
 * Crianças atendidas sem próxima consulta marcada nesta agenda. A lista não
 * decide quem precisa de retorno: mostra há quanto tempo foi a última
 * consulta, e a recepção marca (pela agenda) quem a clínica indicar.
 */
export function ReceptionReturnsDue(props: {
  providerId: string | null;
  onSchedule: (prefill: { patientId: string | null; patientName: string; guardianName: string; phone: string }) => void;
}) {
  const url = returnsUrl(props.providerId);
  const [minDays, setMinDays] = useState<(typeof FILTERS)[number]>(0);
  const query = useQuery<ReturnsDueResponse>({
    queryKey: [url],
    queryFn: ({ signal }) => readAgendaJson(url, checkReturns, signal),
    networkMode: "always",
    retry: false,
  });
  const today = query.data?.nowLocal.slice(0, 10) ?? "";
  const items = useMemo(
    () => (query.data?.items ?? [])
      .map((item) => ({ ...item, days: today ? daysBetween(item.lastVisitAt, today) : 0 }))
      .filter((item) => item.days >= minDays),
    [query.data, today, minDays],
  );

  return (
    <Card data-testid="reception-returns">
      <CardHeader>
        <CardTitle className="text-base">Atendidos sem próxima consulta</CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          Crianças com consulta concluída nos últimos 400 dias e sem nenhuma consulta futura nesta agenda. O tempo de retorno de cada uma é decisão da clínica; a lista só mostra há quanto tempo foi a última consulta.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Tempo desde a última consulta">
          {FILTERS.map((value) => (
            <Button key={value} size="sm" variant={minDays === value ? "default" : "outline"} onClick={() => setMinDays(value)}>
              {value === 0 ? "Todos" : `Há mais de ${value} dias`}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {query.isLoading && <p className="text-xs text-muted-foreground" role="status">Carregando…</p>}
        {query.isError && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <span>Não foi possível ler a lista: {agendaFailureReason(query.error)}. Nenhum dado foi simulado.</span>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void query.refetch()}><RefreshCw className="h-3.5 w-3.5" />Tentar novamente</Button>
          </div>
        )}
        {query.data?.truncated && <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-muted-foreground">Agenda com muitas consultas no período; a lista considera as 3.000 mais recentes.</p>}
        {query.data && items.length === 0 && <p className="text-sm text-muted-foreground">Ninguém nesta lista com o filtro escolhido.</p>}
        {items.map((item) => {
          const number = whatsappNumber(item.guardianPhone);
          return (
            <div key={item.key} data-testid="return-due-item" className="flex flex-col gap-2 rounded-2xl border p-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{item.patientName || "Paciente não informado"}</strong>
                  <Badge variant="outline">há {item.days} dia(s)</Badge>
                  {item.patientId && <Badge variant="secondary">prontuário vinculado</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Última consulta em {brDate(item.lastVisitAt)}{item.lastServiceName ? ` · ${item.lastServiceName}` : ""} · {item.visits} consulta(s) no período
                </p>
                <p className="text-xs text-muted-foreground">{item.guardianName || "Responsável não informado"}{item.guardianPhone ? ` · ${item.guardianPhone}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => props.onSchedule({
                    patientId: item.patientId,
                    patientName: item.patientName ?? "",
                    guardianName: item.guardianName ?? "",
                    phone: item.guardianPhone ?? "",
                  })}
                >
                  <CalendarPlus className="h-3.5 w-3.5" />Marcar
                </Button>
                {number && (
                  <Button size="sm" variant="outline" className="gap-1.5" asChild>
                    <a href={`https://wa.me/${number}`} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                      <MessageCircle className="h-3.5 w-3.5" />Abrir conversa
                    </a>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
