import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { History, IdCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readAgendaJson, agendaFailureReason } from "@/lib/agendaResponses";
import { historyActionLabel, type AppointmentHistoryEntry, type AppointmentRegistration } from "@shared/receptionAgenda";

const SAFE_ID = /^[A-Za-z0-9_-]{1,100}$/;

function brDate(value: string | null): string {
  if (!value) return "";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function brDateTime(value: string): string {
  // Trilha em UTC (ISO) ou horário local "AAAA-MM-DD HH:MM:SS": mostra como veio, legível.
  const date = new Date(value.includes("T") || value.endsWith("Z") ? value : `${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("pt-BR", { timeZone: "America/Recife", dateStyle: "short", timeStyle: "short" });
}

/** Resumo do cadastro em uma linha; vazio quando nada foi informado. */
export function registrationSummary(registration: AppointmentRegistration | undefined): string {
  if (!registration) return "";
  return [
    registration.birthDate ? `Nasc. ${brDate(registration.birthDate)}` : "",
    registration.payerKind === "convenio" ? `Convênio ${registration.payerName ?? ""}`.trim() : registration.payerKind === "particular" ? "Particular" : "",
    registration.city ?? "",
  ].filter(Boolean).join(" · ");
}

function historyUrl(appointmentId: string, providerId: string | null): string {
  const params = new URLSearchParams({ resource: "appointment_history", id: appointmentId });
  if (providerId && SAFE_ID.test(providerId)) params.set("provider", providerId);
  return `/api/operations?${params.toString()}`;
}

function checkHistory(value: unknown, appointmentId: string): AppointmentHistoryEntry[] {
  const body = value as { appointmentId?: unknown; entries?: unknown } | null;
  if (!body || body.appointmentId !== appointmentId || !Array.isArray(body.entries)) {
    throw new Error("Resposta do histórico em formato inesperado.");
  }
  return body.entries as AppointmentHistoryEntry[];
}

function AppointmentHistory({ appointmentId, providerId }: { appointmentId: string; providerId: string | null }) {
  const url = historyUrl(appointmentId, providerId);
  const query = useQuery<AppointmentHistoryEntry[]>({
    queryKey: [url],
    queryFn: ({ signal }) => readAgendaJson(url, (value) => checkHistory(value, appointmentId), signal),
    networkMode: "always",
    retry: false,
  });
  if (query.isLoading) return <p className="text-xs text-muted-foreground" role="status">Carregando histórico…</p>;
  if (query.isError) return <p className="text-xs text-destructive">Não foi possível ler o histórico: {agendaFailureReason(query.error)}.</p>;
  const entries = query.data ?? [];
  if (entries.length === 0) return <p className="text-xs text-muted-foreground">Sem alterações registradas na trilha.</p>;
  return (
    <ol className="space-y-1 text-xs" data-testid="appointment-history">
      {entries.map((entry, index) => (
        <li key={`${entry.createdAt}-${index}`} className="flex flex-wrap gap-x-2">
          <span className="font-mono text-muted-foreground">{brDateTime(entry.createdAt)}</span>
          <span className="font-semibold">{entry.actorName}</span>
          <span>{historyActionLabel(entry)}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Cadastro da marcação (nascimento, particular/convênio, cidade) e histórico
 * de quem mudou a consulta. Só aparece com a agenda da recepção ligada.
 */
export function AppointmentExtras(props: {
  appointmentId: string;
  providerId: string | null;
  registration: AppointmentRegistration | undefined;
  busy: boolean;
  mutate: (payload: Record<string, unknown>, success: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState<"none" | "registration" | "history">("none");
  const [form, setForm] = useState({ birthDate: "", payerKind: "", payerName: "", city: "" });
  const summary = registrationSummary(props.registration);

  function openRegistration() {
    setForm({
      birthDate: props.registration?.birthDate ?? "",
      payerKind: props.registration?.payerKind ?? "",
      payerName: props.registration?.payerName ?? "",
      city: props.registration?.city ?? "",
    });
    setOpen((current) => (current === "registration" ? "none" : "registration"));
  }

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {summary ? <span className="text-xs text-muted-foreground" data-testid="registration-summary">{summary}</span> : <span className="text-xs text-muted-foreground">Cadastro da marcação não preenchido.</span>}
        <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" onClick={openRegistration}><IdCard className="h-3.5 w-3.5" />Cadastro</Button>
        <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" onClick={() => setOpen((current) => (current === "history" ? "none" : "history"))}><History className="h-3.5 w-3.5" />Histórico</Button>
      </div>
      {open === "registration" && (
        <fieldset disabled={props.busy} className="grid gap-2 rounded-xl border bg-muted/30 p-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="registration-form">
          <label className="space-y-1 text-xs">
            <span className="font-medium">Data de nascimento</span>
            <Input type="date" value={form.birthDate} onChange={(event) => setForm((current) => ({ ...current, birthDate: event.target.value }))} />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium">Pagamento</span>
            <select className="min-h-10 w-full rounded-xl border bg-background px-3 text-sm" value={form.payerKind} onChange={(event) => setForm((current) => ({ ...current, payerKind: event.target.value }))}>
              <option value="">Não informado</option>
              <option value="particular">Particular</option>
              <option value="convenio">Convênio</option>
            </select>
          </label>
          {form.payerKind === "convenio" && (
            <label className="space-y-1 text-xs">
              <span className="font-medium">Nome do convênio</span>
              <Input maxLength={80} value={form.payerName} onChange={(event) => setForm((current) => ({ ...current, payerName: event.target.value }))} />
            </label>
          )}
          <label className="space-y-1 text-xs">
            <span className="font-medium">Cidade</span>
            <Input maxLength={80} value={form.city} onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))} />
          </label>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <Button
              size="sm"
              onClick={async () => {
                const saved = await props.mutate(
                  { action: "appointment_registration", id: props.appointmentId, ...form, payerName: form.payerKind === "convenio" ? form.payerName : "" },
                  "Cadastro da marcação salvo.",
                );
                if (saved) setOpen("none");
              }}
            >
              Salvar cadastro
            </Button>
            <Button size="sm" variant="outline" onClick={() => setOpen("none")}>Fechar</Button>
          </div>
        </fieldset>
      )}
      {open === "history" && (
        <div className="rounded-xl border bg-muted/30 p-3">
          <AppointmentHistory appointmentId={props.appointmentId} providerId={props.providerId} />
        </div>
      )}
    </div>
  );
}
