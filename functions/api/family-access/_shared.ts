import {
  buildFamilyReminderText,
  dueFamilyReminders,
  familyAccessExpiresAt,
  familyAccessState,
  familySessionExpiresAt,
  generateFamilyAccessCode,
  generateFamilyLogin,
  normalizeFamilyAccessCode,
  type FamilyReminderKind,
} from "../../../shared/family-access";
import { PUBLIC_IDENTITY } from "../../../shared/public-identity";
import {
  buildEvolutionChart,
  type EvolutionInput,
} from "../../../shared/family-evolution";
import {
  clinicalBlindIndex,
  currentClinicalEncryptionVersion,
  decryptClinicalJson,
  encryptClinicalJson,
} from "../tenant/_crypto";
import type { TenantEnv } from "../tenant/_core";

const CODE_PURPOSE = "family-access-code";
const SESSION_PURPOSE = "family-access-session";
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function randomBytes(n: number): Uint8Array {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return bytes;
}

function constantTimeEqual(a: string, b: string): boolean {
  const n = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < n; i += 1)
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function verifyHash(
  env: TenantEnv,
  clinicId: string,
  purpose: string,
  plain: string,
  expectedHash: string,
): Promise<boolean> {
  return constantTimeEqual(
    await clinicalBlindIndex(env, clinicId, purpose, plain),
    expectedHash,
  );
}

export async function hashFamilyAccessCode(
  env: TenantEnv,
  clinicId: string,
  code: string,
): Promise<string> {
  return clinicalBlindIndex(
    env,
    clinicId,
    CODE_PURPOSE,
    normalizeFamilyAccessCode(code),
  );
}

/** Reivindicação atômica do lembrete: só grava se ainda não foi enviado, a credencial está ativa e não expirou. */
export const CLAIM_REMINDER_SQL = `UPDATE family_access_credentials
   SET reminder_30_sent_at = CASE WHEN ? = 'retorno_30' THEN ? ELSE reminder_30_sent_at END,
       reminder_7_sent_at = CASE WHEN ? = 'retorno_7' THEN ? ELSE reminder_7_sent_at END
 WHERE id = ? AND clinic_id = ? AND status = 'active' AND expires_at > ?
   AND ((? = 'retorno_30' AND reminder_30_sent_at IS NULL) OR (? = 'retorno_7' AND reminder_7_sent_at IS NULL))`;

export const FAMILY_AUDIT_SQL = `INSERT INTO family_access_audit_log (id, clinic_id, credential_id, patient_id, action, created_at)
   VALUES (?, ?, ?, ?, ?, ?)`;

export async function familyAudit(
  db: D1Database,
  clinicId: string,
  credentialId: string | null,
  patientId: string | null,
  action: string,
): Promise<void> {
  await db
    .prepare(FAMILY_AUDIT_SQL)
    .bind(
      crypto.randomUUID(),
      clinicId,
      credentialId,
      patientId,
      action,
      new Date().toISOString(),
    )
    .run()
    .catch(() => undefined);
}

export interface FamilyCredentialRow {
  id: string;
  clinic_id: string;
  patient_id: string;
  consultation_date: string;
  login: string;
  code_hash: string;
  status: "active" | "revoked";
  expires_at: string;
  reminder_30_sent_at: string | null;
  reminder_7_sent_at: string | null;
  last_login_at: string | null;
  created_at: string;
}

