-- 0053 — Login da família (6 meses): credencial gerada na consulta, área da
-- família com contato com o médico, diário entre consultas, envios de
-- exames/relatório da escola e lembretes de retorno.
--
-- VERSIONADA, NÃO APLICADA EM PRODUÇÃO. Aplicar só após revisão do médico/responsável.
--
-- Modelo de confiança (mesmo padrão do Portal da Família, 0034, e do intake
-- remoto, 0018):
--  1. a família não recebe membership; a credencial (login + código) é o
--     acesso, sempre vinculada a UM paciente de UMA clínica;
--  2. o código NUNCA é persistido: só o blind index por clínica (code_hash);
--     o texto claro é exibido uma única vez à equipe na geração;
--  3. validade: expires_at = data da consulta + 6 meses de calendário
--     (calculado em shared/family-access.ts). Expirada ou revogada, a
--     credencial não lê nem escreve nada — e as sessões morrem junto, porque
--     cada requisição revalida a credencial;
--  4. gerar de novo (nova consulta ou pedido da família) REVOGA a credencial
--     ativa anterior do paciente: só existe uma ativa por paciente;
--  5. conteúdo sensível (mensagens, diário, arquivos) fica cifrado
--     (content_encrypted / payload_encrypted / body_encrypted); a linha em
--     claro só tem metadados de acesso;
--  6. auditoria própria, só com metadados (sem nome, sem conteúdo, sem
--     código) — o ator família não é um usuário (mesma razão da 0023/0034);
--  7. NADA aqui agenda consulta: lembretes e mensagens só orientam a família
--     a falar com a recepção. Sem reserva de horário pela família.
--
-- Rollback: DROP TABLE IF EXISTS family_access_audit_log;
--           DROP TABLE IF EXISTS family_uploads;
--           DROP TABLE IF EXISTS family_diary_entries;
--           DROP TABLE IF EXISTS family_contact_messages;
--           DROP TABLE IF EXISTS family_access_sessions;
--           DROP TABLE IF EXISTS family_access_reveals;
--           DROP TABLE IF EXISTS family_access_credentials;
-- Migração aditiva: não altera nenhuma tabela existente.

CREATE TABLE IF NOT EXISTS family_access_credentials (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL REFERENCES live_patients(id) ON DELETE CASCADE,
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  consultation_ref TEXT,
  consultation_date TEXT NOT NULL CHECK (consultation_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  login TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  expires_at DATETIME NOT NULL,
  reminder_30_sent_at DATETIME,
  reminder_7_sent_at DATETIME,
  last_login_at DATETIME,
  revoked_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (login),
  UNIQUE (clinic_id, code_hash)
);
CREATE INDEX IF NOT EXISTS idx_family_access_patient
  ON family_access_credentials(clinic_id, patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_family_access_expiry
  ON family_access_credentials(status, expires_at);

-- Envelope de exibição única: quando a credencial nasce sozinha na conclusão
-- da consulta na agenda (operations), ninguém está olhando a tela do paciente
-- naquele instante. O código fica cifrado (nunca em claro) neste envelope, a
-- equipe o revela UMA vez na área do paciente e a leitura apaga o envelope.
-- Gerar de novo, revogar ou expirar descarta o envelope junto.
CREATE TABLE IF NOT EXISTS family_access_reveals (
  credential_id TEXT PRIMARY KEY REFERENCES family_access_credentials(id) ON DELETE CASCADE,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  code_encrypted TEXT NOT NULL,
  encryption_version TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS family_access_sessions (
  id TEXT PRIMARY KEY,
  credential_id TEXT NOT NULL REFERENCES family_access_credentials(id) ON DELETE CASCADE,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL REFERENCES live_patients(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME,
  UNIQUE (clinic_id, token_hash)
);
CREATE INDEX IF NOT EXISTS idx_family_access_session_credential
  ON family_access_sessions(credential_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS family_contact_messages (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL REFERENCES live_patients(id) ON DELETE CASCADE,
  credential_id TEXT REFERENCES family_access_credentials(id) ON DELETE SET NULL,
  author_type TEXT NOT NULL CHECK (author_type IN ('family','staff','system')),
  author_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  body_encrypted TEXT NOT NULL,
  encryption_version TEXT NOT NULL,
  reminder_kind TEXT CHECK (reminder_kind IS NULL OR reminder_kind IN ('retorno_30','retorno_7')),
  read_by_family_at DATETIME,
  read_by_staff_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_family_contact_thread
  ON family_contact_messages(clinic_id, patient_id, created_at ASC);

CREATE TABLE IF NOT EXISTS family_diary_entries (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL REFERENCES live_patients(id) ON DELETE CASCADE,
  credential_id TEXT REFERENCES family_access_credentials(id) ON DELETE SET NULL,
  entry_date TEXT NOT NULL CHECK (entry_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  payload_encrypted TEXT NOT NULL,
  encryption_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','voided')),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_family_diary_patient
  ON family_diary_entries(clinic_id, patient_id, entry_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS family_uploads (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  patient_id TEXT NOT NULL REFERENCES live_patients(id) ON DELETE CASCADE,
  credential_id TEXT REFERENCES family_access_credentials(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('exame','relatorio-escola')),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  content_encrypted TEXT NOT NULL,
  encryption_version TEXT NOT NULL,
  seen_by_staff_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_family_uploads_patient
  ON family_uploads(clinic_id, patient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS family_access_audit_log (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  credential_id TEXT,
  patient_id TEXT,
  action TEXT NOT NULL CHECK (action IN (
    'created','regenerated','revoked','login_ok','login_denied_expired',
    'login_denied_revoked','login_denied_invalid','session_denied_expired',
    'message_family','message_staff','reminder_30','reminder_7',
    'diary_entry','upload','logout','reveal_consumed','auto_generated'
  )),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_family_access_audit_credential
  ON family_access_audit_log(clinic_id, credential_id, created_at DESC);
