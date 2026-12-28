import {
  FAMILY_ACCESS_MESSAGES,
  ageBandFor,
  dueFamilyReminders,
  familyAccessState,
  validateFamilyDiaryEntry,
  validateFamilyMessage,
  validateFamilyUpload,
} from "../../shared/family-access";
import { EVOLUTION_FAMILY_NOTE } from "../../shared/family-evolution";
import { PUBLIC_IDENTITY } from "../../shared/public-identity";
import { extractDocumentForFamily } from "./family-portal/_shared";
import {
  cleanIntakeText,
  requireRemoteIntakeConfiguration,
} from "./intake/_shared";
import { tenantError, tenantJson, type TenantEnv } from "./tenant/_core";
import {
  enforceLoginAbuseLimit,
  registerLoginAbuseFailure,
} from "./auth/_rateLimit";
import {
  currentClinicalEncryptionVersion,
  decryptClinicalJson,
  encryptClinicalJson,
} from "./tenant/_crypto";
import {
  buildEvolutionForPatient,
  createFamilySession,
  familyAudit,
  findCredentialByLogin,
  materializeDueReminders,
  resolveFamilySession,
  verifyFamilyCode,
  type ResolvedFamilySession,
} from "./family-access/_shared";

/**
 * Área da família (login de 6 meses). Sem sessão de equipe: a credencial é o
 * acesso. TODAS as leituras/escritas usam clinic_id + patient_id da SESSÃO —
 * o corpo da requisição nunca escolhe paciente. Expirada/revogada, a sessão
 * é recusada em tudo (ler e escrever), com mensagem clara em pt-BR.
 */

/** Falhas de login da família por IP numa janela de 15 min antes do 429. */
export const FAMILY_LOGIN_MAX_FAILURES = 10;

async function requireSession(context: {
  env: TenantEnv;
  request: Request;
}): Promise<
  { ok: true; value: ResolvedFamilySession } | { ok: false; response: Response }
> {
  const db = context.env.DB;
  if (!db)
    return {
      ok: false,
      response: tenantError(
        "Serviço indisponível.",
        "SAAS_DB_NOT_CONFIGURED",
        503,
      ),
    };
  const configError = requireRemoteIntakeConfiguration(context.env);
  if (configError) return { ok: false, response: configError };
  const resolved = await resolveFamilySession(db, context.env, context.request);
  if (!resolved.ok) {
    if (resolved.reason === "expired") {
      return {
        ok: false,
        response: tenantError(
          FAMILY_ACCESS_MESSAGES.expired,
          "FAMILY_ACCESS_EXPIRED",
          410,
        ),
      };
    }
    if (resolved.reason === "revoked") {
      return {
        ok: false,
        response: tenantError(
          FAMILY_ACCESS_MESSAGES.revoked,
          "FAMILY_ACCESS_REVOKED",
          410,
        ),
      };
    }
    if (resolved.reason === "clinic_unavailable") {
      return {
        ok: false,
        response: tenantError(
          "Este conteúdo não está mais disponível.",
          "CLINIC_UNAVAILABLE",
          410,
        ),
      };
    }
    return {
      ok: false,
      response: tenantError(
        "Sessão inválida. Entre novamente com o login e o código entregues pela clínica.",
        "FAMILY_SESSION_INVALID",
        401,
      ),
    };
  }
  return { ok: true, value: resolved.value };
}

