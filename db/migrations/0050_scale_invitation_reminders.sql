-- 0050 — Lembrete por e-mail de questionário remoto ainda sem resposta (lacuna 7).
--
-- Aditiva (somente CREATE ... IF NOT EXISTS). Nada lê nem grava aqui enquanto
-- SCALE_INVITE_REMINDER_ENABLED não for "true" no ambiente do servidor.
--
-- Contrato:
--   - no máximo UM lembrete por convite, só para respondente "família" e só
--     se a equipe digitou o e-mail ao criar o convite (cifrado por clínica);
--   - o e-mail do lembrete não leva link, nome da criança, nome da escala nem
--     qualquer resultado: só avisa que há um questionário pendente e até quando
--     vale o link já recebido;
--   - sem reenvio automático: resultado incerto fica 'uncertain' e não repete.
CREATE TABLE IF NOT EXISTS live_scale_invitation_reminders (
  invitation_id TEXT PRIMARY KEY REFERENCES live_scale_invitations(id) ON DELETE CASCADE,
  clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  email_encrypted TEXT NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled','sending','sent','failed','uncertain','cancelled')),
  attempted_at TEXT,
  sent_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_live_scale_invitation_reminders_due
  ON live_scale_invitation_reminders(clinic_id, status, due_at);
