/**
 * Provisionamento administrativo das duas fixtures sintéticas (RED/BLUE) da
 * homologação LGPD (docs/audits/LGPD_PRODUCTION_PROOF_V1.md).
 *
 * Por que existe: em produção o cadastro self-service está fechado
 * (POST /api/auth/signup → 503 SIGNUP_DISABLED), então não há como criar as
 * contas profissionais pelo app. Este script substitui "criar conta + criar
 * clínica" para exatamente duas clínicas sintéticas, sem abrir cadastro.
 *
 * O entitlement NÃO é escrito aqui: o gatilho trg_clinic_create_billing_trial
 * (migração 0015) cria o trial de 14 dias e a assinatura trial a cada clínica
 * inserida, exatamente como para qualquer clínica real. O script exige que o
 * gatilho exista e prova o resultado depois; nenhuma cobrança é iniciada.
 *
 * O que grava (e só isto), com as mesmas linhas que o app grava:
 *   users                  profissional, não-admin, sem troca de senha pendente
 *   clinics                os mesmos 3 INSERTs de POST /api/tenants
 *   clinic_memberships     (clínica, usuário) como owner ativo
 *   saas_audit_log         `clinic_create` + marcador de proveniência
 *
 * O que NÃO faz: não afirma verificação de e-mail (email_verified_at fica
 * NULL: o app só a usa na criação de clínica pela API, que aqui não é usada, e
 * forjar prova de posse seria falso), não grava aceite legal, não cria
 * checkout, cobrança, convite nem `charge_paid`, não usa ADMIN_* nem a
 * identidade técnica E2E, não faz purge nem limpeza.
 *
 * Fail-closed: recusa qualquer alvo já existente (e-mail, slug, IDs). Se algo
 * falhar no meio, NÃO limpa nada sozinho: relata a etapa e o código, e a nova
 * tentativa exige nonce novo e duas clínicas novas.
 *
 * Modos (nenhum grava sem --apply):
 *   node --import tsx scripts/ops/lgpd-smoke-provision.ts            # check
 *   node --import tsx scripts/ops/lgpd-smoke-provision.ts --apply    # grava
 *   LGPD_SMOKE_NONCE=<nonce> node --import tsx \
 *     scripts/ops/lgpd-smoke-provision.ts --print-ids               # local
 *
 * `--print-ids` só deriva os UUIDs das clínicas a partir do nonce, sem tocar
 * em rede ou banco, para o operador preencher LGPD_SMOKE_*_CLINIC_ID na tela
 * do GitHub. Use no terminal local; nunca em CI (IDs não vão para log).
 *
 * Os IDs são determinísticos (SHA-256 do nonce) para que não precisem ser
 * impressos em log; não são segredos e não dão acesso a nada.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "../../functions/api/auth/_crypto";
import { passwordPolicyError } from "../../functions/api/auth/_passwordPolicy";
import { isValidClinicSlug } from "../../shared/tenant";

const BASE = "https://neuroped.pages.dev";
const DB_NAME = "neuroped-db";
const WRANGLER = "wrangler@4";
export const PLAN_ID = "saas-professional";
export const SIDES = ["red", "blue"] as const;
export type Side = (typeof SIDES)[number];
export const CONFIRMATION = "PROVISION_SYNTHETIC_FIXTURES";
export const SOURCE_TAG = "lgpd-smoke-provision-v1";

const NONCE = /^[a-z0-9]{8,24}$/;
const EMAIL = /^[a-z0-9._+-]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const COMMIT = /^[a-f0-9]{40}$/;
const SAFE_LITERAL = /^[A-Za-z0-9 _@.+:$/=,-]*$/;
const SAFE_JSON = /^[A-Za-z0-9 _@.+:$/=,"{}[\]-]*$/;

export class Blocked extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}
function need(ok: unknown, code: string): asserts ok {
  if (!ok) throw new Blocked(code);
}

// ── Derivação determinística de identificadores ─────────────────────────────
export type IdKind = "user" | "clinic" | "audit-create" | "audit-provision";

export function deriveId(kind: IdKind, side: Side, nonce: string): string {
  const digest = createHash("sha256")
    .update(`neuroped-lgpd-smoke-v1:${kind}:${side}:${nonce}`)
    .digest();
  const b = Buffer.from(digest.subarray(0, 16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function fixtureNames(side: Side, nonce: string) {
  const upper = side.toUpperCase();
  return {
    slug: `lgpd-smoke-${side}-${nonce}`,
    clinicName: `LGPD Smoke ${upper} ${nonce}`,
    userName: `LGPD Smoke ${upper} Owner ${nonce}`,
  };
}

// ── Entradas ────────────────────────────────────────────────────────────────
export interface FixtureInput {
  side: Side;
  email: string;
  password: string;
}
export interface ProvisionInputs {
  nonce: string;
  commit: string;
  fixtures: [FixtureInput, FixtureInput];
  clinicIdVariables: Partial<Record<Side, string>>;
}

export function readInputs(env: Record<string, string | undefined>): ProvisionInputs {
  need(
    env.GITHUB_REF === "refs/heads/main" && env.LGPD_PROVISION_CONFIRM === CONFIRMATION,
    "EXPLICIT_MAIN_CONFIRMATION_REQUIRED",
  );
  const value = (name: string): string => {
    const found = env[name]?.trim();
    need(found, `MISSING_${name}`);
    return found;
  };
  const commit = value("GITHUB_SHA");
  const nonce = value("LGPD_SMOKE_NONCE");
  need(COMMIT.test(commit) && NONCE.test(nonce), "INVALID_SCOPE");
  value("CLOUDFLARE_ACCOUNT_ID");
  value("CLOUDFLARE_API_TOKEN");

  const fixtures = SIDES.map((side) => {
    const key = `LGPD_SMOKE_${side.toUpperCase()}`;
    const email = value(`${key}_EMAIL`).toLowerCase();
    const password = env[`${key}_PASSWORD`] ?? "";
    need(EMAIL.test(email), "INVALID_FIXTURE_EMAIL");
    need(passwordPolicyError(password) === null, "WEAK_FIXTURE_PASSWORD");
    return { side, email, password };
  }) as [FixtureInput, FixtureInput];
  need(fixtures[0].email !== fixtures[1].email, "FIXTURE_PAIR_INVALID");
  const technical = env.NEUROPED_E2E_EMAIL?.trim().toLowerCase();
  need(
    !technical || fixtures.every((fixture) => fixture.email !== technical),
    "TECHNICAL_IDENTITY_FORBIDDEN",
  );

  const clinicIdVariables: Partial<Record<Side, string>> = {};
  for (const side of SIDES) {
    const provided = env[`LGPD_SMOKE_${side.toUpperCase()}_CLINIC_ID`]?.trim();
    if (!provided) continue;
    need(UUID.test(provided.toLowerCase()), "INVALID_CLINIC_ID_VARIABLE");
    need(provided.toLowerCase() === deriveId("clinic", side, nonce), "CLINIC_ID_VARIABLE_MISMATCH");
    clinicIdVariables[side] = provided.toLowerCase();
  }
  return { nonce, commit, fixtures, clinicIdVariables };
}

// ── SQL ─────────────────────────────────────────────────────────────────────
export function sqlLiteral(value: string): string {
  need(SAFE_LITERAL.test(value), "UNSAFE_SQL_LITERAL");
  return `'${value}'`;
}
function jsonLiteral(value: Record<string, string>): string {
  const text = JSON.stringify(value);
  need(SAFE_JSON.test(text), "UNSAFE_SQL_LITERAL");
  return `'${text}'`;
}

export interface FixtureRecord {
  side: Side;
  email: string;
  passwordHash: string;
}

/** Ordem respeita as chaves estrangeiras (FK ligadas no D1). */
export function buildProvisioningSql(
  nonce: string,
  fixtures: readonly FixtureRecord[],
  now: Date,
): string {
  const ts = now.toISOString();
  const q = sqlLiteral;
  const statements: string[] = [];
  for (const fixture of fixtures) {
    const { side } = fixture;
    const names = fixtureNames(side, nonce);
    need(isValidClinicSlug(names.slug), "INVALID_SLUG");
    const userId = deriveId("user", side, nonce);
    const clinicId = deriveId("clinic", side, nonce);
    statements.push(
      `INSERT INTO users (id, name, email, password_hash, must_change_password, role, is_active, created_at, updated_at) VALUES (${q(userId)}, ${q(names.userName)}, ${q(fixture.email)}, ${q(fixture.passwordHash)}, 0, 'professional', 1, ${q(ts)}, ${q(ts)});`,
      `INSERT INTO clinics (id, slug, name, legal_name, timezone, status, created_by_user_id, created_at, updated_at) VALUES (${q(clinicId)}, ${q(names.slug)}, ${q(names.clinicName)}, NULL, 'America/Recife', 'active', ${q(userId)}, ${q(ts)}, ${q(ts)});`,
      `INSERT INTO clinic_memberships (clinic_id, user_id, role, active, invited_by_user_id, created_at, updated_at) VALUES (${q(clinicId)}, ${q(userId)}, 'owner', 1, ${q(userId)}, ${q(ts)}, ${q(ts)});`,
      `INSERT INTO saas_audit_log (id, clinic_id, actor_user_id, action, target_type, target_id, metadata_json, created_at) VALUES (${q(deriveId("audit-create", side, nonce))}, ${q(clinicId)}, ${q(userId)}, 'clinic_create', 'clinic', ${q(clinicId)}, ${jsonLiteral({ slug: names.slug })}, ${q(ts)});`,
      `INSERT INTO saas_audit_log (id, clinic_id, actor_user_id, action, target_type, target_id, metadata_json, created_at) VALUES (${q(deriveId("audit-provision", side, nonce))}, ${q(clinicId)}, ${q(userId)}, 'lgpd_smoke_fixture_provisioned', 'clinic', ${q(clinicId)}, ${jsonLiteral({ source: SOURCE_TAG, side, nonce, entitlement: "trial_by_trigger_0015", emailVerification: "not_asserted" })}, ${q(ts)});`,
    );
  }
  return `${statements.join("\n")}\n`;
}

