-- Changes actually reported/performed; not a prescription or a current medication list.
CREATE TABLE IF NOT EXISTS live_followup_timeline_changes (
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  patient_id TEXT NOT NULL,
  physician_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  id TEXT NOT NULL,
  change_encrypted TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  PRIMARY KEY (clinic_id,patient_id,physician_id,id),
  FOREIGN KEY (clinic_id,patient_id) REFERENCES live_patients(clinic_id,id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_live_followup_timeline_recording
  ON live_followup_timeline_changes(clinic_id,patient_id,physician_id,recorded_at);
