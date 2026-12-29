import {
  addMinutesLocal,
  appointmentSlotKeys,
  appointmentStatuses,
  bookingModalities,
  isValidLocalDate,
  isValidLocalDateTime,
  minutesToClock,
  overlapsLocal,
  paymentStatuses,
  type AppointmentStatus,
  type BookingService,
  type PublicSlot,
} from "../../../shared/operations";

import type { MailTransportEnv } from "../auth/_mailTransport";
import { dispatchNotificationEmail, loadNotificationContext, type NotificationContext } from "./_notificationDelivery";

export interface OperationsEnv extends MailTransportEnv {
  DB?: D1Database;
  NEUROPED_JWT_SECRET?: string;
  OPERATIONAL_DATA_KEY?: string;
  OPERATIONAL_DATA_KEY_ID?: string;
  OPERATIONAL_DATA_KEY_PREVIOUS?: string;
  OPERATIONAL_DATA_KEY_PREVIOUS_ID?: string;
}

interface ProviderIdentity {
  id: string;
  name: string;
}

export interface ProviderRow {
  user_id: string;
  slug: string;
  display_name: string;
  specialty: string;
  location_label: string | null;
  timezone: string;
  booking_enabled: number;
  created_at: string;
  updated_at: string;
}

export interface ServiceRow {
  id: string;
  provider_user_id: string;
  clinic_id: string | null;
  name: string;
  duration_minutes: number;
  price_cents: number | null;
  modality: "in_person" | "remote";
  active: number;
  public_visible: number;
  created_at: string;
  updated_at: string;
}