/** O entitlement de teste vem deste gatilho; sem ele a clínica nasceria sem trial. */
export const TRIAL_TRIGGER_SQL =
  "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'trigger' AND name = 'trg_clinic_create_billing_trial' AND tbl_name = 'clinics'";

export function conflictCountsSql(nonce: string, emails: readonly string[]): string {
  const q = sqlLiteral;
  const list = (items: readonly string[]) => items.map(q).join(", ");
  const ids = (kind: IdKind) => SIDES.map((side) => deriveId(kind, side, nonce));
  const slugs = SIDES.map((side) => fixtureNames(side, nonce).slug);
  return (
    `SELECT ` +
    `(SELECT COUNT(*) FROM users WHERE lower(email) IN (${list(emails)}) OR id IN (${list(ids("user"))})) AS users_n, ` +
    `(SELECT COUNT(*) FROM clinics WHERE slug IN (${list(slugs)}) OR id IN (${list(ids("clinic"))})) AS clinics_n, ` +
    `(SELECT COUNT(*) FROM billing_customers WHERE clinic_id IN (${list(ids("clinic"))})) AS customers_n, ` +
    `(SELECT COUNT(*) FROM billing_subscriptions s JOIN billing_customers c ON c.id = s.customer_id WHERE c.clinic_id IN (${list(ids("clinic"))})) AS subscriptions_n, ` +
    `(SELECT COUNT(*) FROM saas_audit_log WHERE id IN (${list([...ids("audit-create"), ...ids("audit-provision")])}) OR clinic_id IN (${list(ids("clinic"))})) AS audit_n`
  );
}