export async function patientBelongsToClinic(
  db: D1Database,
  clinicId: string,
  patientId: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT id FROM live_patients WHERE id = ? AND clinic_id = ? AND status <> 'merged' LIMIT 1`,
    )
    .bind(patientId, clinicId)
    .first<{ id: string }>();
  return Boolean(row);
}

export interface GeneratedFamilyCredential {
  id: string;
  login: string;
  /** Texto claro: exibido UMA vez a quem gerou. Nunca persistido. */
  code: string;
  expiresAt: string;
  consultationDate: string;
  replaced: boolean;
}

/**
 * Gera a credencial da família para a consulta: revoga a ativa anterior do
 * paciente (só existe uma ativa por paciente), grava só o hash do código e
 * devolve o texto claro uma única vez para a recepção entregar.
 */
export async function generateFamilyCredential(
  db: D1Database,
  env: TenantEnv,
  input: {
    clinicId: string;
    patientId: string;
    createdByUserId: string;
    consultationDate: string;
    consultationRef?: string | null;
    /** true quando a geração é automática (conclusão da consulta na agenda):
     *  o código vai para o envelope cifrado de exibição única em vez de voltar
     *  na resposta, porque ninguém está na tela do paciente naquele instante. */
    revealEnvelope?: boolean;
  },
): Promise<GeneratedFamilyCredential> {
  const expiresAt = familyAccessExpiresAt(input.consultationDate);
  if (!expiresAt) throw new Error("FAMILY_ACCESS_INVALID_DATE");
  const now = new Date().toISOString();
  const previous = await db
    .prepare(
      `SELECT id FROM family_access_credentials WHERE clinic_id = ? AND patient_id = ? AND status = 'active'`,
    )
    .bind(input.clinicId, input.patientId)
    .all<{ id: string }>();
  const replaced = (previous.results ?? []).length > 0;

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const id = crypto.randomUUID();
    const login = generateFamilyLogin(randomBytes);
    const code = generateFamilyAccessCode(randomBytes);
    const codeHash = await hashFamilyAccessCode(env, input.clinicId, code);
    try {
      const statements: D1PreparedStatement[] = [
        db
          .prepare(
            `UPDATE family_access_credentials SET status = 'revoked', revoked_at = ?
              WHERE clinic_id = ? AND patient_id = ? AND status = 'active'`,
          )
          .bind(now, input.clinicId, input.patientId),
        db
          .prepare(
            `INSERT INTO family_access_credentials
               (id, clinic_id, patient_id, created_by_user_id, consultation_ref, consultation_date, login, code_hash,
                status, expires_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
          )
          .bind(
            id,
            input.clinicId,
            input.patientId,
            input.createdByUserId,
            input.consultationRef ?? null,
            input.consultationDate,
            login,
            codeHash,
            expiresAt,
            now,
          ),
        db
          .prepare(FAMILY_AUDIT_SQL)
          .bind(
            crypto.randomUUID(),
            input.clinicId,
            id,
            input.patientId,
            input.revealEnvelope
              ? "auto_generated"
              : replaced
                ? "regenerated"
                : "created",
            now,
          ),
      ];
      if (input.revealEnvelope) {
        const encryptedCode = await encryptClinicalJson(
          env,
          input.clinicId,
          `family-access-reveal:${id}`,
          code,
        );
        statements.push(
          db
            .prepare(
              `INSERT INTO family_access_reveals (credential_id, clinic_id, code_encrypted, encryption_version, created_at)
               VALUES (?, ?, ?, ?, ?)`,
            )
            .bind(
              id,
              input.clinicId,
              encryptedCode,
              currentClinicalEncryptionVersion(env),
              now,
            ),
        );
      }
      await db.batch(statements);
      return {
        id,
        login,
        code,
        expiresAt,
        consultationDate: input.consultationDate,
        replaced,
      };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("FAMILY_ACCESS_GENERATE_FAILED");
}

/**
 * Revela o código de uma credencial gerada automaticamente, UMA única vez:
 * lê o envelope cifrado e o apaga na mesma operação lógica. Devolve null
 * quando não há envelope (já revelado, gerado manualmente ou descartado).
 */
