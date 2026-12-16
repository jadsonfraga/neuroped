/**
 * _receptionAgenda.ts — somas da "Agenda da recepção" (chave por clínica
 * `reception_agenda`, desligada por padrão) no lugar do BoaConsulta.
 *
 * Tudo aqui opera no par (profissional, clínica) já resolvido pelo contexto da
 * agenda (`resolveOperationsContext`) e repete a clínica no predicado SQL. A
 * chave é conferida no servidor em cada chamada: desligada = 403, nada lido.
 *
 * - cadastro da marcação: data de nascimento, particular/convênio e cidade,
 *   cifrados (migração 0051, espelhada no bootstrap abaixo);
 * - histórico da consulta: quem mudou o quê e quando, da trilha operacional;
 * - retornos sem próxima consulta: crianças atendidas sem consulta futura.
 */
import { isClinicFeatureEnabled } from "../tenant/_features";
import {
  contactEmailValid,
  contactPhoneValid,
  decryptText,
  encryptText,
  randomAccessToken,
  sha256,
  slotLockStatements,
  type OperationsEnv,
  type ServiceRow,
} from "./_core";
import { logOperationsAudit, type OperationsPrincipal } from "./_access";
import {
  addMinutesLocal,
  appointmentStatuses,
  isValidLocalDate,
  isValidLocalDateTime,
  type AppointmentStatus,
} from "../../../shared/operations";
import { IMPORT_BATCH_SIZE, normalizeHeader } from "../../../shared/receptionImport";
import {
  normalizePersonKey,
  type AppointmentHistoryEntry,
  type AppointmentRegistration,
  type ReturnDueItem,
} from "../../../shared/receptionAgenda";

export const RECEPTION_AGENDA_DISABLED = {
  error: "Agenda da recepção desligada nesta clínica.",
  code: "RECEPTION_AGENDA_DISABLED",
} as const;

export function receptionAgendaEnabled(db: D1Database, clinicId: string): Promise<boolean> {
  return isClinicFeatureEnabled(db, clinicId, "reception_agenda");
}

