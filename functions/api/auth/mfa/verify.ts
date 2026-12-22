/**
 * POST /api/auth/mfa/verify — segunda etapa do login com segundo fator.
 *
 * Corpo: { mfaToken, code } (TOTP de 6 dígitos) ou { mfaToken, recoveryCode }.
 * Resposta de sucesso: o mesmo contrato do /api/auth/login
 * ({ accessToken, refreshToken, expiresIn, user }).
 *
 * Limites: o desafio vale 5 minutos e aceita 5 tentativas; cada erro também
 * conta no bloqueio da conta (5 falhas → 15 min) e no limite distribuído por
 * IP. Mensagens genéricas; nenhum código ou token entra em log.
 */
import { createSessionTokens } from "../_sessions";
import {
  consumeChallenge,
  findOpenChallenge,
  registerChallengeFailure,
  verifySecondFactor,
  type MfaEnv,
} from "../_mfa";
import { enforceLoginAbuseLimit, registerLoginAbuseFailure } from "../_rateLimit";
import {
  getUserById,
  isLocked,
  json,
  publicUser,
  registerFailedAttempt,
  registerSuccessfulLogin,
} from "../_shared";
import { readJsonObject } from "./_context";

const INVALID = { error: "Código inválido ou expirado.", code: "INVALID_MFA_CODE" };

export const onRequestPost: PagesFunction<MfaEnv> = async (context) => {
  const { env, request } = context;
  const secret = env.NEUROPED_JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    return json({ error: "Autenticação não configurada.", code: "AUTH_NOT_CONFIGURED" }, 503);
  }
  if (!env.DB) return json({ error: "Banco indisponível.", code: "DB_UNAVAILABLE" }, 503);

  try {
    const limit = await enforceLoginAbuseLimit(env, request, secret);
    if (limit) return limit;
  } catch {
    // O bloqueio por conta e por desafio continuam ativos.
  }

  const body = await readJsonObject(request);
  const mfaToken = typeof body?.mfaToken === "string" ? body.mfaToken.trim() : "";
  if (!mfaToken || mfaToken.length > 128) {
    return json({ error: "Desafio ausente. Entre com a senha de novo.", code: "MFA_CHALLENGE_INVALID" }, 400);
  }

  const failure = async (challengeId: string | null, user: Awaited<ReturnType<typeof getUserById>>) => {
    try {
      if (challengeId) await registerChallengeFailure(env.DB!, challengeId);
      if (user) await registerFailedAttempt(env.DB!, user);
      await registerLoginAbuseFailure(env, request, secret);
    } catch {
      // A resposta externa continua genérica.
    }
    return json(INVALID, 401);
  };

  let challenge;
  try {
    challenge = await findOpenChallenge(env.DB, mfaToken);
  } catch {
    return json({ error: "Segundo fator indisponível.", code: "MFA_UNAVAILABLE" }, 503);
  }
  if (!challenge) return failure(null, null);

  const user = await getUserById(env.DB, challenge.userId);
  if (!user || !user.is_active || isLocked(user)) return failure(challenge.id, null);

  let verified;
  try {
    verified = await verifySecondFactor(env, user.id, {
      code: body?.code,
      recoveryCode: body?.recoveryCode,
    });
  } catch {
    return json({ error: "Segundo fator indisponível.", code: "MFA_UNAVAILABLE" }, 503);
  }
  if (!verified.ok) return failure(challenge.id, user);

  if (!(await consumeChallenge(env.DB, challenge.id))) return json(INVALID, 401);
  if (!(await registerSuccessfulLogin(env.DB, user))) return json(INVALID, 401);
  try {
    const tokens = await createSessionTokens(env.DB, user, secret);
    return json(
      {
        ...tokens,
        user: { ...publicUser(user, env), mfaEnabled: true, mfaEnrollmentRequired: false },
        mfaMethod: verified.method,
      },
      200,
    );
  } catch (error) {
    console.error("[auth/mfa/verify] sessão indisponível:", error instanceof Error ? error.name : "erro");
    return json(
      { error: "Sessão de autenticação indisponível.", code: "AUTH_SESSION_UNAVAILABLE" },
      503,
    );
  }
};
