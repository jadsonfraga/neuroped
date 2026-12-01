import { TENANT_SYNC_EXPORT_LIMITS } from "../../../shared/tenantLifecycle";
import type { TenantEnv } from "./_core";
import { decryptClinicalJson } from "./_crypto";

export const FOLLOWUP_CLINICAL_TABLES = [
  "live_followup_agreements",
  "live_followup_timeline_changes",
] as const;

type FollowupTable = (typeof FOLLOWUP_CLINICAL_TABLES)[number];

export interface FollowupSchema {
  agreements: string | null;
  changes: string | null;
}

export interface FollowupCounts {
  agreements: number;
  changes: number;
  encrypted_bytes: number;
}

export interface FollowupAgreementExportRow {
  id: string;
  patient_id: string;
  appointment_id: string | null;
  physician_id: string;
  respondent: string;
  question_encrypted: string;
  created_at: string;
  due_at: string;
  workflow_status: string;
  delivery_status: string;
  delivery_at: string | null;
  answer_encrypted: string | null;
  answered_at: string | null;
  received_by: string | null;
  received_at: string | null;
  review_encrypted: string | null;
  reviewed_at: string | null;
}

export interface FollowupChangeExportRow {
  id: string;
  patient_id: string;
  physician_id: string;
  change_encrypted: string;
  recorded_at: string;
}

export function followupExportSchema(db: D1Database): D1PreparedStatement {
  return db.prepare(`SELECT
    (SELECT type FROM sqlite_master WHERE name = ? COLLATE NOCASE) AS agreements,
    (SELECT type FROM sqlite_master WHERE name = ? COLLATE NOCASE) AS changes`).bind(...FOLLOWUP_CLINICAL_TABLES);
}

export function prepareFollowupExport(
  db: D1Database, clinicId: string, schema: FollowupSchema, enforceSyncLimits: boolean,
) {
  // Only a table absent from the schema may use the empty projection. An
  // existing table with incompatible columns must fail the whole snapshot.
  const agreementsExist = schema.agreements === "table";
  const changesExist = schema.changes === "table";
  const counts = (table: FollowupTable, exists: boolean, encryptedLength: string) => exists
    ? `SELECT COUNT(*) AS n, COALESCE(SUM(${encryptedLength}), 0) AS bytes FROM ${table} WHERE clinic_id = ?`
    : "SELECT 0 AS n, 0 AS bytes";
  const countStatement = db.prepare(`WITH agreements AS (
    ${counts(FOLLOWUP_CLINICAL_TABLES[0], agreementsExist, "length(question_encrypted) + COALESCE(length(answer_encrypted), 0) + COALESCE(length(review_encrypted), 0)")}
  ), changes AS (
    ${counts(FOLLOWUP_CLINICAL_TABLES[1], changesExist, "length(change_encrypted)")}
  ) SELECT agreements.n AS agreements, changes.n AS changes,
           agreements.bytes + changes.bytes AS encrypted_bytes FROM agreements, changes`);
  const bindings = [agreementsExist, changesExist].filter(Boolean).map(() => clinicId);
  const count = bindings.length ? countStatement.bind(...bindings) : countStatement;
  // One extra row lets the collector detect overflow if the tenant grows
  // between the synchronous preflight and the transactional snapshot.
  const limit = enforceSyncLimits ? ` LIMIT ${TENANT_SYNC_EXPORT_LIMITS.otherRows + 1}` : "";
  const empty = db.prepare("SELECT NULL WHERE 0");
  return {
    count,
    agreements: agreementsExist ? db.prepare(`SELECT id, patient_id, appointment_id, physician_id, respondent,
      question_encrypted, created_at, due_at, workflow_status, delivery_status, delivery_at,
      answer_encrypted, answered_at, received_by, received_at, review_encrypted, reviewed_at
      FROM live_followup_agreements WHERE clinic_id = ? ORDER BY created_at, id${limit}`).bind(clinicId) : empty,
    changes: changesExist ? db.prepare(`SELECT id, patient_id, physician_id, change_encrypted, recorded_at
      FROM live_followup_timeline_changes WHERE clinic_id = ? ORDER BY recorded_at, patient_id, physician_id, id${limit}`).bind(clinicId) : empty,
  };
}

export async function decryptFollowupExport(
  env: TenantEnv, clinicId: string, agreements: FollowupAgreementExportRow[], changes: FollowupChangeExportRow[],
) {
  const [followupAgreements, followupTimelineChanges] = await Promise.all([
    Promise.all(agreements.map(async (row) => ({
      id: row.id,
      patientId: row.patient_id,
      appointmentId: row.appointment_id,
      physicianId: row.physician_id,
      respondent: row.respondent,
      question: await decryptClinicalJson<unknown>(env, clinicId, `followup-question:${row.id}`, row.question_encrypted),
      createdAt: row.created_at,
      dueAt: row.due_at,
      workflowStatus: row.workflow_status,
      deliveryStatus: row.delivery_status,
      deliveryAt: row.delivery_at,
      answer: row.answer_encrypted === null ? null : await decryptClinicalJson<unknown>(env, clinicId, `followup-answer:${row.id}`, row.answer_encrypted),
      answeredAt: row.answered_at,
      receivedByUserId: row.received_by,
      receivedAt: row.received_at,
      review: row.review_encrypted === null ? null : await decryptClinicalJson<unknown>(env, clinicId, `followup-review:${row.id}`, row.review_encrypted),
      reviewedAt: row.reviewed_at,
    }))),
    Promise.all(changes.map(async (row) => ({
      id: row.id,
      patientId: row.patient_id,
      physicianId: row.physician_id,
      recordedAt: row.recorded_at,
      details: await decryptClinicalJson<unknown>(env, clinicId, `followup-change:${row.patient_id}:${row.physician_id}:${row.id}`, row.change_encrypted),
    }))),
  ]);
  return { followupAgreements, followupTimelineChanges };
}
