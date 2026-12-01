-- Candidato, não habilitado por padrão.
CREATE UNIQUE INDEX IF NOT EXISTS ux_live_patients_clinic_patient_scope ON live_patients(clinic_id,id);
CREATE TABLE IF NOT EXISTS live_followup_agreements (
 id TEXT PRIMARY KEY,
 clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
 patient_id TEXT NOT NULL,
 appointment_id TEXT REFERENCES appointments(id) ON DELETE RESTRICT,
 physician_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 respondent TEXT NOT NULL CHECK (respondent IN ('teacher','family')),
 question_encrypted TEXT NOT NULL,
 access_proof TEXT NOT NULL,
 created_at TEXT NOT NULL,
 due_at TEXT NOT NULL,
 workflow_status TEXT NOT NULL DEFAULT 'pending' CHECK (workflow_status IN ('pending','awaiting_review','reviewed','revoked')),
 delivery_status TEXT NOT NULL DEFAULT 'not_sent' CHECK (delivery_status IN ('not_sent','copy_confirmed','send_failed','delivery_uncertain','manual_send_reported')),
 delivery_at TEXT,
 answer_encrypted TEXT,
 answered_at TEXT,
 received_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 received_at TEXT,
 review_encrypted TEXT,
 reviewed_at TEXT,
 FOREIGN KEY (clinic_id,patient_id) REFERENCES live_patients(clinic_id,id) ON DELETE RESTRICT,
 CHECK ((workflow_status IN ('awaiting_review','reviewed')) = (answer_encrypted IS NOT NULL AND answered_at IS NOT NULL)),
 CHECK ((workflow_status='reviewed') = (review_encrypted IS NOT NULL AND reviewed_at IS NOT NULL)),
 CHECK (received_at IS NULL OR answered_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_live_followup_patient ON live_followup_agreements(clinic_id,patient_id,physician_id,created_at);
CREATE INDEX IF NOT EXISTS idx_live_followup_receipts ON live_followup_agreements(clinic_id,physician_id,workflow_status,answered_at);
