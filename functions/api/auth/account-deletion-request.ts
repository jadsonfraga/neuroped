/**
 * Solicitação de exclusão de CONTA (usuário/clínica) — caminho exigido pelo
 * Google Play: dentro do app e pelo link web público /exclusao-de-conta.
 *
 * POST /api/auth/account-deletion-request
 *   Autenticado + senha atual (confirmação de identidade) + confirmação
 *   digitada "EXCLUIR". Registra o pedido em account_deletion_requests
 *   (migração 0048) com o workflow de governança existente
 *   (requested → approved → processing → completed/rejected), prazo de
 *   resposta de 15 dias (LGPD, art. 19, II) e auditoria metadata-only em
 *   saas_audit_log, no mesmo batch.
 *
 * GET /api/auth/account-deletion-request
 *   Devolve a solicitação mais recente do próprio usuário (ou null).
 *
 * O que esta rota NÃO faz, de propósito:
 *   - não desativa nem apaga a conta sozinha: o processamento (remover
 *     conta/acesso) é etapa posterior, após conferência;
 *   - não toca prontuário nem cria eliminação clínica
 *     (live_deletion_requests): a guarda legal de 20 anos do prontuário
 *     (Lei 13.787/2018, art. 6º) é preservada e a eliminação definitiva é
 *     decisão do responsável/jurídico, nunca automática aqui.
 */
import { getContextUser } from "./_authorization";
import { verifyPassword } from "./_crypto";
import { AUTH_INPUT_LIMITS } from "./_limits";
import { enforceLoginAbuseLimit, registerLoginAbuseFailure } from "./_rateLimit";
import { getUserById, json, type Env } from "./_shared";
import { prepareSaasAudit } from "../tenant/_core";
import { isPlainObject } from "../_request";

/** Resposta ao titular em até 15 dias (LGPD, art. 19, II). */
const RESPONSE_DAYS = 15;
/** Guarda legal do prontuário (Lei 13.787/2018, art. 6º). */
const CLINICAL_RECORD_RETENTION = {
  years: 20,
  basis: "Lei 13.787/2018, art. 6º (mínimo de 20 anos do último registro)",
} as const;
const OPEN_STATUSES = ["requested", "approved", "processing"] as const;

interface AccountDeletionRequestRow {
  id: string;
  status: string;
  requested_at: string;
  response_due_at: string;
  completed_at: string | null;
}

function present(row: AccountDeletionRequestRow, alreadyRequested = false) {
  return {
    id: row.id,
    status: row.status,
    requestedAt: row.requested_at,
    responseDueAt: row.response_due_at,
    completedAt: row.completed_at,
    responseDays: RESPONSE_DAYS,
    alreadyRequested,
    // A solicitação, sozinha, não apaga nada: conta/acesso são removidos no
    // processamento, após conferência; prontuário segue a guarda legal.
    physicalDeletionAutomatic: false,
    clinicalRecordRetention: CLINICAL_RECORD_RETENTION,
  };
}

/**
 * Bootstrap de runtime (mesmo padrão do aceite legal no cadastro): a tabela
 * da migração 0048 é criada se ainda não existir, para a página nunca ser
 * publicada sem o destino da solicitação. SQL idêntico ao da migração.
 */
