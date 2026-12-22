/** GET /api/auth/mfa/status — estado do segundo fator da própria conta. */
import { mfaStatus, type MfaEnv } from "../_mfa";
import { json } from "../_shared";
import { mfaAccount } from "./_context";

export const onRequestGet: PagesFunction<MfaEnv> = async (context) => {
  const account = await mfaAccount(context);
  if ("response" in account) return account.response;
  try {
    return json(await mfaStatus(context.env, account.user.id), 200);
  } catch {
    return json({ error: "Segundo fator indisponível.", code: "MFA_UNAVAILABLE" }, 503);
  }
};
