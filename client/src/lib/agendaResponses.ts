/**
 * agendaResponses.ts — contrato de execução das leituras da Agenda & Gestão.
 *
 * O tipo do TypeScript não valida JSON: uma resposta de formato inesperado
 * (proxy, versão antiga do servidor, serialização quebrada) chegava à tela e
 * derrubava o app inteiro na tela de erro geral, e uma leitura sem resposta
 * deixava a aba carregando para sempre. Aqui cada leitura tem prazo e é
 * conferida com zod antes de chegar à tela:
 *  - transporte (prazo, rede, 5xx) e formato do núcleo viram erro da leitura;
 *  - no painel, uma seção malformada é marcada como inválida (e esvaziada só
 *    para não quebrar cálculos): a aba que depende dela mostra o aviso, nunca
 *    um "vazio" fabricado.
 *
 * Os esquemas conferem o que a tela lê e do jeito que lê (texto exibido pode
 * ser nulo; datas, estados e números usados em contas não). Campos extras
 * passam. Nada aqui concede acesso: o servidor continua sendo a autoridade.
 */
import type { QueryFunctionContext } from "@tanstack/react-query";
import { z } from "zod";
import { authFetch } from "@/lib/authClient";
import { throwIfResNotOk } from "@/lib/queryClient";
import {
  appointmentStatuses,
  paymentStatuses,
  type ClinicDay,
  type FinancialReport,
  type OperationsDashboard,
  type ReceptionDay,
} from "@shared/operations";

/** Prazo de uma leitura da agenda; depois dele a aba mostra o aviso. */
export const AGENDA_READ_TIMEOUT_MS = 20_000;

export type AgendaReadFailure = "timeout" | "offline" | "format";

export class AgendaReadError extends Error {
  readonly kind: AgendaReadFailure;

  constructor(kind: AgendaReadFailure, message: string) {
    super(message);
    this.name = "AgendaReadError";
    this.kind = kind;
  }
}

function formatError(): AgendaReadError {
  return new AgendaReadError("format", "A resposta da agenda veio em formato inesperado.");
}

/**
 * GET autenticado com prazo. A falha de rede, o prazo esgotado e o JSON
 * ilegível viram `AgendaReadError`; o cancelamento pedido pelo react-query
 * segue como cancelamento.
 */
export async function readAgendaJson<T>(
  url: string,
  check: (value: unknown) => T,
  signal?: AbortSignal,
  timeoutMs = AGENDA_READ_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = () => controller.abort();
  if (signal?.aborted) forwardAbort();
  else signal?.addEventListener("abort", forwardAbort, { once: true });
  try {
    let body: unknown;
    try {
      const response = await authFetch(url, { signal: controller.signal });
      await throwIfResNotOk(response);
      body = await response.json();
    } catch (error) {
      if (timedOut) throw new AgendaReadError("timeout", "A agenda demorou demais para responder.");
      if (signal?.aborted) throw error;
      if (error instanceof SyntaxError) throw formatError();
      if (error instanceof TypeError) throw new AgendaReadError("offline", "Sem conexão com o servidor da agenda.");
      throw error;
    }
    return check(body);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}

/** Motivo da falha, em português, para o aviso da aba. */
export function agendaFailureReason(error: unknown): string {
  if (error instanceof AgendaReadError) {
    if (error.kind === "timeout") return "o servidor demorou demais para responder";
    if (error.kind === "offline") return "sem conexão com o servidor";
    return "a resposta veio em formato inesperado";
  }
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === "number" && status >= 500) return "o servidor está temporariamente indisponível";
  return "a leitura foi recusada";
}

/**
 * Prazo, rede, 5xx e formato: a última leitura válida pode continuar na tela,
 * marcada como tal. Recusas (sessão, permissão, vínculo) não: ali a tela
 * inteira volta a pedir acesso, sem mostrar dados que talvez não valham mais.
 */
export function isTransientAgendaFailure(error: unknown): boolean {
  if (error instanceof AgendaReadError) return true;
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" && status >= 500;
}

// Texto exibido: string, nulo ou ausente (o React mostra nulo como nada).
const shownText = z.string().nullish();
const appointmentStatus = z.enum(appointmentStatuses);

