import { useMemo } from "react";
import { Bell, CheckCircle2, Copy, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { appointmentStatusLabel, type Appointment, type NotificationOutboxItem } from "@shared/operations";
import { confirmationQueue, nowLocalMinute, whatsappLink, type ConfirmationItem } from "@shared/receptionAgenda";

function whenLabel(value: string): string {
  const [date, time] = value.split("T");
  const [, month, day] = date.split("-");
  return `${day}/${month} às ${time}`;
}

const WINDOW_TITLE: Record<ConfirmationItem["window"], string> = {
  next24h: "Próximas 24 horas",
  next48h: "De 24 a 48 horas",
};

/**
 * Confirmações das próximas 48 h. A mensagem é a do lembrete que já existe na
 * caixa de saída (gerada no servidor, com trilha); aqui ela só ganha o atalho
 * para a recepção abrir no WhatsApp com um clique. Nada é enviado pelo
 * sistema: a recepção envia e depois marca como enviada.
 */
export function ReceptionConfirmations(props: {
  timezone: string;
  appointments: ReadonlyArray<Appointment>;
  notifications: ReadonlyArray<NotificationOutboxItem>;
  busy: boolean;
  agendaOf: string;
  mutate: (payload: Record<string, unknown>, success: string) => Promise<boolean>;
}) {
  const nowLocal = nowLocalMinute(props.timezone);
  const queue = useMemo(
    () => confirmationQueue(nowLocal, props.appointments, props.notifications),
    // Recalcula ao mudar os dados; o minuto corrente entra pela chave.
    [nowLocal, props.appointments, props.notifications],
  );
  const groups = (["next24h", "next48h"] as const).map((window) => ({
    window,
    items: queue.filter((item) => item.window === window),
  }));
  const pending = queue.filter((item) => !item.reminder || item.reminder.status === "pending_provider").length;

  return (
    <Card data-testid="reception-confirmations">
      <CardHeader>
        <CardTitle className="text-base">Confirmações das próximas 48 horas</CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          {queue.length === 0
            ? "Nenhuma consulta nas próximas 48 horas."
            : `${queue.length} consulta(s); ${pending} ainda sem mensagem enviada.`}{" "}
          O WhatsApp abre com a mensagem pronta; quem envia é a recepção, e depois marca como enviada. Nada sai sozinho.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {groups.map((group) => group.items.length > 0 && (
          <section key={group.window} className="space-y-2" aria-label={WINDOW_TITLE[group.window]}>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{WINDOW_TITLE[group.window]}</h3>
            {group.items.map(({ appointment: apt, reminder }) => {
              const link = reminder && reminder.status === "pending_provider"
                ? whatsappLink(reminder.recipient || apt.guardianPhone, reminder.message)
                : null;
              const sent = reminder && (reminder.status === "manual_sent" || reminder.status === "delivered");
              return (
                <div key={apt.id} data-testid="confirmation-item" className="rounded-2xl border p-3">
                  <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong>{apt.patientName || "Paciente não informado"}</strong>
                        <Badge variant="outline">{appointmentStatusLabel[apt.status]}</Badge>
                        {sent && <Badge variant="secondary" className="gap-1"><CheckCircle2 className="h-3 w-3" />mensagem enviada</Badge>}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{whenLabel(apt.startsAtLocal)} · {apt.serviceName || "Serviço"}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{apt.guardianName || "Responsável não informado"}{apt.guardianPhone ? ` · ${apt.guardianPhone}` : " · sem telefone"}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {apt.status === "requested" && (
                        <Button size="sm" disabled={props.busy} onClick={() => props.mutate({ action: "appointment_status", id: apt.id, status: "confirmed" }, `Consulta confirmada${props.agendaOf}.`)}>
                          Marcar confirmada
                        </Button>
                      )}
                      {!reminder && (
                        <Button size="sm" variant="outline" disabled={props.busy} className="gap-1.5" onClick={() => props.mutate({ action: "appointment_reminder", id: apt.id }, "Mensagem preparada. Abra no WhatsApp e envie.")}>
                          <Bell className="h-3.5 w-3.5" />Preparar mensagem
                        </Button>
                      )}
                      {reminder?.status === "pending_provider" && (
                        <>
                          {link ? (
                            <Button size="sm" className="gap-1.5" asChild>
                              <a href={link} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" data-testid="confirmation-whatsapp">
                                <MessageCircle className="h-3.5 w-3.5" />Abrir no WhatsApp
                              </a>
                            </Button>
                          ) : (
                            <span className="self-center text-xs text-muted-foreground">Sem WhatsApp válido: copie a mensagem.</span>
                          )}
                          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void navigator.clipboard?.writeText(reminder.message)}>
                            <Copy className="h-3.5 w-3.5" />Copiar
                          </Button>
                          <Button size="sm" variant="outline" disabled={props.busy} onClick={() => props.mutate({ action: "notification_status", id: reminder.id, status: "manual_sent" }, "Mensagem marcada como enviada.")}>
                            Marcar enviada
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </CardContent>
    </Card>
  );
}
