import { getContextUser } from "../../auth/_authorization";
import { requireBillingEntitlement } from "../../billing/_guard";
import {
  familyAccessState,
  isValidDay,
  validateFamilyMessage,
} from "../../../../shared/family-access";
import { EVOLUTION_FAMILY_NOTE } from "../../../../shared/family-evolution";
import {
  cleanIntakeText,
  requireRemoteIntakeConfiguration,
} from "../../intake/_shared";
import {
  getClinicMembership,
  membershipCanReadClinical,
  membershipCanWriteClinical,
  prepareSaasAudit,
  tenantError,
  tenantJson,
  writeSaasAudit,
  type TenantEnv,
} from "../../tenant/_core";
import { archivedPatientInviteError, patientIsActiveInClinic } from "../../tenant/_activePatient";
import {
  currentClinicalEncryptionVersion,
  decryptClinicalJson,
  encryptClinicalJson,
} from "../../tenant/_crypto";
import {
  buildEvolutionForPatient,
  consumeFamilyReveal,
  familyAudit,
  generateFamilyCredential,
  materializeDueReminders,
  patientBelongsToClinic,
  type FamilyCredentialRow,
} from "../../family-access/_shared";

const OPAQUE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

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

interface GuardOk {
  user: NonNullable<ReturnType<typeof getContextUser>>;
  clinicId: string;
  patientId: string;
}

async function guard(
  context: { env: TenantEnv; request: Request; data?: unknown },
  input: { clinicId: string; patientId: string },
  write: boolean,
): Promise<{ ok: true; value: GuardOk } | { ok: false; response: Response }> {
  const db = context.env.DB;
  const user = getContextUser(context);
  if (!db)
    return {
      ok: false,
      response: tenantError(
        "Banco LIVE não configurado.",
        "SAAS_DB_NOT_CONFIGURED",
        503,
      ),
    };
  if (!user)
    return {
      ok: false,
      response: tenantError("Não autenticado.", "UNAUTHENTICATED", 401),
    };
  const configError = requireRemoteIntakeConfiguration(context.env);
  if (configError) return { ok: false, response: configError };
  if (!input.clinicId || !OPAQUE_ID.test(input.patientId)) {
    return {
      ok: false,
      response: tenantError(
        "clinicId e patientId válidos são obrigatórios.",
        "VALIDATION_ERROR",
        400,
      ),
    };
  }
  const membership = await getClinicMembership(db, input.clinicId, user);
  const allowed =
    membership &&
    (write
      ? membershipCanWriteClinical(membership)
      : membershipCanReadClinical(membership));
  if (!allowed)
    return {
      ok: false,
      response: tenantError(
        "Acesso clínico negado para esta clínica.",
        "TENANT_FORBIDDEN",
        403,
      ),
    };
  const billingError = await requireBillingEntitlement(
    db,
    user.id,
    input.clinicId,
    "clinical",
  );
  if (billingError) return { ok: false, response: billingError };
  if (!(await patientBelongsToClinic(db, input.clinicId, input.patientId))) {
    return {
      ok: false,
      response: tenantError(
        "Paciente não encontrado nesta clínica.",
        "PATIENT_NOT_FOUND",
        404,
      ),
    };
  }
  return {
    ok: true,
    value: { user, clinicId: input.clinicId, patientId: input.patientId },
  };
}

function credentialView(row: FamilyCredentialRow, now = new Date()) {
  return {
    id: row.id,
    login: row.login,
    consultationDate: row.consultation_date,
    status: familyAccessState(
      { status: row.status, expiresAt: row.expires_at },
      now,
    ),
    expiresAt: row.expires_at,
    lastLoginAt: row.last_login_at,
    reminder30SentAt: row.reminder_30_sent_at,
    reminder7SentAt: row.reminder_7_sent_at,
    createdAt: row.created_at,
  };
}

async function listCredentials(
  db: D1Database,
  clinicId: string,
  patientId: string,
): Promise<FamilyCredentialRow[]> {
  const rows = await db
    .prepare(
      `SELECT id, clinic_id, patient_id, consultation_date, login, code_hash, status, expires_at,
              reminder_30_sent_at, reminder_7_sent_at, last_login_at, created_at
         FROM family_access_credentials WHERE clinic_id = ? AND patient_id = ?
        ORDER BY created_at DESC LIMIT 20`,
    )
    .bind(clinicId, patientId)
    .all<FamilyCredentialRow>();
  return rows.results ?? [];
}