/** Mesmo SQL da 0051: as rotas funcionam antes de a migração rodar. */
const REGISTRATION_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS appointment_registrations (
  appointment_id TEXT PRIMARY KEY REFERENCES appointments(id) ON DELETE CASCADE,
  clinic_id TEXT NOT NULL,
  provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  birth_date_encrypted TEXT,
  payer_kind TEXT CHECK (payer_kind IS NULL OR payer_kind IN ('particular','convenio')),
  payer_name_encrypted TEXT,
  city_encrypted TEXT,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
)`,
  `CREATE INDEX IF NOT EXISTS idx_appointment_registrations_scope
  ON appointment_registrations(provider_user_id, clinic_id)`,
];

export async function ensureRegistrationSchema(db: D1Database): Promise<void> {
  await db.batch(REGISTRATION_SCHEMA.map((sql) => db.prepare(sql)));
}

export type RegistrationInput =
  | { ok: true; birthDate: string | null; payerKind: "particular" | "convenio" | null; payerName: string | null; city: string | null }
  | { ok: false; error: string };

function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? undefined : text;
}

/**
 * Valida o cadastro. Data de nascimento: AAAA-MM-DD real, não futura (no fuso
 * da clínica) e não anterior a 1900. Convênio exige o nome; particular não
 * guarda nome de convênio. Texto longo demais é recusado, nunca cortado.
 */
export function parseRegistrationInput(body: Record<string, unknown>, todayLocal: string): RegistrationInput {
  const birthDate = optionalText(body.birthDate, 10);
  if (birthDate === undefined) return { ok: false, error: "Data de nascimento inválida." };
  if (birthDate !== null) {
    if (!isValidLocalDate(birthDate)) return { ok: false, error: "Data de nascimento inválida. Use AAAA-MM-DD." };
    if (birthDate > todayLocal) return { ok: false, error: "A data de nascimento não pode estar no futuro." };
    if (birthDate < "1900-01-01") return { ok: false, error: "Data de nascimento inválida." };
  }
  const kindRaw = body.payerKind;
  const payerKind = kindRaw === null || kindRaw === undefined || kindRaw === ""
    ? null
    : kindRaw === "particular" || kindRaw === "convenio" ? kindRaw : undefined;
  if (payerKind === undefined) return { ok: false, error: "Informe particular ou convênio." };
  const payerName = optionalText(body.payerName, 80);
  if (payerName === undefined) return { ok: false, error: "Nome do convênio inválido (até 80 caracteres)." };
  if (payerKind === "convenio" && !payerName) return { ok: false, error: "Informe o nome do convênio." };
  const city = optionalText(body.city, 80);
  if (city === undefined) return { ok: false, error: "Cidade inválida (até 80 caracteres)." };
  return { ok: true, birthDate, payerKind, payerName: payerKind === "convenio" ? payerName : null, city };
}

/** Grava (ou substitui) o cadastro da consulta do par (profissional, clínica). */
export async function saveRegistration(
  db: D1Database,
  env: OperationsEnv,
  scope: { providerUserId: string; clinicId: string; actorUserId: string },
  appointmentId: string,
  input: Extract<RegistrationInput, { ok: true }>,
): Promise<"saved" | "not_found"> {
  await ensureRegistrationSchema(db);
  const owned = await db
    .prepare(`SELECT id FROM appointments WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`)
    .bind(appointmentId, scope.providerUserId, scope.clinicId)
    .first<{ id: string }>();
  if (!owned) return "not_found";
  const result = await db
    .prepare(
      `INSERT INTO appointment_registrations
         (appointment_id, clinic_id, provider_user_id, birth_date_encrypted, payer_kind,
          payer_name_encrypted, city_encrypted, updated_by_user_id, updated_at)
       SELECT a.id, a.clinic_id, a.provider_user_id, ?, ?, ?, ?, ?, ?
         FROM appointments a
        WHERE a.id = ? AND a.provider_user_id = ? AND a.clinic_id = ?
       ON CONFLICT(appointment_id) DO UPDATE SET
         birth_date_encrypted = excluded.birth_date_encrypted,
         payer_kind = excluded.payer_kind,
         payer_name_encrypted = excluded.payer_name_encrypted,
         city_encrypted = excluded.city_encrypted,
         updated_by_user_id = excluded.updated_by_user_id,
         updated_at = excluded.updated_at
       WHERE appointment_registrations.clinic_id = excluded.clinic_id
         AND appointment_registrations.provider_user_id = excluded.provider_user_id`,
    )
    .bind(
      await encryptText(env, input.birthDate, "patient_birth_date"),
      input.payerKind,
      await encryptText(env, input.payerName, "payer_name"),
      await encryptText(env, input.city, "city"),
      scope.actorUserId,
      new Date().toISOString(),
      appointmentId,
      scope.providerUserId,
      scope.clinicId,
    )
    .run();
  if ((result.meta?.changes ?? 0) !== 1) throw new Error("REGISTRATION_WRITE_NOT_APPLIED");
  return "saved";
}

interface RegistrationRow {
  appointment_id: string;
  birth_date_encrypted: string | null;
  payer_kind: "particular" | "convenio" | null;
  payer_name_encrypted: string | null;
  city_encrypted: string | null;
  updated_at: string;
}

/** Cadastros das consultas pedidas, só do par (profissional, clínica). */
export async function readRegistrations(
  db: D1Database,
  env: OperationsEnv,
  providerUserId: string,
  clinicId: string,
  appointmentIds: ReadonlyArray<string>,
): Promise<Record<string, AppointmentRegistration>> {
  if (appointmentIds.length === 0) return {};
  await ensureRegistrationSchema(db);
  const out: Record<string, AppointmentRegistration> = {};
  // D1 limita parâmetros por consulta: lotes de 80 ids.
  for (let index = 0; index < appointmentIds.length; index += 80) {
    const chunk = appointmentIds.slice(index, index + 80);
    const { results } = await db
      .prepare(
        `SELECT appointment_id, birth_date_encrypted, payer_kind, payer_name_encrypted, city_encrypted, updated_at
           FROM appointment_registrations
          WHERE provider_user_id = ? AND clinic_id = ?
            AND appointment_id IN (${chunk.map(() => "?").join(",")})`,
      )
      .bind(providerUserId, clinicId, ...chunk)
      .all<RegistrationRow>();
    for (const row of results ?? []) {
      out[row.appointment_id] = {
        appointmentId: row.appointment_id,
        birthDate: await decryptText(env, row.birth_date_encrypted, "patient_birth_date"),
        payerKind: row.payer_kind,
        payerName: await decryptText(env, row.payer_name_encrypted, "payer_name"),
        city: await decryptText(env, row.city_encrypted, "city"),
        updatedAt: row.updated_at,
      };
    }
  }
  return out;
}

/**
 * Quem mudou a consulta e quando, a partir da trilha operacional do mesmo par.
 * Consulta de outra clínica/profissional = 404 (sem revelar existência).
 */
export async function readAppointmentHistory(
  db: D1Database,
  providerUserId: string,
  clinicId: string,
  appointmentId: string,
): Promise<AppointmentHistoryEntry[] | null> {
  const owned = await db
    .prepare(`SELECT created_at FROM appointments WHERE id = ? AND provider_user_id = ? AND clinic_id = ? LIMIT 1`)
    .bind(appointmentId, providerUserId, clinicId)
    .first<{ created_at: string }>();
  if (!owned) return null;
  const { results } = await db
    .prepare(
      `SELECT a.action, a.metadata_json, a.created_at, u.name AS actor_name
         FROM operations_audit_log a
         LEFT JOIN users u ON u.id = a.actor_user_id
        WHERE a.provider_user_id = ? AND a.clinic_id = ?
          AND a.target_type = 'appointment' AND a.target_id = ?
        ORDER BY a.created_at ASC
        LIMIT 200`,
    )
    .bind(providerUserId, clinicId, appointmentId)
    .all<{ action: string; metadata_json: string | null; created_at: string; actor_name: string | null }>();
  return (results ?? []).map((row) => {
    const metadata = parseMetadata(row.metadata_json);
    return {
      actorName: row.actor_name ?? "Usuário",
      action: row.action,
      status: typeof metadata.status === "string" ? metadata.status : null,
      previousStatus: typeof metadata.previousStatus === "string" ? metadata.previousStatus : null,
      createdAt: row.created_at,
    };
  });
}

const RETURNS_SCAN_LIMIT = 3000;

/**
 * Crianças atendidas (consulta concluída) nos últimos 400 dias que não têm
 * nenhuma consulta futura ativa nesta agenda. A mesma criança é reconhecida
 * pelo vínculo de prontuário ou, sem vínculo, pelo nome + telefone do
 * responsável. Não presume intervalo de retorno: a tela filtra por tempo
 * desde a última consulta, e quem decide se é hora de retorno é a clínica.
 */
export async function readReturnsDue(
  db: D1Database,
  env: OperationsEnv,
  providerUserId: string,
  clinicId: string,
  nowLocal: string,
): Promise<{ items: ReturnDueItem[]; truncated: boolean }> {
  const since = `${shiftDays(nowLocal.slice(0, 10), -400)}T00:00`;
  const { results } = await db
    .prepare(
      `SELECT a.id, a.patient_id, a.status, a.starts_at_local, a.patient_name_encrypted,
              a.guardian_name_encrypted, a.guardian_phone_encrypted, s.name AS service_name
         FROM appointments a
         LEFT JOIN booking_services s ON s.id = a.service_id
        WHERE a.provider_user_id = ? AND a.clinic_id = ?
          AND (
            (a.status = 'completed' AND a.starts_at_local >= ? AND a.starts_at_local <= ?)
            OR (a.status IN ('requested','confirmed','checked_in','in_care') AND a.starts_at_local > ?)
          )
        ORDER BY a.starts_at_local DESC
        LIMIT ${RETURNS_SCAN_LIMIT + 1}`,
    )
    .bind(providerUserId, clinicId, since, nowLocal, nowLocal)
    .all<{
      id: string; patient_id: string | null; status: string; starts_at_local: string;
      patient_name_encrypted: string | null; guardian_name_encrypted: string | null;
      guardian_phone_encrypted: string | null; service_name: string | null;
    }>();
  const rows = (results ?? []).slice(0, RETURNS_SCAN_LIMIT);
  // Uma consulta futura reconhece a criança pelo vínculo OU pelo nome +
  // telefone: marcar sem vínculo não pode deixar a criança "sem retorno".
  const scheduled = new Set<string>();
  const last = new Map<string, ReturnDueItem & { nameKey: string }>();
  for (const row of rows) {
    const patientName = await decryptText(env, row.patient_name_encrypted, "patient_name");
    const guardianPhone = await decryptText(env, row.guardian_phone_encrypted, "guardian_phone");
    const nameKey = normalizePersonKey(patientName, guardianPhone);
    const patientKey = row.patient_id ? `p:${row.patient_id}` : "";
    if (row.status !== "completed") {
      if (patientKey) scheduled.add(patientKey);
      if (nameKey) scheduled.add(`n:${nameKey}`);
      continue;
    }
    const key = patientKey || (nameKey ? `n:${nameKey}` : "");
    if (!key) continue; // sem vínculo, nome e telefone: não dá para reconhecer a criança
    const existing = last.get(key);
    if (existing) {
      existing.visits += 1;
      continue;
    }
    // Linhas em ordem decrescente: a primeira concluída é a mais recente.
    last.set(key, {
      key,
      nameKey,
      patientId: row.patient_id,
      patientName,
      guardianName: await decryptText(env, row.guardian_name_encrypted, "guardian_name"),
      guardianPhone,
      lastVisitAt: row.starts_at_local,
      lastServiceName: row.service_name,
      visits: 1,
    });
  }
  const items: ReturnDueItem[] = [...last.values()]
    .filter((item) => !scheduled.has(item.key) && !(item.nameKey && scheduled.has(`n:${item.nameKey}`)))
    .sort((a, b) => a.lastVisitAt.localeCompare(b.lastVisitAt))
    .map(({ nameKey: _nameKey, ...item }) => item);
  return { items, truncated: (results ?? []).length > RETURNS_SCAN_LIMIT };
}

function shiftDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function parseMetadata(value: string | null): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

// ── Importação de agendamentos do BoaConsulta ──────────────────────────────

export interface ImportReport {
  imported: number;
  duplicates: number;
  rejected: Array<{ ref: number; reason: string }>;
}

const ACTIVE: ReadonlySet<string> = new Set(["requested", "confirmed", "checked_in", "in_care"]);
const PAST_ONLY: ReadonlySet<string> = new Set(["completed", "no_show"]);

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/**
 * Importa até IMPORT_BATCH_SIZE linhas já mapeadas no navegador. Cada linha é
 * validada de novo aqui e gravada no próprio batch (uma linha ruim não
 * derruba as outras). Regras:
 * - consulta futura sem situação entra como "solicitada" (a recepção confirma);
 * - consulta passada precisa de situação final (atendida, faltou, cancelada):
 *   sem ela a linha é recusada, nunca presumida;
 * - mesma data/hora + mesma criança já existente nesta agenda = duplicada;
 * - horário ativo já ocupado = recusada;
 * - nenhuma mensagem é gerada para a família (não há aviso de importação).
 */
export async function importAppointments(
  db: D1Database,
  env: OperationsEnv,
  principal: OperationsPrincipal,
  scope: { providerUserId: string; clinicId: string; timezone: string; nowLocal: string },
  body: Record<string, unknown>,
): Promise<ImportReport | { error: string }> {
  const rows = Array.isArray(body.rows) ? body.rows : null;
  if (!rows || rows.length === 0) return { error: "Nenhuma linha para importar." };
  if (rows.length > IMPORT_BATCH_SIZE) return { error: `Envie no máximo ${IMPORT_BATCH_SIZE} linhas por vez.` };
  const { results: serviceRows } = await db
    .prepare(`SELECT * FROM booking_services WHERE provider_user_id = ? AND clinic_id = ?`)
    .bind(scope.providerUserId, scope.clinicId)
    .all<ServiceRow>();
  const services = serviceRows ?? [];
  const defaultService = services.find((item) => item.id === text(body.defaultServiceId, 80)) ?? null;
  const byName = new Map(services.map((item) => [normalizeHeader(item.name), item] as const));
  await ensureRegistrationSchema(db);

  const report: ImportReport = { imported: 0, duplicates: 0, rejected: [] };
  const seen = new Set<string>();
  for (const raw of rows) {
    const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const ref = Number.isInteger(row.ref) ? Number(row.ref) : 0;
    const reject = (reason: string) => report.rejected.push({ ref, reason });
    const starts = text(row.startsAtLocal, 16);
    if (!isValidLocalDateTime(starts)) { reject("data/hora inválida"); continue; }
    const patientName = text(row.patientName, 120);
    if (!patientName) { reject("nome da criança ausente"); continue; }
    const guardianName = text(row.guardianName, 120);
    const guardianPhone = text(row.guardianPhone, 40);
    const guardianEmail = text(row.guardianEmail, 180).toLocaleLowerCase("pt-BR");
    if (guardianPhone && !contactPhoneValid(guardianPhone)) { reject("telefone inválido"); continue; }
    if (guardianEmail && !contactEmailValid(guardianEmail)) { reject("e-mail inválido"); continue; }
    const rawStatus = row.status === null || row.status === undefined || row.status === "" ? null : String(row.status);
    if (rawStatus !== null && !(appointmentStatuses as readonly string[]).includes(rawStatus)) { reject("situação inválida"); continue; }
    const future = starts > scope.nowLocal;
    let status: AppointmentStatus;
    if (future) {
      if (rawStatus && PAST_ONLY.has(rawStatus)) { reject("consulta futura marcada como atendida ou falta"); continue; }
      status = (rawStatus as AppointmentStatus | null) ?? "requested";
    } else {
      if (!rawStatus) { reject("consulta passada sem situação (atendida, faltou ou cancelada)"); continue; }
      if (ACTIVE.has(rawStatus)) { reject("consulta passada ainda marcada como em aberto"); continue; }
      status = rawStatus as AppointmentStatus;
    }
    const serviceName = text(row.serviceName, 80);
    const service = (serviceName ? byName.get(normalizeHeader(serviceName)) : undefined) ?? defaultService;
    if (!service) { reject(serviceName ? `tipo de consulta sem serviço correspondente: "${serviceName}"` : "sem tipo de consulta e sem serviço padrão"); continue; }
    const birthDate = text(row.birthDate, 10);
    if (birthDate && (!isValidLocalDate(birthDate) || birthDate > scope.nowLocal.slice(0, 10))) { reject("data de nascimento inválida"); continue; }
    const payerKind = row.payerKind === "particular" || row.payerKind === "convenio" ? row.payerKind : null;
    const payerName = payerKind === "convenio" ? text(row.payerName, 80) : "";
    const city = text(row.city, 80);

    const personKey = `${starts}|${normalizePersonKey(patientName, null)}`;
    if (seen.has(personKey)) { report.duplicates += 1; continue; }
    seen.add(personKey);
    const { results: sameStart } = await db
      .prepare(
        `SELECT patient_name_encrypted FROM appointments
          WHERE provider_user_id = ? AND clinic_id = ? AND starts_at_local = ?`,
      )
      .bind(scope.providerUserId, scope.clinicId, starts)
      .all<{ patient_name_encrypted: string | null }>();
    let duplicate = false;
    for (const candidate of sameStart ?? []) {
      const name = await decryptText(env, candidate.patient_name_encrypted, "patient_name");
      if (normalizePersonKey(name, null) === normalizePersonKey(patientName, null)) duplicate = true;
    }
    if (duplicate) { report.duplicates += 1; continue; }

    const appointmentId = `apt-${crypto.randomUUID()}`;
    const endsAtLocal = addMinutesLocal(starts, service.duration_minutes);
    const nowIso = new Date().toISOString();
    const statements: D1PreparedStatement[] = [
      db.prepare(
        `INSERT INTO appointments
          (id, provider_user_id, clinic_id, service_id, patient_id, starts_at_local, ends_at_local, timezone,
           status, source, booking_token_hash, guardian_name_encrypted, guardian_email_encrypted,
           guardian_phone_encrypted, patient_name_encrypted, amount_cents, payment_status,
           completed_at, cancelled_at, cancel_reason, created_at, updated_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, 'professional', ?, ?, ?, ?, ?, NULL, 'pending', ?, ?, ?, ?, ?)`,
      ).bind(
        appointmentId, scope.providerUserId, scope.clinicId, service.id, starts, endsAtLocal, scope.timezone,
        status, await sha256(randomAccessToken()),
        await encryptText(env, guardianName || null, "guardian_name"),
        await encryptText(env, guardianEmail || null, "guardian_email"),
        await encryptText(env, guardianPhone || null, "guardian_phone"),
        await encryptText(env, patientName, "patient_name"),
        status === "completed" ? nowIso : null,
        status === "cancelled" ? nowIso : null,
        status === "cancelled" ? "Importado do BoaConsulta" : null,
        nowIso, nowIso,
      ),
    ];
    if (ACTIVE.has(status)) {
      statements.push(...slotLockStatements(db, scope.providerUserId, appointmentId, starts, endsAtLocal));
    }
    if (birthDate || payerKind || city) {
      statements.push(
        db.prepare(
          `INSERT INTO appointment_registrations
             (appointment_id, clinic_id, provider_user_id, birth_date_encrypted, payer_kind,
              payer_name_encrypted, city_encrypted, updated_by_user_id, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          appointmentId, scope.clinicId, scope.providerUserId,
          await encryptText(env, birthDate || null, "patient_birth_date"), payerKind,
          await encryptText(env, payerName || null, "payer_name"),
          await encryptText(env, city || null, "city"),
          principal.actorUserId, nowIso,
        ),
      );
    }
    try {
      await db.batch(statements);
    } catch (error) {
      const message = String(error).toLowerCase();
      if (message.includes("unique") || message.includes("constraint")) { reject("horário já ocupado nesta agenda"); continue; }
      throw error;
    }
    report.imported += 1;
    await logOperationsAudit(db, principal, scope.clinicId, {
      action: "appointment_import",
      targetType: "appointment",
      targetId: appointmentId,
      metadata: { source: "boaconsulta", status },
    });
  }
  return report;
}