export function verifySql(nonce: string, fixture: { side: Side; email: string }): string {
  const q = sqlLiteral;
  const names = fixtureNames(fixture.side, nonce);
  const user = q(deriveId("user", fixture.side, nonce));
  const clinic = q(deriveId("clinic", fixture.side, nonce));
  return (
    `SELECT ` +
    `(SELECT COUNT(*) FROM users WHERE id = ${user} AND lower(email) = ${q(fixture.email)} AND role = 'professional' AND is_active = 1 AND must_change_password = 0 AND length(password_hash) > 40) AS user_ok, ` +
    `(SELECT COUNT(*) FROM clinics WHERE id = ${clinic} AND slug = ${q(names.slug)} AND name = ${q(names.clinicName)} AND status = 'active' AND created_by_user_id = ${user}) AS clinic_ok, ` +
    `(SELECT COUNT(*) FROM clinic_memberships WHERE clinic_id = ${clinic}) AS clinic_members, ` +
    `(SELECT COUNT(*) FROM clinic_memberships WHERE clinic_id = ${clinic} AND user_id = ${user} AND role = 'owner' AND active = 1) AS owner_ok, ` +
    `(SELECT COUNT(*) FROM clinic_memberships WHERE user_id = ${user}) AS user_clinics, ` +
    `(SELECT COUNT(*) FROM billing_customers WHERE clinic_id = ${clinic} AND status = 'trial' AND provider_customer_id IS NULL AND julianday(trial_ends_at) > julianday('now')) AS customer_ok, ` +
    `(SELECT COUNT(*) FROM billing_subscriptions s JOIN billing_customers c ON c.id = s.customer_id WHERE c.clinic_id = ${clinic} AND s.status = 'trial' AND s.plan_id = ${q(PLAN_ID)}) AS subscription_ok`
  );
}

// ── Execução (D1 por wrangler, o mesmo caminho comprovado do deploy) ─────────
function wranglerD1(args: string[]): string {
  try {
    return execFileSync(
      "npx",
      ["--yes", WRANGLER, "d1", "execute", DB_NAME, "--remote", ...args],
      {
        encoding: "utf8",
        env: process.env,
        stdio: ["ignore", "pipe", "pipe"],
        maxBuffer: 8 * 1024 * 1024,
        timeout: 120_000,
      },
    );
  } catch {
    // Nunca repassar stdout/stderr: pode repetir o SQL (hash de senha).
    throw new Blocked("D1_COMMAND_FAILED");
  }
}

