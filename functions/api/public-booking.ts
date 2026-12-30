import {
  appointmentToApi,
  cleanOptionalText,
  cleanText,
  contactEmailValid,
  contactPhoneValid,
  decryptText,
  encryptText,
  enqueueNotification,
  ensureOperationsSchema,
  errorResponse,
  findAppointmentByToken,
  getProviderBySlug,
  getService,
  jsonResponse,
  listAvailableSlots,
  profileToApi,
  randomAccessToken,
  releaseSlotLocksAfterSuccessfulMutationStatement,
  resolveProviderClinicBySlug,
  resolveProviderSoleClinicId,
  sha256,
  slotLockStatements,
  slotLockStatementsForAppointmentState,
  OperationalDecryptError,
  type OperationsEnv,
  type ProviderRow,
  type ServiceRow,
} from "./operations/_core";
import { ensureOperationsHardeningSchema } from "./operations/_access";
import { retryIdempotentD1 } from "./_d1Retry";
import { enforcePublicAttemptLimit } from "./auth/_rateLimit";
import { insertGuardedWaitlistEntry, waitlistGuardKeys } from "./_publicWaitlistGuard";
import { requireBillingEntitlement } from "./billing/_guard";
import { buildPatientMessage, loadNotificationContext, publicManageUrl } from "./operations/_notificationDelivery";
import { isValidLocalDate } from "../../shared/operations";
import { PUBLIC_IDENTITY } from "../../shared/public-identity";
import { readJsonBody as readBody, nowInProviderTimezone as nowInTimezone } from "./operations/_core";

/**
 * Autoagendamento público IMPOSSÍVEL (decisões do Dr. Jadson, 2026-12-11
 * e 2026-12-12): paciente não se autoagenda — só a recepção autenticada
 * converte pedido em consulta, pela agenda interna. NENHUMA flag de
 * ambiente reabre as actions abaixo: elas respondem 403 antes de qualquer
 * leitura ou escrita, mesmo com PUBLIC_SELF_BOOKING="on" no ambiente.
 *
 * Permanecem públicos, por decisão expressa: ver profissionais/perfil
 * (`providers`/`profile`, só para pedir contato), pedir contato da
 * recepção / entrar na lista de espera (`waitlist`, com consentimento —
 * nunca é reserva nem promessa de horário) e consultar/cancelar reserva
 * já existente (`manage`/`cancel`). Nenhum dado é apagado e o honorário
 * interno não muda; remarcação é com a recepção. O código histórico das
 * actions fechadas fica preservado abaixo do gate, sem caminho público
 * até ele.
 */
export const CLOSED_PUBLIC_BOOKING_ACTIONS: ReadonlySet<string> = new Set([
  "slots",
  "book",
  "prepare_booking",
  "recover_booking",
  "reschedule",
  "review",
]);

function selfBookingClosed(): Response {
  return errorResponse(
    "O agendamento é feito exclusivamente pela recepção. Deixe seu contato na lista de espera ou fale com a recepção da clínica pelo WhatsApp para marcar ou remarcar sua consulta.",
    "PUBLIC_SELF_BOOKING_DISABLED",
    403,
  );
}

/**
 * Mesma decisão de acesso da agenda interna (`requireBillingEntitlement`,
 * escopo clínico, pelo profissional e clínica resolvidos): clínica sem
 * assinatura válida, suspensa ou encerrada não recebe pedido público.
 * Avaliação e assinatura ativa (inclusive em atraso ainda não suspenso)
 * seguem iguais.
 *
 * Vale para o pedido público vigente: entrar na lista de espera
 * (`waitlist`). Marcar/remarcar pelo público já estão fechados acima para
 * qualquer clínica. Consultar (`manage`) e cancelar (`cancel`) ficam
 * liberados: a família nunca perde o direito de desfazer a própria
 * reserva por a clínica estar sem assinatura.
 */

async function clinicBookingUnavailable(
  db: D1Database,
  providerUserId: string,
  clinicId: string,
  intent: "book" | "reschedule" = "book",
): Promise<Response | null> {
  const denial = await requireBillingEntitlement(db, providerUserId, clinicId, "clinical");
  if (!denial) return null;
  return errorResponse(
    intent === "reschedule"
      ? "A remarcação online desta clínica está temporariamente indisponível. Entre em contato diretamente com a clínica para remarcar sua consulta."
      : "O agendamento online desta clínica está temporariamente indisponível. Entre em contato diretamente com a clínica para marcar sua consulta.",
    "CLINIC_BOOKING_UNAVAILABLE",
    409,
  );
}

// Short-lived, authenticated envelope. The booking code stays secret until
// D1 confirms the reservation. Use a separate AAD domain from all PII fields.
const BOOKING_ATTEMPT_FIELD = "public_booking_attempt_v1";
const BOOKING_ATTEMPT_TTL = 30 * 60 * 1000;
const BOOKING_ATTEMPT_FORMAT = /^v2\.[A-Za-z0-9_-]{1,32}\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/=]{1,980}$/;
type BookingAttempt = {
  clinicId: string;
  providerId: string;
  serviceId: string;
  startsAtLocal: string;
  expiresAt: number;
  token: string;
};

