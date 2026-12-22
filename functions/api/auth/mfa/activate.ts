/**
 * POST /api/auth/mfa/activate — confirma o primeiro código do app autenticador
 * e ativa o segundo fator. Devolve os códigos de recuperação UMA vez (só o
 * hash fica no banco).
 */
import { activateMfa, type MfaEnv } from "../_mfa";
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
  try {
    const result = await activateMfa(env, account.user.id, body?.code);
    if ("error" in result) {
      if (result.error === "INVALID_CODE") {
        try {
          await registerLoginAbuseFailure(env, request, secret);
        } catch {
          // Resposta permanece a mesma.
        }
        return json({ error: "Código não confere. Confira a hora do celular e tente de novo.", code: "INVALID_MFA_CODE" }, 400);
      }
      return json({ error: "Comece a ativação de novo.", code: "MFA_NO_PENDING_SETUP" }, 409);
    }
    return json({ enabled: true, recoveryCodes: result.recoveryCodes }, 200);
  } catch {
    return cryptoUnavailable();
  }
};
