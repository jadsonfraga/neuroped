/**
 * Exclusão de conta (Play): solicitação autenticada + página pública web.
 *
 * Harness real: db/schema.d1.sql + todas as migrações e o handler real de
 * /api/auth/account-deletion-request, com usuário 100% sintético. Cobre:
 *   1. sem autenticação → 401, nada gravado;
 *   2. senha atual errada → 401, nada gravado (confirmação de identidade);
 *   3. sem confirmação digitada → 400, nada gravado;
 *   4. solicitação válida → 201, status requested, resposta em até 15 dias,
 *      auditoria metadata-only, conta NÃO desativada e prontuário intocado
 *      (guarda de 20 anos — Lei 13.787/2018, art. 6º; eliminação definitiva
 *      é decisão do responsável, nunca automática aqui);
 *   5. segunda solicitação com uma aberta → idempotente, sem duplicar;
 *   6. GET devolve só a solicitação do próprio usuário;
 *   7. página pública /exclusao-de-conta registrada como rota pública e
 *      conhecida, explicando o que apaga, a retenção legal e o prazo;
 *   8. shared/legal.ts alinhado ao comportamento real (contato/lista de
 *      espera sem reserva, só a recepção agenda; Android/TWA; exclusão de
 *      conta), mantendo rascunho pendente de revisão jurídica.
 *
 * Rodar: node --import tsx tests/unit/account-deletion-request.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import {
  onRequestGet as deletionGet,
  onRequestPost as deletionPost,
} from "../../functions/api/auth/account-deletion-request";
import { hashPassword } from "../../functions/api/auth/_crypto";
import { LEGAL_DOCUMENTS, LEGAL_PENDING } from "../../shared/legal";

const SECRET = "unit-test-jwt-secret-with-32-plus-chars!";
const PASSWORD = "Senha-Sintetica-2026!x";

function fullSchema(): DatabaseSync {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = OFF;");
  raw.exec(readFileSync("db/schema.d1.sql", "utf8"));
  for (const nome of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    try {
      raw.exec(readFileSync(`db/migrations/${nome}`, "utf8"));
    } catch (erro) {
      assert.match(String(erro), /duplicate column name/i, `migração ${nome}: ${String(erro)}`);
    }
  }
  raw.exec("PRAGMA foreign_keys = ON;");
  return raw;
}

function makeDb(raw: DatabaseSync): D1Database {
  const prepare = (sql: string) => {
    const make = (args: unknown[]) => ({
      async first<T>() {
        return (raw.prepare(sql).get(...(args as never[])) as T | undefined) ?? null;
      },
      async run() {
        const info = raw.prepare(sql).run(...(args as never[]));
        return { meta: { changes: Number(info.changes) } };
      },
      async all<T>() {
        return { results: raw.prepare(sql).all(...(args as never[])) as T[] };
      },
    });
    return { bind: (...args: unknown[]) => make(args), ...make([]) };
  };
  return {
    prepare,
    async batch(statements: Array<{ run(): Promise<unknown> }>) {
      raw.exec("SAVEPOINT d1_batch");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        raw.exec("RELEASE d1_batch");
        return results;
      } catch (error) {
        raw.exec("ROLLBACK TO d1_batch; RELEASE d1_batch");
        throw error;
      }
    },
  } as unknown as D1Database;
}

type Row = Record<string, any>;
const raw = fullSchema();
const db = makeDb(raw);

const USER_ID = "user-sintetico-exclusao";
raw
  .prepare(
    `INSERT INTO users (id, name, email, role, is_active, password_hash)
     VALUES (?, 'Usuária Sintética', 'exclusao@example.test', 'professional', 1, ?)`,
  )
  .run(USER_ID, await hashPassword(PASSWORD));

const AUTH_USER = {
  id: USER_ID,
  email: "exclusao@example.test",
  name: "Usuária Sintética",
  role: "professional",
  mustChangePassword: false,
};

async function call(
  handler: typeof deletionPost,
  opts: { user?: typeof AUTH_USER | null; body?: Record<string, unknown> } = {},
) {
  const context = {
    env: { DB: db, NEUROPED_JWT_SECRET: SECRET },
    request: new Request("https://x.test/api/auth/account-deletion-request", {
      method: handler === deletionPost ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.9" },
      body: handler === deletionPost ? JSON.stringify(opts.body ?? {}) : undefined,
    }),
    params: {},
    data: opts.user ? { authUser: opts.user } : {},
    waitUntil: () => undefined,
    next: async () => new Response(null),
  } as unknown as Parameters<typeof deletionPost>[0];
  const response = await handler(context);
  return { status: response.status, body: (await response.json()) as Row };
}

const count = (sql: string, ...args: unknown[]) =>
  Number((raw.prepare(sql).get(...(args as never[])) as Row).n);

// ── 1. Sem autenticação ─────────────────────────────────────────────────────
{
  const result = await call(deletionPost, { body: { currentPassword: PASSWORD, confirmation: "EXCLUIR" } });
  assert.equal(result.status, 401);
  assert.equal(count(`SELECT COUNT(*) AS n FROM account_deletion_requests`), 0);
}

// ── 2. Senha atual errada ───────────────────────────────────────────────────
{
  const result = await call(deletionPost, {
    user: AUTH_USER,
    body: { currentPassword: "errada-123", confirmation: "EXCLUIR" },
  });
  assert.equal(result.status, 401);
  assert.equal(result.body.code, "CURRENT_PASSWORD_INVALID");
  assert.equal(count(`SELECT COUNT(*) AS n FROM account_deletion_requests`), 0);
}

// ── 3. Sem confirmação digitada ─────────────────────────────────────────────
{
  const result = await call(deletionPost, {
    user: AUTH_USER,
    body: { currentPassword: PASSWORD, confirmation: "sim" },
  });
  assert.equal(result.status, 400);
  assert.equal(count(`SELECT COUNT(*) AS n FROM account_deletion_requests`), 0);
}

// ── 4. Solicitação válida ───────────────────────────────────────────────────
let requestId: string;
{
  const result = await call(deletionPost, {
    user: AUTH_USER,
    body: { currentPassword: PASSWORD, confirmation: "EXCLUIR" },
  });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  assert.equal(result.body.status, "requested");
  assert.equal(result.body.responseDays, 15);
  assert.equal(result.body.physicalDeletionAutomatic, false);
  assert.match(String(result.body.clinicalRecordRetention?.basis ?? ""), /13\.787/);
  assert.equal(result.body.clinicalRecordRetention?.years, 20);
  requestId = result.body.id;
  assert.ok(requestId);

  const row = raw.prepare(`SELECT * FROM account_deletion_requests WHERE id = ?`).get(requestId) as Row;
  assert.equal(row.user_id, USER_ID);
  assert.equal(row.status, "requested");
  const dueMs = Date.parse(row.response_due_at) - Date.parse(row.requested_at);
  assert.equal(dueMs, 15 * 86_400_000, "prazo de resposta de 15 dias");

  // Auditoria metadata-only: sem e-mail, nome, senha ou conteúdo clínico.
  const audit = raw
    .prepare(`SELECT * FROM saas_audit_log WHERE action = 'account_deletion_request_create'`)
    .all() as Row[];
  assert.equal(audit.length, 1);
  assert.equal(audit[0].actor_user_id, USER_ID);
  assert.equal(audit[0].target_id, requestId);
  const metadata = String(audit[0].metadata_json ?? "");
  assert.ok(!/exclusao@example|Usuária|Senha/i.test(metadata), "auditoria sem dado pessoal");

  // Nada apagado nem desativado pela solicitação: conta segue ativa e
  // nenhuma solicitação de eliminação clínica foi criada.
  const user = raw.prepare(`SELECT is_active FROM users WHERE id = ?`).get(USER_ID) as Row;
  assert.equal(user.is_active, 1, "solicitação não desativa a conta sozinha");
  assert.equal(count(`SELECT COUNT(*) AS n FROM live_deletion_requests`), 0);
}

// ── 5. Idempotência com solicitação aberta ──────────────────────────────────
{
  const result = await call(deletionPost, {
    user: AUTH_USER,
    body: { currentPassword: PASSWORD, confirmation: "EXCLUIR" },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.id, requestId);
  assert.equal(result.body.alreadyRequested, true);
  assert.equal(count(`SELECT COUNT(*) AS n FROM account_deletion_requests`), 1);
}

// ── 6. GET só do próprio usuário ────────────────────────────────────────────
{
  const mine = await call(deletionGet, { user: AUTH_USER });
  assert.equal(mine.status, 200);
  assert.equal(mine.body.request?.id, requestId);
  assert.equal(mine.body.request?.status, "requested");

  const anon = await call(deletionGet, {});
  assert.equal(anon.status, 401);
}

// ── 7. Página pública e rotas ───────────────────────────────────────────────
{
  const app = readFileSync("client/src/App.tsx", "utf8");
  assert.match(app, /path="\/exclusao-de-conta"/, "rota /exclusao-de-conta em App.tsx");
  const known = readFileSync("client/src/security/knownRoutes.ts", "utf8");
  assert.ok(known.includes('"/exclusao-de-conta"'), "knownRoutes conhece /exclusao-de-conta");
  const publicRoutes = readFileSync("client/src/lib/publicRoutes.ts", "utf8");
  assert.ok(publicRoutes.includes('"/exclusao-de-conta"'), "/exclusao-de-conta é rota pública (link web do Play)");
  const split = readFileSync("scripts/guards/validate-public-split.mjs", "utf8");
  assert.ok(split.includes('"/exclusao-de-conta"'), "guard de rotas públicas conhece /exclusao-de-conta");

  const page = readFileSync("client/src/pages/exclusao-de-conta.tsx", "utf8");
  assert.match(page, /20 anos/, "página declara a guarda legal do prontuário");
  assert.match(page, /15 dias/, "página declara o prazo de resposta");
  assert.match(page, /conta e o acesso|conta\/acesso/i, "página diz o que apaga: conta/acesso");
  assert.match(page, /\/api\/auth\/account-deletion-request/, "página envia a solicitação autenticada");
  assert.match(page, /senha atual/i, "página pede confirmação de identidade");
  assert.ok(!/(?<!não )apaga(?:mos)? (?:o )?prontuário/i.test(page), "página não promete apagar prontuário");
}

// ── 8. Legal alinhado, sem declarar conformidade ────────────────────────────
{
  const privacy = LEGAL_DOCUMENTS.privacy_policy;
  const terms = LEGAL_DOCUMENTS.saas_terms;
  for (const doc of [privacy, terms]) {
    assert.equal(doc.status, "draft_pending_legal_review", `${doc.key} segue rascunho`);
    const text = doc.sections.flatMap((s) => s.paragraphs).join("\n");
    assert.ok(text.includes(LEGAL_PENDING), `${doc.key} mantém pendências jurídicas marcadas`);
    assert.ok(!/pedido de horário/i.test(text), `${doc.key} sem 'pedido de horário' (comportamento antigo)`);
    assert.ok(!/informados no agendamento/i.test(text), `${doc.key} sem agendamento público`);
  }
  const privacyText = privacy.sections.flatMap((s) => s.paragraphs).join("\n");
  assert.match(privacyText, /lista de espera/, "privacidade fala contato/lista de espera");
  assert.match(privacyText, /não reserva horário|sem reserva/i, "privacidade: sem reserva de horário");
  assert.match(privacyText, /recepção/, "privacidade: só a recepção agenda");
  assert.match(privacyText, /Android/, "privacidade cobre o app Android");
  assert.match(privacyText, /\/exclusao-de-conta/, "privacidade aponta o caminho de exclusão de conta");
  assert.match(privacyText, /20 anos/, "privacidade declara a guarda do prontuário");
}

// ── 9. Bootstrap de runtime: sem a 0048 aplicada, a rota cria a tabela ─────
{
  raw.exec(`DROP TABLE account_deletion_requests`);
  const result = await call(deletionGet, { user: AUTH_USER });
  assert.equal(result.status, 200);
  assert.equal(result.body.request, null);
  assert.equal(
    count(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='account_deletion_requests'`),
    1,
    "tabela recriada pelo bootstrap",
  );
  const again = await call(deletionPost, {
    user: AUTH_USER,
    body: { currentPassword: PASSWORD, confirmation: "EXCLUIR" },
  });
  assert.equal(again.status, 201, "solicitação funciona logo após o bootstrap");
}

console.log("account-deletion-request ok");
