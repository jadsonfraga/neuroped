-- 0049 — Confirmação de presença pela família a partir do lembrete.
--
-- Aditiva (somente CREATE ... IF NOT EXISTS). Nada lê nem grava aqui enquanto
-- ATTENDANCE_CONFIRMATION_ENABLED não for "true" no ambiente do servidor.
--
-- Contrato:
--   - um link por lembrete gerado pela recepção para consulta CONFIRMADA;
--   - o link só registra "confirmo que vou" (confirmed_at). Remarcar ou
--     cancelar continua exclusivamente com a recepção;
--   - o token fica só como hash; o link vale para aquele horário
--     (starts_at_local) e até o início da consulta;
--   - nenhum dado de paciente ou responsável nesta tabela.
CREATE TABLE IF NOT EXISTS appointment_attendance_confirmations (
  id TEXT PRIMARY KEY,
  appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clinic_id TEXT NOT NULL,
  notification_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  starts_at_local TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_attendance_confirmations_appointment
  ON appointment_attendance_confirmations(clinic_id, provider_user_id, appointment_id, confirmed_at);