/** O que a recepção do dia lê de uma consulta (mesmo contrato do PR 1628). */
const dayAppointmentShape = {
  id: z.string(),
  startsAtLocal: z.string(),
  status: appointmentStatus,
  patientName: shownText,
  guardianName: shownText,
  guardianPhone: shownText,
  serviceName: shownText,
  serviceModality: shownText,
  checkedInAt: shownText,
};

const appointmentSchema = z.looseObject({
  ...dayAppointmentShape,
  providerUserId: z.string(),
  endsAtLocal: z.string(),
  patientId: shownText,
});

const DASHBOARD_SECTIONS = {
  services: z.array(z.looseObject({
    id: z.string(),
    name: z.string(),
    durationMinutes: z.number(),
    priceCents: z.number().nullish(),
    modality: shownText,
    active: z.boolean(),
    publicVisible: z.boolean(),
  })),
  rules: z.array(z.looseObject({
    id: z.string(),
    weekday: z.number().int().min(0).max(6),
    startMinute: z.number(),
    endMinute: z.number(),
  })),
  blocks: z.array(z.looseObject({
    id: z.string(),
    startsAtLocal: z.string(),
    endsAtLocal: z.string(),
    reason: shownText,
  })),
  appointments: z.array(appointmentSchema),
  waitlist: z.array(z.looseObject({
    id: z.string(),
    status: z.string(),
    patientName: shownText,
    serviceName: shownText,
    guardianName: shownText,
    guardianPhone: shownText,
  })),
  reviews: z.array(z.looseObject({
    id: z.string(),
    rating: z.number(),
    comment: shownText,
    approved: z.boolean(),
  })),
  notifications: z.array(z.looseObject({
    id: z.string(),
    channel: z.string(),
    template: z.string(),
    recipient: shownText,
    message: z.string(),
    status: z.string(),
    attempts: z.number().nullish(),
    lastError: shownText,
    emailEligible: z.boolean().nullish(),
  })),
  staff: z.array(z.looseObject({
    staffUserId: z.string(),
    staffName: shownText,
    staffEmail: shownText,
    active: z.boolean(),
  })),
  audit: z.array(z.looseObject({
    id: z.string(),
    actorName: shownText,
    action: z.string(),
    createdAt: z.string(),
  })),
};

export type DashboardSection = keyof typeof DASHBOARD_SECTIONS | "emailDelivery";

/** Painel conferido: seções inválidas listadas, nunca exibidas como vazias. */
export type CheckedDashboard = OperationsDashboard & { invalidSections: DashboardSection[] };

const dashboardCore = z.looseObject({
  profile: z.looseObject({
    slug: z.string(),
    displayName: shownText,
    specialty: shownText,
    locationLabel: shownText,
    timezone: z.string(),
    bookingEnabled: z.boolean(),
  }),
  metrics: z.looseObject({
    today: z.number(),
    upcoming: z.number(),
    requested: z.number(),
    waitlist: z.number(),
    noShow30d: z.number(),
    expectedCents: z.number(),
    paidCents: z.number(),
  }),
  access: z.looseObject({
    clinicId: z.string(),
    actorUserId: z.string(),
    providerUserId: z.string(),
    providerName: z.string(),
    delegated: z.boolean(),
    canConfigure: z.boolean(),
    availableProviders: z.array(z.looseObject({ id: z.string(), name: z.string() })).optional(),
  }),
});

const emailDeliverySchema = z.looseObject({ active: z.boolean(), maxAttempts: z.number() });

export function checkOperationsDashboard(value: unknown): CheckedDashboard {
  const core = dashboardCore.safeParse(value);
  if (!core.success) throw formatError();
  const raw = value as Record<string, unknown>;
  const invalidSections: DashboardSection[] = [];
  const sections: Record<string, unknown> = {};
  for (const [name, schema] of Object.entries(DASHBOARD_SECTIONS)) {
    const parsed = schema.safeParse(raw[name]);
    sections[name] = parsed.success ? parsed.data : [];
    if (!parsed.success) invalidSections.push(name as DashboardSection);
  }
  // Ausente = resposta antiga, tratada como envio manual; presente e torto = inválido.
  let emailDelivery: unknown = undefined;
  if (raw.emailDelivery !== undefined) {
    const parsed = emailDeliverySchema.safeParse(raw.emailDelivery);
    if (parsed.success) emailDelivery = parsed.data;
    else invalidSections.push("emailDelivery");
  }
  return { ...core.data, ...sections, emailDelivery, invalidSections } as unknown as CheckedDashboard;
}

