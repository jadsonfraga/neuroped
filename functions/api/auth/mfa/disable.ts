/**
 * POST /api/auth/mfa/disable — desliga o segundo fator da própria conta.
 * Exige a senha atual E um código válido (TOTP ou de recuperação).
 * Com AUTH_MFA_REQUIRED ligado, desligar é recusado.
 */
import { verifyPassword } from "../_crypto";
import { AUTH_INPUT_LIMITS } from "../_limits";
import { disableMfa, mfaRequiredForStaff, verifySecondFactor, type MfaEnv } from "../_mfa";
import { enforceLoginAbuseLimit, registerLoginAbuseFailure } from "../_rateLimit";
import { json, registerFailedAttempt } from "../_shared";
import { cryptoUnavailable, mfaAccount, readJsonObject } from "./_context";

export const onRequestPost: PagesFunction<MfaEnv> = async (context) => {
  const { env, request } = context;
  const account = await mfaAccount(context);
  if ("response" in account) return account.response;
  if (mfaRequiredForStaff(env)) {
    return json(
      { error: "O segundo fator é obrigatório nesta clínica.", code: "MFA_REQUIRED" },
      403,
    );
  }
  const secret = env.NEUROPED_JWT_SECRET ?? "";
  try {
    const limit = await enforceLoginAbuseLimit(env, request, secret);
    if (limit) return limit;
  } catch {
    // O limiter global do middleware continua valendo.
  }

  const body = await readJsonObject(request);
  const password = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  if (!password || password.length > AUTH_INPUT_LIMITS.password) {
    return json({ error: "Informe a senha atual e um código.", code: "VALIDATION_ERROR" }, 400);
  }
  const passwordOk = await verifyPassword(password, account.user.password_hash);
  let factorOk: boolean;
  try {
    factorOk = passwordOk && (await verifySecondFactor(env, account.user.id, {
      code: body?.code,
      recoveryCode: body?.recoveryCode,
    })).ok;
  } catch {
    return cryptoUnavailable();
  }
  if (!passwordOk || !factorOk) {
    await registerFailedAttempt(env.DB!, account.user);
    try {
      await registerLoginAbuseFailure(env, request, secret);
    } catch {
      // Resposta permanece genérica.
    }
    return json({ error: "Senha ou código não conferem.", code: "INVALID_CREDENTIALS" }, 401);
  }
  await disableMfa(env.DB!, account.user.id);
  return json({ enabled: false }, 200);
};
