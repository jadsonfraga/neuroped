import { roleHasPermission } from "../../../shared/permissions";
import { getContextUser } from "../auth/_authorization";
import { generateFamilyCredential } from "../family-access/_shared";
import { clinicalCryptoReady } from "../tenant/_crypto";
import type { TenantEnv } from "../tenant/_core";
import {
  appointmentToApi,
  assertLocalDateTime,
  cleanOptionalText,
  cleanText,
  contactEmailValid,
  contactPhoneValid,
  decryptText,
  encryptText,
  prepareNotification,
  ensureOperationsSchema,
  ensureProviderProfile,
  errorResponse,
  getService,
  jsonResponse,
  parseModality,
  parsePaymentStatus,
  parseStatus,
  profileToApi,
  randomAccessToken,
  releaseSlotLocksAfterSuccessfulMutationStatement,
  serviceToApi,
  sha256,
  slotLockStatements,
  slotLockStatementsForAppointmentState,
  slugify,
  validSlug,
  type AppointmentRow,
  type OperationsEnv,
  type ServiceRow,
} from "./_core";
import {
  EMAIL_NOTIFICATION_TEMPLATES,
  MAX_EMAIL_ATTEMPTS,
  buildPatientMessage,
  dispatchNotificationEmail,
  EMAIL_OUTCOME_UNKNOWN,
  LEGACY_EMAIL_PROVIDER_ERROR,
  requiresEmailReview,
  emailDeliveryActive,
  loadNotificationContext,
} from "./_notificationDelivery";
import {
  ensureOperationsHardeningSchema,
  linkOperationsOperator,
  listOperationsAudit,
  listOperationsStaff,
  logOperationsAudit,
  setOperationsStaffActive,
  type OperationsPrincipal,
  type OperationsProviderChoice,
} from "./_access";
import { resolveOperationsContext, type OperationsContextFailure } from "./_context";
import { scaleReminderEnabled, sweepDueScaleReminders, type ScaleReminderEnv } from "../scale/_reminders";
import {
  attendanceBaseUrl,
  attendanceConfirmationEnabled,
  attendanceConfirmationsFor,
  attendanceUrl,
  newAttendanceToken,
  prepareAttendanceConfirmation,
} from "./_attendance";
import {
  newSatisfactionToken,
  prepareSatisfactionSurvey,
  satisfactionBaseUrl,
  satisfactionSummary,
  satisfactionSurveyEnabled,
  satisfactionUrl,
} from "./_satisfaction";
import {
  buildFinancialReport,
  financialReportCsv,
  financialReportFilename,
  parseFinancialPeriod,
} from "./_financialReport";
import {
  addMinutesLocal,
  isAcceptedPaymentMethod,
  isValidLocalDate,
  isValidTimeZone,
  type AppointmentStatus,
} from "../../../shared/operations";
import { readJsonBody as readBody, nowInProviderTimezone as localNow } from "./_core";
import { isClinicFeatureEnabled } from "../tenant/_features";
import {
  RECEPTION_AGENDA_DISABLED,
  buildMonthlyReport,
  importAppointments,
  isValidMonth,
  parseRegistrationInput,
  readAppointmentHistory,
  readRegistrations,
  readReturnsDue,
  receptionAgendaEnabled,
  saveRegistration,
} from "./_receptionAgenda";

function canConfigure(role: string): boolean {
  return role === "admin" || role === "professional";
}

function canOperate(role: string): boolean {
  return canConfigure(role) || role === "operator" || role === "reader";
}

function moneyCents(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100000000) return null;
  return Math.round(parsed);
}

/**
 * Valor monetário informado. Ausente, vazio ou nulo = "não informado" (ok, sem
 * valor). Número inválido (negativo, acima do teto, texto) = recusa, em vez de
 * virar "sem valor" em silêncio.
 */
function moneyInput(value: unknown): { ok: true; cents: number | null } | { ok: false } {
  if (value === null || value === undefined || value === "") return { ok: true, cents: null };
  const cents = moneyCents(value);
  return cents === null ? { ok: false } : { ok: true, cents };
}

/** Modalidade informada precisa ser uma das aceitas; ausente = não informada. */
function modalityInput(value: unknown): { ok: true; modality: "in_person" | "remote" | null } | { ok: false } {
  if (value === null || value === undefined || value === "") return { ok: true, modality: null };
  const modality = parseModality(value);
  return modality === null ? { ok: false } : { ok: true, modality };
}