const receptionDaySchema = z.looseObject({
  date: z.string(),
  nowLocal: z.string(),
  truncated: z.boolean(),
  providerName: shownText,
  appointments: z.array(z.looseObject(dayAppointmentShape)),
});

/** Recepção do dia: o dia devolvido precisa ser o pedido. */
export function checkReceptionDay(value: unknown, date: string): ReceptionDay {
  const parsed = receptionDaySchema.safeParse(value);
  if (!parsed.success || parsed.data.date !== date) throw formatError();
  return parsed.data as unknown as ReceptionDay;
}

const clinicDaySchema = z.looseObject({
  date: z.string(),
  nowLocal: z.string(),
  truncated: z.boolean(),
  appointments: z.array(z.looseObject({
    ...dayAppointmentShape,
    providerUserId: z.string(),
  })),
  providers: z.array(z.looseObject({
    providerUserId: z.string(),
    providerName: z.string(),
    count: z.number(),
  })),
});

/** Agenda da clínica: o dia devolvido precisa ser o pedido. */
export function checkClinicDay(value: unknown, date: string): ClinicDay {
  const parsed = clinicDaySchema.safeParse(value);
  if (!parsed.success || parsed.data.date !== date) throw formatError();
  return parsed.data as unknown as ClinicDay;
}

const reportGroup = z.looseObject({ key: z.string(), label: z.string(), count: z.number(), cents: z.number() });
const financialReportSchema = z.looseObject({
  period: z.looseObject({ from: z.string(), to: z.string() }),
  summary: z.looseObject({
    appointments: z.number(),
    attended: z.number(),
    completed: z.number(),
    cancelled: z.number(),
    noShow: z.number(),
    expectedCents: z.number(),
    paidCents: z.number(),
    pendingCents: z.number(),
    refundedCents: z.number(),
    waivedCount: z.number(),
    noAmountCount: z.number(),
  }),
  byPaymentMethod: z.array(reportGroup),
  byService: z.array(reportGroup),
  rows: z.array(z.looseObject({
    id: z.string(),
    startsAtLocal: z.string(),
    status: appointmentStatus,
    serviceName: shownText,
    patientName: shownText,
    guardianName: shownText,
    amountCents: z.number().nullable(),
    paymentStatus: z.enum(paymentStatuses),
    paymentMethod: shownText,
  })),
  truncated: z.boolean(),
});

export function checkFinancialReport(value: unknown): FinancialReport {
  const parsed = financialReportSchema.safeParse(value);
  if (!parsed.success) throw formatError();
  return parsed.data as unknown as FinancialReport;
}

const patientListSchema = z.looseObject({
  data: z.array(z.looseObject({
    id: z.string(),
    profile: z.looseObject({ name: shownText, birthDate: shownText }).nullish(),
  })),
});

export interface AgendaPatientOption {
  id: string;
  name: string;
  birthDate: string | null;
}

/** Pacientes para o vínculo clínico; `null` = lista ilegível (não é "nenhum paciente"). */
export function checkPatientOptions(value: unknown): AgendaPatientOption[] | null {
  const parsed = patientListSchema.safeParse(value);
  if (!parsed.success) return null;
  return parsed.data.data.map((patient) => ({
    id: patient.id,
    name: patient.profile?.name?.trim() || "Paciente",
    birthDate: patient.profile?.birthDate ?? null,
  }));
}

/** queryFn do painel: a chave da consulta é a própria URL (ver `dashboardKeyFor`). */
export function readOperationsDashboard({ queryKey, signal }: QueryFunctionContext): Promise<CheckedDashboard> {
  return readAgendaJson(String(queryKey[0]), checkOperationsDashboard, signal);
}
