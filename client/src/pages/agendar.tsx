import { useState } from "react";
import { CalendarClock, CheckCircle2, Mail, MapPin, Phone, ShieldCheck, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { errorStatus, userFacingErrorMessage } from "@/lib/apiErrorMessage";
import { appointmentStatusLabel, type Appointment } from "@shared/operations";
import { PUBLIC_IDENTITY } from "@shared/public-identity";

function displayLocal(value: string): string {
  const [date, time] = value.split("T");
  if (!date || !time) return value;
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year} às ${time}`;
}

/**
 * Página pública informativa de agendamento.
 *
 * Decisão do Dr. Jadson: paciente não se autoagenda — o agendamento é
 * feito exclusivamente pela recepção. Esta página não exibe horários,
 * formulário de marcação nem preço; orienta o contato com a recepção.
 * Quem já tinha uma reserva pode apenas consultá-la ou cancelá-la aqui
 * (actions manage/cancel); remarcação é com a recepção.
 */
export default function AgendarPage() {
  const { toast } = useToast();
  const [managed, setManaged] = useState<Appointment | null>(null);
  const [manageToken, setManageToken] = useState(() => {
    try { return sessionStorage.getItem("neuroped:booking-token") || ""; } catch { return ""; }
  });
  const [busy, setBusy] = useState(false);

  async function manageBooking(token = manageToken) {
    if (!token.trim()) return;
    setBusy(true);
    try {
      const response = await apiRequest("POST", "/api/public-booking", { action: "manage", token: token.trim() });
      const data = await response.json() as { appointment: Appointment };
      setManaged(data.appointment);
      setManageToken(token.trim());
    } catch (err) {
      setManaged(null);
      // "Não encontrada" só quando o servidor disse 404; falha de rede ou 5xx não
      // pode fazer a família acreditar que perdeu a reserva.
      if (errorStatus(err) === 404) {
        toast({ title: "Reserva não encontrada.", description: "Confira o código da reserva e tente de novo.", variant: "destructive" });
      } else {
        toast({ title: "Não foi possível consultar a reserva agora.", description: userFacingErrorMessage(err, "Tente novamente em instantes."), variant: "destructive" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking() {
    if (!manageToken || !managed) return;
    setBusy(true);
    try {
      await apiRequest("POST", "/api/public-booking", { action: "cancel", token: manageToken });
      toast({ title: "Reserva cancelada." });
      await manageBooking(manageToken);
    } catch (err) {
      toast({ title: "Não foi possível cancelar.", description: userFacingErrorMessage(err, "Tente novamente em instantes."), variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <header className="overflow-hidden rounded-[2rem] border border-primary/15 bg-gradient-to-br from-primary/10 via-background to-indigo-500/10 p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground"><UserRound className="h-6 w-6" /></span>
          <div>
            <Badge className="mb-2 bg-primary/10 text-primary hover:bg-primary/10">Agendamento · {PUBLIC_IDENTITY.clinicName}</Badge>
            <h1 className="text-2xl font-black">{PUBLIC_IDENTITY.doctorName}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{PUBLIC_IDENTITY.specialty} · {PUBLIC_IDENTITY.credentials}</p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{PUBLIC_IDENTITY.addressLine}</p>
          </div>
        </div>
      </header>

      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-primary" />
            <h2 className="font-bold">Agendamento exclusivamente pela recepção</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Para marcar, remarcar ou confirmar uma consulta, fale com a recepção do {PUBLIC_IDENTITY.clinicName} pelo
            WhatsApp da clínica. A equipe organiza a agenda, confirma o melhor horário com a família e orienta o preparo da consulta.
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={PUBLIC_IDENTITY.whatsappHref} target="_blank" rel="noopener noreferrer">
              <Button className="gap-2"><Phone className="h-4 w-4" /> WhatsApp da recepção · {PUBLIC_IDENTITY.whatsappDisplay}</Button>
            </a>
            <a href={PUBLIC_IDENTITY.emailHref}>
              <Button variant="outline" className="gap-2"><Mail className="h-4 w-4" /> {PUBLIC_IDENTITY.email}</Button>
            </a>
          </div>
          <p className="text-xs text-muted-foreground">
            Instagram oficial:{" "}
            <a className="font-semibold text-primary hover:underline" href={PUBLIC_IDENTITY.instagramHref} target="_blank" rel="noopener noreferrer">
              {PUBLIC_IDENTITY.instagramHandle}
            </a>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="font-bold">Já tinha uma reserva? Consulte ou cancele</h2>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Reservas feitas anteriormente continuam válidas. Com o código da reserva você pode consultar o estado
            ou cancelar; para remarcar, fale com a recepção pelo WhatsApp.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={manageToken} onChange={(e) => setManageToken(e.target.value)} placeholder="Cole o código da reserva" aria-label="Código da reserva" className="font-mono text-xs" />
            <Button onClick={() => manageBooking()} disabled={busy || !manageToken.trim()}>Consultar</Button>
          </div>
          {managed && (
            <div className="rounded-2xl border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{appointmentStatusLabel[managed.status] ?? managed.status}</Badge>
                <strong>{managed.serviceName}</strong>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-sm"><CheckCircle2 className="h-4 w-4 text-primary" />{displayLocal(managed.startsAtLocal)}</p>
              {["requested", "confirmed"].includes(managed.status) && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" onClick={cancelBooking} disabled={busy}>Cancelar reserva</Button>
                  <a href={PUBLIC_IDENTITY.whatsappHref} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline">Remarcar com a recepção</Button>
                  </a>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
