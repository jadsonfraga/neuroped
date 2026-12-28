/**
 * POST /api/auth/mfa/setup — inicia a ativação do segundo fator.
 *
 * Exige a senha atual (reautenticação). Devolve o segredo e o URI otpauth uma
 * única vez, para o app autenticador; o fator só passa a valer depois que um
 * código for confirmado em /api/auth/mfa/activate.
 */
import { verifyPassword } from "../_crypto";
import { AUTH_INPUT_LIMITS } from "../_limits";
import { beginMfaSetup, type MfaEnv } from "../_mfa";
import { enforceLoginAbuseLimit, registerLoginAbuseFailure } from "../_rateLimit";
import { json } from "../_shared";
import { cryptoUnavailable, mfaAccount, readJsonObject } from "./_context";

export const onRequestPost: PagesFunction<MfaEnv> = async (context) => {
  const { env, request } = context;
  const account = await mfaAccount(context);
  if ("response" in account) return account.response;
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
    return json({ error: "Informe a senha atual.", code: "VALIDATION_ERROR" }, 400);
  }
  if (!(await verifyPassword(password, account.user.password_hash))) {
    try {
      await registerLoginAbuseFailure(env, request, secret);
    } catch {
      // Resposta permanece genérica.
    }
    return json({ error: "Senha atual não confere.", code: "INVALID_CREDENTIALS" }, 401);
  }

  try {
    const result = await beginMfaSetup(env, account.user);
    if ("error" in result) {
      return json({ error: "O segundo fator já está ativo.", code: "MFA_ALREADY_ENABLED" }, 409);
    }
    return json(result, 200);
  } catch {
    return cryptoUnavailable();
  }
};
