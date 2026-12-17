/**
 * Segundo fator (TOTP + códigos de recuperação) do login da equipe.
 *
 * Opcional por conta: nada muda para quem não ativar. `AUTH_MFA_REQUIRED=true`
 * passa a exigir a ativação de toda conta humana (desligado por padrão; ligar
 * é decisão do titular).
 *
 * Segredos: o segredo TOTP é cifrado com o keyring operacional (envelope v2,
 * AAD ligada à conta); códigos de recuperação e desafio de login ficam só como
 * hash. Nenhuma função aqui registra segredo, código ou token em log.
 */
import { decryptText, encryptText, sha256, randomAccessToken, type OperationsEnv } from "../operations/_core";
import { isVisitorIdentity, type Env, type UserRow } from "./_shared";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  matchTotpStep,
  normalizeRecoveryCode,
  normalizeTotpCode,
  otpauthUri,
} from "./_totp";

export type MfaEnv = Env & OperationsEnv & { AUTH_MFA_REQUIRED?: string };

export const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const MFA_CHALLENGE_MAX_ATTEMPTS = 5;

interface FactorRow {
  secret_encrypted: string;
  status: "pending" | "active";
  last_used_step: number | null;
}

function secretField(userId: string): string {
  return `auth_mfa_secret:${userId}`;
}

function isMissingTable(error: unknown): boolean {
  return error instanceof Error && /no such table/i.test(error.message);
}

export function mfaRequiredForStaff(env: { AUTH_MFA_REQUIRED?: string }): boolean {
  return env.AUTH_MFA_REQUIRED?.trim().toLowerCase() === "true";
}

/** Visitante (somente escalas) e a sentinela E2E nunca entram no segundo fator. */
export function mfaExempt(
  user: Pick<UserRow, "email" | "role">,
  env: Pick<Env, "NEUROPED_E2E_EMAIL">,
): boolean {
  if (isVisitorIdentity(user)) return true;
  const reserved = env.NEUROPED_E2E_EMAIL?.toLowerCase().trim();
  return Boolean(reserved) && user.email.toLowerCase().trim() === reserved;
}

async function readFactor(db: D1Database, userId: string): Promise<FactorRow | null> {
  try {
    return await db
      .prepare(
        `SELECT secret_encrypted, status, last_used_step
           FROM auth_mfa_factors WHERE user_id = ? LIMIT 1`,
      )
      .bind(userId)
      .first<FactorRow>();
  } catch (error) {
    // Sem a tabela (banco ainda não migrado) nenhum fator pode existir.
    if (isMissingTable(error)) return null;
    throw error;
  }
}

export async function hasActiveFactor(db: D1Database, userId: string): Promise<boolean> {
  return (await readFactor(db, userId))?.status === "active";
}

export interface MfaStatus {
  enabled: boolean;
  pendingSetup: boolean;
  recoveryCodesRemaining: number;
  required: boolean;
}

export async function mfaStatus(env: MfaEnv, userId: string): Promise<MfaStatus> {
  const db = env.DB!;
  const factor = await readFactor(db, userId);
  let remaining = 0;
  if (factor?.status === "active") {
    const row = await db
      .prepare(
        `SELECT COUNT(*) AS n FROM auth_mfa_recovery_codes WHERE user_id = ? AND used_at IS NULL`,
      )
      .bind(userId)
      .first<{ n: number }>();
    remaining = Number(row?.n ?? 0);
  }
  return {
    enabled: factor?.status === "active",
    pendingSetup: factor?.status === "pending",
    recoveryCodesRemaining: remaining,
    required: mfaRequiredForStaff(env),
  };
}

// ── Desafio do login ─────────────────────────────────────────────────────────