function integerBetween(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

function addDaysLocalMinute(value: string, days: number): string {
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, hour, minute));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}T${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

async function patientBelongsToClinic(
  db: D1Database,
  patientId: string,
  clinicId: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT id
         FROM live_patients
        WHERE id = ? AND clinic_id = ? AND status = 'active'
        LIMIT 1`,
    )
    .bind(patientId, clinicId)
    .first<{ id: string }>();
  return Boolean(row?.id);
}

/** Financeiro da consulta só para quem configura; a recepção recebe redigido. */
async function appointmentsForPrincipal(env: OperationsEnv, principal: OperationsPrincipal, rows: AppointmentRow[]) {
  const full = await Promise.all(rows.map((row) => appointmentToApi(env, row)));
  return principal.canConfigure
    ? full
    : full.map((item) => ({
        ...item,
        amountCents: null,
        paymentStatus: "pending" as const,
        paymentMethod: null,
      }));
}

/**
 * Confirmação de presença registrada pela família (lacuna 8). Só com
 * ATTENDANCE_CONFIRMATION_ENABLED: com a flag desligada a lista volta
 * idêntica, sem consulta extra. Falha de leitura nunca derruba a agenda.
 */
async function withAttendance<T extends { id: string; startsAtLocal: string }>(
  env: OperationsEnv,
  db: D1Database,
  providerUserId: string,
  clinicId: string,
  appointments: T[],
): Promise<Array<T & { attendanceConfirmedAt?: string | null }>> {
  if (!attendanceConfirmationEnabled(env)) return appointments;
  try {
    const confirmed = await attendanceConfirmationsFor(db, providerUserId, clinicId, appointments);
    return appointments.map((item) => ({ ...item, attendanceConfirmedAt: confirmed.get(item.id) ?? null }));
  } catch (error) {
    console.error("[operations.attendance]", error instanceof Error ? error.name : "unknown");
    return appointments;
  }
}

const RECEPTION_DAY_LIMIT = 200;

/**
 * Agenda da clínica inteira num dia (só leitura) para owner/clinic_admin.
 *
 * A fronteira é a membership ATIVA da própria clínica resolvida no contexto
 * (`clinicId`): a consulta só sai se o ator for membro `owner`/`clinic_admin`
 * ATIVO daquela clínica exata (`roleHasPermission(role,
 * "organization.metrics.read")` é a mesma matriz RBAC do restante do tenant
 * — só owner/clinic_admin —, fail-closed para qualquer outro
 * papel). Profissional, recepção e leitor recebem 403 sem revelar nada.
 *
 * Cada linha carrega o dono real (`provider_user_id` vem da própria consulta),
 * então o front nunca rotula uma consulta com o nome errado. Como a recepção
 * não tem direito a financeiro, mas dono/admin têm, o payload mantém os valores
 * de `appointmentToApi` — o gate acima já restringe quem chega aqui.
 */
const CLINIC_DAY_LIMIT = 400;

async function getClinicDay(
  db: D1Database,
  env: OperationsEnv,
  authUser: { id: string; name: string },
  clinicId: string,
  date: string,
) {
  const membership = await db
    .prepare(
      `SELECT role FROM clinic_memberships
        WHERE clinic_id = ? AND user_id = ? AND active = 1
        LIMIT 1`,
    )
    .bind(clinicId, authUser.id)
    .first<{ role: string }>();
  if (!membership || !roleHasPermission(membership.role, "organization.metrics.read")) {
    return errorResponse(
      "Agenda da clínica restrita ao responsável pela clínica.",
      "FORBIDDEN",
      403,
    );
  }
  const clinic = await db
    .prepare(`SELECT timezone FROM clinics WHERE id = ? AND status = 'active' LIMIT 1`)
    .bind(clinicId)
    .first<{ timezone: string }>();
  if (!clinic?.timezone || !isValidTimeZone(clinic.timezone)) {
    return errorResponse("Clínica sem fuso horário válido.", "CLINIC_TIMEZONE_REQUIRED", 409);
  }
  const dayStart = `${date}T00:00`;
  const dayEnd = addMinutesLocal(dayStart, 24 * 60);
  const { results } = await db
    .prepare(
      `SELECT a.*, s.name AS service_name, s.modality AS service_modality,
              p.name AS provider_name
         FROM appointments a
         JOIN booking_services s ON s.id = a.service_id
         JOIN users p ON p.id = a.provider_user_id
        WHERE a.clinic_id = ?
          AND a.starts_at_local >= ? AND a.starts_at_local < ?
        ORDER BY a.starts_at_local ASC, a.id ASC
        LIMIT ${CLINIC_DAY_LIMIT + 1}`,
    )
    .bind(clinicId, dayStart, dayEnd)
    .all<AppointmentRow & { provider_name: string }>();
  const rows = results ?? [];
  const appointments = await Promise.all(
    rows.slice(0, CLINIC_DAY_LIMIT).map((row) => appointmentToApi(env, row)),
  );
  const providers = new Map<string, { providerUserId: string; providerName: string; count: number }>();
  for (const row of rows.slice(0, CLINIC_DAY_LIMIT)) {
    const entry = providers.get(row.provider_user_id) ?? {
      providerUserId: row.provider_user_id,
      providerName: row.provider_name,
      count: 0,
    };
    entry.count += 1;
    providers.set(row.provider_user_id, entry);
  }
  return {
    date,
    timezone: clinic.timezone,
    nowLocal: localNow(clinic.timezone),
    clinicId,
    appointments,
    providers: [...providers.values()].sort(
      (a, b) => a.providerName.localeCompare(b.providerName, "pt-BR") || a.providerUserId.localeCompare(b.providerUserId),
    ),
    truncated: rows.length > CLINIC_DAY_LIMIT,
  };
}

/**
 * Consultas de UM dia da agenda (todos os estados), para a Recepção do dia.
 *
 * O painel traz no máximo 250 consultas, priorizando as futuras: numa agenda
 * cheia, as consultas da manhã de hoje (já com check-in) podiam ficar de fora.
 * Aqui o recorte é exato por dia, no fuso do profissional, com o mesmo escopo
 * (profissional + clínica) e a mesma redação do financeiro para a recepção.
 */
async function getReceptionDay(
  db: D1Database,
  env: OperationsEnv,
  provider: { id: string; name: string },
  principal: OperationsPrincipal,
  clinicId: string,
  date: string,
) {
  const profile = await ensureProviderProfile(db, provider);
  const { results } = await db
    .prepare(
      `SELECT a.*, s.name AS service_name, s.modality AS service_modality
         FROM appointments a
         JOIN booking_services s ON s.id = a.service_id
        WHERE a.provider_user_id = ? AND a.clinic_id = ?
          AND a.starts_at_local >= ? AND a.starts_at_local < ?
        ORDER BY a.starts_at_local ASC, a.id ASC
        LIMIT ${RECEPTION_DAY_LIMIT + 1}`,
    )
    .bind(provider.id, clinicId, `${date}T00:00`, addMinutesLocal(`${date}T00:00`, 24 * 60))
    .all<AppointmentRow>();
  const rows = results ?? [];
  return {
    date,
    timezone: profile.timezone,
    nowLocal: localNow(profile.timezone),
    providerName: principal.providerName,
    appointments: await withAttendance(env, db, provider.id, clinicId,
      await appointmentsForPrincipal(env, principal, rows.slice(0, RECEPTION_DAY_LIMIT))),
    truncated: rows.length > RECEPTION_DAY_LIMIT,
  };
}

const RECEPTION_WEEK_LIMIT = 400;

/**
 * Semana da agenda da recepção (chave `reception_agenda`): consultas e
 * bloqueios de 7 dias a partir de `start`, do mesmo par (profissional,
 * clínica) já resolvido. Mesma redação do resto da agenda para a recepção.
 */
async function getReceptionWeek(
  db: D1Database,
  env: OperationsEnv,
  provider: { id: string; name: string },
  principal: OperationsPrincipal,
  clinicId: string,
  start: string,
) {
  const profile = await ensureProviderProfile(db, provider);
  const from = `${start}T00:00`;
  const to = addMinutesLocal(from, 7 * 24 * 60);
  const { results } = await db
    .prepare(
      `SELECT a.*, s.name AS service_name, s.modality AS service_modality
         FROM appointments a
         JOIN booking_services s ON s.id = a.service_id
        WHERE a.provider_user_id = ? AND a.clinic_id = ?
          AND a.starts_at_local >= ? AND a.starts_at_local < ?
        ORDER BY a.starts_at_local ASC, a.id ASC
        LIMIT ${RECEPTION_WEEK_LIMIT + 1}`,
    )
    .bind(provider.id, clinicId, from, to)
    .all<AppointmentRow>();
  const blocks = await db
    .prepare(
      `SELECT * FROM booking_blocks
        WHERE provider_user_id = ? AND clinic_id = ?
          AND starts_at_local < ? AND ends_at_local > ?
        ORDER BY starts_at_local ASC
        LIMIT 100`,
    )
    .bind(provider.id, clinicId, to, from)
    .all<any>();
  const rows = results ?? [];
  return {
    start,
    timezone: profile.timezone,
    nowLocal: localNow(profile.timezone),
    appointments: await appointmentsForPrincipal(env, principal, rows.slice(0, RECEPTION_WEEK_LIMIT)),
    blocks: (blocks.results ?? []).map((row) => ({
      id: row.id,
      providerUserId: row.provider_user_id,
      startsAtLocal: row.starts_at_local,
      endsAtLocal: row.ends_at_local,
      reason: row.reason,
      createdAt: row.created_at,
    })),
    truncated: rows.length > RECEPTION_WEEK_LIMIT,
  };
}

async function getDashboard(
  db: D1Database,
  env: OperationsEnv,
  provider: { id: string; name: string },
  principal: OperationsPrincipal,
  clinicId: string,
  availableProviders: OperationsProviderChoice[] = [],
) {
  const profile = await ensureProviderProfile(db, provider);
  const nowMinute = localNow(profile.timezone);
  const today = nowMinute.slice(0, 10);
  const next30 = addDaysLocalMinute(nowMinute, 30);
  const prior30 = addDaysLocalMinute(nowMinute, -30);

  const servicesResult = await db
    .prepare(`SELECT * FROM booking_services WHERE provider_user_id = ? AND clinic_id = ? ORDER BY active DESC, name`)
    .bind(provider.id, clinicId)
    .all<ServiceRow>();
  const rulesResult = await db
    .prepare(`SELECT * FROM booking_availability_rules WHERE provider_user_id = ? AND clinic_id = ? ORDER BY weekday, start_minute`)
    .bind(provider.id, clinicId)
    .all<any>();
  const blocksResult = await db
    .prepare(`SELECT * FROM booking_blocks WHERE provider_user_id = ? AND clinic_id = ? ORDER BY starts_at_local DESC LIMIT 100`)
    .bind(provider.id, clinicId)
    .all<any>();
  const appointmentsResult = await db
    .prepare(
      `SELECT a.*, s.name AS service_name, s.modality AS service_modality
         FROM appointments a
         JOIN booking_services s ON s.id = a.service_id
        WHERE a.provider_user_id = ? AND a.clinic_id = ?
        ORDER BY
          CASE
            WHEN a.starts_at_local >= ?
             AND a.status IN ('requested','confirmed','checked_in','in_care')
            THEN 0 ELSE 1
          END ASC,
          CASE
            WHEN a.starts_at_local >= ?
             AND a.status IN ('requested','confirmed','checked_in','in_care')
            THEN a.starts_at_local
          END ASC,
          a.starts_at_local DESC
        LIMIT 250`,
    )
    .bind(provider.id, clinicId, nowMinute, nowMinute)
    .all<AppointmentRow>();
  const waitlistResult = await db
    .prepare(
      `SELECT w.*, s.name AS service_name
         FROM waitlist_entries w
         JOIN booking_services s ON s.id = w.service_id
        WHERE w.provider_user_id = ? AND w.clinic_id = ?
        ORDER BY CASE w.status WHEN 'waiting' THEN 0 WHEN 'offered' THEN 1 ELSE 2 END, w.created_at DESC
        LIMIT 150`,
    )
    .bind(provider.id, clinicId)
    .all<any>();
  const reviewsResult = await db
    .prepare(`SELECT * FROM appointment_reviews WHERE provider_user_id = ? AND clinic_id = ? ORDER BY created_at DESC LIMIT 100`)
    .bind(provider.id, clinicId)
    .all<any>();
  const notificationsResult = await db
    .prepare(
      `SELECT n.*, (a.guardian_email_encrypted IS NOT NULL) AS has_guardian_email
         FROM notification_outbox n
         LEFT JOIN appointments a ON a.id = n.appointment_id
           AND a.clinic_id = n.clinic_id AND a.provider_user_id = n.provider_user_id
        WHERE n.provider_user_id = ? AND n.clinic_id = ?
        ORDER BY n.created_at DESC
        LIMIT 120`,
    )
    .bind(provider.id, clinicId)
    .all<any>();

  const fullServices = (servicesResult.results ?? []).map(serviceToApi);
  const services = principal.canConfigure
    ? fullServices
    : fullServices.map((item) => ({ ...item, priceCents: null }));
  const appointments = await withAttendance(env, db, provider.id, clinicId,
    await appointmentsForPrincipal(env, principal, appointmentsResult.results ?? []));
  const waitlist = await Promise.all(
    (waitlistResult.results ?? []).map(async (row) => ({
      id: row.id,
      providerUserId: row.provider_user_id,
      serviceId: row.service_id,
      preferredDate: row.preferred_date,
      status: row.status,
      guardianName: await decryptText(env, row.guardian_name_encrypted, "guardian_name"),
      guardianEmail: await decryptText(env, row.guardian_email_encrypted, "guardian_email"),
      guardianPhone: await decryptText(env, row.guardian_phone_encrypted, "guardian_phone"),
      patientName: await decryptText(env, row.patient_name_encrypted, "patient_name"),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      serviceName: row.service_name,
    })),
  );
  const fullReviews = await Promise.all(
    (reviewsResult.results ?? []).map(async (row) => ({
      id: row.id,
      appointmentId: row.appointment_id,
      providerUserId: row.provider_user_id,
      rating: row.rating,
      comment: await decryptText(env, row.comment_encrypted, "comment"),
      approved: Boolean(row.approved),
      createdAt: row.created_at,
    })),
  );
  const notifications = await Promise.all(
    (notificationsResult.results ?? []).map(async (row) => ({
      id: row.id,
      appointmentId: row.appointment_id,
      providerUserId: row.provider_user_id,
      channel: row.channel,
      template: row.template,
      recipient: await decryptText(env, row.recipient_encrypted, "recipient"),
      message: (await decryptText(env, row.payload_encrypted, "payload")) ?? "",
      status: row.status,
      // Colunas da 0031; ausentes (migração pendente) viram 0/null.
      attempts: Number(row.attempts ?? 0),
      lastError: requiresEmailReview(row.status, row.last_error ?? null) ? EMAIL_OUTCOME_UNKNOWN : row.last_error ?? null,
      lastAttemptAt: row.last_attempt_at ?? null,
      emailEligible: EMAIL_NOTIFICATION_TEMPLATES.has(String(row.template)) && Boolean(row.has_guardian_email),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
  );

  const [appointmentMetrics, waitlistMetrics, reviewMetrics, notificationMetrics] = await Promise.all([
    db.prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN substr(starts_at_local, 1, 10) = ? AND status NOT IN ('cancelled','no_show') THEN 1 ELSE 0 END), 0) AS today_count,
         COALESCE(SUM(CASE WHEN starts_at_local >= ? AND status IN ('requested','confirmed','checked_in','in_care') THEN 1 ELSE 0 END), 0) AS upcoming_count,
         COALESCE(SUM(CASE WHEN status = 'requested' THEN 1 ELSE 0 END), 0) AS requested_count,
         COALESCE(SUM(CASE WHEN status = 'no_show' AND starts_at_local >= ? AND starts_at_local <= ? THEN 1 ELSE 0 END), 0) AS no_show_30d,
         COALESCE(SUM(CASE WHEN starts_at_local >= ? AND starts_at_local <= ? AND status NOT IN ('cancelled','no_show') THEN COALESCE(amount_cents, 0) ELSE 0 END), 0) AS expected_cents,
         COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN COALESCE(amount_cents, 0) ELSE 0 END), 0) AS paid_cents
       FROM appointments
      WHERE provider_user_id = ? AND clinic_id = ?`,
    ).bind(today, nowMinute, prior30, nowMinute, nowMinute, next30, provider.id, clinicId).first<{
      today_count: number; upcoming_count: number; requested_count: number; no_show_30d: number;
      expected_cents: number; paid_cents: number;
    }>(),
    db.prepare(
      `SELECT COUNT(*) AS count FROM waitlist_entries WHERE provider_user_id = ? AND clinic_id = ? AND status = 'waiting'`,
    ).bind(provider.id, clinicId).first<{ count: number }>(),
    db.prepare(
      `SELECT COUNT(*) AS count FROM appointment_reviews WHERE provider_user_id = ? AND clinic_id = ? AND approved = 0`,
    ).bind(provider.id, clinicId).first<{ count: number }>(),
    db.prepare(
      `SELECT COUNT(*) AS count FROM notification_outbox WHERE provider_user_id = ? AND clinic_id = ? AND status = 'pending_provider'`,
    ).bind(provider.id, clinicId).first<{ count: number }>(),
  ]);

  const metrics = {
    today: appointmentMetrics?.today_count ?? 0,
    upcoming: appointmentMetrics?.upcoming_count ?? 0,
    requested: appointmentMetrics?.requested_count ?? 0,
    waitlist: waitlistMetrics?.count ?? 0,
    pendingReviews: principal.canConfigure ? (reviewMetrics?.count ?? 0) : 0,
    pendingNotifications: notificationMetrics?.count ?? 0,
    expectedCents: principal.canConfigure ? (appointmentMetrics?.expected_cents ?? 0) : 0,
    paidCents: principal.canConfigure ? (appointmentMetrics?.paid_cents ?? 0) : 0,
    noShow30d: appointmentMetrics?.no_show_30d ?? 0,
  };

  const receptionAgenda = await isClinicFeatureEnabled(db, clinicId, "reception_agenda");
  return {
    profile: profileToApi(profile),
    services,
    rules: (rulesResult.results ?? []).map((row) => ({
      id: row.id,
      providerUserId: row.provider_user_id,
      weekday: row.weekday,
      startMinute: row.start_minute,
      endMinute: row.end_minute,
      slotMinutes: row.slot_minutes,
      active: Boolean(row.active),
      createdAt: row.created_at,
    })),
    blocks: (blocksResult.results ?? []).map((row) => ({
      id: row.id,
      providerUserId: row.provider_user_id,
      startsAtLocal: row.starts_at_local,
      endsAtLocal: row.ends_at_local,
      reason: row.reason,
      createdAt: row.created_at,
    })),
    appointments,
    waitlist,
    reviews: principal.canConfigure ? fullReviews : [],
    notifications,
    emailDelivery: { active: emailDeliveryActive(env), maxAttempts: MAX_EMAIL_ATTEMPTS },
    // Chave por clínica, desligada por padrão (fail-closed): só a decisão
    // gravada da clínica liga as somas da agenda da recepção.
    features: { receptionAgenda },
    // Cadastro da marcação (nascimento, particular/convênio, cidade): só com a chave.
    ...(receptionAgenda
      ? { registrations: await readRegistrations(db, env, provider.id, clinicId, appointments.map((item) => item.id)) }
      : {}),
    metrics,
    // `availableProviders`: só a recepção escolhe de qual profissional opera; o
    // profissional não recebe a chave (payload inalterado).
    access: { ...principal, clinicId, ...(principal.delegated ? { availableProviders } : {}) },
    staff: principal.canConfigure ? await listOperationsStaff(db, provider.id) : [],
    audit: await listOperationsAudit(db, provider.id, clinicId, 40),
    // Lacuna 21: resumo interno da pesquisa, só com a flag e só para o profissional.
    ...(satisfactionSurveyEnabled(env) && principal.canConfigure
      ? { satisfaction: await satisfactionSummary(db, env, provider.id, clinicId).catch((error) => {
          console.error("[operations.satisfaction]", error instanceof Error ? error.name : "unknown");
          return null;
        }) }
      : {}),
  };
}

