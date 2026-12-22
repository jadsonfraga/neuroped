/**
 * GET /api/auth/me — retorna o usuário do access token (Authorization: Bearer).
 */
import { json, publicUser, getUserById } from "./_shared";
import { verifyJwt } from "./_crypto";
import { isSessionFamilyActive } from "./_sessions";
import { hasActiveFactor, mfaExempt, mfaRequiredForStaff, type MfaEnv } from "./_mfa";

export const onRequestGet: PagesFunction<MfaEnv> = async (context) => {
  const { env, request } = context;

  const secret = env.NEUROPED_JWT_SECRET;
  if (!secret || secret.trim().length < 32 || !env.DB) {
    return json({ error: "Auth indisponível.", code: "AUTH_UNAVAILABLE" }, 503);
  }

  const auth = request.headers.get("Authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const payload = token ? await verifyJwt(token, secret) : null;
  if (!payload || payload.type !== "access") {
    return json({ error: "Não autenticado.", code: "UNAUTHENTICATED" }, 401);
  }

  const user = await getUserById(env.DB, payload.sub);
  if (!user || !user.is_active) {
    return json({ error: "Sessão inválida.", code: "INVALID_SESSION" }, 401);
  }
  if (!(await isSessionFamilyActive(env.DB, user.id, payload.sid))) {
    return json({ error: "Sessão revogada.", code: "INVALID_SESSION" }, 401);
  }

  // Estado do segundo fator para a UI. Falha de leitura não derruba o /me:
  // a exigência real é aplicada pelo middleware, que falha fechado.
  let mfaEnabled = false;
  const exempt = mfaExempt(user, env);
  if (!exempt) {
    try {
      mfaEnabled = await hasActiveFactor(env.DB, user.id);
    } catch {
      mfaEnabled = false;
    }
  }
  return json(
    {
      ...publicUser(user, env),
      mfaEnabled,
      mfaEnrollmentRequired: !exempt && mfaRequiredForStaff(env) && !mfaEnabled,
    },
    200,
  );
};