export async function createMfaChallenge(db: D1Database, userId: string): Promise<string> {
  const token = randomAccessToken();
  const now = Date.now();
  await db.batch([
    // Desafios vencidos da própria conta não precisam sobreviver.
    db
      .prepare(`DELETE FROM auth_mfa_challenges WHERE user_id = ? AND julianday(expires_at) < julianday(?)`)
      .bind(userId, new Date(now).toISOString()),
    db
      .prepare(
        `INSERT INTO auth_mfa_challenges (id, user_id, token_hash, attempts, created_at, expires_at, consumed_at)
         VALUES (?, ?, ?, 0, ?, ?, NULL)`,
      )
      .bind(
        crypto.randomUUID(),
        userId,
        await sha256(token),
        new Date(now).toISOString(),
        new Date(now + MFA_CHALLENGE_TTL_MS).toISOString(),
      ),
  ]);
  return token;
}

export interface OpenChallenge {
  id: string;
  userId: string;
}

export async function findOpenChallenge(db: D1Database, token: string): Promise<OpenChallenge | null> {
  const row = await db
    .prepare(
      `SELECT id, user_id FROM auth_mfa_challenges
        WHERE token_hash = ? AND consumed_at IS NULL AND attempts < ?
          AND julianday(expires_at) > julianday(?)
        LIMIT 1`,
    )
    .bind(await sha256(token), MFA_CHALLENGE_MAX_ATTEMPTS, new Date().toISOString())
    .first<{ id: string; user_id: string }>();
  return row ? { id: row.id, userId: row.user_id } : null;
}

export async function registerChallengeFailure(db: D1Database, challengeId: string): Promise<void> {
  await db
    .prepare(`UPDATE auth_mfa_challenges SET attempts = attempts + 1 WHERE id = ? AND consumed_at IS NULL`)
    .bind(challengeId)
    .run();
}

/** Consome o desafio uma única vez; um segundo uso concorrente recebe false. */
export async function consumeChallenge(db: D1Database, challengeId: string): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE auth_mfa_challenges SET consumed_at = ?
        WHERE id = ? AND consumed_at IS NULL AND attempts < ?
          AND julianday(expires_at) > julianday(?)`,
    )
    .bind(new Date().toISOString(), challengeId, MFA_CHALLENGE_MAX_ATTEMPTS, new Date().toISOString())
    .run();
  return (result.meta?.changes ?? 0) === 1;
}

// ── Verificação do código ────────────────────────────────────────────────────

async function verifyTotpAgainst(
  env: MfaEnv,
  userId: string,
  factor: FactorRow,
  code: string,
  expectedStatus: "pending" | "active",
): Promise<boolean> {
  if (factor.status !== expectedStatus) return false;
  const secret = await decryptText(env, factor.secret_encrypted, secretField(userId));
  if (!secret) return false;
  const step = await matchTotpStep(secret, code);
  if (step === null) return false;
  if (factor.last_used_step !== null && step <= factor.last_used_step) return false;
  // Anti-replay atômico: o mesmo código (ou um anterior) não vale duas vezes.
  const result = await env.DB!
    .prepare(
      `UPDATE auth_mfa_factors SET last_used_step = ?
        WHERE user_id = ? AND status = ?
          AND (last_used_step IS NULL OR last_used_step < ?)`,
    )
    .bind(step, userId, expectedStatus, step)
    .run();
  return (result.meta?.changes ?? 0) === 1;
}

async function consumeRecoveryCode(db: D1Database, userId: string, code: string): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE auth_mfa_recovery_codes SET used_at = ?
        WHERE user_id = ? AND code_hash = ? AND used_at IS NULL`,
    )
    .bind(new Date().toISOString(), userId, await sha256(code))
    .run();
  return (result.meta?.changes ?? 0) === 1;
}