async function preparePrincipal(context: Parameters<PagesFunction<OperationsEnv>>[0]) {
  const user = getContextUser(context);
  if (!user || !canOperate(user.role) || !context.env.DB) return null;
  await ensureOperationsSchema(context.env.DB);
  await ensureOperationsHardeningSchema(context.env.DB);
  // A recepção (`operator` legado ou `reader` com membership `assistant`) é
  // delegada ao profissional e não ganha escopo clínico só
  // para operar a agenda. A fronteira tenant da agenda, portanto, é a clínica do
  // provider responsável — nunca uma elevação clínica da secretária. Ela precisa,
  // porém, ser membro `assistant` ATIVO dessa clínica a cada requisição.
  // Com mais de um profissional, o escolhido (`?provider=`) é só um alvo
  // solicitado, validado em `resolveOperationsContext` (mesma fonte do middleware).
  const resolved = await resolveOperationsContext(context.env.DB, user, context.request);
  if (!resolved.ok) return { ok: false as const, failure: resolved as OperationsContextFailure };
  return {
    ok: true as const,
    authUser: user,
    principal: resolved.principal,
    clinicId: resolved.clinicId,
    availableProviders: resolved.availableProviders,
    provider: { id: resolved.principal.providerUserId, name: resolved.principal.providerName },
  };
}

/** 409 com a lista, 403 indisponível; o resto mantém as respostas históricas. */
function deniedResponse(
  user: { role: string } | null | undefined,
  failure?: OperationsContextFailure,
): Response {
  if (failure?.code === "PROVIDER_SELECTION_REQUIRED") {
    return jsonResponse({ error: failure.error, code: failure.code, providers: failure.providers }, 409);
  }
  if (failure?.code === "PROVIDER_NOT_AVAILABLE") {
    return errorResponse(failure.error, failure.code, 403);
  }
  return errorResponse(
    user?.role === "operator" || user?.role === "reader"
      ? "Recepção ainda não vinculada a um profissional."
      : "Acesso não autorizado.",
    user?.role === "operator" || user?.role === "reader" ? "STAFF_LINK_REQUIRED" : "FORBIDDEN",
    403,
  );
}

/**
 * GET ?resource=financial_report&from=AAAA-MM-DD&to=AAAA-MM-DD[&format=csv]
 *
 * Restrito a quem configura a agenda (o financeiro nunca vai para a recepção).
 * A exportação CSV leva nomes de pacientes e responsáveis, então fica registrada
 * na trilha operacional (só a contagem de linhas, nunca o conteúdo).
 */
