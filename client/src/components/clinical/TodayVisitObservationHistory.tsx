import { Link } from "wouter";
import { AGENDA_TIMEZONE } from "@/lib/agendaCore";

export type ApprovedVisitObservation = { id: string; appointmentId: string; occurredAt: string; text: string };

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: AGENDA_TIMEZONE,
});

export function TodayVisitObservationHistory({ observations, patientId }: {
  observations: ApprovedVisitObservation[]; patientId: string;
}) {
  if (!observations.length) return null;
  return <section data-testid="consulta-hoje-historico" className="mb-4 space-y-2 rounded-xl border bg-card p-4">
    <h2 className="font-semibold">Histórico de observações das consultas</h2>
    <p className="text-sm text-muted-foreground">Registros descritivos do Exame via Assistente aprovados no prontuário.</p>
    {observations.map(({ id, appointmentId, occurredAt, text }) => {
      const date = new Date(occurredAt);
      return <details key={id} className="rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium">
          {Number.isFinite(date.getTime())
            ? <>Gravada em <time dateTime={occurredAt}>{dateFormat.format(date)}</time></>
            : "Data de gravação indisponível"}
        </summary>
        <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words font-sans text-sm">{text}</pre>
        <Link className="mt-2 inline-block text-sm underline"
          href={`/prontuario?patientId=${encodeURIComponent(patientId)}&appointmentId=${encodeURIComponent(appointmentId)}`}>
          Abrir atendimento de origem
        </Link>
      </details>;
    })}
  </section>;
}
