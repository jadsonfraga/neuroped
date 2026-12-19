-- BrincaMente: atribuições da equipe e registros descritivos da família.
-- Aditivo. Flag de acesso no servidor; esta migração não habilita a funcionalidade.
-- As identificações compostas impedem vínculo acidental entre crianças ou clínicas.
-- Para reversão operacional: desligar flag e reverter código; preservar dados e
-- auditoria. Não reverter uma migração aplicada apagando as tabelas.

CREATE TABLE IF NOT EXISTS live_brincamente_assignments (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL,
  activity_id TEXT NOT NULL CHECK (length(activity_id) BETWEEN 1 AND 120),
  released_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  UNIQUE (id, clinic_id, patient_id),
  FOREIGN KEY (clinic_id, patient_id) REFERENCES live_patients(clinic_id,id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_brincamente_assignments_open
  ON live_brincamente_assignments(clinic_id, patient_id, activity_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_brincamente_assignments_patient
  ON live_brincamente_assignments(clinic_id, patient_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS live_brincamente_sessions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL,
  clinic_id TEXT NOT NULL,
  patient_id TEXT NOT NULL,
  request_id TEXT NOT NULL CHECK (length(request_id) BETWEEN 1 AND 120),
  outcome TEXT NOT NULL CHECK (outcome IN (
    'fez sem apoio', 'fez com apoio', 'recusou', 'sem oportunidade', 'não observado'
  )),
  engagement_seconds INTEGER CHECK (
    engagement_seconds IS NULL OR (typeof(engagement_seconds) = 'integer' AND engagement_seconds BETWEEN 0 AND 3600)
  ),
  observation_encrypted TEXT CHECK (observation_encrypted IS NULL OR length(observation_encrypted) > 0),
  created_at TEXT NOT NULL,
  UNIQUE (assignment_id, request_id),
  UNIQUE (id, clinic_id),
  FOREIGN KEY (assignment_id,clinic_id,patient_id)
    REFERENCES live_brincamente_assignments(id,clinic_id,patient_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_brincamente_sessions_patient
  ON live_brincamente_sessions(clinic_id, patient_id, created_at DESC, id DESC);

-- O ator família não tem user_id. Esta trilha é só um recibo de aceitação,
-- sem resultado, texto, credencial, identidade da criança ou chave de envio.
CREATE TABLE IF NOT EXISTS live_brincamente_family_audit (
  session_id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  accepted_at TEXT NOT NULL,
  FOREIGN KEY (session_id,clinic_id) REFERENCES live_brincamente_sessions(id,clinic_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_brincamente_family_audit_clinic
  ON live_brincamente_family_audit(clinic_id,accepted_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_brincamente_family_accepted
AFTER INSERT ON live_brincamente_sessions
BEGIN
  INSERT INTO live_brincamente_family_audit(session_id,clinic_id,accepted_at)
  VALUES (NEW.id,NEW.clinic_id,NEW.created_at);
END;