async function financialReportResponse(
  env: OperationsEnv,
  url: URL,
  principal: OperationsPrincipal,
  provider: { id: string; name: string },
  clinicId: string,
): Promise<Response> {
  if (!principal.canConfigure) {
    return errorResponse("Relatório financeiro restrito ao profissional responsável.", "FORBIDDEN", 403);
  }
  const period = parseFinancialPeriod(url);
  if (!period.ok) return errorResponse(period.error, period.code, 400);
  const report = await buildFinancialReport(env.DB!, env, provider.id, clinicId, period.from, period.to);
  if (url.searchParams.get("format") !== "csv") return jsonResponse(report);

  await logOperationsAudit(env.DB!, principal, clinicId, {
    action: "financial_report_export",
    targetType: "financial_report",
    targetId: `${period.from}_${period.to}`,
    metadata: { count: report.rows.length },
  });
  return new Response(financialReportCsv(report), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${financialReportFilename(period.from, period.to)}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const onRequestGet: PagesFunction<OperationsEnv> = async (context) => {
  const { env } = context;
  if (!env.DB) return errorResponse("Agenda exige banco persistente.", "DB_REQUIRED", 503);

  try {
    const prepared = await preparePrincipal(context);
    if (!prepared || !prepared.ok) {
      return deniedResponse(getContextUser(context), prepared?.failure);
    }
    const url = new URL(context.request.url);
    // Lacuna 7 (flag desligada por padrão): abrir a agenda também libera os
    // lembretes de questionário vencidos da clínica, fora do caminho da
    // resposta (waitUntil). Sem a flag, nada é agendado; falha nunca afeta a agenda.
    const reminderEnv = env as OperationsEnv & ScaleReminderEnv;
    if (scaleReminderEnabled(reminderEnv) && typeof context.waitUntil === "function") {
      context.waitUntil(sweepDueScaleReminders(env.DB, reminderEnv, prepared.clinicId).then(() => undefined));
    }
    if (url.searchParams.get("resource") === "day") {
      const date = (url.searchParams.get("date") ?? "").trim();
      if (!isValidLocalDate(date)) return errorResponse("Data inválida.", "VALIDATION_ERROR", 400);
      return jsonResponse(
        await getReceptionDay(env.DB, env, prepared.provider, prepared.principal, prepared.clinicId, date),
      );
    }
    if (url.searchParams.get("resource") === "clinic_day") {
      if (prepared.principal.delegated) {
        return errorResponse("Agenda da clínica restrita ao responsável pela clínica.", "FORBIDDEN", 403);
      }
      const date = (url.searchParams.get("date") ?? "").trim();
      if (!isValidLocalDate(date)) return errorResponse("Data inválida.", "VALIDATION_ERROR", 400);
      const clinicDayResult = await getClinicDay(env.DB!, env, prepared.authUser, prepared.clinicId, date);
      if (clinicDayResult instanceof Response) return clinicDayResult;
      return jsonResponse(clinicDayResult);
    }
    const resource = url.searchParams.get("resource");
    if (
      (resource === "week" || resource === "appointment_history" || resource === "returns_due" || resource === "monthly_report")
      && !(await receptionAgendaEnabled(env.DB, prepared.clinicId))
    ) {
      return errorResponse(RECEPTION_AGENDA_DISABLED.error, RECEPTION_AGENDA_DISABLED.code, 403);
    }
    if (resource === "appointment_history") {
      const id = (url.searchParams.get("id") ?? "").trim().slice(0, 80);
      if (!id) return errorResponse("Consulta inválida.", "VALIDATION_ERROR", 400);
      const history = await readAppointmentHistory(env.DB, prepared.provider.id, prepared.clinicId, id);
      if (!history) return errorResponse("Consulta não encontrada.", "NOT_FOUND", 404);
      return jsonResponse({ appointmentId: id, entries: history });
    }
    if (resource === "monthly_report") {
      const month = (url.searchParams.get("month") ?? "").trim();
      if (!isValidMonth(month)) return errorResponse("Mês inválido: use AAAA-MM.", "VALIDATION_ERROR", 400);
      return jsonResponse(await buildMonthlyReport(env.DB, prepared.provider.id, prepared.clinicId, month));
    }
    if (resource === "returns_due") {
      const profile = await ensureProviderProfile(env.DB, prepared.provider);
      const nowLocal = localNow(profile.timezone);
      const returns = await readReturnsDue(env.DB, env, prepared.provider.id, prepared.clinicId, nowLocal);
      return jsonResponse({ nowLocal, ...returns });
    }
    if (resource === "week") {
      const start = (url.searchParams.get("start") ?? "").trim();
      if (!isValidLocalDate(start)) return errorResponse("Data inválida.", "VALIDATION_ERROR", 400);
      return jsonResponse(
        await getReceptionWeek(env.DB, env, prepared.provider, prepared.principal, prepared.clinicId, start),
      );
    }
    if (url.searchParams.get("resource") === "financial_report") {
      return await financialReportResponse(env, url, prepared.principal, prepared.provider, prepared.clinicId);
    }
    return jsonResponse(
      await getDashboard(env.DB, env, prepared.provider, prepared.principal, prepared.clinicId, prepared.availableProviders),
    );
  } catch (error) {
    console.error("[operations.GET]", error);
    return errorResponse("Não foi possível carregar a gestão operacional.", "OPERATIONS_LOAD_FAILED", 500);
  }
};

export const onRequestPost: PagesFunction<OperationsEnv> = async (context) => {
  const { env, request } = context;
  if (!env.DB) return errorResponse("Agenda exige banco persistente.", "DB_REQUIRED", 503);
  const body = await readBody(request);
  if (!body) return errorResponse("JSON inválido.", "INVALID_JSON", 400);
  const action = cleanText(body.action, 60);

  try {
    const prepared = await preparePrincipal(context);
    if (!prepared || !prepared.ok) {
      return deniedResponse(getContextUser(context), prepared?.failure);
    }
    const { authUser, principal, provider, clinicId, availableProviders } = prepared;
    const user = { ...authUser, id: provider.id, name: provider.name };
    const profile = await ensureProviderProfile(env.DB, provider);
    const now = new Date().toISOString();
    let auditTargetType = "operations";
    let auditTargetId: string | null = null;
    let auditMetadata: Record<string, unknown> | undefined;

    const configureActions = [
      "upsert_profile",
      "create_service",
      "update_service",
      "create_rule",
      "delete_rule",
      "create_block",
      "delete_block",
      "create_day_block",
      "review_moderate",
      "staff_link",
      "staff_active",
      "appointment_link_patient",
    ];
    if (configureActions.includes(action) && !principal.canConfigure) {
      return errorResponse("Ação restrita ao profissional responsável.", "FORBIDDEN", 403);
    }

    if (action === "staff_link") {
      const email = cleanText(body.email, 180).toLowerCase();
      if (!email.includes("@")) return errorResponse("E-mail da recepção inválido.", "VALIDATION_ERROR", 400);
      const result = await linkOperationsOperator(env.DB, principal, email, clinicId);
      if (!result.ok) {
        if (result.code === "SELF_LINK_INVALID") {
          return errorResponse(
            "O profissional não pode vincular a si próprio como recepção.",
            "SELF_LINK_INVALID",
            409,
          );
        }
        if (result.code === "FORBIDDEN") {
          return errorResponse("Ação não autorizada.", "FORBIDDEN", 403);
        }
        // AUTHZ-P1-06 (ciclo 4, 2026-09-26 —
        // docs/audits/SAAS_TENANCY_AUDIT_2026-09-26.md): e-mail inexistente,
        // conta sem papel operator ativo e conta já vinculada a outro
        // profissional respondiam com código/status distintos — um oráculo
        // de enumeração de contas alheias na plataforma. Responderam todas
        // exatamente igual — e conta sem membership `assistant` ativa
        // nesta clínica (STAFF_NOT_CLINIC_MEMBER) também. Desde a 0032 (issue
        // #1064) uma recepção pode atender vários profissionais, então "já
        // vinculada a outro" deixou de ser erro: o vínculo é criado sem revelar
        // nada sobre os demais. Os três erros restantes seguem indistinguíveis.
        return errorResponse(
          "Este e-mail não corresponde a um usuário de recepção disponível para vínculo.",
          "STAFF_NOT_AVAILABLE",
          404,
        );
      }
      auditTargetType = "staff_link";
      auditTargetId = result.staffUserId;
      auditMetadata = { staffUserId: result.staffUserId };
    } else if (action === "staff_active") {
      const staffUserId = cleanText(body.staffUserId, 100);
      const active = body.active === true;
      if (!staffUserId) return errorResponse("Usuário da recepção inválido.", "VALIDATION_ERROR", 400);
      if (!(await setOperationsStaffActive(env.DB, principal, staffUserId, active))) {
        return errorResponse("Vínculo da recepção não encontrado.", "NOT_FOUND", 404);
      }
      auditTargetType = "staff_link";
      auditTargetId = staffUserId;
      auditMetadata = { staffUserId, status: active ? "active" : "inactive" };
    } else if (action === "upsert_profile") {
      const displayName = cleanText(body.displayName, 120);
      const specialty = cleanText(body.specialty, 120);
      const locationLabel = cleanOptionalText(body.locationLabel, 180);
      const timezone = cleanText(body.timezone, 80) || "America/Recife";
      const requestedSlug = cleanText(body.slug, 50) || slugify(displayName || user.name);
      if (!isValidTimeZone(timezone)) return errorResponse("Fuso horário inválido.", "VALIDATION_ERROR", 400);
      if (!displayName || !specialty || !validSlug(requestedSlug)) return errorResponse("Perfil público inválido.", "VALIDATION_ERROR", 400);
      const bookingEnabled = body.bookingEnabled === true ? 1 : 0;
      try {
        const update = await env.DB.prepare(
          `UPDATE booking_provider_profiles
              SET slug = ?, display_name = ?, specialty = ?, location_label = ?, timezone = ?, booking_enabled = ?, updated_at = ?
            WHERE user_id = ?`,
        ).bind(requestedSlug, displayName, specialty, locationLabel, timezone, bookingEnabled, now, user.id).run();
        if ((update.meta?.changes ?? 0) !== 1) {
          return errorResponse("Perfil público não encontrado.", "NOT_FOUND", 404);
        }
      } catch (error) {
        if (String(error).toLowerCase().includes("unique")) return errorResponse("Este endereço público já está em uso.", "SLUG_CONFLICT", 409);
        throw error;
      }
      auditTargetType = "provider_profile";
      auditTargetId = user.id;
      auditMetadata = { bookingEnabled: Boolean(bookingEnabled) };
    } else if (action === "create_service") {
      const name = cleanText(body.name, 100);
      const duration = integerBetween(body.durationMinutes, 10, 480);
      const modalityIn = modalityInput(body.modality);
      const priceIn = moneyInput(body.priceCents);
      if (!name || duration === null || !modalityIn.ok || !priceIn.ok) {
        return errorResponse("Serviço inválido.", "VALIDATION_ERROR", 400);
      }
      const modality = modalityIn.modality ?? "in_person";
      const id = `svc-${crypto.randomUUID()}`;
      await env.DB.prepare(
        `INSERT INTO booking_services
          (id, provider_user_id, clinic_id, name, duration_minutes, price_cents, modality, active, public_visible, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
      ).bind(id, user.id, clinicId, name, duration, priceIn.cents, modality, now, now).run();
      auditTargetType = "service";
      auditTargetId = id;
      auditMetadata = { modality };
    } else if (action === "update_service") {
      const id = cleanText(body.id, 80);
      const existing = await getService(env.DB, user.id, id, false, clinicId);
      if (!existing) return errorResponse("Serviço não encontrado.", "NOT_FOUND", 404);
      const name = cleanText(body.name, 100) || existing.name;
      const durationProvided = body.durationMinutes !== undefined && body.durationMinutes !== null && body.durationMinutes !== "";
      const durationIn = integerBetween(body.durationMinutes, 10, 480);
      const modalityIn = modalityInput(body.modality);
      const priceIn = body.priceCents === undefined ? { ok: true as const, cents: existing.price_cents } : moneyInput(body.priceCents);
      if ((durationProvided && durationIn === null) || !modalityIn.ok || !priceIn.ok) {
        return errorResponse("Serviço inválido.", "VALIDATION_ERROR", 400);
      }
      const duration = durationIn ?? existing.duration_minutes;
      const modality = modalityIn.modality ?? existing.modality;
      const priceCents = priceIn.cents;
      const active = body.active === undefined ? existing.active : body.active === true ? 1 : 0;
      const publicVisible = body.publicVisible === undefined ? existing.public_visible : body.publicVisible === true ? 1 : 0;
      const update = await env.DB.prepare(
        `UPDATE booking_services
            SET name = ?, duration_minutes = ?, price_cents = ?, modality = ?, active = ?, public_visible = ?, updated_at = ?
          WHERE id = ? AND provider_user_id = ? AND clinic_id = ?`,
      ).bind(name, duration, priceCents, modality, active, publicVisible, now, id, user.id, clinicId).run();
      if ((update.meta?.changes ?? 0) !== 1) return errorResponse("Serviço não encontrado.", "NOT_FOUND", 404);
      auditTargetType = "service";
      auditTargetId = id;
      auditMetadata = { modality, status: active ? "active" : "inactive" };
    } else if (action === "create_rule") {
      const weekday = integerBetween(body.weekday, 0, 6);
      const startMinute = integerBetween(body.startMinute, 0, 1439);
      const endMinute = integerBetween(body.endMinute, 1, 1440);
      const slotMinutes = integerBetween(body.slotMinutes, 5, 240);
      if (weekday === null || startMinute === null || endMinute === null || slotMinutes === null || endMinute <= startMinute) return errorResponse("Regra de disponibilidade inválida.", "VALIDATION_ERROR", 400);
      const id = `rule-${crypto.randomUUID()}`;
      await env.DB.prepare(
        `INSERT INTO booking_availability_rules
          (id, provider_user_id, clinic_id, weekday, start_minute, end_minute, slot_minutes, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      ).bind(id, user.id, clinicId, weekday, startMinute, endMinute, slotMinutes, now).run();
      auditTargetType = "availability_rule";
      auditTargetId = id;
    } else if (action === "delete_rule") {
      const id = cleanText(body.id, 80);
      if (!id) return errorResponse("Regra inválida.", "VALIDATION_ERROR", 400);
      const result = await env.DB.prepare(`DELETE FROM booking_availability_rules WHERE id = ? AND provider_user_id = ? AND clinic_id = ?`).bind(id, user.id, clinicId).run();
      if ((result.meta?.changes ?? 0) !== 1) return errorResponse("Regra não encontrada.", "NOT_FOUND", 404);
      auditTargetType = "availability_rule";
      auditTargetId = id;
      auditMetadata = { status: "deleted" };
    } else if (action === "create_block") {
      const starts = assertLocalDateTime(body.startsAtLocal);
      const ends = assertLocalDateTime(body.endsAtLocal);
      if (!starts || !ends || ends <= starts) return errorResponse("Bloqueio inválido.", "VALIDATION_ERROR", 400);
      const id = `blk-${crypto.randomUUID()}`;
      // Duplo clique/recarga não duplica o bloqueio: o mesmo intervalo exato
      // já registrado responde 409 sem criar um segundo registro (remover um
      // deles deixaria o outro bloqueando sem a equipe perceber).
      const inserted = await env.DB.prepare(
        `INSERT INTO booking_blocks (id, provider_user_id, clinic_id, starts_at_local, ends_at_local, reason, created_at)
         SELECT ?, ?, ?, ?, ?, ?, ?
          WHERE NOT EXISTS (
            SELECT 1 FROM booking_blocks
             WHERE provider_user_id = ? AND clinic_id = ? AND starts_at_local = ? AND ends_at_local = ?
          )`,
      ).bind(id, user.id, clinicId, starts, ends, cleanOptionalText(body.reason, 160), now, user.id, clinicId, starts, ends).run();
      if ((inserted.meta?.changes ?? 0) !== 1) {
        return errorResponse("Este bloqueio já existe neste horário.", "BLOCK_ALREADY_EXISTS", 409);
      }
      auditTargetType = "availability_block";
      auditTargetId = id;
    } else if (action === "create_day_block") {
      // Bloqueio de dia inteiro (ex.: feriado) reaproveita booking_blocks: a
      // mesma tabela, os mesmos triggers de conflito com consultas ativas e o
      // mesmo cálculo de vagas públicas. Só muda a forma de entrada: uma data
      // e um rótulo obrigatório, cobrindo 00:00 até 00:00 do dia seguinte.
      const date = cleanText(body.date, 10);
      const reason = cleanText(body.reason, 160);
      if (!isValidLocalDate(date)) return errorResponse("Data do bloqueio inválida.", "VALIDATION_ERROR", 400);
      if (!reason) return errorResponse("Informe um rótulo para o bloqueio (ex.: Feriado).", "VALIDATION_ERROR", 400);
      const starts = `${date}T00:00`;
      const ends = addMinutesLocal(starts, 24 * 60);
      const id = `blk-${crypto.randomUUID()}`;
      const inserted = await env.DB.prepare(
        `INSERT INTO booking_blocks (id, provider_user_id, clinic_id, starts_at_local, ends_at_local, reason, created_at)
         SELECT ?, ?, ?, ?, ?, ?, ?
          WHERE NOT EXISTS (
            SELECT 1 FROM booking_blocks
             WHERE provider_user_id = ? AND clinic_id = ? AND starts_at_local = ? AND ends_at_local = ?
          )`,
      ).bind(id, user.id, clinicId, starts, ends, reason, now, user.id, clinicId, starts, ends).run();
      if ((inserted.meta?.changes ?? 0) !== 1) {
        return errorResponse("Este dia já está bloqueado.", "BLOCK_ALREADY_EXISTS", 409);
      }
      auditTargetType = "availability_block";
      auditTargetId = id;
      auditMetadata = { status: "full_day" };
    } else if (action === "delete_block") {
      const id = cleanText(body.id, 80);
      if (!id) return errorResponse("Bloqueio inválido.", "VALIDATION_ERROR", 400);
      const result = await env.DB.prepare(`DELETE FROM booking_blocks WHERE id = ? AND provider_user_id = ? AND clinic_id = ?`).bind(id, user.id, clinicId).run();
      if ((result.meta?.changes ?? 0) !== 1) return errorResponse("Bloqueio não encontrado.", "NOT_FOUND", 404);
      auditTargetType = "availability_block";
      auditTargetId = id;
      auditMetadata = { status: "deleted" };
    } else if (action === "create_appointment") {
      const serviceId = cleanText(body.serviceId, 80);
      const service = await getService(env.DB, user.id, serviceId, false, clinicId);
      const starts = assertLocalDateTime(body.startsAtLocal);
      if (!service || !starts) return errorResponse("Agendamento inválido.", "VALIDATION_ERROR", 400);
      // Mesma disciplina do booking público e da remarcação: horário no
      // futuro e contato válido. Sem paciente vinculado ao prontuário,
      // criança, responsável e um canal de contato são obrigatórios; com
      // vínculo, os campos são opcionais, mas o formato continua valendo.
      if (starts <= localNow(profile.timezone)) {
        return errorResponse("O horário do agendamento precisa estar no futuro.", "VALIDATION_ERROR", 400);
      }
      const guardianName = cleanText(body.guardianName, 120);
      const guardianEmail = cleanText(body.guardianEmail, 180).toLocaleLowerCase("pt-BR");
      const guardianPhone = cleanText(body.guardianPhone, 40);
      const patientName = cleanText(body.patientName, 120);
      const linkedPatientId = principal.delegated ? null : cleanOptionalText(body.patientId, 100);
      if (!linkedPatientId && (guardianName.length < 2 || patientName.length < 1 || (!guardianPhone && !guardianEmail))) {
        return errorResponse("Dados de contato incompletos: informe criança, responsável e telefone ou e-mail.", "VALIDATION_ERROR", 400);
      }
      if (guardianPhone && !contactPhoneValid(guardianPhone)) {
        return errorResponse("Telefone inválido.", "VALIDATION_ERROR", 400);
      }
      if (guardianEmail && !contactEmailValid(guardianEmail)) {
        return errorResponse("E-mail inválido.", "VALIDATION_ERROR", 400);
      }
      const token = randomAccessToken();
      const ends = new Date(`${starts}:00Z`);
      ends.setUTCMinutes(ends.getUTCMinutes() + service.duration_minutes);
      const endsAtLocal = ends.toISOString().slice(0, 16);
      const appointmentId = `apt-${crypto.randomUUID()}`;
      const patientId = linkedPatientId;
      if (patientId && !(await patientBelongsToClinic(env.DB, patientId, clinicId))) {
        return errorResponse("Paciente não encontrado ou sem vínculo com este profissional.", "PATIENT_NOT_FOUND", 404);
      }
      const insertAppointment = env.DB.prepare(
        `INSERT INTO appointments
          (id, provider_user_id, clinic_id, service_id, patient_id, starts_at_local, ends_at_local, timezone,
           status, source, booking_token_hash, guardian_name_encrypted, guardian_email_encrypted,
           guardian_phone_encrypted, patient_name_encrypted, amount_cents, payment_status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', 'professional', ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      ).bind(
        appointmentId, user.id, clinicId, service.id, patientId, starts, endsAtLocal,
        profile.timezone, await sha256(token), await encryptText(env, guardianName || null, "guardian_name"),
        await encryptText(env, guardianEmail || null, "guardian_email"), await encryptText(env, guardianPhone || null, "guardian_phone"),
        await encryptText(env, patientName || null, "patient_name"), service.price_cents, now, now,
      );
      // Mesma fila dos fluxos públicos: sem provedor externo a mensagem fica
      // `pending_provider` na caixa de saída para envio manual. O aviso entra
      // no MESMO batch da consulta: ou nascem os dois, ou nenhum.
      const createdContext = await loadNotificationContext(env.DB, user.id, clinicId);
      const createdNotice = await prepareNotification(env.DB, env, {
        appointmentId,
        providerUserId: user.id,
        clinicId,
        template: "appointment_created",
        recipient: guardianPhone || guardianEmail || null,
        email: guardianEmail || null,
        context: createdContext,
        message: buildPatientMessage("appointment_created", {
          startsAtLocal: starts,
          timezone: profile.timezone,
          context: createdContext,
        }),
      });
      await env.DB.batch([insertAppointment, ...slotLockStatements(env.DB, user.id, appointmentId, starts, endsAtLocal), createdNotice.statement]);
      await createdNotice.dispatch();
      auditTargetType = "appointment";
      auditTargetId = appointmentId;
      auditMetadata = { source: principal.delegated ? "operator" : "professional", serviceId };
    } else if (action === "appointment_reschedule") {
      // Remarcação pela equipe (profissional ou recepção vinculada). Mesma
      // disciplina do `reschedule` público: UPDATE condicional ao estado lido
      // (controle otimista), liberação dos locks só se o UPDATE venceu e novos
      // locks só para o estado resultante — tudo no mesmo batch atômico, com
      // os triggers de bloqueio/conflito como última barreira. Como em
      // `create_appointment`, a equipe não fica restrita às regras públicas de
      // disponibilidade; só a conflitos reais (consulta ou bloqueio).
      const id = cleanText(body.id, 80);
      const starts = assertLocalDateTime(body.startsAtLocal);
      if (!id || !starts) return errorResponse("Remarcação inválida.", "VALIDATION_ERROR", 400);
      const current = await env.DB.prepare(
        `SELECT * FROM appointments WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`,
      ).bind(id, user.id, clinicId).first<AppointmentRow>();
      if (!current) return errorResponse("Consulta não encontrada.", "NOT_FOUND", 404);
      if (!["requested", "confirmed"].includes(current.status)) {
        return errorResponse("Somente consultas solicitadas ou confirmadas podem ser remarcadas.", "INVALID_TRANSITION", 409);
      }
      if (starts <= localNow(profile.timezone)) {
        return errorResponse("O novo horário precisa estar no futuro.", "VALIDATION_ERROR", 400);
      }
      if (starts === current.starts_at_local) {
        return errorResponse("O novo horário é igual ao atual.", "VALIDATION_ERROR", 400);
      }
      const service = await getService(env.DB, user.id, current.service_id, false, clinicId);
      if (!service) return errorResponse("Serviço da consulta não encontrado.", "NOT_FOUND", 404);
      const endsAtLocal = addMinutesLocal(starts, service.duration_minutes);
      const movedEmail = await decryptText(env, current.guardian_email_encrypted, "guardian_email");
      const movedContext = await loadNotificationContext(env.DB, user.id, clinicId);
      const movedNotice = await prepareNotification(env.DB, env, {
        appointmentId: id,
        providerUserId: user.id,
        clinicId,
        template: "appointment_rescheduled",
        recipient: await decryptText(env, current.guardian_phone_encrypted, "guardian_phone") || movedEmail,
        email: movedEmail,
        context: movedContext,
        message: buildPatientMessage("appointment_rescheduled", {
          startsAtLocal: starts,
          previousStartsAtLocal: current.starts_at_local,
          timezone: current.timezone,
          context: movedContext,
        }),
        guard: { status: current.status, startsAtLocal: starts, updatedAt: now },
      });
      const rescheduleResults = await env.DB.batch([
        env.DB.prepare(
          `UPDATE appointments
              SET starts_at_local = ?, ends_at_local = ?, updated_at = ?
            WHERE id = ? AND provider_user_id = ? AND clinic_id = ? AND status = ?
              AND starts_at_local = ? AND ends_at_local = ?`,
        ).bind(
          starts,
          endsAtLocal,
          now,
          id,
          user.id,
          clinicId,
          current.status,
          current.starts_at_local,
          current.ends_at_local,
        ),
        releaseSlotLocksAfterSuccessfulMutationStatement(env.DB, id),
        ...slotLockStatementsForAppointmentState(env.DB, user.id, id, starts, endsAtLocal, current.status),
        movedNotice.statement,
      ]);
      if ((rescheduleResults[0]?.meta?.changes ?? 0) !== 1) {
        return errorResponse("A consulta mudou durante a remarcação. Recarregue a agenda.", "STALE_APPOINTMENT", 409);
      }
      await movedNotice.dispatch();
      auditTargetType = "appointment";
      auditTargetId = id;
      // safeAuditMetadata (_access.ts) só aceita chaves da allowlist.
      auditMetadata = { status: "rescheduled", source: principal.delegated ? "operator" : "professional" };
    } else if (action === "appointment_link_patient") {
      const id = cleanText(body.id, 80);
      const patientId = cleanText(body.patientId, 120);
      if (!id || !patientId) {
        return errorResponse("Consulta e paciente são obrigatórios.", "VALIDATION_ERROR", 400);
      }
      if (!(await patientBelongsToClinic(env.DB, patientId, clinicId))) {
        return errorResponse("Paciente LIVE não encontrado nesta clínica.", "PATIENT_NOT_FOUND", 404);
      }
      // Vínculo é de mão única: sobrescrever o prontuário já vinculado
      // trocaria o dono do atendimento sem registrar o anterior. Repetir o
      // mesmo vínculo é idempotente; trocar exige decisão fora desta ação.
      const result = await env.DB.prepare(
        `UPDATE appointments
            SET patient_id = ?, updated_at = ?
          WHERE id = ? AND provider_user_id = ? AND clinic_id = ?
            AND (patient_id IS NULL OR patient_id = ?)`,
      ).bind(patientId, now, id, user.id, clinicId, patientId).run();
      if ((result.meta?.changes ?? 0) !== 1) {
        const existing = await env.DB.prepare(
          `SELECT patient_id FROM appointments WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`,
        ).bind(id, user.id, clinicId).first<{ patient_id: string | null }>();
        if (existing?.patient_id) {
          return errorResponse("Esta consulta já está vinculada a outro prontuário.", "PATIENT_ALREADY_LINKED", 409);
        }
        return errorResponse("Consulta não encontrada.", "NOT_FOUND", 404);
      }
      auditTargetType = "appointment";
      auditTargetId = id;
      auditMetadata = { status: "patient_linked" };
    } else if (action === "appointment_status") {
      const id = cleanText(body.id, 80);
      const status = parseStatus(body.status);
      if (!id || !status) return errorResponse("Status inválido.", "VALIDATION_ERROR", 400);
      const current = await env.DB.prepare(`SELECT * FROM appointments WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`).bind(id, user.id, clinicId).first<AppointmentRow>();
      if (!current) return errorResponse("Consulta não encontrada.", "NOT_FOUND", 404);
      const allowed: Record<AppointmentStatus, AppointmentStatus[]> = {
        requested: ["confirmed", "cancelled", "no_show"],
        confirmed: ["checked_in", "cancelled", "no_show"],
        checked_in: ["in_care", "cancelled"],
        in_care: ["completed"],
        completed: [], cancelled: [], no_show: [],
      };
      if (!allowed[current.status].includes(status)) return errorResponse("Transição de status não permitida.", "INVALID_TRANSITION", 409);
      // Presença/falta só existem no dia da consulta (fuso gravado nela):
      // check-in ou falta em dia futuro encerraria a consulta e liberaria o
      // horário antes de a família poder comparecer. Confirmar e cancelar
      // seguem livres para o futuro; o passado não é tocado aqui.
      if (
        ["checked_in", "in_care", "completed", "no_show"].includes(status) &&
        current.starts_at_local.slice(0, 10) > localNow(current.timezone || profile.timezone).slice(0, 10)
      ) {
        return errorResponse("Check-in, atendimento e falta só podem ser registrados no dia da consulta.", "FUTURE_APPOINTMENT", 409);
      }
      const checkedInAt = status === "checked_in" ? now : current.checked_in_at;
      const completedAt = status === "completed" ? now : current.completed_at;
      const cancelledAt = status === "cancelled" ? now : current.cancelled_at;
      const updateStatus = env.DB.prepare(
        `UPDATE appointments
            SET status = ?, checked_in_at = ?, completed_at = ?, cancelled_at = ?, updated_at = ?
          WHERE id = ? AND provider_user_id = ? AND clinic_id = ? AND status = ?
            AND starts_at_local = ? AND ends_at_local = ?`,
      ).bind(
        status,
        checkedInAt,
        completedAt,
        cancelledAt,
        now,
        id,
        user.id,
        clinicId,
        current.status,
        current.starts_at_local,
        current.ends_at_local,
      );
      const statusEmail = await decryptText(env, current.guardian_email_encrypted, "guardian_email");
      const statusContext = await loadNotificationContext(env.DB, user.id, clinicId);
      const statusTemplate = `appointment_${status}`;
      // Lacuna 21 (flag desligada por padrão): a mensagem de conclusão ganha o
      // link da pesquisa curta. Sem a flag, o texto é exatamente o de antes.
      const surveyBase = status === "completed" && satisfactionSurveyEnabled(env)
        ? satisfactionBaseUrl(env, context.request.url)
        : null;
      const surveyToken = surveyBase ? newSatisfactionToken() : null;
      const statusNotice = await prepareNotification(env.DB, env, {
        appointmentId: id,
        providerUserId: user.id,
        clinicId,
        template: statusTemplate,
        recipient: await decryptText(env, current.guardian_phone_encrypted, "guardian_phone") || statusEmail,
        // Só confirmação e cancelamento vão por e-mail; os demais seguem manuais.
        email: EMAIL_NOTIFICATION_TEMPLATES.has(statusTemplate) ? statusEmail : null,
        context: statusContext,
        message: buildPatientMessage(statusTemplate, {
          startsAtLocal: current.starts_at_local,
          timezone: current.timezone,
          status,
          context: statusContext,
          ...(surveyBase && surveyToken ? { surveyUrl: satisfactionUrl(surveyBase, surveyToken) } : {}),
        }),
        guard: { status, startsAtLocal: current.starts_at_local, updatedAt: now },
      });
      const releasesSchedule = ["cancelled", "no_show", "completed"].includes(status);
      const surveyStatement = surveyToken
        ? [await prepareSatisfactionSurvey(env.DB, surveyToken, {
            appointmentId: id, providerUserId: user.id, clinicId, notificationId: statusNotice.id,
          })]
        : [];
      const transitionResults = await env.DB.batch(
        releasesSchedule
          ? [updateStatus, releaseSlotLocksAfterSuccessfulMutationStatement(env.DB, id), statusNotice.statement, ...surveyStatement]
          : [updateStatus, statusNotice.statement],
      );
      if ((transitionResults[0]?.meta?.changes ?? 0) !== 1) {
        return errorResponse("A consulta mudou durante a atualização. Recarregue a agenda.", "STALE_APPOINTMENT", 409);
      }
      await statusNotice.dispatch();
      if (status === "completed" && current.patient_id) {
        // Login da família (migração 0053): nasce sozinho quando a consulta é
        // concluída, válido por 6 meses da data da consulta. Best-effort por
        // desenho: qualquer falha aqui NUNCA derruba a agenda. O código não
        // volta nesta resposta — fica no envelope cifrado de exibição única,
        // para a recepção revelar uma vez na área do paciente e entregar.
        try {
          if (env.DB && clinicalCryptoReady(env as unknown as TenantEnv)) {
            await generateFamilyCredential(env.DB, env as unknown as TenantEnv, {
              clinicId,
              patientId: current.patient_id,
              createdByUserId: user.id,
              consultationDate: current.starts_at_local.slice(0, 10),
              consultationRef: id,
              revealEnvelope: true,
            });
          }
        } catch (hookError) {
          console.error("[operations.appointment_status] family-access hook", hookError);
        }
      }
      auditTargetType = "appointment";
      auditTargetId = id;
      auditMetadata = { previousStatus: current.status, status };
    } else if (action === "appointment_payment") {
      if (!principal.canConfigure) return errorResponse("Pagamento restrito ao profissional.", "FORBIDDEN", 403);
      const id = cleanText(body.id, 80);
      const status = parsePaymentStatus(body.paymentStatus);
      if (!id || !status) return errorResponse("Pagamento inválido.", "VALIDATION_ERROR", 400);
      // Forma de pagamento da lista fechada (relatório por forma); `manual` é o
      // valor que a tela gravava antes e continua aceito. Ausente = não informada.
      const paymentMethod = cleanOptionalText(body.paymentMethod, 60);
      if (paymentMethod && !isAcceptedPaymentMethod(paymentMethod)) {
        return errorResponse("Forma de pagamento inválida.", "VALIDATION_ERROR", 400);
      }
      // Valor inválido recusa; ausente mantém o valor já gravado (COALESCE).
      const amountIn = moneyInput(body.amountCents);
      if (!amountIn.ok) return errorResponse("Valor do pagamento inválido.", "VALIDATION_ERROR", 400);
      const result = await env.DB.prepare(
        `UPDATE appointments SET amount_cents = COALESCE(?, amount_cents), payment_status = ?, payment_method = ?, updated_at = ?
          WHERE id = ? AND provider_user_id = ? AND clinic_id = ?`,
      ).bind(amountIn.cents, status, paymentMethod, now, id, user.id, clinicId).run();
      if ((result.meta?.changes ?? 0) !== 1) return errorResponse("Consulta não encontrada.", "NOT_FOUND", 404);
      auditTargetType = "appointment_payment";
      auditTargetId = id;
      auditMetadata = { paymentStatus: status, paymentMethod };
    } else if (action === "waitlist_status") {
      const id = cleanText(body.id, 80);
      const status = cleanText(body.status, 20);
      if (!id || !["waiting", "offered", "booked", "closed"].includes(status)) return errorResponse("Status da lista de espera inválido.", "VALIDATION_ERROR", 400);
      // `booked` e `closed` são terminais. Sem a guarda de estado, aba
      // desatualizada ou clique duplo reabria uma entrada já encerrada ou
      // agendada (`closed` → `waiting`). De `waiting`/`offered` se vai a
      // qualquer estado; repetir o estado atual de um deles é idempotente.
      const result = await env.DB.prepare(
        `UPDATE waitlist_entries SET status = ?, updated_at = ?
          WHERE id = ? AND provider_user_id = ? AND clinic_id = ?
            AND status IN ('waiting', 'offered')`,
      ).bind(status, now, id, user.id, clinicId).run();
      if ((result.meta?.changes ?? 0) !== 1) {
        const existing = await env.DB.prepare(
          `SELECT 1 AS found FROM waitlist_entries WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`,
        ).bind(id, user.id, clinicId).first();
        if (existing) return errorResponse("Esta entrada já foi concluída e não pode mudar de status.", "INVALID_TRANSITION", 409);
        return errorResponse("Entrada da lista de espera não encontrada.", "NOT_FOUND", 404);
      }
      auditTargetType = "waitlist";
      auditTargetId = id;
      auditMetadata = { status };
    } else if (action === "waitlist_book") {
      // Encaixe: a recepção converte o pedido de contato (lista de espera)
      // em consulta. Antes não havia caminho: a tela só oferecia/encerrava a
      // entrada, e converter à mão (criar consulta + encerrar em chamadas
      // separadas) duplicava em duplo clique e deixava a entrada aberta
      // quando a criação falhava. Aqui as duas escritas vão no mesmo batch:
      // a entrada só vira `booked` se a consulta e os locks entrarem, e
      // conflito de horário aborta tudo sem consumir a entrada. Os dados de
      // contato são copiados cifrados da própria entrada, sem redigitar.
      const id = cleanText(body.id, 80);
      const starts = assertLocalDateTime(body.startsAtLocal);
      if (!id || !starts) return errorResponse("Encaixe inválido: informe a entrada e o horário.", "VALIDATION_ERROR", 400);
      if (starts <= localNow(profile.timezone)) {
        return errorResponse("O horário do encaixe precisa estar no futuro.", "VALIDATION_ERROR", 400);
      }
      const entry = await env.DB.prepare(
        `SELECT * FROM waitlist_entries WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`,
      ).bind(id, user.id, clinicId).first<{
        service_id: string; status: string;
        guardian_name_encrypted: string | null; guardian_email_encrypted: string | null;
        guardian_phone_encrypted: string | null; patient_name_encrypted: string | null;
      }>();
      if (!entry) return errorResponse("Entrada da lista de espera não encontrada.", "NOT_FOUND", 404);
      if (!["waiting", "offered"].includes(entry.status)) {
        return errorResponse(
          entry.status === "booked"
            ? "Esta entrada já virou consulta. Atualize a agenda para vê-la."
            : "Esta entrada já foi encerrada e não pode virar consulta.",
          "INVALID_TRANSITION",
          409,
        );
      }
      const service = await getService(env.DB, user.id, entry.service_id, false, clinicId);
      if (!service) return errorResponse("Serviço da entrada não encontrado.", "NOT_FOUND", 404);
      const endsAtLocal = addMinutesLocal(starts, service.duration_minutes);
      const appointmentId = `apt-${crypto.randomUUID()}`;
      const token = randomAccessToken();
      // Aviso no MESMO batch da conversão (padrão da main): ou nascem
      // consulta, locks e notificação, ou nenhum. O `guard` só grava o
      // aviso se a consulta do encaixe existir — em duplo clique a segunda
      // chamada não deixa notificação órfã nem duplicada.
      const bookedEmail = await decryptText(env, entry.guardian_email_encrypted, "guardian_email");
      const bookedContext = await loadNotificationContext(env.DB, user.id, clinicId);
      const bookedNotice = await prepareNotification(env.DB, env, {
        appointmentId,
        providerUserId: user.id,
        clinicId,
        template: "appointment_created",
        recipient: await decryptText(env, entry.guardian_phone_encrypted, "guardian_phone") || bookedEmail,
        email: bookedEmail,
        context: bookedContext,
        message: buildPatientMessage("appointment_created", {
          startsAtLocal: starts,
          timezone: profile.timezone,
          context: bookedContext,
        }),
        guard: { status: "confirmed", startsAtLocal: starts, updatedAt: now },
      });
      const bookResults = await env.DB.batch([
        env.DB.prepare(
          `UPDATE waitlist_entries SET status = 'booked', updated_at = ?
            WHERE id = ? AND provider_user_id = ? AND clinic_id = ?
              AND status IN ('waiting', 'offered')`,
        ).bind(now, id, user.id, clinicId),
        // Só cria a consulta se a atualização acima venceu: em duplo clique
        // ou disputa entre duas recepções, a segunda chamada não duplica.
        env.DB.prepare(
          `INSERT INTO appointments
            (id, provider_user_id, clinic_id, service_id, patient_id, starts_at_local, ends_at_local, timezone,
             status, source, booking_token_hash, guardian_name_encrypted, guardian_email_encrypted,
             guardian_phone_encrypted, patient_name_encrypted, amount_cents, payment_status, created_at, updated_at)
           SELECT ?, ?, ?, ?, NULL, ?, ?, ?, 'confirmed', 'waitlist', ?, ?, ?, ?, ?, ?, 'pending', ?, ?
            WHERE changes() = 1`,
        ).bind(
          appointmentId, user.id, clinicId, service.id, starts, endsAtLocal,
          profile.timezone, await sha256(token),
          entry.guardian_name_encrypted, entry.guardian_email_encrypted,
          entry.guardian_phone_encrypted, entry.patient_name_encrypted,
          service.price_cents, now, now,
        ),
        ...slotLockStatementsForAppointmentState(env.DB, user.id, appointmentId, starts, endsAtLocal, "confirmed"),
        bookedNotice.statement,
      ]);
      if ((bookResults[0]?.meta?.changes ?? 0) !== 1 || (bookResults[1]?.meta?.changes ?? 0) !== 1) {
        return errorResponse("Esta entrada já virou consulta. Atualize a agenda para vê-la.", "INVALID_TRANSITION", 409);
      }
      await bookedNotice.dispatch();
      auditTargetType = "waitlist";
      auditTargetId = id;
      auditMetadata = { status: "booked", source: principal.delegated ? "operator" : "professional", serviceId: service.id };
    } else if (action === "review_moderate") {
      const id = cleanText(body.id, 80);
      if (!id) return errorResponse("Avaliação inválida.", "VALIDATION_ERROR", 400);
      const approved = body.approved === true ? 1 : 0;
      const result = await env.DB.prepare(`UPDATE appointment_reviews SET approved = ?, updated_at = ? WHERE id = ? AND provider_user_id = ? AND clinic_id = ?`).bind(approved, now, id, user.id, clinicId).run();
      if ((result.meta?.changes ?? 0) !== 1) return errorResponse("Avaliação não encontrada.", "NOT_FOUND", 404);
      auditTargetType = "review";
      auditTargetId = id;
      auditMetadata = { status: approved ? "approved" : "hidden" };
    } else if (action === "notification_retry_email") {
      // Reenvio explícito pela equipe. Limitado a MAX_EMAIL_ATTEMPTS e a uma
      // tentativa por minuto por mensagem; sem laço automático.
      const id = cleanText(body.id, 80);
      if (!id) return errorResponse("Notificação inválida.", "VALIDATION_ERROR", 400);
      const row = await env.DB.prepare(
        `SELECT n.id, n.payload_encrypted, n.status, n.last_error, a.guardian_email_encrypted
           FROM notification_outbox n
           LEFT JOIN appointments a ON a.id = n.appointment_id
            AND a.clinic_id = n.clinic_id AND a.provider_user_id = n.provider_user_id
          WHERE n.id = ? AND n.provider_user_id = ? AND n.clinic_id = ?
          LIMIT 1`,
      ).bind(id, user.id, clinicId).first<{
        id: string; payload_encrypted: string; status: string; last_error: string | null; guardian_email_encrypted: string | null;
      }>();
      if (!row) return errorResponse("Notificação não encontrada.", "NOT_FOUND", 404);
      const uncertain = () => errorResponse(
        "O provedor pode ter aceitado o e-mail. Confira o envio antes de contatar a família novamente.",
        "EMAIL_OUTCOME_UNKNOWN",
        409,
      );
      if (requiresEmailReview(row.status, row.last_error)) return uncertain();
      if (!emailDeliveryActive(env)) {
        return errorResponse("Envio por e-mail não configurado. Use o envio manual.", "EMAIL_NOT_CONFIGURED", 409);
      }
      const delivery = await dispatchNotificationEmail(env.DB, env, {
        id, providerUserId: user.id, clinicId,
        email: await decryptText(env, row.guardian_email_encrypted, "guardian_email"),
        message: (await decryptText(env, row.payload_encrypted, "payload")) ?? "",
        context: await loadNotificationContext(env.DB, user.id, clinicId),
      });
      if (delivery === "outcome_unknown") return uncertain();
      if (delivery === "no_email") {
        return errorResponse("O responsável não tem e-mail cadastrado. Use o envio manual.", "NO_EMAIL", 409);
      }
      if (delivery === "not_eligible") {
        return errorResponse("Esta mensagem não pode ser reenviada agora (já enviada, fora do escopo de e-mail, limite de tentativas ou tentativa há menos de 1 minuto).", "NOT_ELIGIBLE", 409);
      }
      if (delivery === "rate_limited") {
        // Teto por destinatário (anti-abuso): o e-mail NÃO saiu. Sem isto, o
        // resultado cairia no caminho de sucesso e a equipe acreditaria que enviou.
        return errorResponse(
          "Este endereço já recebeu muitos e-mails da NeuroPed na última hora ou no último dia. Use o envio manual ou tente mais tarde.",
          "EMAIL_RECIPIENT_LIMIT",
          429,
        );
      }
      if (delivery === "error") {
        return errorResponse("Não foi possível tentar o envio agora.", "EMAIL_DISPATCH_ERROR", 503);
      }
      auditTargetType = "notification";
      auditTargetId = id;
      auditMetadata = { status: delivery };
    } else if (action === "notification_status") {
      const id = cleanText(body.id, 80);
      const status = cleanText(body.status, 30);
      if (!id || !["manual_sent", "failed"].includes(status)) return errorResponse("Status de notificação inválido.", "VALIDATION_ERROR", 400);
      // `delivered` (já enviada por e-mail) e `manual_sent` são terminais. Sem a
      // guarda de estado, aba desatualizada ou clique duplo regredia `delivered`
      // para `manual_sent` e o histórico deixava de refletir o que aconteceu.
      const result = await env.DB.prepare(
        `UPDATE notification_outbox SET status = ?, updated_at = ?
          WHERE id = ? AND provider_user_id = ? AND clinic_id = ?
            AND status IN ('pending_provider', 'failed') AND last_error IS NOT ? AND last_error IS NOT ?`,
      ).bind(status, now, id, user.id, clinicId, EMAIL_OUTCOME_UNKNOWN, LEGACY_EMAIL_PROVIDER_ERROR).run();
      if ((result.meta?.changes ?? 0) !== 1) {
        const existing = await env.DB.prepare(
          `SELECT status, last_error FROM notification_outbox WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`,
        ).bind(id, user.id, clinicId).first<{ status: string; last_error: string | null }>();
        if (existing && requiresEmailReview(existing.status, existing.last_error)) {
          return errorResponse("O envio ainda precisa ser conferido.", "EMAIL_OUTCOME_UNKNOWN", 409);
        }
        if (existing) return errorResponse("Esta mensagem já foi concluída e não pode mudar de status.", "INVALID_TRANSITION", 409);
        return errorResponse("Notificação não encontrada.", "NOT_FOUND", 404);
      }
      auditTargetType = "notification";
      auditTargetId = id;
      auditMetadata = { status };
    } else if (action === "appointment_import") {
      // Importação de agendamentos do BoaConsulta (agenda da recepção): só
      // quem configura a agenda, com a chave ligada. Resposta própria (o
      // relatório da importação); cada consulta criada vai à trilha.
      if (!principal.canConfigure) {
        return errorResponse("Importação restrita ao profissional responsável.", "FORBIDDEN", 403);
      }
      if (!(await receptionAgendaEnabled(env.DB, clinicId))) {
        return errorResponse(RECEPTION_AGENDA_DISABLED.error, RECEPTION_AGENDA_DISABLED.code, 403);
      }
      const report = await importAppointments(
        env.DB,
        env,
        principal,
        { providerUserId: user.id, clinicId, timezone: profile.timezone, nowLocal: localNow(profile.timezone) },
        body,
      );
      if ("error" in report) return errorResponse(report.error, "VALIDATION_ERROR", 400);
      return jsonResponse(report);
    } else if (action === "appointment_registration") {
      // Cadastro da marcação (agenda da recepção): nascimento, particular ou
      // convênio e cidade. Recepção e profissional; chave por clínica.
      if (!(await receptionAgendaEnabled(env.DB, clinicId))) {
        return errorResponse(RECEPTION_AGENDA_DISABLED.error, RECEPTION_AGENDA_DISABLED.code, 403);
      }
      const id = cleanText(body.id, 80);
      if (!id) return errorResponse("Cadastro inválido: informe a consulta.", "VALIDATION_ERROR", 400);
      const input = parseRegistrationInput(body, localNow(profile.timezone).slice(0, 10));
      if (!input.ok) return errorResponse(input.error, "VALIDATION_ERROR", 400);
      const saved = await saveRegistration(
        env.DB,
        env,
        { providerUserId: user.id, clinicId, actorUserId: principal.actorUserId },
        id,
        input,
      );
      if (saved === "not_found") return errorResponse("Consulta não encontrada.", "NOT_FOUND", 404);
      auditTargetType = "appointment";
      auditTargetId = id;
      // Só quantos campos têm valor; nunca o conteúdo (lista permitida da trilha).
      auditMetadata = {
        count: [input.birthDate, input.payerKind, input.payerName, input.city].filter(Boolean).length,
      };
    } else if (action === "appointment_reminder") {
      // Lembrete da consulta próxima, gerado pela recepção autenticada (ou
      // pelo profissional). Nasce pendente/manual na caixa de saída: o
      // sistema NÃO envia (template fora do e-mail automático); a recepção
      // envia pelo canal dela e marca `manual_sent`/`failed` — estado honesto,
      // nunca "entregue" sem confirmação. Um lembrete ativo por consulta,
      // dia (fuso da clínica) e horário: repetir no mesmo dia conflita sem
      // duplicar; falha marcada ou remarcação liberam gerar de novo.
      const id = cleanText(body.id, 80);
      if (!id) return errorResponse("Lembrete inválido: informe a consulta.", "VALIDATION_ERROR", 400);
      const current = await env.DB.prepare(
        `SELECT status, starts_at_local, timezone, updated_at,
                guardian_phone_encrypted, guardian_email_encrypted
           FROM appointments
          WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`,
      ).bind(id, user.id, clinicId).first<{
        status: string; starts_at_local: string; timezone: string; updated_at: string;
        guardian_phone_encrypted: string | null; guardian_email_encrypted: string | null;
      }>();
      if (!current) return errorResponse("Consulta não encontrada.", "NOT_FOUND", 404);
      if (!["requested", "confirmed"].includes(current.status)) {
        return errorResponse("Só consulta solicitada ou confirmada recebe lembrete.", "INVALID_TRANSITION", 409);
      }
      const nowLocal = localNow(profile.timezone);
      if (current.starts_at_local <= nowLocal) {
        return errorResponse("Consulta já realizada ou em andamento não recebe lembrete.", "INVALID_TRANSITION", 409);
      }
      const reminderContext = await loadNotificationContext(env.DB, user.id, clinicId);
      // Lacuna 8 (flag desligada por padrão): consulta CONFIRMADA ganha no
      // lembrete um link que só registra "confirmo que vou". Sem a flag, sem
      // base HTTPS ou para pedido ainda não confirmado, o texto é o de sempre.
      const attendanceBase = attendanceConfirmationEnabled(env) && current.status === "confirmed"
        ? attendanceBaseUrl(env, context.request.url)
        : null;
      const attendanceToken = attendanceBase ? newAttendanceToken() : null;
      const reminder = await prepareNotification(env.DB, env, {
        appointmentId: id,
        providerUserId: user.id,
        clinicId,
        template: "appointment_reminder",
        recipient: await decryptText(env, current.guardian_phone_encrypted, "guardian_phone")
          || await decryptText(env, current.guardian_email_encrypted, "guardian_email"),
        // Sem `email`: lembrete é manual por decisão; nenhum envio automático.
        context: reminderContext,
        message: buildPatientMessage("appointment_reminder", {
          startsAtLocal: current.starts_at_local,
          timezone: current.timezone,
          status: current.status,
          context: reminderContext,
          ...(attendanceBase && attendanceToken ? { confirmUrl: attendanceUrl(attendanceBase, attendanceToken) } : {}),
        }),
        guard: { status: current.status, startsAtLocal: current.starts_at_local, updatedAt: current.updated_at },
        dedupeKey: `reminder:${id}:${nowLocal.slice(0, 10)}:${current.starts_at_local}`,
      });
      const inserted = attendanceToken
        ? (await env.DB.batch([
            reminder.statement,
            await prepareAttendanceConfirmation(env.DB, attendanceToken, {
              appointmentId: id,
              providerUserId: user.id,
              clinicId,
              notificationId: reminder.id,
              startsAtLocal: current.starts_at_local,
            }),
          ]))[0]
        : await reminder.statement.run();
      if ((inserted.meta?.changes ?? 0) !== 1) {
        return errorResponse(
          "Já existe lembrete ativo desta consulta para hoje (ou a consulta mudou). Confira a caixa de saída.",
          "REMINDER_ALREADY_ACTIVE",
          409,
        );
      }
      auditTargetType = "appointment";
      auditTargetId = id;
      auditMetadata = {
        template: "appointment_reminder",
        source: principal.delegated ? "operator" : "professional",
        startsAtLocal: current.starts_at_local,
        ...(attendanceToken ? { attendanceLink: true } : {}),
      };
    } else {
      return errorResponse("Ação operacional desconhecida.", "UNKNOWN_ACTION", 400);
    }

    await logOperationsAudit(env.DB, principal, clinicId, {
      action,
      targetType: auditTargetType,
      targetId: auditTargetId,
      metadata: auditMetadata,
    });
    return jsonResponse(await getDashboard(env.DB, env, provider, principal, clinicId, availableProviders));
  } catch (error) {
    console.error(`[operations.POST:${action}]`, error);
    if (String(error).includes("SCHEDULE_CONFLICT")) {
      return errorResponse("O horário conflita com consulta ou bloqueio existente.", "SCHEDULE_CONFLICT", 409);
    }
    if (String(error).toLowerCase().includes("unique")) return errorResponse("Este horário acabou de ser ocupado. Atualize a agenda.", "SLOT_CONFLICT", 409);
    if (String(error).includes("OPERATIONAL_CRYPTO_NOT_CONFIGURED")) return errorResponse("Criptografia operacional não configurada.", "CRYPTO_NOT_CONFIGURED", 503);
    return errorResponse("Não foi possível concluir a operação.", "OPERATIONS_WRITE_FAILED", 500);
  }
};