async function readBookingAttempt(env: OperationsEnv, value: unknown): Promise<BookingAttempt | null> {
  if (typeof value !== "string" || value.length > 1024 || !BOOKING_ATTEMPT_FORMAT.test(value)) return null;
  try {
    const plain = await decryptText(env, value, BOOKING_ATTEMPT_FIELD);
    if (!plain) return null;
    const attempt = JSON.parse(plain) as BookingAttempt;
    return attempt.expiresAt > Date.now() && /^[A-Za-z0-9_-]{43}$/.test(attempt.token)
      ? attempt : null;
  } catch (error) {
    if (error instanceof OperationalDecryptError) return null;
    throw error;
  }
}

function attemptResponse(body: object, status = 200): Response {
  const response = jsonResponse(body, status);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

// S13 (docs/saas/spiral/BACKLOG.md): o link público continua identificando o
// profissional por slug global (OPS-05, redesenho de rota maior, não feito
// aqui), mas agora pode declarar a clínica explicitamente via `?clinic=<slug
// da clínica>`. Com o parâmetro presente, a clínica é CONFIRMADA (membership
// ativa do profissional exatamente nela), nunca inferida — mesmo profissional
// em duas clínicas deixa de precisar de exatamente uma membership ativa no
// total, só de uma membership ativa NA clínica pedida. Sem o parâmetro,
// mantém o comportamento anterior (só funciona com exatamente uma clínica
// ativa), preservando links já compartilhados/salvos.
async function resolveClinicId(
  db: D1Database,
  providerUserId: string,
  clinicSlug: string | null,
): Promise<string | null> {
  const resolvedSlug = await resolvePublicClinicRef(db, clinicSlug);
  return resolvedSlug
    ? resolveProviderClinicBySlug(db, providerUserId, resolvedSlug)
    : resolveProviderSoleClinicId(db, providerUserId);
}

/**
 * Referência pública da clínica institucional (`?clinic=@neuroped-sdg`,
 * PUBLIC_IDENTITY.receptionClinicRef), usada pela vitrine de especialidades
 * para o pedido de contato nunca listar profissional de outra clínica
 * (auditoria da #2132, 30/12/2026). O slug real da clínica institucional é
 * derivado de um hash e não é conhecido pelo frontend; ela é reconhecida
 * pelo mesmo rastro que scripts/operations/provision-institutional-agenda.mjs
 * grava: id `institutional-<sufixo>`, ativa, com a linha de auditoria
 * `institutional-agenda-v1-<sufixo>` do dono, que segue com membership de
 * owner ativa nela. Exatamente uma clínica assim → o slug dela. Zero ou duas
 * ou mais → a própria referência, que não é slug válido de nenhuma clínica
 * (shared/tenant.ts), e tudo falha fechado: diretório vazio, perfil e lista
 * de espera indisponíveis. Nunca cai no diretório sem clínica.
 */
export async function resolvePublicClinicRef(db: D1Database, clinicSlug: string | null): Promise<string | null> {
  if (clinicSlug !== PUBLIC_IDENTITY.receptionClinicRef) return clinicSlug;
  const rows = await db
    .prepare(
      `SELECT c.slug
         FROM clinics c
        WHERE c.status = 'active'
          AND substr(c.id, 1, 14) = 'institutional-'
          AND EXISTS (
            SELECT 1
              FROM saas_audit_log a
              JOIN clinic_memberships cm
                ON cm.clinic_id = c.id AND cm.user_id = a.actor_user_id
               AND cm.role = 'owner' AND cm.active = 1
             WHERE a.id = 'institutional-agenda-v1-' || substr(c.id, 15)
               AND a.clinic_id = c.id
               AND a.action = 'institutional_internal_access_granted'
          )
        LIMIT 2`,
    )
    .all<{ slug: string }>();
  const found = rows.results ?? [];
  return found.length === 1 ? found[0].slug : clinicSlug;
}

async function publicProfile(db: D1Database, env: OperationsEnv, slug: string, clinicSlug: string | null) {
  const provider = await getProviderBySlug(db, slug);
  if (!provider) return null;
  const clinicId = await resolveClinicId(db, provider.user_id, clinicSlug);
  if (!clinicId) return null;
  const services = await db
    .prepare(
      `SELECT * FROM booking_services
        WHERE provider_user_id = ? AND clinic_id = ? AND active = 1 AND public_visible = 1
        ORDER BY name`,
    )
    .bind(provider.user_id, clinicId)
    .all<ServiceRow>();
  const reviews = await db
    .prepare(
      `SELECT rating, comment_encrypted, created_at
         FROM appointment_reviews
        WHERE provider_user_id = ? AND clinic_id = ? AND approved = 1
        ORDER BY created_at DESC
        LIMIT 20`,
    )
    .bind(provider.user_id, clinicId)
    .all<any>();
  const { userId: _providerUserId, ...publicProfileFields } = profileToApi(provider);
  return {
    ...publicProfileFields,
    // Sempre só-recepção: nenhuma flag transforma o perfil em autoagendamento.
    receptionOnly: true,
    // Vitrine mínima para o pedido de contato: sem preço nem ids internos.
    services: (services.results ?? []).map((service) => ({
      id: service.id,
      name: service.name,
      durationMinutes: service.duration_minutes,
      modality: service.modality,
    })),
    reviews: await Promise.all(
      (reviews.results ?? []).map(async (row) => ({
        rating: row.rating,
        comment: await decryptText(env, row.comment_encrypted, "comment"),
        createdAt: row.created_at,
      })),
    ),
  };
}

// OPS-02 (docs/audits/SAAS_TENANCY_AUDIT_2026-09-26.md): sem `?clinic=<slug>`,
// este diretório lista profissionais de TODAS as clínicas com agendamento
// ativo, mitigado só por excluir profissional com clínica ambígua (0 ou 2+
// memberships ativas) — hoje esse profissional simplesmente não aparece, em
// vez de misturar serviços de mais de uma clínica. Com `clinic` presente
// (S13), o diretório passa a listar só quem tem membership ativa NAQUELA
// clínica, mesmo que o profissional também atenda em outra.
async function publicProviders(db: D1Database, requestedClinicSlug: string | null) {
  const clinicSlug = await resolvePublicClinicRef(db, requestedClinicSlug);
  // Serviço público, membership e clínica precisam coincidir no SELECT final.
  // Um serviço de B (ou sem clinic_id) nunca habilita o diretório de A.
  // Sem slug, mantém a recusa de múltiplas memberships, mesmo em clínica suspensa.
  const clinicFilter = clinicSlug
    ? `AND c.slug = ?`
    : `AND (
         SELECT COUNT(*) FROM clinic_memberships sole
          WHERE sole.user_id = p.user_id AND sole.active = 1
       ) = 1`;
  const result = await db
    .prepare(
      `SELECT p.slug, p.display_name, p.specialty, p.location_label
         FROM booking_provider_profiles p
        WHERE p.booking_enabled = 1
          AND EXISTS (
            SELECT 1
              FROM booking_services s
              JOIN clinic_memberships cm
                ON cm.clinic_id = s.clinic_id
               AND cm.user_id = s.provider_user_id AND cm.active = 1
              JOIN clinics c ON c.id = cm.clinic_id AND c.status = 'active'
             WHERE s.provider_user_id = p.user_id
               AND s.active = 1
               AND s.public_visible = 1
               ${clinicFilter}
          )
        ORDER BY p.display_name COLLATE NOCASE`,
    )
    .bind(...(clinicSlug ? [clinicSlug] : []))
    .all<Pick<ProviderRow, "slug" | "display_name" | "specialty" | "location_label">>();
  return (result.results ?? []).map((provider) => ({
    slug: provider.slug,
    displayName: provider.display_name,
    specialty: provider.specialty,
    locationLabel: provider.location_label,
  }));
}

export const onRequestGet: PagesFunction<OperationsEnv> = async ({ env, request }) => {
  if (!env.DB) return errorResponse("Agendamento online indisponível.", "DB_REQUIRED", 503);
  const db = env.DB;
  const url = new URL(request.url);
  const action = cleanText(url.searchParams.get("action"), 30) || "profile";
  const slug = cleanText(url.searchParams.get("provider"), 60);
  const clinicSlug = cleanOptionalText(url.searchParams.get("clinic"), 80);
  // Horários nunca são oferecidos ao público; action desconhecida não
  // cai no perfil por padrão.
  if (CLOSED_PUBLIC_BOOKING_ACTIONS.has(action)) return selfBookingClosed();
  if (action !== "providers" && action !== "profile") {
    return errorResponse("Ação desconhecida.", "UNKNOWN_ACTION", 400);
  }

  try {
    await ensureOperationsSchema(env.DB);
    await ensureOperationsHardeningSchema(env.DB);

    if (action === "providers") {
      return jsonResponse({ providers: await retryIdempotentD1(() => publicProviders(db, clinicSlug)) });
    }

    if (!slug) return errorResponse("Profissional não informado.", "VALIDATION_ERROR", 400);
    const provider = await retryIdempotentD1(() => getProviderBySlug(db, slug));
    if (!provider) return errorResponse("Perfil não encontrado.", "NOT_FOUND", 404);

    return jsonResponse(await retryIdempotentD1(() => publicProfile(db, env, slug, clinicSlug)));
  } catch (error) {
    console.error("[public-booking.GET]", error);
    return errorResponse("Não foi possível carregar o agendamento.", "BOOKING_LOAD_FAILED", 500);
  }
};

/** Dias, depois do horário marcado, em que o código da reserva ainda abre a consulta. */
export const MANAGE_LINK_GRACE_DAYS = 30;

/** Horário local (AAAA-MM-DDTHH:mm) antes do qual o código da reserva já não vale. */
export function manageLinkCutoff(nowLocal: string): string {
  const base = new Date(`${nowLocal}:00Z`);
  if (Number.isNaN(base.getTime())) return nowLocal;
  base.setUTCDate(base.getUTCDate() - MANAGE_LINK_GRACE_DAYS);
  return base.toISOString().slice(0, 16);
}

export const onRequestPost: PagesFunction<OperationsEnv> = async ({ env, request }) => {
  if (!env.DB) return errorResponse("Agendamento online indisponível.", "DB_REQUIRED", 503);
  const body = await readBody(request);
  if (!body) return errorResponse("JSON inválido.", "INVALID_JSON", 400);
  const action = cleanText(body.action, 30);
  if (CLOSED_PUBLIC_BOOKING_ACTIONS.has(action)) return selfBookingClosed();

  try {
    await ensureOperationsSchema(env.DB);
    await ensureOperationsHardeningSchema(env.DB);
    const now = new Date().toISOString();

    if (action === "manage") {
      const token = cleanText(body.token, 200);
      const appointment = token ? await findAppointmentByToken(env.DB, token) : null;
      if (!appointment) return errorResponse("Reserva não encontrada.", "NOT_FOUND", 404);
      // O código da reserva deixa de valer MANAGE_LINK_GRACE_DAYS depois do
      // horário marcado (mesma resposta de código inexistente, sem revelar
      // que a reserva existiu). Depois que a consulta começa, ou se ela foi
      // cancelada ou concluída, a resposta não traz mais nome nem contato:
      // quem só tem o código não precisa deles para nada além de conferir.
      const nowLocal = nowInTimezone(appointment.timezone);
      if (appointment.starts_at_local < manageLinkCutoff(nowLocal)) {
        return errorResponse("Reserva não encontrada.", "NOT_FOUND", 404);
      }
      const full = await appointmentToApi(env, appointment);
      const showContact = appointment.starts_at_local > nowLocal
        && ["requested", "confirmed"].includes(appointment.status);
      // OPS-19 (ciclo 4, 2026-09-26 — docs/audits/SAAS_TENANCY_AUDIT_2026-09-26.md):
      // quem só tem o token da reserva não pode receber identificadores
      // internos (providerUserId, patientId) nem detalhe financeiro granular
      // (amountCents, paymentMethod) — a mesma disciplina que a recepção
      // delegada já recebe em operations/index.ts (getDashboard). O status
      // do pagamento (pago/pendente) continua, pois a família precisa dele
      // para o autoatendimento.
      return jsonResponse({
        appointment: {
          id: full.id,
          serviceId: full.serviceId,
          startsAtLocal: full.startsAtLocal,
          endsAtLocal: full.endsAtLocal,
          timezone: full.timezone,
          status: full.status,
          source: full.source,
          guardianName: showContact ? full.guardianName : null,
          guardianEmail: showContact ? full.guardianEmail : null,
          guardianPhone: showContact ? full.guardianPhone : null,
          patientName: showContact ? full.patientName : null,
          paymentStatus: full.paymentStatus,
          checkedInAt: full.checkedInAt,
          completedAt: full.completedAt,
          cancelledAt: full.cancelledAt,
          cancelReason: full.cancelReason,
          createdAt: full.createdAt,
          updatedAt: full.updatedAt,
          serviceName: full.serviceName,
          serviceModality: full.serviceModality,
        },
      });
    }

    if (action === "prepare_booking" || action === "recover_booking") {
      const provider = await getProviderBySlug(env.DB, cleanText(body.provider, 60));
      const clinicSlug = cleanOptionalText(body.clinic, 80);
      const clinicId = provider ? await resolveClinicId(env.DB, provider.user_id, clinicSlug) : null;
      const noReservation = () => errorResponse(
        "Não foi possível confirmar esta reserva. Consulte a clínica antes de solicitar de novo.",
        "BOOKING_RECOVERY_UNCONFIRMED", 404,
      );
      if (!provider || !clinicId) return noReservation();
      if (action === "recover_booking") {
        const attempt = await readBookingAttempt(env, body.attemptProof);
        if (!attempt || attempt.providerId !== provider.user_id || attempt.clinicId !== clinicId) {
          return noReservation();
        }
        const match = await env.DB.prepare(
          `SELECT id FROM appointments
            WHERE booking_token_hash = ? AND provider_user_id = ? AND clinic_id = ? AND source = 'public'`,
        ).bind(await sha256(attempt.token), provider.user_id, clinicId).first<{ id: string }>();
        if (!match) return noReservation();
        return attemptResponse({ appointmentId: match.id, bookingToken: attempt.token });
      }

      if (!provider.booking_enabled) return errorResponse("Agendamento online não está ativo.", "BOOKING_DISABLED", 409);
      const denied = await clinicBookingUnavailable(env.DB, provider.user_id, clinicId);
      if (denied) return denied;
      const serviceId = cleanText(body.serviceId, 80);
      const startsAtLocal = cleanText(body.startsAtLocal, 16);
      const service = await getService(env.DB, provider.user_id, serviceId, true, clinicId);
      if (!service || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startsAtLocal) ||
          !isValidLocalDate(startsAtLocal.slice(0, 10))) {
        return errorResponse("Serviço ou data inválidos.", "VALIDATION_ERROR", 400);
      }
      const attempt: BookingAttempt = {
        clinicId, providerId: provider.user_id, serviceId, startsAtLocal,
        expiresAt: Date.now() + BOOKING_ATTEMPT_TTL, token: randomAccessToken(),
      };
      return attemptResponse({ attemptProof: await encryptText(env, JSON.stringify(attempt), BOOKING_ATTEMPT_FIELD) });
    }

    if (action === "book" || action === "waitlist") {
      // Sem captcha: teto de tentativas por IP contra ocupação em massa de
      // horários, flood da lista de espera e spam de notificação.
      const attemptLimit = await enforcePublicAttemptLimit(
        env,
        request,
        env.NEUROPED_JWT_SECRET,
        "public-booking",
        10,
      ).catch(() => null);
      if (attemptLimit) return attemptLimit;
    }

    if (action === "book") {
      if (body.privacyAccepted !== true) {
        return errorResponse("É necessário aceitar o aviso de privacidade do agendamento.", "CONSENT_REQUIRED", 400);
      }
      const slug = cleanText(body.provider, 60);
      const clinicSlug = cleanOptionalText(body.clinic, 80);
      const provider = await getProviderBySlug(env.DB, slug);
      if (!provider || !provider.booking_enabled) {
        return errorResponse("Agendamento online não está ativo.", "BOOKING_DISABLED", 409);
      }
      const clinicId = await resolveClinicId(env.DB, provider.user_id, clinicSlug);
      if (!clinicId) return errorResponse("Agendamento online não está ativo.", "BOOKING_DISABLED", 409);
      const bookingDenied = await clinicBookingUnavailable(env.DB, provider.user_id, clinicId);
      if (bookingDenied) return bookingDenied;
      const serviceId = cleanText(body.serviceId, 80);
      const service = await getService(env.DB, provider.user_id, serviceId, true, clinicId);
      const startsAtLocal = cleanText(body.startsAtLocal, 16);
      const date = startsAtLocal.slice(0, 10);
      const slots = service ? await listAvailableSlots(env.DB, provider.user_id, service, date, clinicId) : [];
      const chosen = slots.find((slot) => slot.startsAtLocal === startsAtLocal);
      if (!service || !chosen || startsAtLocal <= nowInTimezone(provider.timezone)) {
        return errorResponse("Horário não está mais disponível.", "SLOT_UNAVAILABLE", 409);
      }

      const guardianName = cleanText(body.guardianName, 120);
      const guardianEmail = cleanText(body.guardianEmail, 180).toLocaleLowerCase("pt-BR");
      const guardianPhone = cleanText(body.guardianPhone, 40);
      const patientName = cleanText(body.patientName, 120);
      if (guardianName.length < 2 || patientName.length < 1 || (!guardianPhone && !guardianEmail)) {
        return errorResponse("Dados de contato incompletos.", "VALIDATION_ERROR", 400);
      }
      if (guardianPhone && !contactPhoneValid(guardianPhone)) {
        return errorResponse("Telefone inválido.", "VALIDATION_ERROR", 400);
      }
      if (guardianEmail && !contactEmailValid(guardianEmail)) {
        return errorResponse("E-mail inválido.", "VALIDATION_ERROR", 400);
      }

      // Existing published clients can still book without a proof. An explicitly
      // supplied invalid proof never falls back to a fresh code.
      const attempt = body.attemptProof === undefined ? null : await readBookingAttempt(env, body.attemptProof);
      if (body.attemptProof !== undefined && (!attempt || attempt.clinicId !== clinicId ||
          attempt.providerId !== provider.user_id || attempt.serviceId !== service.id ||
          attempt.startsAtLocal !== chosen.startsAtLocal)) {
        return errorResponse("A tentativa de agendamento não pôde ser verificada.", "BOOKING_ATTEMPT_INVALID", 400);
      }
      const token = attempt?.token ?? randomAccessToken();
      const appointmentId = `apt-${crypto.randomUUID()}`;
      try {
        const insertAppointment = env.DB.prepare(
          `INSERT INTO appointments
            (id, provider_user_id, clinic_id, service_id, starts_at_local, ends_at_local, timezone,
             status, source, booking_token_hash, guardian_name_encrypted, guardian_email_encrypted,
             guardian_phone_encrypted, patient_name_encrypted, amount_cents, payment_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'requested', 'public', ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        ).bind(
          appointmentId,
          provider.user_id,
          clinicId,
          service.id,
          chosen.startsAtLocal,
          chosen.endsAtLocal,
          provider.timezone,
          await sha256(token),
          await encryptText(env, guardianName, "guardian_name"),
          await encryptText(env, guardianEmail || null, "guardian_email"),
          await encryptText(env, guardianPhone || null, "guardian_phone"),
          await encryptText(env, patientName, "patient_name"),
          service.price_cents,
          now,
          now,
        );
        await env.DB.batch([
          insertAppointment,
          ...slotLockStatements(env.DB, provider.user_id, appointmentId, chosen.startsAtLocal, chosen.endsAtLocal),
        ]);
      } catch (error) {
        const text = String(error);
        if (text.includes("SCHEDULE_CONFLICT")) {
          return errorResponse("Este horário acabou de ficar indisponível.", "SLOT_CONFLICT", 409);
        }
        if (text.toLowerCase().includes("unique")) {
          return errorResponse("Este horário acabou de ser reservado.", "SLOT_CONFLICT", 409);
        }
        throw error;
      }

      const recipient = guardianPhone || guardianEmail || null;
      const notificationContext = await loadNotificationContext(env.DB, provider.user_id, clinicId);
      await enqueueNotification(env.DB, env, {
        appointmentId,
        providerUserId: provider.user_id,
        clinicId,
        template: "booking_requested",
        recipient,
        email: guardianEmail || null,
        context: notificationContext,
        message: buildPatientMessage("booking_requested", {
          startsAtLocal: chosen.startsAtLocal,
          timezone: provider.timezone,
          context: notificationContext,
          manageUrl: publicManageUrl(env, notificationContext),
        }),
      });

      return jsonResponse(
        {
          appointmentId,
          bookingToken: token,
          status: "requested",
          startsAtLocal: chosen.startsAtLocal,
          endsAtLocal: chosen.endsAtLocal,
          timezone: provider.timezone,
          message: "Solicitação registrada. Guarde o código para consultar ou cancelar a reserva.",
        },
        201,
      );
    }

    if (action === "cancel") {
      const token = cleanText(body.token, 200);
      const appointment = await findAppointmentByToken(env.DB, token);
      if (!appointment) return errorResponse("Reserva não encontrada.", "NOT_FOUND", 404);
      if (!["requested", "confirmed"].includes(appointment.status)) {
        return errorResponse("Esta reserva não pode mais ser cancelada por autoatendimento.", "INVALID_TRANSITION", 409);
      }
      // Consulta que já começou (ou passou) não se cancela pelo link: vira
      // falta/atendimento na recepção, nunca "cancelada" retroativamente.
      const nowLocal = nowInTimezone(appointment.timezone);
      if (appointment.starts_at_local <= nowLocal) {
        return errorResponse("Esta consulta já começou ou já passou. Fale com a recepção.", "INVALID_TRANSITION", 409);
      }
      const reason = cleanOptionalText(body.reason, 160);
      const cancelResults = await env.DB.batch([
        env.DB.prepare(
          `UPDATE appointments
              SET status = 'cancelled', cancelled_at = ?, cancel_reason = ?, updated_at = ?
            WHERE id = ? AND clinic_id IS ? AND status = ? AND starts_at_local = ? AND ends_at_local = ?
              AND starts_at_local > ?`,
        ).bind(
          now,
          reason,
          now,
          appointment.id,
          appointment.clinic_id ?? null,
          appointment.status,
          appointment.starts_at_local,
          appointment.ends_at_local,
          // Repetido no predicado final: se o horário chegar entre a leitura
          // e a gravação, nada é cancelado (409 STALE_APPOINTMENT).
          nowLocal,
        ),
        releaseSlotLocksAfterSuccessfulMutationStatement(env.DB, appointment.id),
      ]);
      if ((cancelResults[0]?.meta?.changes ?? 0) !== 1) {
        return errorResponse("A reserva mudou enquanto era cancelada. Atualize e tente novamente.", "STALE_APPOINTMENT", 409);
      }
      const cancelEmail = await decryptText(env, appointment.guardian_email_encrypted, "guardian_email");
      const cancelContext = await loadNotificationContext(env.DB, appointment.provider_user_id, appointment.clinic_id);
      await enqueueNotification(env.DB, env, {
        appointmentId: appointment.id,
        providerUserId: appointment.provider_user_id,
        clinicId: appointment.clinic_id,
        template: "booking_cancelled",
        recipient: await decryptText(env, appointment.guardian_phone_encrypted, "guardian_phone") || cancelEmail,
        email: cancelEmail,
        context: cancelContext,
        message: buildPatientMessage("booking_cancelled", {
          startsAtLocal: appointment.starts_at_local,
          timezone: appointment.timezone,
          context: cancelContext,
          manageUrl: publicManageUrl(env, cancelContext),
        }),
      });
      return jsonResponse({ ok: true, status: "cancelled" });
    }

    if (action === "reschedule") {
      const token = cleanText(body.token, 200);
      const appointment = await findAppointmentByToken(env.DB, token);
      if (!appointment) return errorResponse("Reserva não encontrada.", "NOT_FOUND", 404);
      if (!["requested", "confirmed"].includes(appointment.status)) {
        return errorResponse("Esta reserva não pode mais ser remarcada por autoatendimento.", "INVALID_TRANSITION", 409);
      }
      if (!appointment.clinic_id) return errorResponse("Configuração do agendamento indisponível.", "NOT_FOUND", 404);
      const rescheduleDenied = await clinicBookingUnavailable(env.DB, appointment.provider_user_id, appointment.clinic_id, "reschedule");
      if (rescheduleDenied) return rescheduleDenied;
      const service = await getService(env.DB, appointment.provider_user_id, appointment.service_id, true, appointment.clinic_id);
      const startsAtLocal = cleanText(body.startsAtLocal, 16);
      const provider = await env.DB.prepare(`SELECT * FROM booking_provider_profiles WHERE user_id = ? LIMIT 1`)
        .bind(appointment.provider_user_id).first<any>();
      if (!service || !provider) return errorResponse("Configuração do agendamento indisponível.", "NOT_FOUND", 404);
      const slots = await listAvailableSlots(env.DB, appointment.provider_user_id, service, startsAtLocal.slice(0, 10), appointment.clinic_id);
      const chosen = slots.find((slot) => slot.startsAtLocal === startsAtLocal);
      if (!chosen || startsAtLocal <= nowInTimezone(provider.timezone)) {
        return errorResponse("Novo horário indisponível.", "SLOT_UNAVAILABLE", 409);
      }
      try {
        const updateAppointment = env.DB.prepare(
          `UPDATE appointments
              SET starts_at_local = ?, ends_at_local = ?, status = 'requested', updated_at = ?
            WHERE id = ? AND status = ? AND starts_at_local = ? AND ends_at_local = ?`,
        ).bind(
          chosen.startsAtLocal,
          chosen.endsAtLocal,
          now,
          appointment.id,
          appointment.status,
          appointment.starts_at_local,
          appointment.ends_at_local,
        );
        const rescheduleResults = await env.DB.batch([
          updateAppointment,
          releaseSlotLocksAfterSuccessfulMutationStatement(env.DB, appointment.id),
          ...slotLockStatementsForAppointmentState(
            env.DB,
            appointment.provider_user_id,
            appointment.id,
            chosen.startsAtLocal,
            chosen.endsAtLocal,
            "requested",
          ),
        ]);
        if ((rescheduleResults[0]?.meta?.changes ?? 0) !== 1) {
          return errorResponse("A reserva mudou enquanto era remarcada. Atualize e tente novamente.", "STALE_APPOINTMENT", 409);
        }
      } catch (error) {
        const text = String(error);
        if (text.includes("SCHEDULE_CONFLICT")) {
          return errorResponse("Novo horário ficou indisponível.", "SLOT_CONFLICT", 409);
        }
        if (text.toLowerCase().includes("unique")) {
          return errorResponse("Novo horário acabou de ser ocupado.", "SLOT_CONFLICT", 409);
        }
        throw error;
      }
      const rescheduleEmail = await decryptText(env, appointment.guardian_email_encrypted, "guardian_email");
      const rescheduleContext = await loadNotificationContext(env.DB, appointment.provider_user_id, appointment.clinic_id);
      await enqueueNotification(env.DB, env, {
        appointmentId: appointment.id,
        providerUserId: appointment.provider_user_id,
        clinicId: appointment.clinic_id,
        template: "booking_rescheduled",
        recipient: await decryptText(env, appointment.guardian_phone_encrypted, "guardian_phone") || rescheduleEmail,
        email: rescheduleEmail,
        context: rescheduleContext,
        message: buildPatientMessage("booking_rescheduled", {
          startsAtLocal: chosen.startsAtLocal,
          timezone: provider.timezone,
          context: rescheduleContext,
          manageUrl: publicManageUrl(env, rescheduleContext),
        }),
      });
      return jsonResponse({ ok: true, status: "requested", startsAtLocal: chosen.startsAtLocal, endsAtLocal: chosen.endsAtLocal });
    }

    if (action === "waitlist") {
      if (body.privacyAccepted !== true) {
        return errorResponse("Consentimento de privacidade obrigatório.", "CONSENT_REQUIRED", 400);
      }
      const provider = await getProviderBySlug(env.DB, cleanText(body.provider, 60));
      if (!provider || !provider.booking_enabled) {
        return errorResponse("Lista de espera indisponível.", "BOOKING_DISABLED", 409);
      }
      const clinicId = await resolveClinicId(env.DB, provider.user_id, cleanOptionalText(body.clinic, 80));
      if (!clinicId) return errorResponse("Lista de espera indisponível.", "BOOKING_DISABLED", 409);
      const waitlistDenied = await clinicBookingUnavailable(env.DB, provider.user_id, clinicId);
      if (waitlistDenied) return waitlistDenied;
      const service = await getService(env.DB, provider.user_id, cleanText(body.serviceId, 80), true, clinicId);
      if (!service) return errorResponse("Serviço inválido.", "VALIDATION_ERROR", 400);
      const guardianName = cleanText(body.guardianName, 120);
      const guardianEmail = cleanText(body.guardianEmail, 180).toLocaleLowerCase("pt-BR");
      const guardianPhone = cleanText(body.guardianPhone, 40);
      const patientName = cleanText(body.patientName, 120);
      if (guardianName.length < 2 || patientName.length < 1 || (!guardianPhone && !guardianEmail)) {
        return errorResponse("Dados de contato incompletos.", "VALIDATION_ERROR", 400);
      }
      if (guardianPhone && !contactPhoneValid(guardianPhone)) {
        return errorResponse("Telefone inválido.", "VALIDATION_ERROR", 400);
      }
      if (guardianEmail && !contactEmailValid(guardianEmail)) {
        return errorResponse("E-mail inválido.", "VALIDATION_ERROR", 400);
      }
      const preferredDate = cleanOptionalText(body.preferredDate, 10);
      if (preferredDate && !isValidLocalDate(preferredDate)) {
        return errorResponse("Data preferencial inválida.", "VALIDATION_ERROR", 400);
      }
      const token = randomAccessToken();
      const id = `wait-${crypto.randomUUID()}`;
      // Clique duplo/reenvio do mesmo pedido não grava segunda linha e a origem
      // tem teto por hora (functions/api/_publicWaitlistGuard.ts).
      const guardKeys = await waitlistGuardKeys(env, request, {
        clinicId,
        providerUserId: provider.user_id,
        serviceId: service.id,
        patientName,
        guardianPhone,
        guardianEmail,
      });
      const outcome = await insertGuardedWaitlistEntry(
        env.DB,
        guardKeys,
        id,
        [
          "id", "provider_user_id", "clinic_id", "service_id", "preferred_date", "status", "access_token_hash",
          "guardian_name_encrypted", "guardian_email_encrypted", "guardian_phone_encrypted", "patient_name_encrypted",
          "created_at", "updated_at",
        ],
        [
          id,
          provider.user_id,
          clinicId,
          service.id,
          preferredDate,
          "waiting",
          await sha256(token),
          await encryptText(env, guardianName, "guardian_name"),
          await encryptText(env, guardianEmail || null, "guardian_email"),
          await encryptText(env, guardianPhone || null, "guardian_phone"),
          await encryptText(env, patientName, "patient_name"),
          now,
          now,
        ],
        new Date(now),
      );
      // Pedido novo e reenvio de um pedido já aberto recebem a MESMA resposta:
      // quem testa o nome e o telefone de outra família não descobre se ela já
      // pediu contato. No reenvio nada novo é gravado (a recepção segue com o
      // pedido anterior). O código de acesso da lista de espera não é lido por
      // nenhuma rota, então não volta mais na resposta.
      const accepted = () => jsonResponse({ ok: true, status: "waiting" }, 201);
      if (outcome === "duplicate") return accepted();
      if (outcome === "limited") {
        return errorResponse(
          "Muitos pedidos enviados deste aparelho na última hora. Tente mais tarde ou fale com a recepção da clínica.",
          "WAITLIST_RATE_LIMITED",
          429,
        );
      }
      return accepted();
    }

    if (action === "review") {
      const token = cleanText(body.token, 200);
      const appointment = await findAppointmentByToken(env.DB, token);
      if (!appointment) return errorResponse("Reserva não encontrada.", "NOT_FOUND", 404);
      if (appointment.status !== "completed") {
        return errorResponse("Avaliação disponível somente após consulta concluída.", "NOT_COMPLETED", 409);
      }
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return errorResponse("Nota inválida.", "VALIDATION_ERROR", 400);
      }
      const comment = cleanOptionalText(body.comment, 600);
      try {
        await env.DB.prepare(
          `INSERT INTO appointment_reviews
            (id, appointment_id, provider_user_id, clinic_id, rating, comment_encrypted, approved, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        ).bind(
          `rev-${crypto.randomUUID()}`,
          appointment.id,
          appointment.provider_user_id,
          appointment.clinic_id,
          rating,
          await encryptText(env, comment, "comment"),
          now,
          now,
        ).run();
      } catch (error) {
        if (String(error).toLowerCase().includes("unique")) {
          return errorResponse("Esta consulta já recebeu uma avaliação.", "ALREADY_REVIEWED", 409);
        }
        throw error;
      }
      return jsonResponse({ ok: true, moderation: "pending" }, 201);
    }

    return errorResponse("Ação desconhecida.", "UNKNOWN_ACTION", 400);
  } catch (error) {
    console.error(`[public-booking.POST:${action}]`, error);
    if (String(error).includes("SCHEDULE_CONFLICT")) {
      return errorResponse("O horário ficou indisponível.", "SLOT_CONFLICT", 409);
    }
    if (String(error).includes("OPERATIONAL_CRYPTO_NOT_CONFIGURED")) {
      return errorResponse("Agendamento temporariamente indisponível.", "CRYPTO_NOT_CONFIGURED", 503);
    }
    return errorResponse("Não foi possível concluir a solicitação.", "BOOKING_WRITE_FAILED", 500);
  }
};
