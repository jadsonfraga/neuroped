-- Agenda da recepção (chave `reception_agenda`): dados de cadastro da marcação
-- que a agenda ainda não guardava — data de nascimento da criança, particular
-- ou convênio (com o nome do convênio) e cidade.
--
-- Aditiva (só CREATE ... IF NOT EXISTS). Um registro por consulta, apagado com
-- ela. Data de nascimento, nome do convênio e cidade ficam cifrados com a
-- mesma chave operacional dos demais contatos da agenda; nenhum dado clínico.
CREATE TABLE IF NOT EXISTS appointment_registrations (
  appointment_id TEXT PRIMARY KEY REFERENCES appointments(id) ON DELETE CASCADE,
  clinic_id TEXT NOT NULL,
  provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  birth_date_encrypted TEXT,
  payer_kind TEXT CHECK (payer_kind IS NULL OR payer_kind IN ('particular','convenio')),
  payer_name_encrypted TEXT,
  city_encrypted TEXT,
  updated_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_appointment_registrations_scope
  ON appointment_registrations(provider_user_id, clinic_id);