function selectRow(sql: string): Record<string, number> {
  need(/^SELECT\b/i.test(sql) && !sql.includes(";"), "READ_ONLY_SQL_REQUIRED");
  let parsed: unknown;
  try {
    parsed = JSON.parse(wranglerD1(["--json", "--command", sql]));
  } catch {
    throw new Blocked("D1_METADATA_UNAVAILABLE");
  }
  const first = Array.isArray(parsed) && parsed.length === 1 ? (parsed[0] as Record<string, unknown>) : null;
  const rows = first?.success === true && Array.isArray(first.results) ? first.results : null;
  need(rows && rows.length === 1, "D1_METADATA_UNAVAILABLE");
  return rows[0] as Record<string, number>;
}

async function assertRelease(commit: string): Promise<void> {
  const response = await fetch(`${BASE}/deploy-check.json?provision=${Date.now()}`, {
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await response.json()) as { provider?: string; commit?: string };
  need(
    response.ok && data.provider === "cloudflare-pages" && data.commit === commit,
    "RELEASE_MISMATCH",
  );
}

let stage = "preflight";

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  if (args.has("--print-ids")) {
    const nonce = process.env.LGPD_SMOKE_NONCE?.trim() ?? "";
    need(NONCE.test(nonce), "INVALID_SCOPE");
    for (const side of SIDES) {
      process.stdout.write(`LGPD_SMOKE_${side.toUpperCase()}_CLINIC_ID=${deriveId("clinic", side, nonce)}\n`);
    }
    return;
  }

  const apply = args.has("--apply");
  const inputs = readInputs(process.env);
  const emails = inputs.fixtures.map((fixture) => fixture.email);

  stage = "release";
  await assertRelease(inputs.commit);

  stage = "preconditions";
  const tables = selectRow(
    "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('users','clinics','clinic_memberships','saas_audit_log','billing_customers','billing_subscriptions','billing_plans')",
  );
  need(tables.n === 7, "TENANT_SCHEMA_UNVERIFIED");
  const plan = selectRow(`SELECT COUNT(*) AS n FROM billing_plans WHERE id = '${PLAN_ID}' AND is_active = 1`);
  need(plan.n === 1, "BILLING_PLAN_UNAVAILABLE");
  const trigger = selectRow(TRIAL_TRIGGER_SQL);
  need(trigger.n === 1, "BILLING_TRIAL_TRIGGER_UNAVAILABLE");

  stage = "targets-absent";
  const conflicts = selectRow(conflictCountsSql(inputs.nonce, emails));
  need(
    Object.values(conflicts).every((count) => count === 0),
    "FIXTURE_TARGET_ALREADY_EXISTS",
  );

  let applied = false;
  if (apply) {
    stage = "write";
    const records: FixtureRecord[] = [];
    for (const fixture of inputs.fixtures) {
      records.push({ side: fixture.side, email: fixture.email, passwordHash: await hashPassword(fixture.password) });
    }
    const sql = buildProvisioningSql(inputs.nonce, records, new Date());
    const directory = mkdtempSync(join(tmpdir(), "lgpd-smoke-provision-"));
    try {
      const file = join(directory, "provision.sql");
      writeFileSync(file, sql, { mode: 0o600 });
      wranglerD1(["--yes", "--file", file]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }

    stage = "verify-written";
    for (const fixture of inputs.fixtures) {
      const row = selectRow(verifySql(inputs.nonce, fixture));
      need(
        row.user_ok === 1 && row.clinic_ok === 1 && row.clinic_members === 1 &&
          row.owner_ok === 1 && row.user_clinics === 1 && row.customer_ok === 1 &&
          row.subscription_ok === 1,
        "FIXTURE_STATE_NOT_PROVEN",
      );
    }
    applied = true;
  }

  // Somente agregados e metadados de release: nunca IDs, e-mails ou hashes.
  writeFileSync(
    "lgpd-smoke-provision.json",
    JSON.stringify(
      {
        ok: true,
        mode: apply ? "apply" : "check",
        applied,
        commit: inputs.commit,
        fixtures: 2,
        entitlement: "trial_by_trigger_0015",
        emailVerification: "not_asserted",
        checkedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  console.log(
    applied
      ? "LGPD smoke provisioning: applied"
      : "LGPD smoke provisioning: check passed (nothing written)",
  );
}

const isMain = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((error: unknown) => {
    const code = error instanceof Blocked ? error.code : "UNEXPECTED_FAILURE";
    console.error(`LGPD smoke provisioning blocked at ${stage}: ${code}`);
    process.exitCode = 1;
  });
}
