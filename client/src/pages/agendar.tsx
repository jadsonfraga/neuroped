import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CalendarClock, CheckCircle2, Mail, MapPin, Phone, ShieldCheck, Star, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { PublicBookingFallback } from "@/components/PublicBookingFallback";
import { MarcacaoComoFunciona } from "@/components/MarcacaoComoFunciona";
import { brandAssets } from "@/components/BrandAssets";
import { apiRequest } from "@/lib/queryClient";
import { errorStatus, userFacingErrorMessage } from "@/lib/apiErrorMessage";
import {
  appointmentStatusLabel,
  type Appointment,
  type PublicProviderProfile,
} from "@shared/operations";
import { PUBLIC_IDENTITY } from "@shared/public-identity";
import { nextBusinessDay } from "@/lib/businessDay";

function queryParam(name: string): string {
  if (typeof window === "undefined") return "";
  const raw = window.location.hash.replace(/^#/, "");
  const query = raw.includes("?") ? raw.slice(raw.indexOf("?") + 1) : "";
  return new URLSearchParams(query).get(name)?.trim() ?? "";
}

function todayLocal(): string {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function dateInTimeZone(timeZone: string, date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const read = (type: "year" | "month" | "day") =>
      parts.find((part) => part.type === type)?.value ?? "";
    const year = read("year");
    const month = read("month");
    const day = read("day");
    return year && month && day ? `${year}-${month}-${day}` : todayLocal();
  } catch {
    return todayLocal();
  }
}

function displayLocal(value: string): string {
  const [date, time] = value.split("T");
  if (!date || !time) return value;
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year} às ${time}`;
}

/**
 * Página pública de contato com a recepção.
 *
 * Decisões do Dr. Jadson (2026-12-11 e 2026-12-12): paciente não se
 * autoagenda — o agendamento é exclusivamente pela recepção. Esta página
 * não exibe horários, reserva nem preço; mantém abertos o pedido de
 * contato / lista de espera (que nunca é reserva nem promessa de
 * horário) e a consulta/cancelamento de reserva já existente
 * (actions waitlist/manage/cancel). Só a recepção autenticada converte
 * o pedido em consulta.
 */
export default function AgendarPage() {
  const { toast } = useToast();
  // S13: link público pode declarar a clínica (`?clinic=<slug da clínica>`),
  // fixo pela vida da página — não muda com a seleção de profissional/serviço.
  const [clinicSlug] = useState(() => queryParam("clinic") || null);
  const [providerSlug, setProviderSlug] = useState(() => queryParam("provider"));
  const [providerOptions, setProviderOptions] = useState<Array<{ slug: string; displayName: string; specialty: string; locationLabel: string | null }>>([]);
  const [profile, setProfile] = useState<PublicProviderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState(() => nextBusinessDay(todayLocal()));
  const [contact, setContact] = useState({ guardianName: "", guardianPhone: "", guardianEmail: "", patientName: "", privacy: false });
  const [managed, setManaged] = useState<Appointment | null>(null);
  const [manageToken, setManageToken] = useState(() => {
    try { return sessionStorage.getItem("neuroped:booking-token") || ""; } catch { return ""; }
  });
  const [busy, setBusy] = useState(false);
  const [waitlistSent, setWaitlistSent] = useState(false);
  const [cancelArmed, setCancelArmed] = useState(false);
  const clinicQuery = clinicSlug ? `&clinic=${encodeURIComponent(clinicSlug)}` : "";

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    setLoading(true);
    setError("");
    async function load() {
      try {
        if (!providerSlug) {
          const providersResponse = await apiRequest("GET", `/api/public-booking?action=providers${clinicQuery}`, undefined, controller.signal);
          const providersPayload = await providersResponse.json() as { providers?: Array<{ slug: string; displayName: string; specialty: string; locationLabel: string | null }> };
          if (!Array.isArray(providersPayload?.providers)) throw new Error("Resposta de profissionais inválida");
          const providers = providersPayload.providers;
          if (!active) return;
          if (providers.length === 1) {
            setProviderSlug(providers[0].slug);
            return;
          }
          if (providers.length > 1) {
            setProviderOptions(providers);
            setLoading(false);
            return;
          }
          setError("Nenhum profissional está com o pedido de contato ativo.");
          setLoading(false);
          return;
        }
        const response = await apiRequest("GET", `/api/public-booking?action=profile&provider=${encodeURIComponent(providerSlug)}${clinicQuery}`, undefined, controller.signal);
        const data = await response.json() as PublicProviderProfile;
        if (!active) return;
        if (!Array.isArray(data?.services) || !Array.isArray(data?.reviews)) throw new Error("Resposta de perfil inválida");
        setProfile(data);
        setServiceId(data.services[0]?.id ?? "");
        // A data de preferência pertence ao fuso do profissional, não ao
        // dispositivo da família.
        setDate(nextBusinessDay(dateInTimeZone(data.timezone)));
      } catch {
        if (active) setError("O perfil de contato não está disponível agora.");
      } finally {
        clearTimeout(timeout);
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [providerSlug, clinicQuery, profileAttempt]);

  const selectedService = useMemo(() => profile?.services.find((item) => item.id === serviceId) ?? null, [profile, serviceId]);
  const waitlistBlocked = busy || !selectedService || !contact.privacy || !contact.guardianName.trim() || !contact.patientName.trim() || (!contact.guardianPhone.trim() && !contact.guardianEmail.trim());
  const averageRating = useMemo(() => {
    if (!profile?.reviews.length) return null;
    return profile.reviews.reduce((sum, item) => sum + item.rating, 0) / profile.reviews.length;
  }, [profile]);
  const providerToday = profile ? dateInTimeZone(profile.timezone) : todayLocal();

  async function joinWaitlist() {
    if (!selectedService) return;
    setBusy(true);
    try {
      await apiRequest("POST", "/api/public-booking", {
        action: "waitlist",
        provider: providerSlug,
        clinic: clinicSlug,
        serviceId: selectedService.id,
        preferredDate: date,
        guardianName: contact.guardianName,
        guardianPhone: contact.guardianPhone,
        guardianEmail: contact.guardianEmail,
        patientName: contact.patientName,
        privacyAccepted: contact.privacy,
      });
      toast({ title: "Pedido enviado à recepção ✓", description: "A recepção vai entrar em contato para combinar o horário. Este pedido não reserva horário." });
      // Limpa o formulário: um segundo clique não manda pedido repetido.
      setContact({ guardianName: "", guardianPhone: "", guardianEmail: "", patientName: "", privacy: false });
      setWaitlistSent(true);
    } catch (err) {
      toast({ title: "Não foi possível enviar o pedido de contato.", description: userFacingErrorMessage(err, "Tente novamente em instantes."), variant: "destructive" });
    } finally { setBusy(false); }
  }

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
    // Cancelar não tem volta pela página (remarcar é só com a recepção):
    // primeiro toque arma, segundo confirma.
    if (!cancelArmed) {
      setCancelArmed(true);
      return;
    }
    setCancelArmed(false);
    setBusy(true);
    try {
      await apiRequest("POST", "/api/public-booking", { action: "cancel", token: manageToken });
      toast({ title: "Reserva cancelada." });
      await manageBooking(manageToken);
    } catch (err) {
      toast({ title: "Não foi possível cancelar.", description: userFacingErrorMessage(err, "Tente novamente em instantes."), variant: "destructive" });
    } finally { setBusy(false); }
  }

  const contactFields = <div className="grid gap-4 sm:grid-cols-2"><Field label="Nome da criança"><Input maxLength={120} value={contact.patientName} onChange={(e) => setContact((p) => ({ ...p, patientName: e.target.value }))} autoComplete="off" /></Field><Field label="Responsável"><Input maxLength={120} value={contact.guardianName} onChange={(e) => setContact((p) => ({ ...p, guardianName: e.target.value }))} autoComplete="name" /></Field><Field label="Telefone"><Input maxLength={40} value={contact.guardianPhone} onChange={(e) => setContact((p) => ({ ...p, guardianPhone: e.target.value }))} inputMode="tel" autoComplete="tel" /></Field><Field label="E-mail"><Input maxLength={180} value={contact.guardianEmail} onChange={(e) => setContact((p) => ({ ...p, guardianEmail: e.target.value }))} type="email" autoComplete="email" /></Field></div>;
  const privacyNotice = <label className="flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm"><input type="checkbox" checked={contact.privacy} onChange={(e) => setContact((p) => ({ ...p, privacy: e.target.checked }))} className="mt-1 h-4 w-4" /><span><strong>Aviso de privacidade do agendamento.</strong><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Concordo com o uso destes dados mínimos para solicitar, confirmar, remarcar ou cancelar a consulta. Não informe diagnóstico, medicação ou detalhes clínicos nesta etapa.</span></span></label>;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <header className="overflow-hidden rounded-[2rem] border border-primary/15 bg-gradient-to-br from-primary/10 via-background to-indigo-500/10 p-6 sm:p-8">
        <div className="flex items-start gap-4">
          {profile && /jadson fraga/i.test(profile.displayName) ? <img src={brandAssets.photography.consultorioCapa} alt="Dr. Jadson Fraga, neuropediatra, no consultório" loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-2xl object-cover object-top" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground"><UserRound className="h-6 w-6" /></span>}
          {profile && /jadson fraga/i.test(profile.displayName) && <img src={brandAssets.photography.retratoCinza} alt="Dr. Jadson Fraga de blazer cinza sentado à mesa do consultório, sorrindo" loading="lazy" decoding="async" className="hidden h-20 w-20 shrink-0 rounded-2xl object-cover object-top sm:block" />}
          <div>
            <Badge className="mb-2 bg-primary/10 text-primary hover:bg-primary/10">Agendamento · {PUBLIC_IDENTITY.clinicName}</Badge>
            <h1 className="text-2xl font-black">{PUBLIC_IDENTITY.doctorName}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{PUBLIC_IDENTITY.specialty} · {PUBLIC_IDENTITY.credentials}</p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{PUBLIC_IDENTITY.addressLine}</p>
            {averageRating !== null && profile && <p className="mt-2 flex items-center gap-1.5 text-xs"><Star className="h-3.5 w-3.5 fill-current text-amber-500" />{averageRating.toFixed(1)} · {profile.reviews.length} avaliação{profile.reviews.length === 1 ? "" : "ões"}</p>}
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
            WhatsApp da clínica ou deixe seu contato na lista de espera abaixo. A equipe organiza a agenda, confirma o
            melhor horário com a família e orienta o preparo da consulta. O pedido de contato não reserva horário.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild className="gap-2">
              <a href={PUBLIC_IDENTITY.whatsappHref} target="_blank" rel="noopener noreferrer"><Phone className="h-4 w-4" /> WhatsApp da recepção · {PUBLIC_IDENTITY.whatsappDisplay}</a>
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <a href={PUBLIC_IDENTITY.emailHref}><Mail className="h-4 w-4" /> {PUBLIC_IDENTITY.email}</a>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Instagram oficial:{" "}
            <a className="font-semibold text-primary hover:underline" href={PUBLIC_IDENTITY.instagramHref} target="_blank" rel="noopener noreferrer">
              {PUBLIC_IDENTITY.instagramHandle}
            </a>
          </p>
          <MarcacaoComoFunciona />
        </CardContent>
      </Card>

      {loading ? (
        <p className="p-2 text-sm text-muted-foreground">Carregando pedido de contato…</p>
      ) : !profile && providerOptions.length > 1 ? (
        <div className="space-y-4">
          <h2 className="text-xl font-black">Escolha o profissional</h2>
          <div className="grid gap-3">
            {providerOptions.map((provider) => (
              <button
                key={provider.slug}
                type="button"
                className="rounded-2xl border bg-card p-4 text-left hover:border-primary/40"
                onClick={() => { setLoading(true); setProviderOptions([]); setProviderSlug(provider.slug); }}
              >
                <strong>{provider.displayName}</strong>
                <span className="mt-1 block text-sm text-muted-foreground">{provider.specialty}{provider.locationLabel ? ` · ${provider.locationLabel}` : ""}</span>
              </button>
            ))}
          </div>
        </div>
      ) : error || !profile ? (
        <Card><CardContent className="p-6 text-center"><h2 className="text-xl font-bold">Pedido de contato indisponível</h2><p className="mt-2 text-sm text-muted-foreground">{error || "Perfil não encontrado."}</p><Button type="button" variant="outline" className="mt-4" onClick={() => setProfileAttempt((attempt) => attempt + 1)}>Tentar novamente</Button><PublicBookingFallback /></CardContent></Card>
      ) : !profile.bookingEnabled ? (
        <Card><CardContent className="p-6"><h2 className="font-bold">Pedido de contato ainda não está ativo</h2><p className="mt-2 text-sm text-muted-foreground">Nenhum horário é oferecido nesta página; a marcação é feita pela recepção da clínica.</p><PublicBookingFallback /></CardContent></Card>
      ) : (
        <Card data-testid="public-reception-only"><CardContent className="p-5 sm:p-6"><form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (!waitlistBlocked) void joinWaitlist(); }}>
          <div><h2 className="font-bold">Marcação somente pela recepção</h2><p className="mt-2 text-sm text-muted-foreground">A consulta é marcada pela recepção da clínica. Deixe seu contato e a recepção retorna para combinar o horário. Este pedido não reserva horário.</p><PublicBookingFallback /></div>
          <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="public-service">Serviço</Label><select id="public-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="min-h-11 w-full rounded-xl border bg-background px-3 text-sm">{profile.services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div><div className="space-y-1.5"><Label htmlFor="public-date">Data de preferência</Label><Input id="public-date" type="date" min={providerToday} value={date} onChange={(e) => setDate(e.target.value)} /></div></div>
          {contactFields}
          {privacyNotice}
          {waitlistBlocked && !busy && <p id="waitlist-missing" className="text-xs text-muted-foreground">Para enviar, preencha o nome da criança, o responsável, um telefone ou e-mail e marque o aviso de privacidade.</p>}
          <Button type="submit" disabled={waitlistBlocked} aria-describedby={waitlistBlocked ? "waitlist-missing" : undefined}>Pedir contato da recepção</Button>
          <p role="status" aria-live="polite" className="text-sm font-medium text-primary">{waitlistSent ? "Pedido enviado. A recepção vai entrar em contato para combinar o horário." : ""}</p>
        </form></CardContent></Card>
      )}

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
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (!busy && manageToken.trim()) void manageBooking(); }}>
            <Input value={manageToken} onChange={(e) => { setManageToken(e.target.value); setCancelArmed(false); }} placeholder="Cole o código da reserva" aria-label="Código da reserva" className="font-mono text-xs" />
            <Button type="submit" disabled={busy || !manageToken.trim()}>Consultar</Button>
          </form>
          {managed && (
            <div className="rounded-2xl border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{appointmentStatusLabel[managed.status] ?? managed.status}</Badge>
                <strong>{managed.serviceName}</strong>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-sm"><CheckCircle2 className="h-4 w-4 text-primary" />{displayLocal(managed.startsAtLocal)}</p>
              {managed.patientName && managed.guardianName && <p className="mt-1 text-xs text-muted-foreground">{managed.patientName} · responsável: {managed.guardianName}</p>}
              {["requested", "confirmed"].includes(managed.status) && (
                <div className="mt-4 space-y-2">
                  {cancelArmed && <p role="alert" className="text-sm font-medium text-destructive">Cancelar libera o horário e não pode ser desfeito por aqui. Toque em “Confirmar cancelamento” para continuar.</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant={cancelArmed ? "destructive" : "outline"} onClick={cancelBooking} disabled={busy}>{cancelArmed ? "Confirmar cancelamento" : "Cancelar reserva"}</Button>
                    {cancelArmed && <Button type="button" variant="ghost" onClick={() => setCancelArmed(false)} disabled={busy}>Manter reserva</Button>}
                    <Button asChild variant="outline">
                      <a href={PUBLIC_IDENTITY.whatsappHref} target="_blank" rel="noopener noreferrer">Remarcar com a recepção</a>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {profile && profile.reviews.length > 0 && <section className="space-y-3"><h2 className="text-lg font-bold">Avaliações após consultas concluídas</h2><div className="grid gap-3 md:grid-cols-2">{profile.reviews.slice(0, 6).map((item, index) => <Card key={`${item.createdAt}-${index}`}><CardContent className="p-4"><div className="flex items-center gap-1 text-amber-500">{Array.from({ length: item.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</div>{item.comment && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.comment}</p>}</CardContent></Card>)}</div></section>}
    </div>
  );
}

// maxLength dos campos do pedido espelha cleanText() em functions/api/public-booking.ts
// (120/120/40/180): antes o servidor truncava em silêncio o que o cliente aceitava.
function Field({ label, children }: { label: string; children: ReactNode }) {
  // <label> envolvendo o campo: antes o <Label> era irmão sem htmlFor e o leitor de tela anunciava o campo sem nome.
  return <label className="block space-y-1.5"><Label asChild><span>{label}</span></Label>{children}</label>;
}
