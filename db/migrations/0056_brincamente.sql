-- 0056 — BrincaMente: liberação de brincadeiras pela equipe + relatos da família.
--
-- VERSIONADA, NÃO APLICADA EM PRODUÇÃO. Aplicar só antes de ligar a flag
-- BRINCAMENTE_ENABLED, após revisão do médico/responsável.
--
-- Modelo de confiança (mesmo padrão do Login da Família, 0053, e do
-- Seguimento Online, 0055):
--  1. a família NUNCA escolhe a criança: clinic_id + patient_id vêm da sessão
--     familiar resolvida no servidor (family_access_sessions);
--  2. brincadeira só aparece para a família se houver LIBERAÇÃO ativa da
--     equipe (recepção/equipe clínica, permissão brincamente.release) para
--     aquela criança — catálogo aberto não existe;
--  3. o relato é DESCRITIVO: taxonomia literal de cinco valores, tempo de
--     engajamento opcional (0–3600 s) e observação livre CIFRADA (nunca em
--     claro); nenhum escore, percentil ou classificação é armazenado;
--  4. deduplicação: client_request_id gerado pelo cliente é único por
--     criança — reenvio após timeout devolve o registro já gravado, sem
--     duplicar;
--  5. LGPD: exclusão do paciente apaga liberações e relatos em cascata
--     (mesmo padrão das tabelas da família na 0053); revogar a liberação
--     encerra novas brincadeiras sem apagar o histórico já registrado.
--
-- Rollback: DROP TABLE IF EXISTS live_brincamente_sessions;
--           DROP TABLE IF EXISTS live_brincamente_releases;
-- Migração aditiva: não altera nenhuma tabela existente.

CREATE TABLE IF NOT EXISTS live_brincamente_releases (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  patient_id TEXT NOT NULL,
  released_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  activity_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  FOREIGN KEY (clinic_id, patient_id) REFERENCES live_patients(clinic_id, id) ON DELETE CASCADE,
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_live_brincamente_releases_open
  ON live_brincamente_releases(clinic_id, patient_id, activity_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_live_brincamente_releases_patient
  ON live_brincamente_releases(clinic_id, patient_id, status, created_at);

CREATE TABLE IF NOT EXISTS live_brincamente_sessions (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  patient_id TEXT NOT NULL,
  credential_id TEXT REFERENCES family_access_credentials(id) ON DELETE SET NULL,
  release_id TEXT NOT NULL REFERENCES live_brincamente_releases(id) ON DELETE RESTRICT,
  activity_id TEXT NOT NULL,
  client_request_id TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('fez sem apoio','fez com apoio','recusou','sem oportunidade','não observado')),
  engagement_seconds INTEGER CHECK (engagement_seconds IS NULL OR (engagement_seconds >= 0 AND engagement_seconds <= 3600)),
  observation_encrypted TEXT,
  encryption_version TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (clinic_id, patient_id) REFERENCES live_patients(clinic_id, id) ON DELETE CASCADE,
  UNIQUE (clinic_id, patient_id, client_request_id),
  CHECK ((observation_encrypted IS NULL) = (encryption_version IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_live_brincamente_sessions_patient
  ON live_brincamente_sessions(clinic_id, patient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_live_brincamente_sessions_release
  ON live_brincamente_sessions(release_id, created_at);