/** GET: metadados da credencial, conversa, diário, envios ou gráfico — sempre do paciente pedido, com tenant no predicado. */
export const onRequestGet: PagesFunction<TenantEnv> = async (context) => {
  const url = new URL(context.request.url);
  const clinicId = cleanIntakeText(url.searchParams.get("clinicId"), 80);
  const patientId = cleanIntakeText(url.searchParams.get("patientId"), 120);
  const checked = await guard(context, { clinicId, patientId }, false);
  if (!checked.ok) return checked.response;
  const db = context.env.DB!;
  const view = url.searchParams.get("view") ?? "credentials";

  if (view === "credentials") {
    const rows = await listCredentials(db, clinicId, patientId);
    const revealRows = await db
      .prepare(
        `SELECT credential_id FROM family_access_reveals WHERE clinic_id = ?`,
      )
      .bind(clinicId)
      .all<{ credential_id: string }>()
      .catch(() => ({ results: [] as Array<{ credential_id: string }> }));
    const revealPending = new Set(
      (revealRows.results ?? []).map((r) => r.credential_id),
    );
    const unseenUploads = await db
      .prepare(
        `SELECT COUNT(*) AS n FROM family_uploads WHERE clinic_id = ? AND patient_id = ? AND seen_by_staff_at IS NULL`,
      )
      .bind(clinicId, patientId)
      .first<{ n: number }>()
      .catch(() => ({ n: 0 }));
    const unreadMessages = await db
      .prepare(
        `SELECT COUNT(*) AS n FROM family_contact_messages WHERE clinic_id = ? AND patient_id = ? AND author_type = 'family' AND read_by_staff_at IS NULL`,
      )
      .bind(clinicId, patientId)
      .first<{ n: number }>()
      .catch(() => ({ n: 0 }));
    return tenantJson({
      data: rows.map((r) => ({
        ...credentialView(r),
        revealPending: revealPending.has(r.id),
      })),
      unseenUploads: Number(unseenUploads?.n ?? 0),
      unreadFamilyMessages: Number(unreadMessages?.n ?? 0),
    });
  }

  if (view === "messages") {
    const rows = await db
      .prepare(
        `SELECT id, author_type, body_encrypted, reminder_kind, created_at FROM family_contact_messages
          WHERE clinic_id = ? AND patient_id = ? ORDER BY created_at ASC, id ASC LIMIT 200`,
      )
      .bind(clinicId, patientId)
      .all<{
        id: string;
        author_type: string;
        body_encrypted: string;
        reminder_kind: string | null;
        created_at: string;
      }>();
    const data = [];
    for (const row of rows.results ?? []) {
      try {
        const body = await decryptClinicalJson<string>(
          context.env,
          clinicId,
          `family-contact-message:${row.id}`,
          row.body_encrypted,
        );
        data.push({
          id: row.id,
          authorType: row.author_type,
          body,
          reminderKind: row.reminder_kind,
          createdAt: row.created_at,
        });
      } catch {
        // Mensagem ilegível é omitida.
      }
    }
    await db
      .prepare(
        `UPDATE family_contact_messages SET read_by_staff_at = COALESCE(read_by_staff_at, ?) WHERE clinic_id = ? AND patient_id = ? AND author_type = 'family'`,
      )
      .bind(new Date().toISOString(), clinicId, patientId)
      .run();
    return tenantJson({ data });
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
        // Registro ilegível é omitido.
      }
    }
    return tenantJson({ data });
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
    const unseen = (rows.results ?? []).filter(
      (r) => !r.seen_by_staff_at,
    ).length;
    if (unseen > 0) {
      await db
        .prepare(
          `UPDATE family_uploads SET seen_by_staff_at = ? WHERE clinic_id = ? AND patient_id = ? AND seen_by_staff_at IS NULL`,
        )
        .bind(new Date().toISOString(), clinicId, patientId)
        .run();
    }
    return tenantJson({
      data: (rows.results ?? []).map((r) => ({
        id: r.id,
        kind: r.kind,
        fileName: r.file_name,
        mimeType: r.mime_type,
        sizeBytes: r.size_bytes,
        isNew: !r.seen_by_staff_at,
        createdAt: r.created_at,
      })),
      unseenCount: unseen,
    });
  }

  if (view === "upload-file") {
    // Download do envio da família pela equipe: tenant + paciente no
    // predicado final; o arquivo só existe cifrado e é decifrado aqui.
    const uploadId = cleanIntakeText(url.searchParams.get("uploadId"), 120);
    if (!uploadId || !OPAQUE_ID.test(uploadId))
      return tenantError("Envio não encontrado.", "NOT_FOUND", 404);
    const row = await db
      .prepare(
        `SELECT id, file_name, mime_type, content_encrypted FROM family_uploads
          WHERE id = ? AND clinic_id = ? AND patient_id = ? LIMIT 1`,
      )
      .bind(uploadId, clinicId, patientId)
      .first<{
        id: string;
        file_name: string;
        mime_type: string;
        content_encrypted: string;
      }>();
    if (!row) return tenantError("Envio não encontrado.", "NOT_FOUND", 404);
    try {
      const payload = await decryptClinicalJson<{
        fileName: string;
        mimeType: string;
        contentBase64: string;
      }>(context.env, clinicId, `family-upload:${row.id}`, row.content_encrypted);
      return tenantJson({
        data: {
          id: row.id,
          fileName: row.file_name,
          mimeType: row.mime_type,
          contentBase64: payload.contentBase64,
        },
      });
    } catch {
      return tenantError(
        "Arquivo ilegível: peça à família que envie de novo.",
        "FAMILY_UPLOAD_UNREADABLE",
        422,
      );
    }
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

  return tenantError("Visão inválida.", "VALIDATION_ERROR", 400);
};

