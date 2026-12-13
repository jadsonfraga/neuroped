import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarClock, CheckCircle2, Clock3, MapPin, ShieldCheck, Star, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { PublicBookingFallback } from "@/components/PublicBookingFallback";
import { brandAssets } from "@/components/BrandAssets";
import { apiRequest } from "@/lib/queryClient";
import { errorStatus, userFacingErrorMessage } from "@/lib/apiErrorMessage";
import {
  appointmentStatusLabel,
  formatMoneyBRL,
  type Appointment,
  type PublicProviderProfile,
  type PublicSlot,
} from "@shared/operations";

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
  const [date, setDate] = useState(todayLocal());
  const [slots, setSlots] = useState<PublicSlot[]>([]);
  const [slotsStatus, setSlotsStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const slotsController = useRef<AbortController | null>(null);
  useEffect(() => () => { slotsController.current?.abort(); }, []);
  const [slot, setSlot] = useState<PublicSlot | null>(null);
  const [booking, setBooking] = useState({ guardianName: "", guardianPhone: "", guardianEmail: "", patientName: "", privacy: false });
  const [bookingToken, setBookingToken] = useState(() => {
    try { return sessionStorage.getItem("neuroped:booking-token") || ""; } catch { return ""; }
  });
  const [managed, setManaged] = useState<Appointment | null>(null);
  const [manageToken, setManageToken] = useState(bookingToken);
  const [review, setReview] = useState({ rating: "5", comment: "" });
  const [busy, setBusy] = useState(false);
  const attemptKey = `neuroped:booking-attempt:${JSON.stringify([providerSlug, clinicSlug])}`;
  const [pendingAttempts, setPendingAttempts] = useState<Record<string, string>>({});
  const submitting = useRef(false);
  let pendingProof = pendingAttempts[attemptKey] ?? "";
  try { pendingProof ||= sessionStorage.getItem(attemptKey) || ""; } catch { /* no recoverable attempt */ }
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
          setError("Nenhum profissional está com a página de marcação ativa.");
          setLoading(false);
          return;
        }
        const response = await apiRequest("GET", `/api/public-booking?action=profile&provider=${encodeURIComponent(providerSlug)}${clinicQuery}`, undefined, controller.signal);
        const data = await response.json() as PublicProviderProfile;
        if (!active) return;
        if (!Array.isArray(data?.services) || !Array.isArray(data?.reviews)) throw new Error("Resposta de perfil inválida");
        setProfile(data);
        setServiceId(data.services[0]?.id ?? "");
        // A agenda pertence ao fuso do profissional, não ao dispositivo da família.
        // Isso evita liberar/impedir a data errada perto da meia-noite em outro fuso.
        setDate(dateInTimeZone(data.timezone));
      } catch {
        if (active) setError("O perfil de agendamento não está disponível agora.");
      } finally {
        clearTimeout(timeout);
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [providerSlug, clinicQuery, profileAttempt]);

  const selectedService = useMemo(() => profile?.services.find((item) => item.id === serviceId) ?? null, [profile, serviceId]);
  const averageRating = useMemo(() => {
    if (!profile?.reviews.length) return null;
    return profile.reviews.reduce((sum, item) => sum + item.rating, 0) / profile.reviews.length;
  }, [profile]);
  const providerToday = profile ? dateInTimeZone(profile.timezone) : todayLocal();

  function clearSlots() {
    slotsController.current?.abort();
    slotsController.current = null;
    setSlots([]);
    setSlot(null);
    setSlotsStatus("idle");
  }

  async function loadSlots() {
    if (!providerSlug || !serviceId || !date) return;
    clearSlots();
    const controller = new AbortController();
    slotsController.current = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    setSlotsStatus("loading");
    try {
      const response = await apiRequest("GET", `/api/public-booking?action=slots&provider=${encodeURIComponent(providerSlug)}&service=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(date)}${clinicQuery}`, undefined, controller.signal);
      const data = await response.json() as { slots?: unknown };
      const slotTime = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
      if (!Array.isArray(data?.slots) || !data.slots.every(item =>
        typeof item?.startsAtLocal === "string" && typeof item?.endsAtLocal === "string" &&
        slotTime.test(item.startsAtLocal) && slotTime.test(item.endsAtLocal) &&
        item.startsAtLocal.startsWith(`${date}T`) && item.endsAtLocal > item.startsAtLocal
      )) throw new Error("Resposta de disponibilidade inválida");
      if (slotsController.current !== controller) return;
      if (controller.signal.aborted) throw new Error("Consulta de horários interrompida");
      setSlots(data.slots);
      setSlotsStatus("ready");
    } catch {
      if (slotsController.current === controller) setSlotsStatus("error");
    } finally {
      clearTimeout(timeout);
      if (slotsController.current === controller) slotsController.current = null;
    }
  }

  const selectedSlotIsCurrent = slotsStatus === "ready" && slot !== null && slots.includes(slot);

  function clearAttempt() {
    // If removal fails, keep the recoverable proof rather than claiming it cleared.
    try { sessionStorage.removeItem(attemptKey); } catch { return; }
    setPendingAttempts((all) => ({ ...all, [attemptKey]: "" }));
  }

  function rememberBooking(token: string) {
    setBookingToken(token);
    setManageToken(token);
    try { sessionStorage.setItem("neuroped:booking-token", token); } catch { return; }
    clearAttempt();
  }

  async function submitBooking() {
    if (!slot || !selectedSlotIsCurrent || !selectedService || pendingProof || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    let sent = false;
    try {
      const target = {
        provider: providerSlug, clinic: clinicSlug, serviceId: selectedService.id, startsAtLocal: slot.startsAtLocal,
      };
      const preparation = await apiRequest("POST", "/api/public-booking", { action: "prepare_booking", ...target });
      const { attemptProof } = await preparation.json() as { attemptProof?: string };
      if (typeof attemptProof !== "string" || !attemptProof || attemptProof.length > 1024) {
        throw new Error("BOOKING_PREPARE_UNCONFIRMED");
      }
      // Write only the opaque proof, before sending any mutation or patient data.
      sessionStorage.setItem(attemptKey, attemptProof);
      setPendingAttempts((all) => ({ ...all, [attemptKey]: attemptProof }));
      sent = true;
      const response = await apiRequest("POST", "/api/public-booking", {
        action: "book", ...target, attemptProof,
        guardianName: booking.guardianName,
        guardianPhone: booking.guardianPhone,
        guardianEmail: booking.guardianEmail,
        patientName: booking.patientName,
        privacyAccepted: booking.privacy,
      });
      const data = await response.json() as { bookingToken: string; message: string };
      if (!/^[A-Za-z0-9_-]{43}$/.test(data.bookingToken)) throw new Error("BOOKING_RESPONSE_UNCONFIRMED");
      rememberBooking(data.bookingToken);
      toast({ title: "Solicitação registrada ✓", description: data.message });
      setSlots((current) => current.filter((item) => item.startsAtLocal !== slot.startsAtLocal));
      setSlot(null);
      await manageBooking(data.bookingToken);
    } catch (err) {
      // Only known pre-write rejections establish that it is safe to try again.
      const status = errorStatus(err);
      const raw = err instanceof Error ? err.message : "";
      const rejected = (status === 400 || status === 409) &&
        /"code"\s*:\s*"(CONSENT_REQUIRED|VALIDATION_ERROR|BOOKING_ATTEMPT_INVALID|BOOKING_DISABLED|CLINIC_BOOKING_UNAVAILABLE|SLOT_UNAVAILABLE)"/.test(raw);
      if (!sent || rejected) {
        if (sent) clearAttempt();
        toast({ title: "Não foi possível solicitar o horário.", description: userFacingErrorMessage(err, "Tente novamente em instantes."), variant: "destructive" });
      } else {
        toast({ title: "Não foi possível confirmar a solicitação.", description: "Recupere o código abaixo antes de solicitar de novo.", variant: "destructive" });
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function recoverBooking() {
    if (!pendingProof || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const response = await apiRequest("POST", "/api/public-booking", {
        action: "recover_booking", provider: providerSlug, clinic: clinicSlug, attemptProof: pendingProof,
      });
      const data = await response.json() as { bookingToken: string; appointmentId: string };
      if (!data.appointmentId || !/^[A-Za-z0-9_-]{43}$/.test(data.bookingToken)) throw new Error("BOOKING_RESPONSE_UNCONFIRMED");
      rememberBooking(data.bookingToken);
      setSlots([]);
      setSlot(null);
      await manageBooking(data.bookingToken);
    } catch {
      toast({
        title: "Ainda não foi possível recuperar o código.",
        description: "Tente recuperar novamente ou consulte a clínica antes de solicitar outro horário.",
        variant: "destructive",
      });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function manageBooking(token = manageToken) {
    if (!token.trim()) return;
    setBusy(true);
    try {
      const response = await apiRequest("POST", "/api/public-booking", { action: "manage", token: token.trim() });
      const data = await response.json() as { appointment: Appointment };
      setManaged(data.appointment);
      if (data.appointment.serviceId !== serviceId) clearSlots();
      setServiceId(data.appointment.serviceId);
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

  async function rescheduleBooking() {
    if (!manageToken || !managed || !slot || !selectedSlotIsCurrent) return;
    setBusy(true);
    try {
      await apiRequest("POST", "/api/public-booking", {
        action: "reschedule",
        token: manageToken,
        startsAtLocal: slot.startsAtLocal,
      });
      toast({ title: "Remarcação solicitada ✓", description: "A clínica precisa reconfirmar o novo horário." });
      // O novo horário agora é desta reserva: não deve continuar oferecido.
      setSlots((current) => current.filter((item) => item.startsAtLocal !== slot.startsAtLocal));
      setSlot(null);
      await manageBooking(manageToken);
    } catch (err) {
      toast({ title: "Não foi possível remarcar.", description: userFacingErrorMessage(err, "Tente novamente em instantes."), variant: "destructive" });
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
        guardianName: booking.guardianName,
        guardianPhone: booking.guardianPhone,
        guardianEmail: booking.guardianEmail,
        patientName: booking.patientName,
        privacyAccepted: booking.privacy,
      });
      toast(profile?.receptionOnly
        ? { title: "Pedido enviado à recepção ✓", description: "A recepção vai entrar em contato para combinar o horário. Este pedido não reserva horário." }
        : { title: "Entrada na lista de espera registrada ✓" });
    } catch (err) {
      toast({ title: "Não foi possível entrar na lista de espera.", description: userFacingErrorMessage(err, "Tente novamente em instantes."), variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function sendReview() {
    if (!manageToken || managed?.status !== "completed") return;
    setBusy(true);
    try {
      await apiRequest("POST", "/api/public-booking", { action: "review", token: manageToken, rating: Number(review.rating), comment: review.comment });
      toast({ title: "Avaliação recebida. Ela será moderada antes de ficar pública." });
      setReview({ rating: "5", comment: "" });
    } catch (err) {
      toast({ title: "Não foi possível enviar a avaliação.", description: userFacingErrorMessage(err, "Tente novamente em instantes."), variant: "destructive" });
    } finally { setBusy(false); }
  }

  if (loading) return <div className="mx-auto max-w-3xl p-8 text-sm text-muted-foreground">Carregando agendamento…</div>;
  if (!profile && providerOptions.length > 1) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-8">
        <h1 className="text-2xl font-black">Escolha o profissional</h1>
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
    );
  }
  if (error || !profile) return <div className="mx-auto max-w-2xl rounded-3xl border p-8 text-center"><h1 className="text-xl font-bold">Agendamento indisponível</h1><p className="mt-2 text-sm text-muted-foreground">{error || "Perfil não encontrado."}</p><Button type="button" variant="outline" className="mt-4" onClick={() => setProfileAttempt((attempt) => attempt + 1)}>Tentar novamente</Button><PublicBookingFallback /></div>;

  const contactFields = <div className="grid gap-4 sm:grid-cols-2"><Field label="Nome da criança"><Input maxLength={120} value={booking.patientName} onChange={(e) => setBooking((p) => ({ ...p, patientName: e.target.value }))} autoComplete="off" /></Field><Field label="Responsável"><Input maxLength={120} value={booking.guardianName} onChange={(e) => setBooking((p) => ({ ...p, guardianName: e.target.value }))} autoComplete="name" /></Field><Field label="Telefone"><Input maxLength={40} value={booking.guardianPhone} onChange={(e) => setBooking((p) => ({ ...p, guardianPhone: e.target.value }))} inputMode="tel" autoComplete="tel" /></Field><Field label="E-mail"><Input maxLength={180} value={booking.guardianEmail} onChange={(e) => setBooking((p) => ({ ...p, guardianEmail: e.target.value }))} type="email" autoComplete="email" /></Field></div>;
  const privacyNotice = <label className="flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm"><input type="checkbox" checked={booking.privacy} onChange={(e) => setBooking((p) => ({ ...p, privacy: e.target.checked }))} className="mt-1 h-4 w-4" /><span><strong>Aviso de privacidade do agendamento.</strong><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Concordo com o uso destes dados mínimos para solicitar, confirmar, remarcar ou cancelar a consulta. Não informe diagnóstico, medicação ou detalhes clínicos nesta etapa.</span></span></label>;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <header className="overflow-hidden rounded-[2rem] border border-primary/15 bg-gradient-to-br from-primary/10 via-background to-indigo-500/10 p-6 sm:p-8">
        <div className="flex items-start gap-4">{/jadson fraga/i.test(profile.displayName) ? <img src={brandAssets.photography.consultorioCapa} alt="Dr. Jadson Fraga, neuropediatra, no consultório" loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-2xl object-cover object-top" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground"><UserRound className="h-6 w-6" /></span>}<div><Badge className="mb-2 bg-primary/10 text-primary hover:bg-primary/10">Agendamento NeuroPed</Badge><h1 className="text-2xl font-black">{profile.displayName}</h1><p className="mt-1 text-sm text-muted-foreground">{profile.specialty}</p>{profile.locationLabel && <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{profile.locationLabel}</p>}{averageRating !== null && <p className="mt-2 flex items-center gap-1.5 text-xs"><Star className="h-3.5 w-3.5 fill-current text-amber-500" />{averageRating.toFixed(1)} · {profile.reviews.length} avaliação{profile.reviews.length === 1 ? "" : "ões"}</p>}</div></div>
      </header>

      {!profile.bookingEnabled ? (
        <Card><CardContent className="p-6"><h2 className="font-bold">Página de marcação ainda não está ativa</h2><p className="mt-2 text-sm text-muted-foreground">O perfil pode ser consultado, mas nenhum horário é oferecido enquanto a clínica não habilitar a agenda.</p><PublicBookingFallback /></CardContent></Card>
      ) : profile.receptionOnly ? (
        <Card data-testid="public-reception-only"><CardContent className="space-y-5 p-5 sm:p-6">
          <div><h2 className="font-bold">Marcação somente pela recepção</h2><p className="mt-2 text-sm text-muted-foreground">A consulta é marcada pela recepção da clínica. Deixe seu contato e a recepção retorna para combinar o horário. Este pedido não reserva horário.</p><PublicBookingFallback /></div>
          <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="public-service">Serviço</Label><select id="public-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="min-h-11 w-full rounded-xl border bg-background px-3 text-sm">{profile.services.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div><div className="space-y-1.5"><Label htmlFor="public-date">Data de preferência</Label><Input id="public-date" type="date" min={providerToday} value={date} onChange={(e) => setDate(e.target.value)} /></div></div>
          {contactFields}
          {privacyNotice}
          <Button disabled={busy || !selectedService || !booking.privacy || !booking.guardianName || !booking.patientName || (!booking.guardianPhone && !booking.guardianEmail)} onClick={joinWaitlist}>Pedir contato da recepção</Button>
        </CardContent></Card>
      ) : (
        <Card><CardContent className="space-y-5 p-5 sm:p-6"><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="public-service">Serviço</Label><select id="public-service" value={serviceId} onChange={(e) => { clearSlots(); setServiceId(e.target.value); }} className="min-h-11 w-full rounded-xl border bg-background px-3 text-sm">{profile.services.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.durationMinutes} min</option>)}</select></div><div className="space-y-1.5"><Label htmlFor="public-date">Data</Label><Input id="public-date" type="date" min={providerToday} value={date} onChange={(e) => { clearSlots(); setDate(e.target.value); }} /></div></div>{selectedService && <div className="rounded-2xl border bg-muted/30 p-4 text-sm"><div className="flex flex-wrap items-center gap-3"><span className="flex items-center gap-1.5"><Clock3 className="h-4 w-4 text-primary" />{selectedService.durationMinutes} min</span><span>{selectedService.modality === "remote" ? "Atendimento remoto" : "Atendimento presencial"}</span><strong>{formatMoneyBRL(selectedService.priceCents)}</strong></div></div>}<Button onClick={loadSlots} disabled={busy || slotsStatus === "loading" || !serviceId || !date} className="gap-2"><CalendarClock className="h-4 w-4" />Consultar horários</Button>{slots.length > 0 && <div><Label>Horários disponíveis</Label><div className="mt-2 flex flex-wrap gap-2">{slots.map((item) => <button type="button" key={item.startsAtLocal} onClick={() => setSlot(item)} className={`min-h-11 rounded-xl border px-4 text-sm font-semibold ${slot?.startsAtLocal === item.startsAtLocal ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:border-primary/40"}`}>{item.startsAtLocal.slice(11)}</button>)}</div></div>}{slots.length === 0 && <p role="status" className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">{slotsStatus === "loading" ? "Consultando horários…" : slotsStatus === "error" ? "Não foi possível consultar horários. Tente novamente." : slotsStatus === "ready" ? "Não há horários disponíveis para esta data." : "Consulte os horários para a data selecionada."}</p>}

          {contactFields}
          {privacyNotice}
          <div className="flex flex-wrap gap-2"><Button disabled={busy || !!pendingProof || !selectedSlotIsCurrent || !booking.privacy || !booking.guardianName || !booking.patientName} onClick={submitBooking}>Solicitar este horário</Button><Button variant="outline" disabled={busy || !booking.privacy || !booking.guardianName || !booking.patientName} onClick={joinWaitlist}>Entrar na lista de espera</Button></div>
        </CardContent></Card>
      )}

      {pendingProof && <Card><CardContent className="space-y-3 p-5">
        <div role="status"><h2 className="font-bold">Confirmação da solicitação pendente</h2>
          <p className="mt-1 text-sm text-muted-foreground">Se a reserva já foi gravada, você pode recuperar o código nesta aba por até 30 minutos. Se não conseguir, confirme com a clínica antes de solicitar outro horário.</p>
        </div>
        <Button variant="outline" onClick={recoverBooking} disabled={busy}>Recuperar código da reserva</Button>
      </CardContent></Card>}

      {bookingToken && <Card className="border-emerald-500/25 bg-emerald-500/5"><CardContent className="p-5"><div className="flex gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" /><div className="min-w-0"><p className="font-bold">Código da reserva</p><p className="mt-1 break-all font-mono text-xs">{bookingToken}</p><p className="mt-2 text-xs text-muted-foreground">Guarde este código. Ele é a chave para consultar ou cancelar a reserva; não compartilhe em público.</p></div></div></CardContent></Card>}

      <Card><CardContent className="space-y-4 p-5 sm:p-6"><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /><h2 className="font-bold">Consultar minha reserva</h2></div><div className="flex flex-col gap-2 sm:flex-row"><Input value={manageToken} onChange={(e) => setManageToken(e.target.value)} placeholder="Cole o código da reserva" aria-label="Código da reserva" className="font-mono text-xs" /><Button onClick={() => manageBooking()} disabled={busy || !manageToken.trim()}>Consultar</Button></div>{managed && <div className="rounded-2xl border p-4"><div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{appointmentStatusLabel[managed.status] ?? managed.status}</Badge><strong>{managed.serviceName}</strong></div><p className="mt-2 text-sm">{displayLocal(managed.startsAtLocal)}</p><p className="mt-1 text-xs text-muted-foreground">{managed.patientName} · responsável: {managed.guardianName}</p>{["requested", "confirmed"].includes(managed.status) && <div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" onClick={cancelBooking} disabled={busy}>Cancelar reserva</Button>{selectedSlotIsCurrent && slot && slot.startsAtLocal !== managed.startsAtLocal && <Button onClick={rescheduleBooking} disabled={busy}>Remarcar para {displayLocal(slot.startsAtLocal)}</Button>}</div>}{managed.status === "completed" && <div className="mt-5 space-y-3 border-t pt-4"><h3 className="font-semibold">Avaliar atendimento</h3><div className="flex gap-2">{[1,2,3,4,5].map((n) => <button key={n} type="button" onClick={() => setReview((p) => ({ ...p, rating: String(n) }))} aria-label={`${n} estrelas`} className={review.rating === String(n) ? "text-amber-500" : "text-muted-foreground"}><Star className="h-6 w-6 fill-current" /></button>)}</div><Textarea aria-label="Comentário da avaliação (opcional)" value={review.comment} onChange={(e) => setReview((p) => ({ ...p, comment: e.target.value.slice(0, 600) }))} placeholder="Comentário opcional; evite dados clínicos sensíveis." /><Button onClick={sendReview} disabled={busy}>Enviar avaliação</Button></div>}</div>}</CardContent></Card>

      {profile.reviews.length > 0 && <section className="space-y-3"><h2 className="text-lg font-bold">Avaliações após consultas concluídas</h2><div className="grid gap-3 md:grid-cols-2">{profile.reviews.slice(0, 6).map((item, index) => <Card key={`${item.createdAt}-${index}`}><CardContent className="p-4"><div className="flex items-center gap-1 text-amber-500">{Array.from({ length: item.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}</div>{item.comment && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.comment}</p>}</CardContent></Card>)}</div></section>}
    </div>
  );
}

// maxLength dos campos da reserva espelha cleanText() em functions/api/public-booking.ts
// (120/120/40/180): antes o servidor truncava em silêncio o que o cliente aceitava.
function Field({ label, children }: { label: string; children: ReactNode }) {
  // <label> envolvendo o campo: antes o <Label> era irmão sem htmlFor e o leitor de tela anunciava o campo sem nome.
  return <label className="block space-y-1.5"><Label asChild><span>{label}</span></Label>{children}</label>;
}