export async function consumeFamilyReveal(
  db: D1Database,
  env: TenantEnv,
  clinicId: string,
  credentialId: string,
): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT code_encrypted FROM family_access_reveals WHERE credential_id = ? AND clinic_id = ? LIMIT 1`,
    )
    .bind(credentialId, clinicId)
    .first<{ code_encrypted: string }>();
  if (!row) return null;
  const deleted = await db
    .prepare(
      `DELETE FROM family_access_reveals WHERE credential_id = ? AND clinic_id = ?`,
    )
    .bind(credentialId, clinicId)
    .run();
  if ((deleted.meta?.changes ?? 0) !== 1) return null;
  try {
    return await decryptClinicalJson<string>(
      env,
      clinicId,
      `family-access-reveal:${credentialId}`,
      row.code_encrypted,
    );
  } catch {
    return null;
  }
}

export async function findCredentialByLogin(
  db: D1Database,
  login: string,
): Promise<FamilyCredentialRow | null> {
  return db
    .prepare(
      `SELECT c.id, c.clinic_id, c.patient_id, c.consultation_date, c.login, c.code_hash, c.status, c.expires_at,
              c.reminder_30_sent_at, c.reminder_7_sent_at, c.last_login_at, c.created_at
         FROM family_access_credentials c
         -- Paciente arquivado: o login some como se não existisse (401 genérico).
         JOIN live_patients p ON p.id = c.patient_id AND p.clinic_id = c.clinic_id AND p.status = 'active'
        WHERE c.login = ? LIMIT 1`,
    )
    .bind(login)
    .first<FamilyCredentialRow>();
}

export async function verifyFamilyCode(
  env: TenantEnv,
  credential: FamilyCredentialRow,
  code: string,
): Promise<boolean> {
  return verifyHash(
    env,
    credential.clinic_id,
    CODE_PURPOSE,
    normalizeFamilyAccessCode(code),
    credential.code_hash,
  );
}

export interface FamilySessionRow {
  id: string;
  credential_id: string;
  clinic_id: string;
  patient_id: string;
  token_hash: string;
  expires_at: string;
}

export async function createFamilySession(
  db: D1Database,
  env: TenantEnv,
  credential: FamilyCredentialRow,
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: string }> {
  const sessionId = crypto.randomUUID();
  const secret = base64Url(randomBytes(32));
  const tokenHash = await clinicalBlindIndex(
    env,
    credential.clinic_id,
    SESSION_PURPOSE,
    secret,
  );
  const expiresAt = familySessionExpiresAt(credential.expires_at, now);
  await db
    .prepare(
      `INSERT INTO family_access_sessions (id, credential_id, clinic_id, patient_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      sessionId,
      credential.id,
      credential.clinic_id,
      credential.patient_id,
      tokenHash,
      expiresAt,
      now.toISOString(),
    )
    .run();
  return { token: `${sessionId}.${secret}`, expiresAt };
}

export function readFamilySessionToken(request: Request): string {
  const authorization = request.headers.get("Authorization") ?? "";
  return authorization.startsWith("Family ")
    ? authorization.slice(7).trim()
    : "";
}

export function parseFamilySessionToken(
  token: string,
): { sessionId: string; secret: string } | null {
  const sep = token.indexOf(".");
  if (sep <= 0 || sep !== token.lastIndexOf(".")) return null;
  const sessionId = token.slice(0, sep);
  const secret = token.slice(sep + 1);
  return ID_PATTERN.test(sessionId) && /^[A-Za-z0-9_-]{40,80}$/.test(secret)
    ? { sessionId, secret }
    : null;
}

export interface ResolvedFamilySession {
  session: FamilySessionRow;
  credential: FamilyCredentialRow;
  clinicName: string;
  clinicStatus: string;
}

export type FamilySessionResolution =
  | { ok: true; value: ResolvedFamilySession }
  | {
      ok: false;
      reason: "invalid" | "expired" | "revoked" | "clinic_unavailable";
    };

/**
 * Resolve a sessão e REVALIDA a credencial a cada chamada: se a credencial
 * expirou ou foi revogada depois do login, a sessão para de funcionar aqui.
 */
