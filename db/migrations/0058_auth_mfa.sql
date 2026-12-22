-- 0058 — Segundo fator (TOTP) no login da equipe.
--
-- Aditiva (somente CREATE ... IF NOT EXISTS). Nenhuma conta muda de
-- comportamento até o próprio profissional ativar o segundo fator; a exigência
-- para toda a equipe fica atrás de AUTH_MFA_REQUIRED (desligada por padrão).
--
-- Contrato:
--   - o segredo TOTP fica cifrado com o keyring operacional (envelope v2, AAD
--     com o id da conta); nunca em claro, nunca em log;
--   - last_used_step impede reutilizar o mesmo código (replay);
--   - códigos de recuperação e o desafio de login ficam só como hash;
--   - o desafio vale 5 minutos e aceita no máximo 5 tentativas.
CREATE TABLE IF NOT EXISTS auth_mfa_factors (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  secret_encrypted TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','active')),
  last_used_step INTEGER,
  created_at TEXT NOT NULL,
  activated_at TEXT
);
CREATE TABLE IF NOT EXISTS auth_mfa_recovery_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  used_at TEXT,
  UNIQUE (user_id, code_hash)
);
CREATE INDEX IF NOT EXISTS idx_auth_mfa_recovery_codes_user
  ON auth_mfa_recovery_codes(user_id, used_at);
CREATE TABLE IF NOT EXISTS auth_mfa_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_auth_mfa_challenges_user
  ON auth_mfa_challenges(user_id, expires_at);
