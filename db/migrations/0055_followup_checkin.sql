-- Seguimento Online: programa periódico por criança + check-ins da família.
-- Candidato, não habilitado por padrão (flag FOLLOWUP_CHECKIN_ENABLED).
CREATE TABLE IF NOT EXISTS live_followup_programs (
 id TEXT PRIMARY KEY,
 clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
 patient_id TEXT NOT NULL,
 physician_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 frequency TEXT NOT NULL CHECK (frequency IN ('weekly','biweekly')),
 seizure_diary INTEGER NOT NULL DEFAULT 0 CHECK (seizure_diary IN (0,1)),
 access_proof TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','revoked')),
 created_at TEXT NOT NULL,
 next_due_at TEXT NOT NULL,
 FOREIGN KEY (clinic_id,patient_id) REFERENCES live_patients(clinic_id,id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_live_followup_programs_patient_open
 ON live_followup_programs(clinic_id,patient_id,physician_id) WHERE status IN ('active','paused');
CREATE INDEX IF NOT EXISTS idx_live_followup_programs_patient
 ON live_followup_programs(clinic_id,patient_id,physician_id,created_at);
CREATE TABLE IF NOT EXISTS live_followup_checkins (
 id TEXT PRIMARY KEY,
 program_id TEXT NOT NULL REFERENCES live_followup_programs(id) ON DELETE RESTRICT,
 clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
 patient_id TEXT NOT NULL,
 period_key TEXT NOT NULL,
 answers_encrypted TEXT NOT NULL,
 submitted_at TEXT NOT NULL,
 reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 reviewed_at TEXT,
 FOREIGN KEY (clinic_id,patient_id) REFERENCES live_patients(clinic_id,id) ON DELETE RESTRICT,
 UNIQUE (program_id,period_key),
 CHECK ((reviewed_by IS NULL) = (reviewed_at IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_live_followup_checkins_patient
 ON live_followup_checkins(clinic_id,patient_id,submitted_at);
CREATE INDEX IF NOT EXISTS idx_live_followup_checkins_program
 ON live_followup_checkins(program_id,submitted_at);