export async function resolveFamilySession(
  db: D1Database,
  env: TenantEnv,
  request: Request,
): Promise<FamilySessionResolution> {
  const parsed = parseFamilySessionToken(readFamilySessionToken(request));
  if (!parsed) return { ok: false, reason: "invalid" };
  const row = await db
    .prepare(
      `SELECT s.id, s.credential_id, s.clinic_id, s.patient_id, s.token_hash, s.expires_at AS session_expires_at,
              c.id AS cred_id, c.consultation_date, c.login, c.code_hash, c.status, c.expires_at,
              c.reminder_30_sent_at, c.reminder_7_sent_at, c.last_login_at, c.created_at,
              cl.name AS clinic_name, cl.status AS clinic_status
         FROM family_access_sessions s
         JOIN family_access_credentials c ON c.id = s.credential_id AND c.clinic_id = s.clinic_id AND c.patient_id = s.patient_id
         JOIN clinics cl ON cl.id = s.clinic_id
         JOIN live_patients p ON p.id = s.patient_id AND p.clinic_id = s.clinic_id AND p.status = 'active'
        WHERE s.id = ? LIMIT 1`,
    )
    .bind(parsed.sessionId)
    .first<Record<string, unknown>>();
  if (!row) return { ok: false, reason: "invalid" };
  const session: FamilySessionRow = {
    id: String(row.id),
    credential_id: String(row.credential_id),
    clinic_id: String(row.clinic_id),
    patient_id: String(row.patient_id),
    token_hash: String(row.token_hash),
    expires_at: String(row.session_expires_at),
  };
  if (
    !(await verifyHash(
      env,
      session.clinic_id,
      SESSION_PURPOSE,
      parsed.secret,
      session.token_hash,
    ))
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (Date.parse(session.expires_at) <= Date.now())
    return { ok: false, reason: "expired" };
  const credential: FamilyCredentialRow = {
    id: String(row.cred_id),
    clinic_id: session.clinic_id,
    patient_id: session.patient_id,
    consultation_date: String(row.consultation_date),
    login: String(row.login),
    code_hash: String(row.code_hash),
    status: row.status === "revoked" ? "revoked" : "active",
    expires_at: String(row.expires_at),
    reminder_30_sent_at: (row.reminder_30_sent_at as string | null) ?? null,
    reminder_7_sent_at: (row.reminder_7_sent_at as string | null) ?? null,
    last_login_at: (row.last_login_at as string | null) ?? null,
    created_at: String(row.created_at),
  };
  if (String(row.clinic_status) !== "active")
    return { ok: false, reason: "clinic_unavailable" };
  const state = familyAccessState({
    status: credential.status,
    expiresAt: credential.expires_at,
  });
  if (state !== "active") return { ok: false, reason: state };
  return {
    ok: true,
    value: {
      session,
      credential,
      clinicName: String(row.clinic_name),
      clinicStatus: String(row.clinic_status),
    },
  };
}

/**
 * Materializa os lembretes devidos como mensagem de sistema na conversa da
 * família. Idempotente: a reivindicação é um UPDATE condicional (só um
 * chamador vence) e a mensagem só é inserida por quem reivindicou.
 */
export async function materializeDueReminders(
  db: D1Database,
  env: TenantEnv,
  credential: FamilyCredentialRow,
  clinicName: string,
  now: Date = new Date(),
): Promise<FamilyReminderKind[]> {
  const due = dueFamilyReminders(
    {
      status: credential.status,
      expiresAt: credential.expires_at,
      reminder30SentAt: credential.reminder_30_sent_at,
      reminder7SentAt: credential.reminder_7_sent_at,
    },
    now,
  );
  const sent: FamilyReminderKind[] = [];
  for (const kind of due) {
    const nowIso = now.toISOString();
    const claim = await db
      .prepare(CLAIM_REMINDER_SQL)
      .bind(
        kind,
        nowIso,
        kind,
        nowIso,
        credential.id,
        credential.clinic_id,
        nowIso,
        kind,
        kind,
      )
      .run();
    if ((claim.meta?.changes ?? 0) !== 1) continue;
    const pending = await db
      .prepare(
        `SELECT COUNT(*) AS n FROM live_scale_invitations
          WHERE clinic_id = ? AND patient_id = ? AND respondent_kind = 'family' AND status = 'pending' AND expires_at > ?`,
      )
      .bind(credential.clinic_id, credential.patient_id, nowIso)
      .first<{ n: number }>();
    const schoolReport = await db
      .prepare(
        `SELECT id FROM family_uploads WHERE clinic_id = ? AND patient_id = ? AND kind = 'relatorio-escola' LIMIT 1`,
      )
      .bind(credential.clinic_id, credential.patient_id)
      .first<{ id: string }>();
    const body = buildFamilyReminderText(kind, {
      clinicName,
      receptionWhatsappDisplay: PUBLIC_IDENTITY.whatsappDisplay,
      expiresAt: credential.expires_at,
      pendingForms: Number(pending?.n ?? 0),
      missingSchoolReport: !schoolReport,
    });
    const messageId = crypto.randomUUID();
    const encrypted = await encryptClinicalJson(
      env,
      credential.clinic_id,
      `family-contact-message:${messageId}`,
      body,
    );
    await db.batch([
      db
        .prepare(
          `INSERT INTO family_contact_messages
             (id, clinic_id, patient_id, credential_id, author_type, author_user_id, body_encrypted, encryption_version, reminder_kind, created_at)
           VALUES (?, ?, ?, ?, 'system', NULL, ?, ?, ?, ?)`,
        )
        .bind(
          messageId,
          credential.clinic_id,
          credential.patient_id,
          credential.id,
          encrypted,
          currentClinicalEncryptionVersion(env),
          kind,
          nowIso,
        ),
      db
        .prepare(FAMILY_AUDIT_SQL)
        .bind(
          crypto.randomUUID(),
          credential.clinic_id,
          credential.id,
          credential.patient_id,
          kind === "retorno_30" ? "reminder_30" : "reminder_7",
          nowIso,
        ),
    ]);
    sent.push(kind);
  }
  return sent;
}

/**
 * Dados do gráfico de evolução a partir do que o sistema JÁ registrou de
 * forma estruturada: consultas concluídas na agenda + datas de consulta das
 * credenciais, comparecimento, questionários remotos respondidos e o diário
 * da família. Antropometria NÃO entra: hoje ela vive em texto livre do exame
 * físico, sem campo estruturado — a série só aparece se um dia houver fonte.
 */
export async function loadEvolutionChart(
  db: D1Database,
  clinicId: string,
  patientId: string,
) {
  const appointments = await db
    .prepare(
      `SELECT starts_at_local, status FROM appointments WHERE clinic_id = ? AND patient_id = ?`,
    )
    .bind(clinicId, patientId)
    .all<{ starts_at_local: string; status: string }>()
    .catch(() => ({
      results: [] as Array<{ starts_at_local: string; status: string }>,
    }));
  const rows = appointments.results ?? [];
  const consultationDays = new Set<string>();
  let completed = 0;
  let noShow = 0;
  let cancelled = 0;
  for (const row of rows) {
    if (row.status === "completed") {
      completed += 1;
      consultationDays.add(String(row.starts_at_local).slice(0, 10));
    } else if (row.status === "no_show") noShow += 1;
    else if (row.status === "cancelled") cancelled += 1;
  }
  const credentialDays = await db
    .prepare(
      `SELECT consultation_date FROM family_access_credentials WHERE clinic_id = ? AND patient_id = ?`,
    )
    .bind(clinicId, patientId)
    .all<{ consultation_date: string }>()
    .catch(() => ({ results: [] as Array<{ consultation_date: string }> }));
  for (const row of credentialDays.results ?? [])
    consultationDays.add(row.consultation_date);

  const scales = await db
    .prepare(
      `SELECT scale_id, submitted_at FROM live_scale_invitations
        WHERE clinic_id = ? AND patient_id = ? AND status = 'submitted' AND submitted_at IS NOT NULL
        ORDER BY submitted_at ASC`,
    )
    .bind(clinicId, patientId)
    .all<{ scale_id: string; submitted_at: string }>()
    .catch(() => ({
      results: [] as Array<{ scale_id: string; submitted_at: string }>,
    }));

  const diaryRows = await db
    .prepare(
      `SELECT id, entry_date, payload_encrypted FROM family_diary_entries WHERE clinic_id = ? AND patient_id = ? AND status = 'active' ORDER BY entry_date ASC`,
    )
    .bind(clinicId, patientId)
    .all<{ id: string; entry_date: string; payload_encrypted: string }>()
    .catch(() => ({
      results: [] as Array<{
        id: string;
        entry_date: string;
        payload_encrypted: string;
      }>,
    }));

  return {
    consultationDays,
    attendance: { completed, noShow, cancelled },
    scaleRows: scales.results ?? [],
    diaryRows: diaryRows.results ?? [],
  };
}

export async function buildEvolutionForPatient(
  db: D1Database,
  env: TenantEnv,
  clinicId: string,
  patientId: string,
) {
  const data = await loadEvolutionChart(db, clinicId, patientId);
  const diaryEntries: EvolutionInput["diaryEntries"][number][] = [];
  for (const row of data.diaryRows) {
    const payload = await decryptClinicalJson<{ medicationTaken?: unknown }>(
      env,
      clinicId,
      `family-diary-entry:${row.id}`,
      row.payload_encrypted,
    ).catch(() => null);
    const taken =
      typeof payload?.medicationTaken === "boolean"
        ? payload.medicationTaken
        : null;
    diaryEntries.push({ entryDate: row.entry_date, medicationTaken: taken });
  }
  return buildEvolutionChart({
    consultations: [...data.consultationDays],
    attendance: data.attendance,
    scaleSubmissions: data.scaleRows.map((r) => ({
      date: r.submitted_at,
      label: r.scale_id,
    })),
    diaryEntries,
  });
}