/**
 * POST: gera (ou gera de novo) a credencial na consulta; responde a família na
 * conversa; ou roda a varredura de lembretes da clínica.
 */
export const onRequestPost: PagesFunction<TenantEnv> = async (context) => {
  const body = await readJson(context.request);
  if (!body) return tenantError("Corpo JSON inválido.", "INVALID_JSON", 400);
  const view =
    new URL(context.request.url).searchParams.get("view") ?? "generate";
  const db = context.env.DB;
  if (!db)
    return tenantError(
      "Banco LIVE não configurado.",
      "SAAS_DB_NOT_CONFIGURED",
      503,
    );

  if (view === "reminders") {
    const clinicId = cleanIntakeText(body.clinicId, 80);
    const user = getContextUser(context);
    if (!user) return tenantError("Não autenticado.", "UNAUTHENTICATED", 401);
    const configError = requireRemoteIntakeConfiguration(context.env);
    if (configError) return configError;
    const membership = await getClinicMembership(db, clinicId, user);
    if (!membership || !membershipCanWriteClinical(membership)) {
      return tenantError(
        "Acesso clínico negado para esta clínica.",
        "TENANT_FORBIDDEN",
        403,
      );
    }
    const billingError = await requireBillingEntitlement(
      db,
      user.id,
      clinicId,
      "clinical",
    );
    if (billingError) return billingError;
    const rows = await db
      .prepare(
        `SELECT c.id, c.clinic_id, c.patient_id, c.consultation_date, c.login, c.code_hash, c.status, c.expires_at,
                c.reminder_30_sent_at, c.reminder_7_sent_at, c.last_login_at, c.created_at, cl.name AS clinic_name
           FROM family_access_credentials c JOIN clinics cl ON cl.id = c.clinic_id
          WHERE c.clinic_id = ? AND c.status = 'active' AND cl.status = 'active' LIMIT 500`,
      )
      .bind(clinicId)
      .all<FamilyCredentialRow & { clinic_name: string }>();
    let sent = 0;
    for (const row of rows.results ?? []) {
      const made = await materializeDueReminders(
        db,
        context.env,
        row,
        row.clinic_name,
      );
      sent += made.length;
    }
    return tenantJson({
      remindersSent: sent,
      credentialsChecked: (rows.results ?? []).length,
    });
  }

  const clinicId = cleanIntakeText(body.clinicId, 80);
  const patientId = cleanIntakeText(body.patientId, 120);
  const checked = await guard(context, { clinicId, patientId }, true);
  if (!checked.ok) return checked.response;

  if (view === "messages") {
    const validated = validateFamilyMessage(body.body);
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
    const active = await listCredentials(db, clinicId, patientId);
    await db.batch([
      db
        .prepare(
          `INSERT INTO family_contact_messages
             (id, clinic_id, patient_id, credential_id, author_type, author_user_id, body_encrypted, encryption_version, created_at)
           VALUES (?, ?, ?, ?, 'staff', ?, ?, ?, ?)`,
        )
        .bind(
          id,
          clinicId,
          patientId,
          active[0]?.id ?? null,
          checked.value.user.id,
          encrypted,
          currentClinicalEncryptionVersion(context.env),
          nowIso,
        ),
      db
        .prepare(
          `INSERT INTO family_access_audit_log (id, clinic_id, credential_id, patient_id, action, created_at) VALUES (?, ?, ?, ?, 'message_staff', ?)`,
        )
        .bind(
          crypto.randomUUID(),
          clinicId,
          active[0]?.id ?? null,
          patientId,
          nowIso,
        ),
    ]);
    return tenantJson({ id, createdAt: nowIso }, 201);
  }

  if (view === "reveal") {
    const credentialId = cleanIntakeText(body.credentialId, 120);
    if (!OPAQUE_ID.test(credentialId))
      return tenantError("Credencial inválida.", "VALIDATION_ERROR", 400);
    const code = await consumeFamilyReveal(
      db,
      context.env,
      clinicId,
      credentialId,
    );
    if (!code)
      return tenantError(
        "Não há código aguardando entrega para este acesso (já foi exibido ou o acesso foi gerado manualmente).",
        "REVEAL_NOT_AVAILABLE",
        404,
      );
    await familyAudit(db, clinicId, credentialId, patientId, "reveal_consumed");
    return tenantJson({
      credentialId,
      code,
      codeNotice:
        "O código é exibido uma única vez e o envelope foi apagado. Entregue à família agora.",
    });
  }

  // view === "generate" (padrão): nasce a credencial da consulta.
  const consultationDate = cleanIntakeText(body.consultationDate, 10);
  if (!isValidDay(consultationDate)) {
    return tenantError(
      "Informe a data da consulta (formato AAAA-MM-DD).",
      "VALIDATION_ERROR",
      400,
    );
  }
  const consultationRef = cleanIntakeText(body.consultationRef, 120) || null;
  if (!(await patientIsActiveInClinic(db, clinicId, patientId))) return archivedPatientInviteError();
  try {
    const generated = await generateFamilyCredential(db, context.env, {
      clinicId,
      patientId,
      createdByUserId: checked.value.user.id,
      consultationDate,
      consultationRef,
    });
    await writeSaasAudit(db, {
      clinicId,
      actorUserId: checked.value.user.id,
      action: generated.replaced
        ? "family_access_regenerate"
        : "family_access_create",
      targetType: "family_access_credential",
      targetId: generated.id,
      metadata: { consultationDate, replaced: generated.replaced },
    }).catch(() => undefined);
    return tenantJson(
      {
        id: generated.id,
        login: generated.login,
        code: generated.code,
        expiresAt: generated.expiresAt,
        consultationDate: generated.consultationDate,
        replaced: generated.replaced,
        codeNotice:
          "O código é exibido uma única vez e não é armazenado em texto claro. Entregue o login e o código à família; o app não envia nada.",
      },
      201,
    );
  } catch (error) {
    console.error("[live.family-access.POST] generate failure", error);
    return tenantError(
      "Não foi possível gerar o acesso da família.",
      "FAMILY_ACCESS_CREATE_FAILED",
      500,
    );
  }
};