async function ensureAccountDeletionTable(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS account_deletion_requests (
         id TEXT PRIMARY KEY,
         user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
         status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN (
           'requested','approved','processing','completed','rejected'
         )),
         requested_at DATETIME NOT NULL,
         response_due_at DATETIME NOT NULL,
         completed_at DATETIME,
         updated_at DATETIME NOT NULL
       )`,
    ),
    db.prepare(
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_account_deletion_requests_open_user
         ON account_deletion_requests(user_id)
         WHERE status IN ('requested','approved','processing')`,
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_account_deletion_requests_status
         ON account_deletion_requests(status, requested_at DESC)`,
    ),
  ]);
}

async function latestRequest(db: D1Database, userId: string): Promise<AccountDeletionRequestRow | null> {
  return db
    .prepare(
      `SELECT id, status, requested_at, response_due_at, completed_at
         FROM account_deletion_requests
        WHERE user_id = ?
        ORDER BY requested_at DESC LIMIT 1`,
    )
    .bind(userId)
    .first<AccountDeletionRequestRow>();
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { env } = context;
  const userContext = getContextUser(context);
  if (!env.DB) return json({ error: "Banco indisponível.", code: "DB_UNAVAILABLE" }, 503);
  if (!userContext) return json({ error: "Não autenticado.", code: "UNAUTHENTICATED" }, 401);
  try {
    await ensureAccountDeletionTable(env.DB);
    const row = await latestRequest(env.DB, userContext.id);
    return json({ request: row ? present(row) : null }, 200);
  } catch (error) {
    console.error("[auth/account-deletion-request.GET] DB error", error);
    return json({ error: "Não foi possível consultar a solicitação.", code: "DB_ERROR" }, 500);
  }
};

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { env, request } = context;
  const userContext = getContextUser(context);
  if (!env.DB) return json({ error: "Banco indisponível.", code: "DB_UNAVAILABLE" }, 503);
  if (!userContext) return json({ error: "Não autenticado.", code: "UNAUTHENTICATED" }, 401);

  const reservedE2EEmail = env.NEUROPED_E2E_EMAIL?.toLowerCase().trim();
  if (reservedE2EEmail && userContext.email.toLowerCase().trim() === reservedE2EEmail) {
    return json(
      { error: "Conta técnica não pode solicitar exclusão pelo fluxo humano.", code: "E2E_ACCOUNT_RESERVED" },
      403,
    );
  }

  const secret = env.NEUROPED_JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    return json({ error: "Autenticação não configurada.", code: "AUTH_NOT_CONFIGURED" }, 503);
  }

  try {
    const limit = await enforceLoginAbuseLimit(env, request, secret);
    if (limit) return limit;
  } catch {
    // O middleware global mantém limite por IP; indisponibilidade do bucket
    // auxiliar não torna a solicitação impossível (mesmo padrão da troca de senha).
  }

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return json({ error: "Corpo inválido.", code: "INVALID_JSON" }, 400);
  }
  if (!isPlainObject(parsed)) {
    return json({ error: "Corpo deve ser um objeto JSON.", code: "INVALID_JSON" }, 400);
  }

  const body = parsed as { currentPassword?: unknown; confirmation?: unknown };
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const confirmation = typeof body.confirmation === "string" ? body.confirmation.trim().toUpperCase() : "";
  if (!currentPassword || currentPassword.length > AUTH_INPUT_LIMITS.password) {
    return json({ error: "Informe a senha atual para confirmar sua identidade.", code: "VALIDATION_ERROR" }, 400);
  }
  if (confirmation !== "EXCLUIR") {
    return json(
      { error: "Digite EXCLUIR para confirmar a solicitação de exclusão da conta.", code: "CONFIRMATION_REQUIRED" },
      400,
    );
  }

  const user = await getUserById(env.DB, userContext.id);
  if (!user || !user.is_active || !user.password_hash) {
    return json({ error: "Conta indisponível.", code: "ACCOUNT_UNAVAILABLE" }, 409);
  }

  const currentValid = await verifyPassword(currentPassword, user.password_hash);
  if (!currentValid) {
    try {
      await registerLoginAbuseFailure(env, request, secret);
    } catch {
      // Sem material sensível em log; falha externa continua uniforme.
    }
    return json({ error: "Senha atual inválida.", code: "CURRENT_PASSWORD_INVALID" }, 401);
  }

  try {
    await ensureAccountDeletionTable(env.DB);
    const existing = await env.DB
      .prepare(
        `SELECT id, status, requested_at, response_due_at, completed_at
           FROM account_deletion_requests
          WHERE user_id = ? AND status IN ('requested','approved','processing')
          ORDER BY requested_at DESC LIMIT 1`,
      )
      .bind(user.id)
      .first<AccountDeletionRequestRow>();
    if (existing) return json(present(existing, true), 200);

    const id = crypto.randomUUID();
    const now = new Date();
    const requestedAt = now.toISOString();
    const responseDueAt = new Date(now.getTime() + RESPONSE_DAYS * 86_400_000).toISOString();
    const results = await env.DB.batch([
      env.DB
        .prepare(
          `INSERT INTO account_deletion_requests
             (id, user_id, status, requested_at, response_due_at, updated_at)
           VALUES (?, ?, 'requested', ?, ?, ?)`,
        )
        .bind(id, user.id, requestedAt, responseDueAt, requestedAt),
      prepareSaasAudit(
        env.DB,
        {
          clinicId: null,
          actorUserId: user.id,
          action: "account_deletion_request_create",
          targetType: "account_deletion_request",
          targetId: id,
          // Metadata-only: nenhum e-mail, nome ou conteúdo clínico.
          metadata: {
            status: "requested",
            responseDays: RESPONSE_DAYS,
            clinicalRecordRetentionYears: CLINICAL_RECORD_RETENTION.years,
            openStatuses: [...OPEN_STATUSES],
          },
        },
        true,
      ),
    ]);
    if (Number(results[0]?.meta?.changes ?? 0) !== 1 || Number(results[1]?.meta?.changes ?? 0) !== 1) {
      return json({ error: "A solicitação não foi persistida.", code: "DB_ERROR" }, 500);
    }
    return json(
      present({ id, status: "requested", requested_at: requestedAt, response_due_at: responseDueAt, completed_at: null }),
      201,
    );
  } catch (error) {
    // Corrida com outra solicitação aberta: o índice único parcial barra a
    // duplicata; devolve a existente em vez de erro.
    try {
      const existing = await latestRequest(env.DB, user.id);
      if (existing && (OPEN_STATUSES as readonly string[]).includes(existing.status)) {
        return json(present(existing, true), 200);
      }
    } catch {
      // Cai no erro genérico abaixo.
    }
    console.error("[auth/account-deletion-request.POST] DB error", error);
    return json({ error: "Não foi possível registrar a solicitação.", code: "DB_ERROR" }, 500);
  }
};
