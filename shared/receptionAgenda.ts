/**
 * receptionAgenda.ts — funções puras da "Agenda da recepção" (chave
 * `reception_agenda`, desligada por padrão).
 *
 * Substituição do BoaConsulta só por soma: tudo aqui trabalha sobre dados que
 * o servidor já devolveu para a clínica ativa. Nada concede acesso nem envia
 * mensagem: o WhatsApp só abre com o gesto da recepção (link wa.me), e o
 * paciente continua sem autoagendamento.
 */
import type { Appointment, AppointmentStatus, AvailabilityBlock, NotificationOutboxItem } from "./operations";
import { addDaysToLocalDate, addMinutesLocal } from "./operations";

/** Horário local "AAAA-MM-DDTHH:MM" de agora no fuso informado (fuso inválido → UTC). */
export function nowLocalMinute(timeZone: string, now: Date = new Date()): string {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
  } catch {
    return now.toISOString().slice(0, 16);
  }
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Dia da semana (0 = domingo) de uma data local AAAA-MM-DD. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Segunda-feira da semana que contém a data (semana de segunda a domingo). */
export function weekStartOf(date: string): string {
  const weekday = weekdayOf(date);
  const back = weekday === 0 ? 6 : weekday - 1;
  return addDaysToLocalDate(date, -back);
}

export interface WeekDay {
  date: string;
  weekday: number;
  appointments: Appointment[];
  blocks: AvailabilityBlock[];
}

/**
 * Sete dias (segunda a domingo) com as consultas e bloqueios de cada um.
 * Consultas canceladas e faltas aparecem só quando `includeClosed` for
 * verdadeiro; a ordem é sempre pelo horário.
 */
export function buildWeek(
  weekStart: string,
  appointments: ReadonlyArray<Appointment>,
  blocks: ReadonlyArray<AvailabilityBlock>,
  includeClosed = false,
): WeekDay[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDaysToLocalDate(weekStart, index);
    const dayStart = `${date}T00:00`;
    const dayEnd = `${addDaysToLocalDate(date, 1)}T00:00`;
    return {
      date,
      weekday: weekdayOf(date),
      appointments: appointments
        .filter((item) => item.startsAtLocal.startsWith(`${date}T`))
        .filter((item) => includeClosed || (item.status !== "cancelled" && item.status !== "no_show"))
        .sort((a, b) => a.startsAtLocal.localeCompare(b.startsAtLocal)),
      blocks: blocks
        .filter((block) => block.startsAtLocal < dayEnd && block.endsAtLocal > dayStart)
        .sort((a, b) => a.startsAtLocal.localeCompare(b.startsAtLocal)),
    };
  });
}

export type ConfirmationWindow = "next24h" | "next48h";

export interface ConfirmationItem {
  appointment: Appointment;
  window: ConfirmationWindow;
  reminder: NotificationOutboxItem | null;
}

const CONFIRMABLE: ReadonlySet<AppointmentStatus> = new Set(["requested", "confirmed"]);

/**
 * Quem a recepção precisa confirmar: consultas solicitadas ou confirmadas que
 * começam depois de agora e até 48 h à frente (no fuso da clínica). Até 24 h
 * → "next24h"; de 24 h a 48 h → "next48h". Cada item traz o lembrete mais
 * recente que ainda vale (pendente ou enviado), se houver.
 */
export function confirmationQueue(
  nowLocal: string,
  appointments: ReadonlyArray<Appointment>,
  notifications: ReadonlyArray<NotificationOutboxItem>,
): ConfirmationItem[] {
  const limit24 = addMinutesLocal(nowLocal, 24 * 60);
  const limit48 = addMinutesLocal(nowLocal, 48 * 60);
  return appointments
    .filter((item) => CONFIRMABLE.has(item.status))
    .filter((item) => item.startsAtLocal > nowLocal && item.startsAtLocal <= limit48)
    .sort((a, b) => a.startsAtLocal.localeCompare(b.startsAtLocal))
    .map((appointment) => ({
      appointment,
      window: appointment.startsAtLocal <= limit24 ? "next24h" as const : "next48h" as const,
      reminder: latestReminder(appointment.id, notifications),
    }));
}

/** Lembrete mais recente da consulta que não falhou. */
export function latestReminder(
  appointmentId: string,
  notifications: ReadonlyArray<NotificationOutboxItem>,
): NotificationOutboxItem | null {
  const candidates = notifications
    .filter((item) => item.appointmentId === appointmentId && item.template === "appointment_reminder")
    .filter((item) => item.status !== "failed")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return candidates[0] ?? null;
}

/** Margem conservadora para o texto na URL do WhatsApp. */
export const WHATSAPP_TEXT_LIMIT = 1800;

/**
 * Telefone brasileiro em E.164 sem "+" (mesma regra de client/src/lib/phoneBr):
 * 10–11 dígitos ganham o 55; 12–13 com 55 ficam como estão; 12–15 outro país.
 * Retorna "" quando não é discável.
 */
export function whatsappNumber(phone: string | null | undefined): string {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  if (digits.length >= 12 && digits.length <= 15) return digits;
  return "";
}

/**
 * Link wa.me com o texto pronto, para a recepção abrir com um clique. Sem
 * telefone discável ou com texto longo demais → null (a tela oferece copiar).
 */
export function whatsappLink(phone: string | null | undefined, text: string): string | null {
  const number = whatsappNumber(phone);
  const message = text.trim();
  if (!number || !message) return null;
  const encoded = encodeURIComponent(message);
  if (encoded.length > WHATSAPP_TEXT_LIMIT) return null;
  return `https://wa.me/${number}?text=${encoded}`;
}

/** Resposta de GET /api/operations?resource=week&start=AAAA-MM-DD. */
export interface ReceptionWeek {
  start: string;
  timezone: string;
  nowLocal: string;
  appointments: Appointment[];
  blocks: AvailabilityBlock[];
  truncated: boolean;
}

const SAFE_PROVIDER_ID = /^[A-Za-z0-9_-]{1,100}$/;

/** URL da semana. O profissional (recepção com vários) é só alvo solicitado. */
export function receptionWeekUrl(start: string, providerId: string | null): string {
  const params = new URLSearchParams({ resource: "week", start });
  if (providerId && SAFE_PROVIDER_ID.test(providerId)) params.set("provider", providerId);
  return `/api/operations?${params.toString()}`;
}

/** Confere o formato da semana; formato inesperado vira erro, nunca tela vazia. */
export function checkReceptionWeek(value: unknown, start: string): ReceptionWeek {
  const body = value as Partial<ReceptionWeek> | null;
  if (
    !body || typeof body !== "object" || body.start !== start
    || !Array.isArray(body.appointments) || !Array.isArray(body.blocks)
    || typeof body.nowLocal !== "string" || typeof body.truncated !== "boolean"
  ) {
    throw new Error("Resposta da semana em formato inesperado.");
  }
  return body as ReceptionWeek;
}
