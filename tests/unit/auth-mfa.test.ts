/**
 * auth-mfa.test.ts — segundo fator (TOTP) no login da equipe.
 *
 * Handlers REAIS (login, mfa/*, me, middleware) sobre SQLite em memória com o
 * SQL real das migrações de sessões (0003) e do segundo fator (0058). Todos os
 * dados são sintéticos.
 *
 * Provado:
 *  1. TOTP confere com os vetores da RFC 6238 (SHA-1) e o URI otpauth;
 *  2. conta sem fator: login idêntico ao de antes (tokens direto);
 *  3. ativação: exige senha; segredo cifrado no banco (nunca em claro); só vale
 *     depois do primeiro código; códigos de recuperação só como hash;
 *  4. conta com fator: senha certa devolve só o desafio, sem sessão; código
 *     certo emite a sessão; o mesmo código não vale duas vezes (replay);
 *  5. desafio: 5 erros esgotam; erros contam no bloqueio da conta; senha
 *     certa não zera o contador antes do segundo fator;
 *  6. código de recuperação vale uma vez;
 *  7. AUTH_MFA_REQUIRED: desligado não muda nada; ligado barra rotas de quem
 *     não ativou, deixando só /me e a ativação; /me informa a exigência;
 *  8. desligar exige senha + código e é recusado com a exigência ligada;
 *  9. recepção (reader/operator) pode gerir o próprio fator no middleware.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import { onRequest } from "../../functions/api/_middleware";
import { onRequestPost as login } from "../../functions/api/auth/login";
import { onRequestGet as me } from "../../functions/api/auth/me";
import { onRequestPost as setup } from "../../functions/api/auth/mfa/setup";
import { onRequestPost as activate } from "../../functions/api/auth/mfa/activate";
import { onRequestPost as verify } from "../../functions/api/auth/mfa/verify";
import { onRequestPost as disable } from "../../functions/api/auth/mfa/disable";
import { onRequestGet as status } from "../../functions/api/auth/mfa/status";
import { hashPassword } from "../../functions/api/auth/_crypto";
import { publicUser, type UserRow } from "../../functions/api/auth/_shared";
import { base32Encode, hotp, matchTotpStep, otpauthUri, currentTotpStep } from "../../functions/api/auth/_totp";

class StatementMock {
  constructor(
    private readonly db: Database.Database,
    private readonly sql: string,
    private readonly values: unknown[] = [],
  ) {}
  bind(...values: unknown[]) {
    return new StatementMock(this.db, this.sql, values);
  }
  async first<T>() {
    return (this.db.prepare(this.sql).get(...this.values) as T | undefined) ?? null;
  }
  async all<T>() {
    return { success: true, results: this.db.prepare(this.sql).all(...this.values) as T[], meta: {} };
  }
  async run() {
    const result = this.db.prepare(this.sql).run(...this.values);
    return { success: true, meta: { changes: result.changes } };
  }
  exec() {
    const result = this.db.prepare(this.sql).run(...this.values);
    return { success: true, meta: { changes: result.changes } };
  }
}
class D1Mock {
  constructor(private readonly db: Database.Database) {}
  prepare(sql: string) {
    return new StatementMock(this.db, sql);
  }
  async batch(statements: StatementMock[]) {
    return this.db.transaction(() => statements.map((s) => s.exec()))();
  }
}

// ── 1) TOTP: vetores da RFC 6238 (apêndice B, SHA-1, 8 dígitos → 6 finais) ──
{
  const rfcSecret = base32Encode(new TextEncoder().encode("12345678901234567890"));
  // T=59 s → contador 1 → 94287082; T=1111111109 → 07081804; T=1234567890 → 89005924.
  assert.equal(await hotp(rfcSecret, 1), "287082");
  assert.equal(await hotp(rfcSecret, Math.floor(1111111109 / 30)), "081804");
  assert.equal(await hotp(rfcSecret, Math.floor(1234567890 / 30)), "005924");
  assert.equal(await matchTotpStep(rfcSecret, "005924", 1234567890 * 1000), Math.floor(1234567890 / 30));
  assert.equal(await matchTotpStep(rfcSecret, "005924", (1234567890 + 30) * 1000), Math.floor(1234567890 / 30), "janela de ±1 passo");
  assert.equal(await matchTotpStep(rfcSecret, "005924", (1234567890 + 90) * 1000), null, "fora da janela não confere");
  assert.match(otpauthUri(rfcSecret, "pessoa@clinica.test"), /^otpauth:\/\/totp\/NeuroPed%3Apessoa%40clinica\.test\?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=NeuroPed&algorithm=SHA1&digits=6&period=30$/);
}

const sqlite = new Database(":memory:");
sqlite.pragma("foreign_keys = ON");
sqlite.exec(`
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    role TEXT NOT NULL DEFAULT 'professional' CHECK (role IN ('admin', 'professional', 'reader', 'operator')),
    is_active INTEGER NOT NULL DEFAULT 1,
    password_hash TEXT,
    must_change_password INTEGER NOT NULL DEFAULT 0,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until DATETIME,
    last_login_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE clinic_memberships (
    clinic_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (clinic_id, user_id)
  );
`);
sqlite.exec(readFileSync("db/migrations/0003_refresh_sessions.sql", "utf8"));
sqlite.exec(readFileSync("db/migrations/0058_auth_mfa.sql", "utf8"));
const db = new D1Mock(sqlite) as unknown as D1Database;

// Montados em runtime: nada aqui parece credencial real para o scanner do repo.
const jwtSecret = ["mfa", "test", "jwt", "secret", "with", "enough", "length", "0123456789"].join("-");
const opKey = ["mfa", "test", "operational", "key", "long", "enough", "0123456789"].join("-");
const password = ["Senha", "Sintetica", "9!", "mfa"].join("-");
const env = { DB: db, NEUROPED_JWT_SECRET: jwtSecret, OPERATIONAL_DATA_KEY: opKey };

const PRO = "user-mfa-pro";
const RECEP = "user-mfa-recep";
sqlite
  .prepare(`INSERT INTO users (id, name, email, role, password_hash) VALUES (?, ?, ?, ?, ?)`)
  .run(PRO, "Profissional Sintético", "pro@clinica.test", "professional", await hashPassword(password));
sqlite
  .prepare(`INSERT INTO users (id, name, email, role, password_hash) VALUES (?, ?, ?, ?, ?)`)
  .run(RECEP, "Recepção Sintética", "recep@clinica.test", "operator", await hashPassword(password));

const row = (id: string) => sqlite.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow & Record<string, unknown>;
const families = () => (sqlite.prepare("SELECT COUNT(DISTINCT family_id) AS n FROM auth_refresh_sessions").get() as { n: number }).n;

let ip = 0;
function post(path: string, body: unknown, extra: Record<string, unknown> = {}, userId?: string, envOverride = env) {
  ip += 1;
  return {
    env: envOverride,
    request: new Request(`https://neuroped.test${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "CF-Connecting-IP": `198.51.100.${ip % 250}` },
      body: JSON.stringify(body),
    }),
    data: userId ? { authUser: publicUser(row(userId)) } : {},
    ...extra,
  } as never;
}
function get(path: string, userId: string, envOverride = env, token?: string) {
  return {
    env: envOverride,
    request: new Request(`https://neuroped.test${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }),
    data: { authUser: publicUser(row(userId)) },
  } as never;
}
const body = async (response: Response) => (await response.json()) as Record<string, unknown>;

// ── 2) Sem fator: login como antes ────────────────────────────────────────────
{
  const response = await login(post("/api/auth/login", { email: "pro@clinica.test", password }));
  assert.equal(response.status, 200);
  const data = await body(response);
  assert.ok(typeof data.accessToken === "string", "conta sem fator recebe tokens direto");
  assert.equal(data.mfaRequired, undefined);
}

// ── 3) Ativação ───────────────────────────────────────────────────────────────
{
  const wrong = await setup(post("/api/auth/mfa/setup", { currentPassword: "errada" }, {}, PRO));
  assert.equal(wrong.status, 401, "ativação exige a senha atual");
}
const setupResponse = await setup(post("/api/auth/mfa/setup", { currentPassword: password }, {}, PRO));
assert.equal(setupResponse.status, 200);
const { secret, otpauthUri: uri } = (await body(setupResponse)) as { secret: string; otpauthUri: string };
assert.match(secret, /^[A-Z2-7]{32}$/);
assert.match(uri, /^otpauth:\/\/totp\/NeuroPed%3Apro%40clinica\.test\?secret=/);
{
  const factor = sqlite.prepare("SELECT * FROM auth_mfa_factors WHERE user_id = ?").get(PRO) as Record<string, unknown>;
  assert.equal(factor.status, "pending");
  assert.match(String(factor.secret_encrypted), /^v2\./, "segredo cifrado com o envelope operacional v2");
  assert.ok(!String(factor.secret_encrypted).includes(secret), "segredo nunca em claro no banco");
}
{
  // Pendente ainda não muda o login.
  const response = await login(post("/api/auth/login", { email: "pro@clinica.test", password }));
  assert.ok(typeof (await body(response)).accessToken === "string", "fator pendente não exige código");
  const bad = await activate(post("/api/auth/mfa/activate", { code: "000000" }, {}, PRO));
  assert.equal(bad.status, 400, "código errado não ativa");
}
const step0 = currentTotpStep();
const activation = await activate(post("/api/auth/mfa/activate", { code: await hotp(secret, step0) }, {}, PRO));
assert.equal(activation.status, 200);
const { recoveryCodes } = (await body(activation)) as { recoveryCodes: string[] };
assert.equal(recoveryCodes.length, 10);
assert.ok(recoveryCodes.every((code) => /^[a-z2-7]{5}-[a-z2-7]{5}$/.test(code)));
{
  const stored = sqlite.prepare("SELECT code_hash FROM auth_mfa_recovery_codes WHERE user_id = ?").all(PRO) as Array<{ code_hash: string }>;
  assert.equal(stored.length, 10);
  assert.ok(stored.every((item) => /^[0-9a-f]{64}$/.test(item.code_hash)), "recuperação só como hash");
  assert.ok(!stored.some((item) => recoveryCodes.includes(item.code_hash)));
  const again = await setup(post("/api/auth/mfa/setup", { currentPassword: password }, {}, PRO));
  assert.equal(again.status, 409, "fator ativo não é sobrescrito por novo setup");
  const st = await body(await status(get("/api/auth/mfa/status", PRO)));
  assert.deepEqual(st, { enabled: true, pendingSetup: false, recoveryCodesRemaining: 10, required: false });
}

// ── 4) Login com fator ───────────────────────────────────────────────────────
async function startLogin(): Promise<string> {
  const before = families();
  const response = await login(post("/api/auth/login", { email: "pro@clinica.test", password }));
  assert.equal(response.status, 200);
  const data = await body(response);
  assert.equal(data.mfaRequired, true);
  assert.equal(data.accessToken, undefined, "senha certa sozinha não emite sessão");
  assert.equal(families(), before, "nenhuma família de sessão criada antes do código");
  return String(data.mfaToken);
}
{
  const token = await startLogin();
  // O código já usado na ativação (mesmo passo) não vale de novo: anti-replay.
  const replay = await verify(post("/api/auth/mfa/verify", { mfaToken: token, code: await hotp(secret, step0) }));
  assert.equal(replay.status, 401, "código já usado não vale de novo");
  const fresh = await verify(post("/api/auth/mfa/verify", { mfaToken: token, code: await hotp(secret, step0 + 1) }));
  assert.equal(fresh.status, 200, "código seguinte (janela +1) emite a sessão");
  const data = await body(fresh);
  assert.ok(typeof data.accessToken === "string");
  assert.equal(data.mfaMethod, "totp");
  const reuse = await verify(post("/api/auth/mfa/verify", { mfaToken: token, code: await hotp(secret, step0 - 1) }));
  assert.equal(reuse.status, 401, "desafio consumido não emite segunda sessão");
  assert.equal(row(PRO).failed_login_attempts, 0, "sucesso completo zera o contador");
}

// ── 5) Limites ───────────────────────────────────────────────────────────────
{
  const token = await startLogin();
  for (let i = 0; i < 4; i++) {
    const response = await verify(post("/api/auth/mfa/verify", { mfaToken: token, code: "111111" }));
    assert.equal(response.status, 401);
  }
  assert.equal(row(PRO).failed_login_attempts, 4, "erros do código contam no bloqueio da conta");
  // A senha certa NÃO zera o contador antes do segundo fator.
  await startLogin();
  assert.equal(row(PRO).failed_login_attempts, 4, "senha certa sozinha não renova tentativas");
  const fifth = await verify(post("/api/auth/mfa/verify", { mfaToken: token, code: "222222" }));
  assert.equal(fifth.status, 401);
  assert.ok(row(PRO).locked_until, "5 erros bloqueiam a conta por 15 minutos");
  const exhausted = await verify(post("/api/auth/mfa/verify", { mfaToken: token, code: await hotp(secret, currentTotpStep() + 1) }));
  assert.equal(exhausted.status, 401, "desafio com 5 erros não aceita mais nada");
  const lockedLogin = await login(post("/api/auth/login", { email: "pro@clinica.test", password }));
  assert.equal(lockedLogin.status, 401, "conta bloqueada não abre desafio");
  sqlite.prepare("UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?").run(PRO);
  const expired = await startLogin();
  sqlite.prepare("UPDATE auth_mfa_challenges SET expires_at = '2000-01-01T00:00:00.000Z' WHERE consumed_at IS NULL").run();
  const late = await verify(post("/api/auth/mfa/verify", { mfaToken: expired, code: await hotp(secret, currentTotpStep() + 1) }));
  assert.equal(late.status, 401, "desafio vencido não vale");
  const missing = await verify(post("/api/auth/mfa/verify", { code: "123456" }));
  assert.equal(missing.status, 400);
  sqlite.prepare("UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?").run(PRO);
}

// ── 6) Código de recuperação: uma vez só ─────────────────────────────────────
{
  const token = await startLogin();
  const ok = await verify(post("/api/auth/mfa/verify", { mfaToken: token, recoveryCode: recoveryCodes[0].toUpperCase() }));
  assert.equal(ok.status, 200, "código de recuperação entra (sem diferenciar maiúsculas)");
  assert.equal((await body(ok)).mfaMethod, "recovery");
  const token2 = await startLogin();
  const again = await verify(post("/api/auth/mfa/verify", { mfaToken: token2, recoveryCode: recoveryCodes[0] }));
  assert.equal(again.status, 401, "código de recuperação já usado não vale");
  sqlite.prepare("UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?").run(PRO);
}

// ── 7) Exigência para a equipe ──────────────────────────────────────────────
const next = async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
async function sessionFor(email: string): Promise<string> {
  const response = await login(post("/api/auth/login", { email, password }));
  const data = await body(response);
  assert.ok(typeof data.accessToken === "string", `${email} sem fator entra só com senha`);
  return String(data.accessToken);
}
async function api(method: string, path: string, token: string, envOverride: Record<string, unknown>) {
  return onRequest({
    request: new Request(`https://neuroped.test${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "CF-Connecting-IP": "203.0.113.7", "Content-Type": "application/json" },
      body: method === "GET" ? undefined : "{}",
    }),
    env: envOverride,
    next,
    data: {},
  } as never);
}
{
  const recepToken = await sessionFor("recep@clinica.test");
  const off = await api("GET", "/api/patients", recepToken, env);
  assert.notEqual(off.status, 403, "exigência desligada: nada muda para quem não ativou");
  const required = { ...env, AUTH_MFA_REQUIRED: "true" };
  const blocked = await api("GET", "/api/patients", recepToken, required);
  assert.equal(blocked.status, 403);
  assert.equal((await body(blocked)).code, "MFA_ENROLLMENT_REQUIRED");
  assert.equal((await api("GET", "/api/auth/mfa/status", recepToken, required)).status, 200, "status liberado para ativar");
  assert.equal((await api("POST", "/api/auth/mfa/setup", recepToken, required)).status, 200, "setup liberado, mesmo para operator");
  assert.equal((await api("POST", "/api/auth/mfa/activate", recepToken, required)).status, 200);
  const meData = await body(await me({ env: required, request: new Request("https://neuroped.test/api/auth/me", { headers: { Authorization: `Bearer ${recepToken}` } }) } as never));
  assert.equal(meData.mfaEnabled, false);
  assert.equal(meData.mfaEnrollmentRequired, true, "/me avisa a UI da exigência");
  {
    const loginRequired = await body(await login(post("/api/auth/login", { email: "recep@clinica.test", password }, {}, undefined, required as never)));
    assert.equal((loginRequired.user as Record<string, unknown>).mfaEnrollmentRequired, true, "o login já avisa a UI da exigência, sem segundo /me");
    const loginOff = await body(await login(post("/api/auth/login", { email: "recep@clinica.test", password })));
    assert.equal((loginOff.user as Record<string, unknown>).mfaEnrollmentRequired, false);
  }
  const meOff = await body(await me({ env, request: new Request("https://neuroped.test/api/auth/me", { headers: { Authorization: `Bearer ${recepToken}` } }) } as never));
  assert.equal(meOff.mfaEnrollmentRequired, false);

  // Quem já ativou passa normalmente com a exigência ligada.
  const token = await startLogin();
  const ok = await verify(post("/api/auth/mfa/verify", { mfaToken: token, code: await hotp(secret, currentTotpStep() + 1) }));
  const proToken = String((await body(ok)).accessToken);
  assert.notEqual((await api("GET", "/api/patients", proToken, required)).status, 403, "quem ativou segue normalmente");

  // ── 8) Desligar ─────────────────────────────────────────────────────────────
  const refused = await disable(post("/api/auth/mfa/disable", { currentPassword: password, code: recoveryCodes[1] }, {}, PRO, required));
  assert.equal(refused.status, 403, "com a exigência ligada não se desliga");
  const noCode = await disable(post("/api/auth/mfa/disable", { currentPassword: password, code: "000000" }, {}, PRO));
  assert.equal(noCode.status, 401, "desligar exige código válido");
  sqlite.prepare("UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?").run(PRO);
  const off2 = await disable(post("/api/auth/mfa/disable", { currentPassword: password, recoveryCode: recoveryCodes[1] }, {}, PRO));
  assert.equal(off2.status, 200);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM auth_mfa_factors WHERE user_id = ?").get(PRO) as { n: number }).n, 0);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM auth_mfa_recovery_codes WHERE user_id = ?").get(PRO) as { n: number }).n, 0);
  const plain = await login(post("/api/auth/login", { email: "pro@clinica.test", password }));
  assert.ok(typeof (await body(plain)).accessToken === "string", "desligado volta ao login só com senha");
}

// ── Sem chave operacional: falha fechada, nada gravado ───────────────────────
{
  const noKey = { DB: db, NEUROPED_JWT_SECRET: jwtSecret };
  sqlite.prepare("DELETE FROM auth_mfa_factors WHERE user_id = ?").run(RECEP);
  const response = await setup(post("/api/auth/mfa/setup", { currentPassword: password }, {}, RECEP, noKey as never));
  assert.equal(response.status, 503);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM auth_mfa_factors WHERE user_id = ?").get(RECEP) as { n: number }).n, 0);
}

console.log("✓ auth-mfa: TOTP RFC 6238, ativação cifrada, desafio sem sessão, anti-replay, limites, recuperação de uso único, exigência atrás de flag desligada");