export interface AppointmentRow {
  id: string;
  provider_user_id: string;
  clinic_id: string | null;
  service_id: string;
  patient_id: string | null;
  starts_at_local: string;
  ends_at_local: string;
  timezone: string;
  status: AppointmentStatus;
  source: "public" | "professional" | "waitlist";
  booking_token_hash: string;
  guardian_name_encrypted: string | null;
  guardian_email_encrypted: string | null;
  guardian_phone_encrypted: string | null;
  patient_name_encrypted: string | null;
  amount_cents: number | null;
  payment_status: "pending" | "paid" | "waived" | "refunded";
  payment_method: string | null;
  checked_in_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
  service_name?: string;
  service_modality?: "in_person" | "remote";
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS booking_provider_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    slug TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    specialty TEXT NOT NULL,
    location_label TEXT,
    timezone TEXT NOT NULL DEFAULT 'America/Recife',
    booking_enabled INTEGER NOT NULL DEFAULT 0 CHECK (booking_enabled IN (0,1)),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS booking_services (
    id TEXT PRIMARY KEY,
    provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id TEXT,
    name TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 10 AND 480),
    price_cents INTEGER CHECK (price_cents IS NULL OR price_cents BETWEEN 0 AND 100000000),
    modality TEXT NOT NULL DEFAULT 'in_person' CHECK (modality IN ('in_person','remote')),
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
    public_visible INTEGER NOT NULL DEFAULT 1 CHECK (public_visible IN (0,1)),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_booking_services_provider ON booking_services(provider_user_id, active, public_visible)`,
  `CREATE INDEX IF NOT EXISTS idx_booking_services_clinic ON booking_services(clinic_id, active, public_visible)`,
  `CREATE TABLE IF NOT EXISTS booking_availability_rules (
    id TEXT PRIMARY KEY,
    provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id TEXT,
    weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
    start_minute INTEGER NOT NULL CHECK (start_minute BETWEEN 0 AND 1439),
    end_minute INTEGER NOT NULL CHECK (end_minute BETWEEN 1 AND 1440),
    slot_minutes INTEGER NOT NULL DEFAULT 30 CHECK (slot_minutes BETWEEN 5 AND 240),
    active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (end_minute > start_minute)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_booking_rules_provider_weekday ON booking_availability_rules(provider_user_id, weekday, active)`,
  `CREATE INDEX IF NOT EXISTS idx_booking_rules_clinic ON booking_availability_rules(clinic_id, provider_user_id, weekday, active)`,
  `CREATE TABLE IF NOT EXISTS booking_blocks (
    id TEXT PRIMARY KEY,
    provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id TEXT,
    starts_at_local TEXT NOT NULL,
    ends_at_local TEXT NOT NULL,
    reason TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (ends_at_local > starts_at_local)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_booking_blocks_provider_time ON booking_blocks(provider_user_id, starts_at_local, ends_at_local)`,
  `CREATE INDEX IF NOT EXISTS idx_booking_blocks_clinic ON booking_blocks(clinic_id, provider_user_id, starts_at_local, ends_at_local)`,
  `CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id TEXT,
    service_id TEXT NOT NULL REFERENCES booking_services(id) ON DELETE RESTRICT,
    patient_id TEXT,
    starts_at_local TEXT NOT NULL,
    ends_at_local TEXT NOT NULL,
    timezone TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','checked_in','in_care','completed','cancelled','no_show')),
    source TEXT NOT NULL DEFAULT 'public' CHECK (source IN ('public','professional','waitlist')),
    booking_token_hash TEXT NOT NULL UNIQUE,
    guardian_name_encrypted TEXT,
    guardian_email_encrypted TEXT,
    guardian_phone_encrypted TEXT,
    patient_name_encrypted TEXT,
    amount_cents INTEGER CHECK (amount_cents IS NULL OR amount_cents BETWEEN 0 AND 100000000),
    payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','waived','refunded')),
    payment_method TEXT,
    checked_in_at DATETIME,
    completed_at DATETIME,
    cancelled_at DATETIME,
    cancel_reason TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (ends_at_local > starts_at_local)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_appointments_provider_time ON appointments(provider_user_id, starts_at_local)`,
  `CREATE INDEX IF NOT EXISTS idx_appointments_provider_status ON appointments(provider_user_id, status, starts_at_local)`,
  `CREATE INDEX IF NOT EXISTS idx_appointments_clinic_time ON appointments(clinic_id, provider_user_id, starts_at_local)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS ux_appointments_occupied_slot ON appointments(provider_user_id, starts_at_local) WHERE status IN ('requested','confirmed','checked_in','in_care')`,
  `CREATE TABLE IF NOT EXISTS appointment_slot_locks (
    provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    slot_key TEXT NOT NULL,
    appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    PRIMARY KEY (provider_user_id, slot_key)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_appointment_slot_locks_appointment ON appointment_slot_locks(appointment_id)`,
  `CREATE TABLE IF NOT EXISTS waitlist_entries (
    id TEXT PRIMARY KEY,
    provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id TEXT,
    service_id TEXT NOT NULL REFERENCES booking_services(id) ON DELETE CASCADE,
    preferred_date TEXT,
    status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','offered','booked','closed')),
    access_token_hash TEXT NOT NULL UNIQUE,
    guardian_name_encrypted TEXT,
    guardian_email_encrypted TEXT,
    guardian_phone_encrypted TEXT,
    patient_name_encrypted TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_waitlist_provider_status ON waitlist_entries(provider_user_id, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_waitlist_clinic_status ON waitlist_entries(clinic_id, provider_user_id, status, created_at)`,
  `CREATE TABLE IF NOT EXISTS appointment_reviews (
    id TEXT PRIMARY KEY,
    appointment_id TEXT NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id TEXT,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment_encrypted TEXT,
    approved INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0,1)),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_reviews_provider_approved ON appointment_reviews(provider_user_id, approved, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_reviews_clinic_approved ON appointment_reviews(clinic_id, provider_user_id, approved, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS notification_outbox (
    id TEXT PRIMARY KEY,
    appointment_id TEXT REFERENCES appointments(id) ON DELETE CASCADE,
    provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id TEXT,
    channel TEXT NOT NULL DEFAULT 'manual' CHECK (channel IN ('manual','email','whatsapp','sms')),
    template TEXT NOT NULL,
    recipient_encrypted TEXT,
    payload_encrypted TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending_provider' CHECK (status IN ('pending_provider','manual_sent','delivered','failed')),
    provider_message_id TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notification_outbox_provider_status ON notification_outbox(provider_user_id, status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_notification_outbox_clinic_status ON notification_outbox(clinic_id, provider_user_id, status, created_at DESC)`,
] as const;

export async function ensureOperationsSchema(db: D1Database): Promise<void> {
  await retryIdempotentD1(() => db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql))));
}

import { retryIdempotentD1 } from "../_d1Retry";
import { json as jsonResponse, isPlainObject } from "../_request";
export { jsonResponse };

export function errorResponse(message: string, code: string, status: number): Response {
  return jsonResponse({ error: message, code }, status);
}

export function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function cleanOptionalText(value: unknown, max: number): string | null {
  const text = cleanText(value, max);
  return text || null;
}

/** Formato de e-mail de contato (vazio é válido: obrigatoriedade é do chamador). */
export function contactEmailValid(value: string): boolean {
  return !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Telefone de contato discável: 10–13 dígitos (DDD + número, com ou sem 55). */
export function contactPhoneValid(value: string): boolean {
  if (!value) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 13;
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50) || "neuroped";
}

export function validSlug(value: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/.test(value);
}

export async function ensureProviderProfile(
  db: D1Database,
  user: ProviderIdentity,
): Promise<ProviderRow> {
  const existing = await db
    .prepare(`SELECT * FROM booking_provider_profiles WHERE user_id = ? LIMIT 1`)
    .bind(user.id)
    .first<ProviderRow>();
  if (existing) return existing;

  const base = slugify(user.name || "neuroped");
  let slug = base;
  const conflict = await db
    .prepare(`SELECT user_id FROM booking_provider_profiles WHERE slug = ? LIMIT 1`)
    .bind(slug)
    .first<{ user_id: string }>();
  if (conflict) slug = `${base.slice(0, 38)}-${user.id.slice(0, 8)}`;

  await db
    .prepare(
      `INSERT INTO booking_provider_profiles
        (user_id, slug, display_name, specialty, timezone, booking_enabled)
       VALUES (?, ?, ?, 'Neuropediatria', 'America/Recife', 0)`,
    )
    .bind(user.id, slug, user.name || "NeuroPed")
    .run();

  return (await db
    .prepare(`SELECT * FROM booking_provider_profiles WHERE user_id = ? LIMIT 1`)
    .bind(user.id)
    .first<ProviderRow>())!;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

/**
 * Cripto de PII operacional — nomes, e-mails e telefones de responsáveis em
 * agendamentos, lista de espera, avaliações e fila de notificação.
 *
 * Este esquema tinha três defeitos que só apareciam no dia em que alguém
 * precisasse dele:
 *
 * 1. **Não havia como rotacionar `OPERATIONAL_DATA_KEY`.** O envelope `v1` não
 *    registrava QUAL chave o cifrou. Trocar a chave — a resposta óbvia a um
 *    vazamento de chave — tornava ilegível todo nome de responsável já gravado,
 *    sem volta.
 * 2. **`decryptText` devolvia `null` em qualquer falha.** Chave errada,
 *    registro corrompido e "esse campo está vazio" eram indistinguíveis. Uma
 *    rotação malfeita esvaziaria a agenda em silêncio, e a tela mostraria
 *    campos em branco em vez de um erro.
 * 3. **Não havia AAD.** Um ciphertext de `guardian_email_encrypted` decifrava
 *    sem reclamar se lido como `guardian_name_encrypted`.
 *
 * O envelope `v2` resolve os três: `v2.<keyId>.<iv>.<ciphertext>`, com keyring
 * (atual + anterior) e AAD ligando versão, chave e NOME DO CAMPO.
 *
 * Limite honesto do AAD: ele impede confusão ENTRE CAMPOS, não a troca de um
 * ciphertext entre duas linhas do MESMO campo — para isso o AAD teria que
 * carregar a identidade do registro, que os INSERTs de hoje não têm em mãos no
 * ponto da cifragem. Está registrado como próximo passo, não como resolvido.
 *
 * `v1` continua legível pelo keyring (tenta atual, depois anterior), porque
 * v1 não diz qual chave usou. Registros v1 migram para v2 ao serem reescritos.
 */
interface OperationalKeyDescriptor {
  id: string;
  secret: string;
}

export const OPERATIONAL_KEY_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

function operationalDescriptor(
  secret: string | undefined,
  id: string | undefined,
  fallbackId: string,
): OperationalKeyDescriptor | null {
  const normalized = secret?.trim();
  if (!normalized || normalized.length < 32) return null;
  const normalizedId = id?.trim() || fallbackId;
  if (!OPERATIONAL_KEY_ID_PATTERN.test(normalizedId)) {
    throw new Error("OPERATIONAL_KEY_ID_INVALID");
  }
  return { id: normalizedId, secret: normalized };
}

function currentOperationalKey(env: OperationsEnv): OperationalKeyDescriptor {
  const current = operationalDescriptor(
    env.OPERATIONAL_DATA_KEY,
    env.OPERATIONAL_DATA_KEY_ID,
    "k1",
  );
  if (!current) throw new Error("OPERATIONAL_CRYPTO_NOT_CONFIGURED");
  return current;
}

function previousOperationalKey(env: OperationsEnv): OperationalKeyDescriptor | null {
  const previous = operationalDescriptor(
    env.OPERATIONAL_DATA_KEY_PREVIOUS,
    env.OPERATIONAL_DATA_KEY_PREVIOUS_ID,
    "previous",
  );
  if (previous && previous.id === currentOperationalKey(env).id) {
    throw new Error("OPERATIONAL_KEY_ID_COLLISION");
  }
  return previous;
}

/**
 * Identidade das chaves do keyring — nunca o material secreto.
 *
 * Existe para o inventário de envelopes (`/api/admin/operational-crypto`)
 * poder dizer QUAL chave cada registro cita sem nunca tocar no segredo que o
 * decifra. Devolve resultado discriminado em vez de lançar porque uma rota de
 * status precisa REPORTAR a má configuração; engolir o erro aqui esconderia
 * exatamente o estado que ela existe para denunciar.
 */
export type OperationalKeyringStatus =
  | { ok: true; currentId: string; previousId: string | null }
  | {
      ok: false;
      code:
        | "OPERATIONAL_CRYPTO_NOT_CONFIGURED"
        | "OPERATIONAL_KEY_ID_INVALID"
        | "OPERATIONAL_KEY_ID_COLLISION";
    };

export function operationalKeyringStatus(
  env: OperationsEnv,
): OperationalKeyringStatus {
  let current: OperationalKeyDescriptor;
  try {
    current = currentOperationalKey(env);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      ok: false,
      code:
        message === "OPERATIONAL_KEY_ID_INVALID"
          ? "OPERATIONAL_KEY_ID_INVALID"
          : "OPERATIONAL_CRYPTO_NOT_CONFIGURED",
    };
  }

  try {
    const previous = previousOperationalKey(env);
    return { ok: true, currentId: current.id, previousId: previous?.id ?? null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      ok: false,
      code:
        message === "OPERATIONAL_KEY_ID_COLLISION"
          ? "OPERATIONAL_KEY_ID_COLLISION"
          : "OPERATIONAL_KEY_ID_INVALID",
    };
  }
}

async function operationalKey(
  env: OperationsEnv,
  descriptor?: OperationalKeyDescriptor,
): Promise<CryptoKey> {
  const chosen = descriptor ?? currentOperationalKey(env);
  const material = new TextEncoder().encode(`neuroped-operational-v1:${chosen.secret}`);
  const digest = await crypto.subtle.digest("SHA-256", material);
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

/**
 * AAD do envelope v2. `field` é o nome da coluna: é o que impede que o
 * ciphertext do e-mail seja lido como se fosse o nome.
 */
function operationalAad(keyId: string, field: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(`neuroped-operational-v2|${keyId}|${field}`);
}

/** Erro de decifragem que NÃO pode ser confundido com "campo vazio". */
export class OperationalDecryptError extends Error {
  constructor(readonly field: string) {
    super("OPERATIONAL_DECRYPT_FAILED");
    this.name = "OperationalDecryptError";
  }
}

export async function encryptText(
  env: OperationsEnv,
  value: string | null,
  field: string,
): Promise<string | null> {
  if (!value) return null;
  const descriptor = currentOperationalKey(env);
  const key = await operationalKey(env, descriptor);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: operationalAad(descriptor.id, field) },
    key,
    new TextEncoder().encode(value),
  );
  return `v2.${descriptor.id}.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(ciphertext))}`;
}

async function tentarDecifrar(
  env: OperationsEnv,
  descriptor: OperationalKeyDescriptor,
  iv: string,
  cipher: string,
  aad: Uint8Array<ArrayBuffer> | undefined,
): Promise<string | null> {
  try {
    const key = await operationalKey(env, descriptor);
    const plain = await crypto.subtle.decrypt(
      aad
        ? { name: "AES-GCM", iv: base64ToBytes(iv), additionalData: aad }
        : { name: "AES-GCM", iv: base64ToBytes(iv) },
      key,
      base64ToBytes(cipher),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

/**
 * Decifra um campo. Devolve `null` APENAS quando não havia valor guardado.
 * Quando havia valor e ele não pôde ser lido, LANÇA `OperationalDecryptError`:
 * "não consigo ler o nome do responsável" e "não há nome do responsável" são
 * fatos diferentes, e tratá-los como o mesmo foi o que permitiria uma rotação
 * de chave apagar a agenda em silêncio.
 */
export async function decryptText(
  env: OperationsEnv,
  value: string | null,
  field: string,
): Promise<string | null> {
  if (!value) return null;
  const partes = value.split(".");
  const current = currentOperationalKey(env);
  const previous = previousOperationalKey(env);

  if (partes[0] === "v2") {
    const [, keyId, iv, cipher] = partes;
    if (!keyId || !iv || !cipher) throw new OperationalDecryptError(field);
    const descriptor =
      current.id === keyId ? current : previous?.id === keyId ? previous : null;
    // Chave citada pelo envelope que não está mais no keyring: é falta de
    // configuração, não campo vazio. Aposentar a chave anterior antes de
    // reescrever os registros é justamente o erro que este caminho denuncia.
    if (!descriptor) throw new OperationalDecryptError(field);
    const plain = await tentarDecifrar(env, descriptor, iv, cipher, operationalAad(keyId, field));
    if (plain === null) throw new OperationalDecryptError(field);
    return plain;
  }

  if (partes[0] === "v1") {
    // v1 não registra a chave: só resta tentar o keyring inteiro. Sem AAD,
    // porque v1 foi escrito sem AAD.
    const [, iv, cipher] = partes;
    if (!iv || !cipher) throw new OperationalDecryptError(field);
    for (const descriptor of [current, previous].filter(Boolean) as OperationalKeyDescriptor[]) {
      const plain = await tentarDecifrar(env, descriptor, iv, cipher, undefined);
      if (plain !== null) return plain;
    }
    throw new OperationalDecryptError(field);
  }

  throw new OperationalDecryptError(field);
}

export async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomAccessToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function serviceToApi(row: ServiceRow): BookingService {
  return {
    id: row.id,
    providerUserId: row.provider_user_id,
    name: row.name,
    durationMinutes: row.duration_minutes,
    priceCents: row.price_cents,
    modality: row.modality,
    active: Boolean(row.active),
    publicVisible: Boolean(row.public_visible),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function profileToApi(row: ProviderRow) {
  return {
    userId: row.user_id,
    slug: row.slug,
    displayName: row.display_name,
    specialty: row.specialty,
    locationLabel: row.location_label,
    timezone: row.timezone,
    bookingEnabled: Boolean(row.booking_enabled),
    updatedAt: row.updated_at,
  };
}

export async function appointmentToApi(env: OperationsEnv, row: AppointmentRow) {
  return {
    id: row.id,
    providerUserId: row.provider_user_id,
    serviceId: row.service_id,
    patientId: row.patient_id,
    startsAtLocal: row.starts_at_local,
    endsAtLocal: row.ends_at_local,
    timezone: row.timezone,
    status: row.status,
    source: row.source,
    guardianName: await decryptText(env, row.guardian_name_encrypted, "guardian_name"),
    guardianEmail: await decryptText(env, row.guardian_email_encrypted, "guardian_email"),
    guardianPhone: await decryptText(env, row.guardian_phone_encrypted, "guardian_phone"),
    patientName: await decryptText(env, row.patient_name_encrypted, "patient_name"),
    amountCents: row.amount_cents,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    checkedInAt: row.checked_in_at,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
    cancelReason: row.cancel_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    serviceName: row.service_name,
    serviceModality: row.service_modality,
  };
}

export function slotLockStatements(
  db: D1Database,
  providerUserId: string,
  appointmentId: string,
  startsAtLocal: string,
  endsAtLocal: string,
): D1PreparedStatement[] {
  return appointmentSlotKeys(startsAtLocal, endsAtLocal).map((slotKey) =>
    db.prepare(
      `INSERT INTO appointment_slot_locks (provider_user_id, slot_key, appointment_id)
       VALUES (?, ?, ?)`,
    ).bind(providerUserId, slotKey, appointmentId),
  );
}

export function releaseSlotLocksStatement(
  db: D1Database,
  appointmentId: string,
): D1PreparedStatement {
  return db.prepare(`DELETE FROM appointment_slot_locks WHERE appointment_id = ?`).bind(appointmentId);
}

/**
 * Use somente imediatamente após um UPDATE/DELETE condicional no mesmo D1.batch.
 * `changes()` é 1 apenas quando a mutação anterior venceu o controle otimista;
 * assim uma requisição obsoleta não libera os locks de uma transição concorrente.
 */
export function releaseSlotLocksAfterSuccessfulMutationStatement(
  db: D1Database,
  appointmentId: string,
): D1PreparedStatement {
  return db
    .prepare(`DELETE FROM appointment_slot_locks WHERE appointment_id = ? AND changes() = 1`)
    .bind(appointmentId);
}

export function slotLockStatementsForAppointmentState(
  db: D1Database,
  providerUserId: string,
  appointmentId: string,
  startsAtLocal: string,
  endsAtLocal: string,
  status: AppointmentStatus,
): D1PreparedStatement[] {
  return appointmentSlotKeys(startsAtLocal, endsAtLocal).map((slotKey) =>
    db.prepare(
      `INSERT INTO appointment_slot_locks (provider_user_id, slot_key, appointment_id)
       SELECT ?, ?, ?
        WHERE EXISTS (
          SELECT 1 FROM appointments
           WHERE id = ? AND provider_user_id = ? AND status = ?
             AND starts_at_local = ? AND ends_at_local = ?
        )`,
    ).bind(
      providerUserId,
      slotKey,
      appointmentId,
      appointmentId,
      providerUserId,
      status,
      startsAtLocal,
      endsAtLocal,
    ),
  );
}

export function parseStatus(value: unknown): AppointmentStatus | null {
  return typeof value === "string" && appointmentStatuses.includes(value as AppointmentStatus)
    ? (value as AppointmentStatus)
    : null;
}

export function parsePaymentStatus(value: unknown) {
  return typeof value === "string" && paymentStatuses.includes(value as (typeof paymentStatuses)[number])
    ? (value as (typeof paymentStatuses)[number])
    : null;
}

export function parseModality(value: unknown): "in_person" | "remote" | null {
  return typeof value === "string" && bookingModalities.includes(value as "in_person" | "remote")
    ? (value as "in_person" | "remote")
    : null;
}

function weekdayForLocalDate(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

function localDateTime(date: string, minuteOfDay: number): string {
  return `${date}T${minutesToClock(minuteOfDay)}`;
}

export async function listAvailableSlots(
  db: D1Database,
  providerUserId: string,
  service: ServiceRow,
  date: string,
  clinicId: string,
): Promise<PublicSlot[]> {
  if (!isValidLocalDate(date)) return [];
  const weekday = weekdayForLocalDate(date);
  // Regras de disponibilidade e bloqueios são configuração DA CLÍNICA (um
  // profissional pode atender em horários diferentes em cada clínica): só as
  // da clínica pedida entram no cálculo, senão os horários de uma clínica
  // vazariam para o agendamento público de outra (OPS-01/OPS-02).
  const rules = await db
    .prepare(
      `SELECT start_minute, end_minute, slot_minutes
         FROM booking_availability_rules
        WHERE provider_user_id = ? AND clinic_id = ? AND weekday = ? AND active = 1
        ORDER BY start_minute`,
    )
    .bind(providerUserId, clinicId, weekday)
    .all<{ start_minute: number; end_minute: number; slot_minutes: number }>();

  const dayStart = `${date}T00:00`;
  const dayEnd = `${date}T23:59`;
  const blocks = await db
    .prepare(
      `SELECT starts_at_local, ends_at_local
         FROM booking_blocks
        WHERE provider_user_id = ? AND clinic_id = ?
          AND starts_at_local < ? AND ends_at_local > ?`,
    )
    .bind(providerUserId, clinicId, dayEnd, dayStart)
    .all<{ starts_at_local: string; ends_at_local: string }>();

  // A ocupação, ao contrário das regras acima, é física e do PROFISSIONAL,
  // não da clínica: a mesma pessoa não pode estar em duas consultas ao mesmo
  // tempo, mesmo em clínicas diferentes — por isso aqui não se filtra por
  // clinic_id. Isto nunca expõe PHI: só participa de um cálculo booleano de
  // sobreposição de horário, os dados da consulta em si não são lidos.
  const appointments = await db
    .prepare(
      `SELECT starts_at_local, ends_at_local
         FROM appointments
        WHERE provider_user_id = ?
          AND status IN ('requested','confirmed','checked_in','in_care')
          AND starts_at_local < ? AND ends_at_local > ?`,
    )
    .bind(providerUserId, dayEnd, dayStart)
    .all<{ starts_at_local: string; ends_at_local: string }>();

  const slots: PublicSlot[] = [];
  for (const rule of rules.results ?? []) {
    // Nunca ofereça inícios mais frequentes do que a própria duração
    // do atendimento. Assim uma consulta de 60 min gera uma vaga por hora,
    // mesmo se uma regra legada tiver sido cadastrada com passo de 30 min.
    const step = Math.max(5, rule.slot_minutes, service.duration_minutes);
    for (
      let minute = rule.start_minute;
      minute + service.duration_minutes <= rule.end_minute;
      minute += step
    ) {
      const startsAtLocal = localDateTime(date, minute);
      const endsAtLocal = addMinutesLocal(startsAtLocal, service.duration_minutes);
      const blocked = (blocks.results ?? []).some((block) =>
        overlapsLocal(startsAtLocal, endsAtLocal, block.starts_at_local, block.ends_at_local),
      );
      if (blocked) continue;
      const occupied = (appointments.results ?? []).some((appointment) =>
        overlapsLocal(startsAtLocal, endsAtLocal, appointment.starts_at_local, appointment.ends_at_local),
      );
      if (!occupied) slots.push({ startsAtLocal, endsAtLocal });
    }
  }
  return slots;
}

export async function getProviderBySlug(db: D1Database, slug: string): Promise<ProviderRow | null> {
  return (
    (await db
      .prepare(`SELECT * FROM booking_provider_profiles WHERE slug = ? LIMIT 1`)
      .bind(slug)
      .first<ProviderRow>()) ?? null
  );
}

/**
 * A clínica de um profissional para fins de agenda, quando não há uma já
 * resolvida por sessão (fluxo público, sem X-Tenant-Id): a ÚNICA membership
 * ativa dele. Mesmo critério do backfill em
 * db/migrations/0029_operations_clinic_scope.sql e de
 * functions/api/billing/_guard.ts resolveBillingClinicId sem header — nunca
 * escolhe entre duas clínicas às cegas. `null` com 0 ou 2+ memberships faz o
 * chamador falhar fechado (agendamento indisponível), nunca misturar clínicas.
 */
export async function resolveProviderSoleClinicId(
  db: D1Database,
  providerUserId: string,
): Promise<string | null> {
  const rows = await db
    .prepare(
      `SELECT cm.clinic_id
         FROM clinic_memberships cm
         JOIN clinics c ON c.id = cm.clinic_id
        WHERE cm.user_id = ? AND cm.active = 1 AND c.status = 'active'
        ORDER BY cm.created_at ASC
        LIMIT 2`,
    )
    .bind(providerUserId)
    .all<{ clinic_id: string }>();
  const memberships = rows.results ?? [];
  return memberships.length === 1 ? memberships[0].clinic_id : null;
}

/**
 * Variante de resolveProviderSoleClinicId para quando o link público já
 * declara a clínica (S13, `?clinic=<slug>`): a clínica não precisa mais ser
 * inferida pela contagem de memberships, só confirmada. Clínica inexistente/
 * inativa ou profissional sem membership ativa NESSA clínica falha fechado
 * (null) — nunca cai de volta para inferir a única clínica do profissional,
 * porque isso reabriria a ambiguidade que o slug explícito veio resolver.
 */
export async function resolveProviderClinicBySlug(
  db: D1Database,
  providerUserId: string,
  clinicSlug: string,
): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT cm.clinic_id
         FROM clinic_memberships cm
         JOIN clinics c ON c.id = cm.clinic_id
        WHERE cm.user_id = ? AND cm.active = 1 AND c.status = 'active' AND c.slug = ?
        LIMIT 1`,
    )
    .bind(providerUserId, clinicSlug)
    .first<{ clinic_id: string }>();
  return row?.clinic_id ?? null;
}

export async function getService(
  db: D1Database,
  providerUserId: string,
  serviceId: string,
  publicOnly: boolean,
  clinicId: string,
): Promise<ServiceRow | null> {
  const row = await db
    .prepare(
      `SELECT * FROM booking_services
        WHERE id = ? AND provider_user_id = ? AND clinic_id = ? ${publicOnly ? "AND active = 1 AND public_visible = 1" : ""}
        LIMIT 1`,
    )
    .bind(serviceId, providerUserId, clinicId)
    .first<ServiceRow>();
  return row ?? null;
}

export async function findAppointmentByToken(
  db: D1Database,
  token: string,
): Promise<AppointmentRow | null> {
  if (token.length < 20 || token.length > 200) return null;
  const hash = await sha256(token);
  const row = await db
    .prepare(
      `SELECT a.*, s.name AS service_name, s.modality AS service_modality
         FROM appointments a
         JOIN booking_services s ON s.id = a.service_id
        WHERE a.booking_token_hash = ?
        LIMIT 1`,
    )
    .bind(hash)
    .first<AppointmentRow>();
  return row ?? null;
}

export interface NotificationOptions {
  appointmentId?: string | null;
  providerUserId: string;
  clinicId: string | null;
  template: string;
  recipient?: string | null;
  message: string;
  /**
   * E-mail do responsável, em claro, só para a tentativa de entrega. Não é
   * persistido além do que `recipient` já persiste (cifrado).
   */
  email?: string | null;
  context?: NotificationContext;
  /**
   * Estado que a consulta precisa ter DEPOIS da mutação para o aviso nascer.
   * Usado quando o INSERT entra no mesmo batch de um UPDATE condicional
   * (remarcação/status): se outra aba venceu a corrida, o UPDATE não muda
   * nada e o aviso também não é gravado — sem duplicidade. `updatedAt` é o
   * carimbo que o próprio UPDATE grava, o que amarra o aviso a esta ação.
   */
  guard?: { status: string; startsAtLocal: string; updatedAt: string };
  /**
   * Chave de deduplicação gravada em `provider_message_id` (sem dado pessoal:
   * só ids/horários já presentes na agenda). Com ela, o INSERT só grava se
   * não existir aviso ativo (`pending_provider`/`manual_sent`/`delivered`)
   * com a mesma chave no mesmo tenant — duplo clique ou duas recepções não
   * duplicam; aviso `failed` não bloqueia gerar de novo.
   */
  dedupeKey?: string;
}

/**
 * Prepara o aviso sem gravá-lo: devolve o INSERT para entrar no MESMO batch
 * da ação da agenda (criar/remarcar/mudar status) e o disparo de e-mail para
 * depois do batch. Assim a ação e o evento persistido nascem juntos ou não
 * nascem — nunca uma consulta "confirmada" cujo aviso sumiu em silêncio.
 * O INSERT vai por último no batch: a liberação de locks depende de
 * `changes()` do UPDATE anterior.
 */
export async function prepareNotification(
  db: D1Database,
  env: OperationsEnv,
  options: NotificationOptions,
): Promise<{ id: string; statement: D1PreparedStatement; dispatch: () => Promise<void> }> {
  const now = new Date().toISOString();
  const id = `ntf-${crypto.randomUUID()}`;
  const values = [
    id,
    options.appointmentId ?? null,
    options.providerUserId,
    options.clinicId,
    options.template,
    await encryptText(env, options.recipient ?? null, "recipient"),
    await encryptText(env, options.message, "payload"),
    options.dedupeKey ?? null,
    now,
    now,
  ];
  const dedupeGuard = options.dedupeKey
    ? `AND NOT EXISTS (
              SELECT 1 FROM notification_outbox
               WHERE provider_user_id = ? AND clinic_id IS ?
                 AND provider_message_id = ?
                 AND status IN ('pending_provider', 'manual_sent', 'delivered')
            )`
    : "";
  const dedupeBinds = options.dedupeKey
    ? [options.providerUserId, options.clinicId, options.dedupeKey]
    : [];
  const statement = options.guard
    ? db
        .prepare(
          `INSERT INTO notification_outbox
            (id, appointment_id, provider_user_id, clinic_id, channel, template,
             recipient_encrypted, payload_encrypted, status, provider_message_id, created_at, updated_at)
           SELECT ?, ?, ?, ?, 'manual', ?, ?, ?, 'pending_provider', ?, ?, ?
            WHERE EXISTS (
              SELECT 1 FROM appointments
               WHERE id = ? AND provider_user_id = ? AND clinic_id IS ?
                 AND status = ? AND starts_at_local = ? AND updated_at = ?
            ) ${dedupeGuard}`,
        )
        .bind(
          ...values,
          options.appointmentId ?? null,
          options.providerUserId,
          options.clinicId,
          options.guard.status,
          options.guard.startsAtLocal,
          options.guard.updatedAt,
          ...dedupeBinds,
        )
    : options.dedupeKey
      ? db
          .prepare(
            `INSERT INTO notification_outbox
              (id, appointment_id, provider_user_id, clinic_id, channel, template,
               recipient_encrypted, payload_encrypted, status, provider_message_id, created_at, updated_at)
             SELECT ?, ?, ?, ?, 'manual', ?, ?, ?, 'pending_provider', ?, ?, ?
              WHERE 1 = 1 ${dedupeGuard}`,
          )
          .bind(...values, ...dedupeBinds)
      : db
          .prepare(
            `INSERT INTO notification_outbox
              (id, appointment_id, provider_user_id, clinic_id, channel, template,
               recipient_encrypted, payload_encrypted, status, provider_message_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'manual', ?, ?, ?, 'pending_provider', ?, ?, ?)`,
          )
          .bind(...values);
  return {
    id,
    statement,
    // Sem transporte configurado, `dispatchNotificationEmail` devolve
    // `not_configured` sem tocar na linha: comportamento manual intacto.
    dispatch: async () => {
      if (!options.email) return;
      await dispatchNotificationEmail(db, env, {
        id,
        providerUserId: options.providerUserId,
        clinicId: options.clinicId,
        email: options.email,
        message: options.message,
        context: options.context ?? (await loadNotificationContext(db, options.providerUserId, options.clinicId)),
      });
    },
  };
}

export async function enqueueNotification(
  db: D1Database,
  env: OperationsEnv,
  options: NotificationOptions,
): Promise<boolean> {
  const prepared = await prepareNotification(db, env, options);
  try {
    await prepared.statement.run();
  } catch (error) {
    console.error("[operations.notification-outbox]", error);
    return false;
  }
  await prepared.dispatch();
  return true;
}

export function assertLocalDateTime(value: unknown): string | null {
  const text = cleanText(value, 16);
  return isValidLocalDateTime(text) ? text : null;
}

/** Corpo JSON de request como objeto plano, ou null (fail-closed). */
export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Instante atual "YYYY-MM-DDTHH:MM" no fuso do provider (fallback UTC). */
export function nowInProviderTimezone(timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
  } catch {
    return new Date().toISOString().slice(0, 16);
  }
}