async function readJson(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const value = await request.json();
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

interface MessageRow {
  id: string;
  author_type: "family" | "staff" | "system";
  body_encrypted: string;
  reminder_kind: string | null;
  created_at: string;
}

async function listMessages(
  db: D1Database,
  env: TenantEnv,
  clinicId: string,
  patientId: string,
  limit = 100,
) {
  const rows = await db
    .prepare(
      `SELECT id, author_type, body_encrypted, reminder_kind, created_at
         FROM family_contact_messages WHERE clinic_id = ? AND patient_id = ?
        ORDER BY created_at ASC, id ASC LIMIT ?`,
    )
    .bind(clinicId, patientId, limit)
    .all<MessageRow>();
  const messages = [];
  for (const row of rows.results ?? []) {
    try {
      const body = await decryptClinicalJson<string>(
        env,
        clinicId,
        `family-contact-message:${row.id}`,
        row.body_encrypted,
      );
      messages.push({
        id: row.id,
        authorType: row.author_type,
        body,
        reminderKind: row.reminder_kind,
        createdAt: row.created_at,
      });
    } catch {
      // Mensagem ilegível não derruba a conversa inteira.
    }
  }
  return messages;
}

export const onRequestPost: PagesFunction<TenantEnv> = async (context) => {
  const db = context.env.DB;
  if (!db)
    return tenantError("Serviço indisponível.", "SAAS_DB_NOT_CONFIGURED", 503);
  const configError = requireRemoteIntakeConfiguration(context.env);
  if (configError) return configError;
  const view = new URL(context.request.url).searchParams.get("view") ?? "login";

  if (view === "login") {
    // Código de 8 caracteres protege 6 meses de dados de saúde: falhas
    // contam por IP (bucket HMAC, nunca IP bruto) num escopo próprio, para
    // que tentativas da família não bloqueiem o login da equipe.
    const abuseSecret =
      (context.env as TenantEnv & { NEUROPED_JWT_SECRET?: string })
        .NEUROPED_JWT_SECRET?.trim() ?? "";
    const abuseScope = "family-login";
    // Falha fechada (AGENTS.md): sem a chave do limitador, o login não abre
    // sem o teto de tentativas.
    if (abuseSecret.length < 32)
      return tenantError(
        "Serviço indisponível.",
        "FAMILY_LOGIN_LIMITER_UNAVAILABLE",
        503,
      );
    const limited = await enforceLoginAbuseLimit(
      context.env,
      context.request,
      abuseSecret,
      abuseScope,
    );
    if (limited) return limited;
    const registerFailure = async () => {
      await registerLoginAbuseFailure(
        context.env,
        context.request,
        abuseSecret,
        abuseScope,
        FAMILY_LOGIN_MAX_FAILURES,
      ).catch(() => undefined);
    };
    const body = await readJson(context.request);
    if (!body) return tenantError("Corpo JSON inválido.", "INVALID_JSON", 400);
    const login = cleanIntakeText(body.login, 80).toLowerCase();
    const code = cleanIntakeText(body.code, 40);
    if (!login || !code) {
      await registerFailure();
      return tenantError(
        FAMILY_ACCESS_MESSAGES.invalid,
        "FAMILY_ACCESS_INVALID",
        401,
      );
    }
    const credential = await findCredentialByLogin(db, login);
    if (
      !credential ||
      !(await verifyFamilyCode(context.env, credential, code))
    ) {
      await registerFailure();
      if (credential)
        await familyAudit(
          db,
          credential.clinic_id,
          credential.id,
          credential.patient_id,
          "login_denied_invalid",
        );
      return tenantError(
        FAMILY_ACCESS_MESSAGES.invalid,
        "FAMILY_ACCESS_INVALID",
        401,
      );
    }
    const clinic = await db
      .prepare(`SELECT name, status FROM clinics WHERE id = ? LIMIT 1`)
      .bind(credential.clinic_id)
      .first<{ name: string; status: string }>();
    if (!clinic || clinic.status !== "active")
      return tenantError(
        "Este conteúdo não está mais disponível.",
        "CLINIC_UNAVAILABLE",
        410,
      );
    const state = familyAccessState({
      status: credential.status,
      expiresAt: credential.expires_at,
    });
    if (state === "expired") {
      await familyAudit(
        db,
        credential.clinic_id,
        credential.id,
        credential.patient_id,
        "login_denied_expired",
      );
      return tenantError(
        FAMILY_ACCESS_MESSAGES.expired,
        "FAMILY_ACCESS_EXPIRED",
        410,
      );
    }
    if (state === "revoked") {
      await familyAudit(
        db,
        credential.clinic_id,
        credential.id,
        credential.patient_id,
        "login_denied_revoked",
      );
      return tenantError(
        FAMILY_ACCESS_MESSAGES.revoked,
        "FAMILY_ACCESS_REVOKED",
        410,
      );
    }
    const session = await createFamilySession(db, context.env, credential);
    const nowIso = new Date().toISOString();
    await db
      .prepare(
        `UPDATE family_access_credentials SET last_login_at = ? WHERE id = ? AND clinic_id = ?`,
      )
      .bind(nowIso, credential.id, credential.clinic_id)
      .run();
    await familyAudit(
      db,
      credential.clinic_id,
      credential.id,
      credential.patient_id,
      "login_ok",
    );
    await materializeDueReminders(db, context.env, credential, clinic.name);
    return tenantJson({
      sessionToken: session.token,
      sessionExpiresAt: session.expiresAt,
      accessExpiresAt: credential.expires_at,
      consultationDate: credential.consultation_date,
      clinicName: clinic.name,
    });
  }

  const sessionResult = await requireSession(context);
  if (!sessionResult.ok) return sessionResult.response;
  const { credential, session } = sessionResult.value;
  const clinicId = credential.clinic_id;
  const patientId = credential.patient_id;

  if (view === "logout") {
    await db
      .prepare(
        `DELETE FROM family_access_sessions WHERE id = ? AND clinic_id = ?`,
      )
      .bind(session.id, clinicId)
      .run();
    await familyAudit(db, clinicId, credential.id, patientId, "logout");
    return tenantJson({ ok: true });
  }

  if (view === "messages") {
    const body = await readJson(context.request);
    const validated = validateFamilyMessage(body?.body);
    if (!validated.ok)
      return tenantError(validated.message, "VALIDATION_ERROR", 400);
    const id = crypto.randomUUID();
    const encrypted = await encryptClinicalJson(
      context.env,
      clinicId,
      `family-contact-message:${id}`,
      validated.value.body,
    );
    const nowIso = new Date().toISOString();
    await db.batch([
      db
        .prepare(
          `INSERT INTO family_contact_messages
             (id, clinic_id, patient_id, credential_id, author_type, author_user_id, body_encrypted, encryption_version, created_at)
           VALUES (?, ?, ?, ?, 'family', NULL, ?, ?, ?)`,
        )
        .bind(
          id,
          clinicId,
          patientId,
          credential.id,
          encrypted,
          currentClinicalEncryptionVersion(context.env),
          nowIso,
        ),
      db
        .prepare(
          `INSERT INTO family_access_audit_log (id, clinic_id, credential_id, patient_id, action, created_at) VALUES (?, ?, ?, ?, 'message_family', ?)`,
        )
        .bind(crypto.randomUUID(), clinicId, credential.id, patientId, nowIso),
    ]);
    return tenantJson({ id, createdAt: nowIso }, 201);
  }

  if (view === "diary") {
    const body = await readJson(context.request);
    const validated = validateFamilyDiaryEntry(body);
    if (!validated.ok)
      return tenantError(validated.message, "VALIDATION_ERROR", 400);
    const id = crypto.randomUUID();
    const encrypted = await encryptClinicalJson(
      context.env,
      clinicId,
      `family-diary-entry:${id}`,
      validated.value,
    );
    const nowIso = new Date().toISOString();
    await db.batch([
      db
        .prepare(
          `INSERT INTO family_diary_entries (id, clinic_id, patient_id, credential_id, entry_date, payload_encrypted, encryption_version, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id,
          clinicId,
          patientId,
          credential.id,
          validated.value.entryDate,
          encrypted,
          currentClinicalEncryptionVersion(context.env),
          nowIso,
        ),
      db
        .prepare(
          `INSERT INTO family_access_audit_log (id, clinic_id, credential_id, patient_id, action, created_at) VALUES (?, ?, ?, ?, 'diary_entry', ?)`,
        )
        .bind(crypto.randomUUID(), clinicId, credential.id, patientId, nowIso),
    ]);
    return tenantJson({ id, entryDate: validated.value.entryDate }, 201);
  }

  if (view === "uploads") {
    const body = await readJson(context.request);
    if (!body) return tenantError("Corpo JSON inválido.", "INVALID_JSON", 400);
    const contentBase64 = cleanIntakeText(body.contentBase64, 14_000_000);
    const compact = contentBase64.replace(/\s/g, "");
    const padding = compact.endsWith("==") ? 2 : compact.endsWith("=") ? 1 : 0;
    const sizeBytes = compact
      ? Math.floor((compact.length * 3) / 4) - padding
      : 0;
    const validated = validateFamilyUpload({
      kind: body.kind,
      fileName: body.fileName,
      mimeType: body.mimeType,
      sizeBytes,
    });
    if (!validated.ok)
      return tenantError(validated.message, "VALIDATION_ERROR", 400);
    if (!contentBase64)
      return tenantError("Arquivo vazio.", "VALIDATION_ERROR", 400);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact) || compact.length % 4 !== 0)
      return tenantError("Arquivo inválido.", "VALIDATION_ERROR", 400);
    const id = crypto.randomUUID();
    const encrypted = await encryptClinicalJson(
      context.env,
      clinicId,
      `family-upload:${id}`,
      {
        fileName: validated.value.fileName,
        mimeType: validated.value.mimeType,
        contentBase64,
      },
    );
    const nowIso = new Date().toISOString();
    try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO family_uploads (id, clinic_id, patient_id, credential_id, kind, file_name, mime_type, size_bytes, content_encrypted, encryption_version, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id,
          clinicId,
          patientId,
          credential.id,
          validated.value.kind,
          validated.value.fileName,
          validated.value.mimeType,
          validated.value.sizeBytes,
          encrypted,
          currentClinicalEncryptionVersion(context.env),
          nowIso,
        ),
      db
        .prepare(
          `INSERT INTO family_access_audit_log (id, clinic_id, credential_id, patient_id, action, created_at) VALUES (?, ?, ?, ?, 'upload', ?)`,
        )
        .bind(crypto.randomUUID(), clinicId, credential.id, patientId, nowIso),
    ]);
    } catch {
      // Sem falso sucesso: a família vê que o envio não chegou.
      return tenantError(
        "Não foi possível guardar o arquivo agora. Tente de novo em alguns minutos ou entregue na recepção.",
        "FAMILY_UPLOAD_UNAVAILABLE",
        503,
      );
    }
    return tenantJson(
      { id, kind: validated.value.kind, fileName: validated.value.fileName },
      201,
    );
  }

  return tenantError("Ação inválida.", "VALIDATION_ERROR", 400);
};

export const onRequestGet: PagesFunction<TenantEnv> = async (context) => {
  const sessionResult = await requireSession(context);
  if (!sessionResult.ok) return sessionResult.response;
  const db = context.env.DB!;
  const { credential, clinicName } = sessionResult.value;
  const clinicId = credential.clinic_id;
  const patientId = credential.patient_id;
  const view = new URL(context.request.url).searchParams.get("view") ?? "area";

  if (view === "area") {
    const reminders = await materializeDueReminders(
      db,
      context.env,
      credential,
      clinicName,
    );
    const dueNow = dueFamilyReminders(
      {
        status: credential.status,
        expiresAt: credential.expires_at,
        reminder30SentAt: credential.reminder_30_sent_at,
        reminder7SentAt: credential.reminder_7_sent_at,
      },
      new Date(),
    );
    const pendingForms = await db
      .prepare(
        `SELECT COUNT(*) AS n FROM live_scale_invitations
          WHERE clinic_id = ? AND patient_id = ? AND respondent_kind = 'family' AND status = 'pending' AND expires_at > ?`,
      )
      .bind(clinicId, patientId, new Date().toISOString())
      .first<{ n: number }>()
      .catch(() => ({ n: 0 }));
    const newUploads = await db
      .prepare(
        `SELECT COUNT(*) AS n FROM family_uploads WHERE clinic_id = ? AND patient_id = ?`,
      )
      .bind(clinicId, patientId)
      .first<{ n: number }>()
      .catch(() => ({ n: 0 }));
    return tenantJson({
      clinicName,
      consultationDate: credential.consultation_date,
      accessExpiresAt: credential.expires_at,
      remindersDue: [...new Set([...reminders, ...dueNow])],
      pendingForms: Number(pendingForms?.n ?? 0),
      uploadsCount: Number(newUploads?.n ?? 0),
      receptionWhatsappDisplay: PUBLIC_IDENTITY.whatsappDisplay,
      notice:
        "Este espaço não marca consultas: para agendar ou remarcar, fale com a recepção da clínica pelo WhatsApp. Em emergência, ligue 192 (SAMU).",
    });
  }

  if (view === "messages") {
    await db
      .prepare(
        `UPDATE family_contact_messages SET read_by_family_at = COALESCE(read_by_family_at, ?) WHERE clinic_id = ? AND patient_id = ? AND author_type = 'staff'`,
      )
      .bind(new Date().toISOString(), clinicId, patientId)
      .run();
    return tenantJson({
      data: await listMessages(db, context.env, clinicId, patientId),
    });
  }

  if (view === "diary") {
    const rows = await db
      .prepare(
        `SELECT id, entry_date, payload_encrypted, created_at FROM family_diary_entries
          WHERE clinic_id = ? AND patient_id = ? AND status = 'active'
          ORDER BY entry_date DESC, created_at DESC LIMIT 200`,
      )
      .bind(clinicId, patientId)
      .all<{
        id: string;
        entry_date: string;
        payload_encrypted: string;
        created_at: string;
      }>();
    const data = [];
    for (const row of rows.results ?? []) {
      try {
        const payload = await decryptClinicalJson<Record<string, unknown>>(
          context.env,
          clinicId,
          `family-diary-entry:${row.id}`,
          row.payload_encrypted,
        );
        data.push({
          id: row.id,
          entryDate: row.entry_date,
          createdAt: row.created_at,
          ...payload,
        });
      } catch {
        // Registro ilegível é omitido, sem derrubar a linha do tempo.
      }
    }
    return tenantJson({ data });
  }

  if (view === "documents") {
    const rows = await db
      .prepare(
        `SELECT d.id, d.document_type, v.id AS version_id, v.issued_at, v.content_encrypted
           FROM live_documents d JOIN live_document_versions v
             ON v.document_id = d.id AND v.version = d.current_version
            AND v.clinic_id = d.clinic_id AND v.patient_id = d.patient_id
          WHERE d.clinic_id = ? AND d.patient_id = ? AND d.status = 'published' AND d.family_visibility = 1
            AND d.origin <> 'instrument' AND d.document_type <> 'scale'
          ORDER BY d.updated_at DESC LIMIT 20`,
      )
      .bind(clinicId, patientId)
      .all<{
        id: string;
        document_type: string;
        version_id: string;
        issued_at: string;
        content_encrypted: string;
      }>()
      .catch(() => ({
        results: [] as Array<{
          id: string;
          document_type: string;
          version_id: string;
          issued_at: string;
          content_encrypted: string;
        }>,
      }));
    // A extração segue a mesma regra do Portal da Família
    // (extractDocumentForFamily sobre a versão atual do documento).
    const detailed = [];
    for (const row of rows.results ?? []) {
      try {
        const content = await decryptClinicalJson<
          string | Record<string, unknown>
        >(
          context.env,
          clinicId,
          `document-version:${row.version_id}`,
          row.content_encrypted,
        );
        const doc = extractDocumentForFamily(
          row.id,
          row.document_type,
          row.issued_at,
          content,
        );
        if (doc) detailed.push(doc);
      } catch {
        // Documento ilegível é omitido.
      }
    }
    return tenantJson({ data: detailed });
  }

  if (view === "forms") {
    const rows = await db
      .prepare(
        `SELECT id, scale_id, status, expires_at, submitted_at, created_at FROM live_scale_invitations
          WHERE clinic_id = ? AND patient_id = ? AND respondent_kind = 'family'
          ORDER BY created_at DESC LIMIT 50`,
      )
      .bind(clinicId, patientId)
      .all<{
        id: string;
        scale_id: string;
        status: string;
        expires_at: string;
        submitted_at: string | null;
        created_at: string;
      }>()
      .catch(() => ({
        results: [] as Array<{
          id: string;
          scale_id: string;
          status: string;
          expires_at: string;
          submitted_at: string | null;
          created_at: string;
        }>,
      }));
    return tenantJson({
      data: (rows.results ?? []).map((r) => ({
        id: r.id,
        scaleId: r.scale_id,
        status: r.status,
        expiresAt: r.expires_at,
        submittedAt: r.submitted_at,
        createdAt: r.created_at,
      })),
      notice:
        "Para responder, use o link do questionário que a clínica enviou: ele é pessoal e vale até a data mostrada. As respostas vão para o prontuário e são lidas pelo médico na consulta.",
    });
  }

  if (view === "uploads") {
    const rows = await db
      .prepare(
        `SELECT id, kind, file_name, mime_type, size_bytes, seen_by_staff_at, created_at FROM family_uploads
          WHERE clinic_id = ? AND patient_id = ? ORDER BY created_at DESC LIMIT 100`,
      )
      .bind(clinicId, patientId)
      .all<{
        id: string;
        kind: string;
        file_name: string;
        mime_type: string;
        size_bytes: number;
        seen_by_staff_at: string | null;
        created_at: string;
      }>();
    return tenantJson({
      data: (rows.results ?? []).map((r) => ({
        id: r.id,
        kind: r.kind,
        fileName: r.file_name,
        mimeType: r.mime_type,
        sizeBytes: r.size_bytes,
        seenByStaffAt: r.seen_by_staff_at,
        createdAt: r.created_at,
      })),
    });
  }

  if (view === "evolution") {
    const chart = await buildEvolutionForPatient(
      db,
      context.env,
      clinicId,
      patientId,
    );
    return tenantJson({ data: chart, note: EVOLUTION_FAMILY_NOTE });
  }

  if (view === "news") {
    const enabled =
      (context.env as unknown as Record<string, unknown>)
        .FAMILY_NEWS_ENABLED === "true";
    let band: string | null = null;
    try {
      const patient = await db
        .prepare(
          `SELECT profile_encrypted FROM live_patients WHERE id = ? AND clinic_id = ? LIMIT 1`,
        )
        .bind(patientId, clinicId)
        .first<{ profile_encrypted: string }>();
      if (patient) {
        const profile = await decryptClinicalJson<{
          birthDate?: string | null;
        }>(
          context.env,
          clinicId,
          `patient-profile:${patientId}`,
          patient.profile_encrypted,
        );
        band = ageBandFor(profile.birthDate ?? "", new Date());
      }
    } catch {
      band = null;
    }
    return tenantJson({
      enabled,
      ageBand: band,
      // Sem fonte de temas por família: o filtro das Novidades é SÓ por
      // faixa etária (decisão registrada na PR do metadata MeSH, 19/12/2026).
      themes: [] as string[],
      feedUrl: "/data/novidades.json",
      notice: enabled
        ? "Novidades em Neuropediatria filtradas para a faixa etária da criança: só aparecem os itens cuja fonte (PubMed) traz marcação de idade compatível com a faixa dela."
        : "As novidades ainda não foram ligadas para esta clínica.",
    });
  }

  return tenantError("Visão inválida.", "VALIDATION_ERROR", 400);
};
