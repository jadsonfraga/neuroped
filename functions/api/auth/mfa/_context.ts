/**
 * Contexto comum das rotas autenticadas de segundo fator (status, setup,
 * activate, disable). A sessão já foi validada pelo middleware global; aqui
 * só se recarrega a conta e se recusam as identidades isentas.
 */
import { getContextUser } from "../_authorization";
import { mfaExempt, type MfaEnv } from "../_mfa";
import { getUserById, json, type UserRow } from "../_shared";
import { isPlainObject } from "../../_request";

export async function mfaAccount(
  context: { env: MfaEnv; data?: unknown },
): Promise<{ user: UserRow } | { response: Response }> {
  const { env } = context;
  if (!env.DB) return { response: json({ error: "Banco indisponível.", code: "DB_UNAVAILABLE" }, 503) };
  const contextUser = getContextUser(context);
  if (!contextUser) return { response: json({ error: "Não autenticado.", code: "UNAUTHENTICATED" }, 401) };
  const user = await getUserById(env.DB, contextUser.id);
  if (!user || !user.is_active) {
    return { response: json({ error: "Conta indisponível.", code: "ACCOUNT_UNAVAILABLE" }, 409) };
  }
  if (mfaExempt(user, env)) {
    return {
      response: json(
        { error: "Esta conta não usa segundo fator.", code: "MFA_NOT_APPLICABLE" },
        403,
      ),
    };
  }
  return { user };
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    return isPlainObject(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function cryptoUnavailable(): Response {
  return json(
    { error: "Segundo fator indisponível neste ambiente.", code: "MFA_UNAVAILABLE" },
    503,
  );
}
