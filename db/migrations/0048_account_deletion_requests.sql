-- 0048: solicitação de exclusão de CONTA (usuário/clínica), caminho exigido
-- pelo Google Play (no app e por link web público /exclusao-de-conta).
--
-- Separada de live_deletion_requests de propósito: aquela é eliminação
-- clínica (escopo clinic/patient) executável pelo purge LGPD; reusá-la aqui
-- poderia apagar prontuário. Esta tabela só registra o pedido de exclusão
-- da conta e do acesso, com o mesmo workflow de governança
-- (requested → approved → processing → completed/rejected) e auditoria
-- metadata-only em saas_audit_log. Nada aqui apaga prontuário: a guarda
-- legal de 20 anos (Lei 13.787/2018, art. 6º) e a decisão definitiva de
-- eliminação seguem com o responsável/jurídico.
--
-- Aditiva e idempotente (CREATE ... IF NOT EXISTS), sem ler nem alterar
-- dado existente. response_due_at = requested_at + 15 dias (resposta ao
-- titular, LGPD art. 19, II), calculado pelo servidor na criação.

CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN (
    'requested','approved','processing','completed','rejected'
  )),
  requested_at DATETIME NOT NULL,
  response_due_at DATETIME NOT NULL,
  completed_at DATETIME,
  updated_at DATETIME NOT NULL
);

-- No máximo uma solicitação aberta por conta (idempotência no banco, além
-- da checagem no endpoint).
CREATE UNIQUE INDEX IF NOT EXISTS ux_account_deletion_requests_open_user
  ON account_deletion_requests(user_id)
  WHERE status IN ('requested','approved','processing');

CREATE INDEX IF NOT EXISTS idx_account_deletion_requests_status
  ON account_deletion_requests(status, requested_at DESC);