/** PATCH: revoga a credencial (a família perde o acesso na hora, sessões inclusas). */
export const onRequestPatch: PagesFunction<TenantEnv> = async (context) => {
  const body = await readJson(context.request);
  if (!body) return tenantError("Corpo JSON inválido.", "INVALID_JSON", 400);
  const clinicId = cleanIntakeText(body.clinicId, 80);
  const patientId = cleanIntakeText(body.patientId, 120);
  const credentialId = cleanIntakeText(body.credentialId, 120);
  if (!OPAQUE_ID.test(credentialId) || body.action !== "revoke")
    return tenantError("Ação inválida.", "VALIDATION_ERROR", 400);
  const checked = await guard(context, { clinicId, patientId }, true);
  if (!checked.ok) return checked.response;
  const db = context.env.DB!;
  const nowIso = new Date().toISOString();
  const results = await db.batch([
    db
      .prepare(
        `UPDATE family_access_credentials SET status = 'revoked', revoked_at = ?
          WHERE id = ? AND clinic_id = ? AND patient_id = ? AND status = 'active'`,
      )
      .bind(nowIso, credentialId, clinicId, patientId),
    prepareSaasAudit(
      db,
      {
        clinicId,
        actorUserId: checked.value.user.id,
        action: "family_access_revoke",
        targetType: "family_access_credential",
        targetId: credentialId,
      },
      true,
    ),
  ]);
  if ((results[0]?.meta?.changes ?? 0) !== 1)
    return tenantError(
      "Acesso não encontrado ou já cancelado.",
      "ACCESS_NOT_ACTIVE",
      404,
    );
  await familyAudit(db, clinicId, credentialId, patientId, "revoked");
  return tenantJson({ id: credentialId, status: "revoked" });
};
