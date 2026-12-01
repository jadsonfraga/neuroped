/**
 * Provisionamento administrativo das fixtures sintéticas da homologação LGPD.
 *
 * Em vez de só conferir o SQL, executa o SQL gerado sobre o schema real
 * (db/schema.d1.sql + todas as migrações) e prova, com handlers reais, as
 * mesmas pré-condições que scripts/ops/lgpd-production-smoke.mjs exige:
 * login de profissional não-admin, uma única clínica por conta, titular
 * único, entitlement clínico ativo (trial criado pelo gatilho 0015 a cada
 * clínica, como para qualquer clínica real), tabelas clínicas vazias e, por fim, o
 * payload REAL de exportação aceito por syntheticFixtureProof.
 *
 * Só dados sintéticos. Rodar: node --import tsx tests/unit/lgpd-smoke-provision.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequestPost as loginPost } from "../../functions/api/auth/login";
import { onRequestGet as tenantsGet } from "../../functions/api/tenants/index";
import { onRequestPost as patientsPost } from "../../functions/api/live/patients/index";
import { collectTenantExportPayload } from "../../functions/api/tenant/_exportPayload";
import { syntheticFixtureProof } from "../../functions/api/live/governance/_productionProof";
import { hashPassword } from "../../functions/api/auth/_crypto";
import {
  Blocked,
  CONFIRMATION,
  SIDES,
  buildProvisioningSql,
  TRIAL_TRIGGER_SQL,
  conflictCountsSql,
  deriveId,
  fixtureNames,
  readInputs,
  sqlLiteral,
  verifySql,
  type Side,
} from "../../scripts/ops/lgpd-smoke-provision";

const NONCE = "abcd1234efgh";
const SECRET = "provision-test-jwt-secret-com-32-chars!";
const PASSWORDS: Record<Side, string> = {
  red: "Fixture-Red-Sintetica-1!",
  blue: "Fixture-Blue-Sintetica-2!",
};
const EMAILS: Record<Side, string> = {
  red: "fixture-red@teste.invalid",
  blue: "fixture-blue@teste.invalid",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ── Identificadores determinísticos ─────────────────────────────────────────
{
  const kinds = ["user", "clinic", "audit-create", "audit-provision"] as const;
  const seen = new Set<string>();
  for (const side of SIDES) {
    for (const kind of kinds) {
      const id = deriveId(kind, side, NONCE);
      assert.match(id, UUID, `${kind}/${side} é UUID`);
      assert.equal(id, deriveId(kind, side, NONCE), "determinístico");
      seen.add(id);
    }
  }
  assert.equal(seen.size, kinds.length * SIDES.length, "todos distintos");
  assert.notEqual(deriveId("clinic", "red", NONCE), deriveId("clinic", "red", "zzzz9999yyyy"), "nonce muda o ID");
}

// ── Validação de entradas (fail-closed) ─────────────────────────────────────
const goodEnv = (): Record<string, string> => ({
  GITHUB_REF: "refs/heads/main",
  LGPD_PROVISION_CONFIRM: CONFIRMATION,
  GITHUB_SHA: "a".repeat(40),
  LGPD_SMOKE_NONCE: NONCE,
  CLOUDFLARE_ACCOUNT_ID: "b".repeat(32),
  CLOUDFLARE_API_TOKEN: "token-de-teste-nao-real",
  LGPD_SMOKE_RED_EMAIL: EMAILS.red,
  LGPD_SMOKE_RED_PASSWORD: PASSWORDS.red,
  LGPD_SMOKE_BLUE_EMAIL: EMAILS.blue,
  LGPD_SMOKE_BLUE_PASSWORD: PASSWORDS.blue,
});
const codeOf = (env: Record<string, string>): string => {
  try {
    readInputs(env);
    return "OK";
  } catch (error) {
    assert.ok(error instanceof Blocked, "só falhas controladas");
    return error.code;
  }
};
{
  assert.equal(codeOf(goodEnv()), "OK");
  assert.equal(codeOf({ ...goodEnv(), GITHUB_REF: "refs/heads/outra" }), "EXPLICIT_MAIN_CONFIRMATION_REQUIRED");
  assert.equal(codeOf({ ...goodEnv(), LGPD_PROVISION_CONFIRM: "sim" }), "EXPLICIT_MAIN_CONFIRMATION_REQUIRED");
  assert.equal(codeOf({ ...goodEnv(), LGPD_SMOKE_NONCE: "CURTO" }), "INVALID_SCOPE");
  assert.equal(codeOf({ ...goodEnv(), LGPD_SMOKE_RED_PASSWORD: "fraca" }), "WEAK_FIXTURE_PASSWORD");
  assert.equal(codeOf({ ...goodEnv(), LGPD_SMOKE_BLUE_EMAIL: EMAILS.red }), "FIXTURE_PAIR_INVALID");
  assert.equal(codeOf({ ...goodEnv(), LGPD_SMOKE_RED_EMAIL: "com espaco@x.com" }), "INVALID_FIXTURE_EMAIL");
  assert.equal(codeOf({ ...goodEnv(), NEUROPED_E2E_EMAIL: EMAILS.blue }), "TECHNICAL_IDENTITY_FORBIDDEN");
  assert.equal(
    codeOf({ ...goodEnv(), LGPD_SMOKE_RED_CLINIC_ID: deriveId("clinic", "red", NONCE) }),
    "OK",
    "variável de clínica coerente com o nonce é aceita",
  );
  assert.equal(
    codeOf({ ...goodEnv(), LGPD_SMOKE_RED_CLINIC_ID: deriveId("clinic", "blue", NONCE) }),
    "CLINIC_ID_VARIABLE_MISMATCH",
    "variável de clínica trocada é recusada",
  );
  assert.equal(codeOf({ ...goodEnv(), LGPD_SMOKE_RED_CLINIC_ID: "nao-e-uuid" }), "INVALID_CLINIC_ID_VARIABLE");
  assert.throws(() => sqlLiteral("x'; DROP TABLE users; --"), /UNSAFE_SQL_LITERAL/);
}

// ── Banco real (schema + todas as migrações) ────────────────────────────────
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

function makeDb(database: DatabaseSync): D1Database {
  const prepare = (sql: string) => {
    const make = (args: unknown[]) => ({
      async first<T>() {
        return (database.prepare(sql).get(...(args as never[])) as T | undefined) ?? null;
      },
      async executeBatch() {
        const statement = database.prepare(sql);
        if (statement.columns().length) return { success: true, results: statement.all(...(args as never[])), meta: {} };
        return this.run();
      },
      async run() {
        const info = database.prepare(sql).run(...(args as never[]));
        return { meta: { changes: Number(info.changes) } };
      },
      async all<T>() {
        return { results: database.prepare(sql).all(...(args as never[])) as T[] };
      },
    });
    return { bind: (...args: unknown[]) => make(args), ...make([]) };
  };
  return {
    prepare,
    async batch(statements: Array<{ executeBatch(): Promise<unknown> }>) {
      database.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.executeBatch());
        database.exec("COMMIT");
        return results;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}
const db = makeDb(raw);
const env = {
  DB: db,
  NEUROPED_JWT_SECRET: SECRET,
  CLINICAL_LIVE_ENABLED: "true",
  CLINICAL_DATA_KEY: "chave-clinica-de-teste-com-32-chars!",
  CLINICAL_INDEX_KEY: "chave-indice-de-teste-com-32-caracteres",
};
interface Sessao {
  id: string;
  email: string;
  name: string;
  role: string;
  mustChangePassword: boolean;
}
const ctx = (request: Request, user: Sessao | null) =>
  ({
    env,
    request,
    params: {},
    data: user ? { authUser: user } : {},
    waitUntil: () => undefined,
    next: async () => new Response(null),
  }) as never;
const req = (url: string, method: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

// ── Estado inicial: sem alvos; o check de conflito enxerga zero ─────────────
const count = (sql: string): Record<string, number> => raw.prepare(sql).get() as Record<string, number>;
assert.equal(
  count(TRIAL_TRIGGER_SQL).n,
  1,
  "pré-condição: o gatilho que cria o trial existe no schema real",
);
assert.deepEqual(
  Object.values(count(conflictCountsSql(NONCE, [EMAILS.red, EMAILS.blue]))),
  [0, 0, 0, 0, 0],
  "antes: nenhum alvo existe",
);

// ── Provisionamento ─────────────────────────────────────────────────────────
const records = await Promise.all(
  SIDES.map(async (side) => ({ side, email: EMAILS[side], passwordHash: await hashPassword(PASSWORDS[side]) })),
);
const sql = buildProvisioningSql(NONCE, records, new Date());
for (const side of SIDES) {
  assert.equal(sql.includes(PASSWORDS[side]), false, "senha em texto claro jamais entra no SQL");
}
raw.exec(sql);

assert.ok(
  Object.values(count(conflictCountsSql(NONCE, [EMAILS.red, EMAILS.blue]))).every((n) => n > 0),
  "depois: o check de conflito passa a enxergar os alvos (a recusa é efetiva)",
);
const before = JSON.stringify(count("SELECT (SELECT COUNT(*) FROM users) AS u, (SELECT COUNT(*) FROM clinics) AS c, (SELECT COUNT(*) FROM billing_customers) AS b"));
assert.throws(() => raw.exec(sql), "segunda execução é recusada pelo próprio banco");
assert.equal(
  JSON.stringify(count("SELECT (SELECT COUNT(*) FROM users) AS u, (SELECT COUNT(*) FROM clinics) AS c, (SELECT COUNT(*) FROM billing_customers) AS b")),
  before,
  "e não duplica nada",
);

// ── Pré-condições do smoke, com handlers reais ──────────────────────────────
const sessions = {} as Record<Side, { user: Sessao }>;
for (const side of SIDES) {
  const verification = { ...count(verifySql(NONCE, { side, email: EMAILS[side] })) };
  assert.deepEqual(
    verification,
    { user_ok: 1, clinic_ok: 1, clinic_members: 1, owner_ok: 1, user_clinics: 1, customer_ok: 1, subscription_ok: 1 },
    `${side}: estado provado pelo verificador do próprio script`,
  );

  const login = await loginPost(
    ctx(req("https://x.test/api/auth/login", "POST", { email: EMAILS[side], password: PASSWORDS[side] }), null),
  );
  assert.equal(login.status, 200, `${side}: login`);
  const data = (await login.json()) as { accessToken: string; refreshToken: string; user: Sessao & { isAppOwner?: boolean } };
  assert.equal(typeof data.accessToken, "string");
  assert.equal(typeof data.refreshToken, "string");
  assert.equal(data.user.role, "professional", `${side}: não é admin`);
  assert.equal(data.user.isAppOwner, false);
  assert.equal(data.user.mustChangePassword, false);
  assert.match(data.user.id, UUID);
  sessions[side] = { user: data.user };

  const listed = await tenantsGet(ctx(req("https://x.test/api/tenants", "GET"), data.user));
  assert.equal(listed.status, 200);
  const body = (await listed.json()) as { data: Array<Record<string, string>> };
  const names = fixtureNames(side, NONCE);
  assert.equal(body.data.length, 1, `${side}: enxerga só a sua clínica`);
  assert.equal(body.data[0].id, deriveId("clinic", side, NONCE));
  assert.equal(body.data[0].slug, names.slug);
  assert.equal(body.data[0].name, names.clinicName);
  assert.equal(body.data[0].role, "owner");
  assert.equal(body.data[0].status, "active");
}
assert.notEqual(sessions.red.user.id, sessions.blue.user.id, "atores distintos");

// Mesma checagem de "fixtures vazias" do smoke, sobre o schema inteiro.
{
  const permitted = new Set(["clinic_memberships", "saas_audit_log", "billing_customers", "billing_subscriptions", "tenant_lifecycle"]);
  const tables = raw
    .prepare("SELECT m.name AS name FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type = 'table' AND p.name = 'clinic_id' ORDER BY m.name")
    .all() as Array<{ name: string }>;
  assert.ok(tables.some((t) => t.name === "live_patients") && tables.some((t) => t.name === "live_export_requests"));
  const ids = SIDES.map((side) => deriveId("clinic", side, NONCE));
  for (const { name } of tables.filter((t) => !permitted.has(t.name))) {
    assert.match(name, /^[a-zA-Z_][a-zA-Z0-9_]*$/);
    const row = raw.prepare(`SELECT COUNT(*) AS n FROM "${name}" WHERE clinic_id IN (?, ?)`).get(...ids) as { n: number };
    assert.equal(row.n, 0, `fixture vazia em ${name}`);
  }
}

// ── Entitlement clínico + o payload REAL aceito pela prova ──────────────────
for (const side of SIDES) {
  const clinicId = deriveId("clinic", side, NONCE);
  const canary = `LGPD-SMOKE-${side.toUpperCase()}-${NONCE}`;
  const created = await patientsPost(
    ctx(req("https://x.test/api/live/patients", "POST", { clinicId, name: canary }), sessions[side].user),
  );
  assert.equal(created.status, 201, `${side}: entitlement de teste libera escrita clínica`);

  const collected = await collectTenantExportPayload(db, env as never, clinicId, { enforceSyncLimits: false });
  assert.ok(collected.ok, `${side}: exportação coletável`);
  assert.equal(collected.complete, true, `${side}: exportação completa (sem domínios descobertos)`);
  assert.equal(
    syntheticFixtureProof(collected.data, clinicId, sessions[side].user.id),
    `${side}:${NONCE}`,
    `${side}: payload real satisfaz o marcador sintético da prova`,
  );
}

// ── Proveniência honesta ────────────────────────────────────────────────────
{
  const user = raw.prepare("SELECT email_verified_at AS v, email_verified_source AS s FROM users WHERE id = ?").get(deriveId("user", "red", NONCE)) as { v: string | null; s: string | null };
  assert.deepEqual({ ...user }, { v: null, s: null }, "não forja verificação de e-mail");
  const marker = raw.prepare("SELECT metadata_json AS m FROM saas_audit_log WHERE action = 'lgpd_smoke_fixture_provisioned' AND clinic_id = ?").get(deriveId("clinic", "red", NONCE)) as { m: string };
  const meta = JSON.parse(marker.m) as Record<string, string>;
  assert.equal(meta.source, "lgpd-smoke-provision-v1");
  assert.equal(meta.emailVerification, "not_asserted");
  const billing = raw.prepare("SELECT status AS s, provider_customer_id AS c FROM billing_customers WHERE clinic_id = ?").get(deriveId("clinic", "red", NONCE)) as { s: string; c: string | null };
  assert.deepEqual({ ...billing }, { s: "trial", c: null }, "trial criado pelo gatilho, sem cliente no provedor e sem cobrança");
  const subscriptions = raw.prepare("SELECT COUNT(*) AS n FROM billing_subscriptions s JOIN billing_customers c ON c.id = s.customer_id WHERE c.clinic_id = ?").get(deriveId("clinic", "red", NONCE)) as { n: number };
  assert.equal(subscriptions.n, 1, "exatamente uma assinatura trial por clínica");
  const revenue = raw.prepare("SELECT COUNT(*) AS n FROM billing_invoice_events").get() as { n: number };
  assert.equal(revenue.n, 0, "nenhum evento de cobrança/receita criado");
}

console.log("lgpd-smoke-provision: ok");
