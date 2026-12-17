-- 0052 — Pesquisa curta de satisfação pós-consulta (lacuna 21).
--
-- Aditiva (somente CREATE ... IF NOT EXISTS). Nada lê nem grava aqui enquanto
-- SATISFACTION_SURVEY_ENABLED não for "true" no ambiente do servidor.
--
-- Contrato:
--   - um link por consulta concluída, dentro da mensagem de conclusão que a
--     recepção envia; responde uma vez, vale 14 dias;
--   - respostas são internas (nunca publicadas como avaliação/depoimento) e
--     não têm dado de paciente ou responsável; comentário opcional cifrado;
--   - o token fica só como hash.
CREATE TABLE IF NOT EXISTS appointment_satisfaction_surveys (
  id TEXT PRIMARY KEY,
  appointment_id TEXT NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  provider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clinic_id TEXT NOT NULL,
  notification_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  answered_at TEXT,
  reception_rating INTEGER CHECK (reception_rating IS NULL OR reception_rating BETWEEN 1 AND 5),
  clarity_rating INTEGER CHECK (clarity_rating IS NULL OR clarity_rating BETWEEN 1 AND 5),
  recommend_score INTEGER CHECK (recommend_score IS NULL OR recommend_score BETWEEN 0 AND 10),
  comment_encrypted TEXT,
  CHECK ((answered_at IS NULL) = (reception_rating IS NULL AND clarity_rating IS NULL AND recommend_score IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_satisfaction_surveys_clinic
  ON appointment_satisfaction_surveys(clinic_id, provider_user_id, answered_at);