// ── Relatório mensal (sem valores) ─────────────────────────────────────────

export interface MonthlyReport {
  month: string;
  total: number;
  byStatus: Record<AppointmentStatus, number>;
  attendanceRate: number | null;
  remindersSent: number;
  remindersRate: number | null;
  byService: Array<{ serviceName: string; total: number; completed: number; noShow: number; cancelled: number }>;
}

export function isValidMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/**
 * Consultas do mês (pela data da consulta, no fuso da clínica), por situação
 * atual. Comparecimento = atendidas ÷ (atendidas + faltas). Lembretes
 * enviados = consultas não canceladas do mês com lembrete marcado como
 * enviado ÷ consultas não canceladas. Sem valores financeiros: a recepção
 * pode ver.
 */
export async function buildMonthlyReport(
  db: D1Database,
  providerUserId: string,
  clinicId: string,
  month: string,
): Promise<MonthlyReport> {
  const from = `${month}-01T00:00`;
  const [year, monthNumber] = month.split("-").map(Number);
  const next = monthNumber === 12 ? `${year + 1}-01` : `${year}-${String(monthNumber + 1).padStart(2, "0")}`;
  const to = `${next}-01T00:00`;
  const { results } = await db
    .prepare(
      `SELECT a.status, s.name AS service_name,
              EXISTS (
                SELECT 1 FROM notification_outbox n
                 WHERE n.appointment_id = a.id AND n.clinic_id = a.clinic_id
                   AND n.template = 'appointment_reminder' AND n.status IN ('manual_sent','delivered')
              ) AS reminded
         FROM appointments a
         LEFT JOIN booking_services s ON s.id = a.service_id
        WHERE a.provider_user_id = ? AND a.clinic_id = ?
          AND a.starts_at_local >= ? AND a.starts_at_local < ?`,
    )
    .bind(providerUserId, clinicId, from, to)
    .all<{ status: AppointmentStatus; service_name: string | null; reminded: number }>();
  const rows = results ?? [];
  const byStatus = Object.fromEntries(appointmentStatuses.map((status) => [status, 0])) as Record<AppointmentStatus, number>;
  const services = new Map<string, { serviceName: string; total: number; completed: number; noShow: number; cancelled: number }>();
  let reminded = 0;
  for (const row of rows) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
    if (row.status !== "cancelled" && Number(row.reminded) === 1) reminded += 1;
    const name = row.service_name ?? "Serviço";
    const entry = services.get(name) ?? { serviceName: name, total: 0, completed: 0, noShow: 0, cancelled: 0 };
    entry.total += 1;
    if (row.status === "completed") entry.completed += 1;
    if (row.status === "no_show") entry.noShow += 1;
    if (row.status === "cancelled") entry.cancelled += 1;
    services.set(name, entry);
  }
  const attended = byStatus.completed + byStatus.no_show;
  const notCancelled = rows.length - byStatus.cancelled;
  return {
    month,
    total: rows.length,
    byStatus,
    attendanceRate: attended > 0 ? byStatus.completed / attended : null,
    remindersSent: reminded,
    remindersRate: notCancelled > 0 ? reminded / notCancelled : null,
    byService: [...services.values()].sort((a, b) => b.total - a.total || a.serviceName.localeCompare(b.serviceName)),
  };
}