/** Confere o segundo fator de uma conta com fator ATIVO (código TOTP ou de recuperação). */
export async function verifySecondFactor(
  env: MfaEnv,
  userId: string,
  input: { code?: unknown; recoveryCode?: unknown },
): Promise<{ ok: boolean; method?: "totp" | "recovery" }> {
  const factor = await readFactor(env.DB!, userId);
  if (factor?.status !== "active") return { ok: false };
  const totp = normalizeTotpCode(input.code);
  if (totp) {
    return (await verifyTotpAgainst(env, userId, factor, totp, "active"))
      ? { ok: true, method: "totp" }
      : { ok: false };
  }
  const recovery = normalizeRecoveryCode(input.recoveryCode ?? input.code);
  if (recovery && (await consumeRecoveryCode(env.DB!, userId, recovery))) {
    return { ok: true, method: "recovery" };
  }
  return { ok: false };
}

// ── Ativação e desativação pelo próprio profissional ─────────────────────────

export async function beginMfaSetup(
  env: MfaEnv,
  user: Pick<UserRow, "id" | "email">,
): Promise<{ secret: string; otpauthUri: string } | { error: "ALREADY_ENABLED" }> {
  const existing = await readFactor(env.DB!, user.id);
  if (existing?.status === "active") return { error: "ALREADY_ENABLED" };
  const secret = generateTotpSecret();
  const encrypted = await encryptText(env, secret, secretField(user.id));
  const now = new Date().toISOString();
  await env.DB!
    .prepare(
      `INSERT INTO auth_mfa_factors (user_id, secret_encrypted, status, last_used_step, created_at, activated_at)
       VALUES (?, ?, 'pending', NULL, ?, NULL)
       ON CONFLICT(user_id) DO UPDATE SET
         secret_encrypted = excluded.secret_encrypted,
         last_used_step = NULL,
         created_at = excluded.created_at
       WHERE auth_mfa_factors.status = 'pending'`,
    )
    .bind(user.id, encrypted, now)
    .run();
  const stored = await readFactor(env.DB!, user.id);
  if (stored?.status !== "pending") return { error: "ALREADY_ENABLED" };
  return { secret, otpauthUri: otpauthUri(secret, user.email) };
}

export async function activateMfa(
  env: MfaEnv,
  userId: string,
  rawCode: unknown,
): Promise<{ recoveryCodes: string[] } | { error: "NO_PENDING_SETUP" | "INVALID_CODE" }> {
  const factor = await readFactor(env.DB!, userId);
  if (factor?.status !== "pending") return { error: "NO_PENDING_SETUP" };
  const code = normalizeTotpCode(rawCode);
  if (!code || !(await verifyTotpAgainst(env, userId, factor, code, "pending"))) {
    return { error: "INVALID_CODE" };
  }
  const codes = generateRecoveryCodes();
  const now = new Date().toISOString();
  const db = env.DB!;
  const statements = [
    db.prepare(`DELETE FROM auth_mfa_recovery_codes WHERE user_id = ?`).bind(userId),
    ...(await Promise.all(
      codes.map(async (code) =>
        db
          .prepare(
            `INSERT INTO auth_mfa_recovery_codes (id, user_id, code_hash, created_at, used_at)
             VALUES (?, ?, ?, ?, NULL)`,
          )
          .bind(crypto.randomUUID(), userId, await sha256(code), now),
      ),
    )),
    db
      .prepare(
        `UPDATE auth_mfa_factors SET status = 'active', activated_at = ?
          WHERE user_id = ? AND status = 'pending'`,
      )
      .bind(now, userId),
  ];
  const results = await db.batch(statements);
  const activated = results[results.length - 1]?.meta?.changes ?? 0;
  if (activated !== 1) return { error: "NO_PENDING_SETUP" };
  return { recoveryCodes: codes };
}

export async function disableMfa(db: D1Database, userId: string): Promise<void> {
  await db.batch([
    db.prepare(`DELETE FROM auth_mfa_recovery_codes WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM auth_mfa_challenges WHERE user_id = ?`).bind(userId),
    db.prepare(`DELETE FROM auth_mfa_factors WHERE user_id = ?`).bind(userId),
  ]);
}

