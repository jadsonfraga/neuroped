import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { readAgendaJson, agendaFailureReason } from "@/lib/agendaResponses";

const SAFE_ID = /^[A-Za-z0-9_-]{1,100}$/;

interface MonthlyReport {
  month: string;
  total: number;
  byStatus: Record<string, number>;
  attendanceRate: number | null;
  remindersSent: number;
  remindersRate: number | null;
  byService: Array<{ serviceName: string; total: number; completed: number; noShow: number; cancelled: number }>;
}

function reportUrl(month: string, providerId: string | null): string {
  const params = new URLSearchParams({ resource: "monthly_report", month });
  if (providerId && SAFE_ID.test(providerId)) params.set("provider", providerId);
  return `/api/operations?${params.toString()}`;
}

function checkReport(value: unknown, month: string): MonthlyReport {
  const body = value as Partial<MonthlyReport> | null;
  if (!body || body.month !== month || typeof body.total !== "number" || !body.byStatus || !Array.isArray(body.byService)) {
    throw new Error("Resposta do relatório em formato inesperado.");
  }
  return body as MonthlyReport;
}

function percent(value: number | null): string {
  return value === null ? "sem dado" : `${Math.round(value * 100)}%`;
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-bold">{value}</p>
      {detail && <p className="text-[11px] text-muted-foreground">{detail}</p>}
    </div>
  );
}

/** Relatório do mês sem valores: consultas, faltas, cancelamentos, comparecimento e lembretes. */
export function ReceptionMonthlyReport(props: { providerId: string | null; currentMonth: string }) {
  const [month, setMonth] = useState(props.currentMonth);
  const url = reportUrl(month, props.providerId);
  const query = useQuery<MonthlyReport>({
    queryKey: [url],
    queryFn: ({ signal }) => readAgendaJson(url, (value) => checkReport(value, month), signal),
    networkMode: "always",
    retry: false,
    enabled: /^\d{4}-\d{2}$/.test(month),
  });
  const data = query.data;
  const open = data ? (data.byStatus.requested ?? 0) + (data.byStatus.confirmed ?? 0) + (data.byStatus.checked_in ?? 0) + (data.byStatus.in_care ?? 0) : 0;

  return (
    <Card data-testid="reception-monthly-report">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Relatório do mês</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">Pela data da consulta e pela situação atual de cada uma. Sem valores financeiros.</p>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Mês
            <Input type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="w-auto" />
          </label>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {query.isLoading && <p className="text-xs text-muted-foreground" role="status">Carregando…</p>}
        {query.isError && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <span>Não foi possível ler o relatório: {agendaFailureReason(query.error)}.</span>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void query.refetch()}><RefreshCw className="h-3.5 w-3.5" />Tentar novamente</Button>
          </div>
        )}
        {data && (
          <>
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <Stat label="Consultas no mês" value={String(data.total)} />
              <Stat label="Atendidas" value={String(data.byStatus.completed ?? 0)} />
              <Stat label="Faltas" value={String(data.byStatus.no_show ?? 0)} />
              <Stat label="Canceladas" value={String(data.byStatus.cancelled ?? 0)} />
              <Stat label="Comparecimento" value={percent(data.attendanceRate)} detail="atendidas ÷ (atendidas + faltas)" />
              <Stat label="Lembretes enviados" value={percent(data.remindersRate)} detail={`${data.remindersSent} consulta(s) não cancelada(s) com lembrete marcado como enviado`} />
            </div>
            {open > 0 && <p className="text-xs text-muted-foreground">{open} consulta(s) do mês ainda em aberto (solicitada, confirmada ou em atendimento).</p>}
            {data.byService.length > 0 && (
              <div className="overflow-x-auto" tabIndex={0} aria-label="Consultas por tipo">
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b text-muted-foreground"><th className="py-1 pr-3">Tipo</th><th className="pr-3">Total</th><th className="pr-3">Atendidas</th><th className="pr-3">Faltas</th><th>Canceladas</th></tr></thead>
                  <tbody>
                    {data.byService.map((row) => (
                      <tr key={row.serviceName} className="border-b last:border-0"><td className="py-1 pr-3">{row.serviceName}</td><td className="pr-3">{row.total}</td><td className="pr-3">{row.completed}</td><td className="pr-3">{row.noShow}</td><td>{row.cancelled}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
