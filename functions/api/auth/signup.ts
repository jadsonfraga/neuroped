import { hashPassword } from "./_crypto";
import {
  emailVerificationConfigured,
  issueEmailVerification,
  type EmailVerificationEnv,
} from "./_emailVerification";
import { ensureLegalAcceptanceSchema, legalAcceptanceStatements } from "./_legal";
import { passwordPolicyError } from "./_passwordPolicy";
import {
  enforceLoginAbuseLimit,
  enforcePublicAttemptLimit,
  registerLoginAbuseFailure,
} from "./_rateLimit";
import { createSessionTokens } from "./_sessions";
import { getUserByEmail, json, publicUser, type UserRow } from "./_shared";
import { isPlainObject } from "../_request";
import { checkLegalAcceptance } from "../../../shared/legal";

const EMAIL_MAX = 254;

/**
 * POST /api/auth/signup — cadastro self-service do SaaS.
 *
 * Fechado por padrão: só opera com SAAS_SIGNUP_ENABLED="true". Abrir cadastro
 * público numa plataforma de saúde é decisão de negócio do operador, não um
 * default de código. Enquanto desligado, a resposta é honesta (503), nunca um
 * fluxo fake.
 *
 * A conta nasce com papel global 'professional' e nenhuma clínica: o acesso a
 * dados clínicos continua condicionado a criar/entrar numa clínica (membership
 * + entitlement de billing), então o cadastro em si não expande superfície
 * clínica. Usa a política canônica compartilhada por signup, convite e troca
 * de senha; mesmo balde de abuso por IP do login contém criação em massa.
 */
function validEmail(email: string): boolean {
  return email.length <= EMAIL_MAX && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const onRequestPost: PagesFunction<EmailVerificationEnv> = async (
  context,
) => {
  const { env, request } = context;

  if (env.SAAS_SIGNUP_ENABLED !== "true") {
    return json(
      {
        error: "Cadastro self-service não está habilitado nesta instalação.",
        code: "SIGNUP_DISABLED",
      },
      503,
    );
  }
  if (!emailVerificationConfigured(env)) {
    return json(
      {
        error:
          "Cadastro indisponível: a confirmação de e-mail não está configurada.",
        code: "EMAIL_VERIFICATION_NOT_CONFIGURED",
        blockedExternal: "BLOCKED_EXTERNAL_RESEND",
      },
      503,
    );
  }
  if (!env.DB)
    return json({ error: "Banco indisponível.", code: "DB_UNAVAILABLE" }, 503);
  const secret = env.NEUROPED_JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    return json(
      { error: "Autenticação não configurada.", code: "AUTH_NOT_CONFIGURED" },
      503,
    );
  }

  try {
    const limit = await enforceLoginAbuseLimit(env, request, secret);
    if (limit) return limit;
  } catch {
    // O middleware global mantém o teto por IP; indisponibilidade do bucket
    // auxiliar não bloqueia o cadastro.
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!isPlainObject(parsed))
      return json({ error: "Corpo JSON inválido.", code: "INVALID_JSON" }, 400);
    body = parsed;
  } catch {
    return json({ error: "Corpo JSON inválido.", code: "INVALID_JSON" }, 400);
  }

  const name =
    typeof body.name === "string" ? body.name.trim().slice(0, 160) : "";
  const email =
    typeof body.email === "string"
      ? body.email
          .trim()
          .toLowerCase()
          .slice(0, EMAIL_MAX + 1)
      : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 2)
    return json(
      { error: "Informe seu nome completo.", code: "VALIDATION_ERROR" },
      400,
    );
  if (!validEmail(email))
    return json({ error: "E-mail inválido.", code: "VALIDATION_ERROR" }, 400);
  const policyError = passwordPolicyError(password);
  if (policyError)
    return json({ error: policyError, code: "WEAK_PASSWORD" }, 400);
  // Aceite versionado obrigatório (shared/legal.ts): a conta só nasce com a
  // prova de QUAL versão dos Termos e da Política foi aceita.
  const legal = checkLegalAcceptance(body.acceptedLegal);
  if (!legal.ok) return json({ error: legal.error, code: legal.code }, 400);

  // Sucesso também conta: sem captcha, o teto de tentativas por IP é o que
  // impede criação em massa de contas e spam de e-mail de confirmação.
  try {
    const attemptLimit = await enforcePublicAttemptLimit(
      env,
      request,
      secret,
      "signup",
      10,
    );
    if (attemptLimit) return attemptLimit;
  } catch {
    // Bucket auxiliar indisponível não bloqueia o cadastro (teto global vale).
  }

  const reservedEmails = [env.NEUROPED_E2E_EMAIL, env.ADMIN_EMAIL]
    .map((value) => value?.trim().toLowerCase())
    .filter(Boolean);
  const emailInUse = json(
    {
      error: "Este e-mail não está disponível para cadastro.",
      code: "EMAIL_IN_USE",
    },
    409,
  );
  if (reservedEmails.includes(email)) {
    try {
      await registerLoginAbuseFailure(env, request, secret);
    } catch {
      // Resposta externa idêntica mesmo sem o bucket distribuído.
    }
    return emailInUse;
  }

  const passwordHash = await hashPassword(password);
  const userId = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    await ensureLegalAcceptanceSchema(env.DB);
    // Conta e aceite no MESMO batch: ou os dois existem, ou nenhum.
    const [inserted] = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users
             (id, name, email, password_hash, must_change_password, failed_login_attempts,
              role, is_active, created_at, updated_at)
           SELECT ?, ?, ?, ?, 0, 0, 'professional', 1, ?, ?
            WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = ?)`,
      ).bind(userId, name, email, passwordHash, now, now, email),
      ...legalAcceptanceStatements(env.DB, userId, now, "signup"),
    ]);
    if ((inserted?.meta?.changes ?? 0) !== 1) {
      try {
        await registerLoginAbuseFailure(env, request, secret);
      } catch {
        // Tentativas repetidas contra e-mails existentes contam no teto de abuso.
      }
      return emailInUse;
    }
  } catch (error) {
    console.error("[auth/signup] DB error", error);
    return json(
      { error: "Não foi possível concluir o cadastro.", code: "DB_ERROR" },
      500,
    );
  }

  const user = (await getUserByEmail(env.DB, email)) as UserRow | null;
  if (!user) {
    return json(
      { error: "Não foi possível concluir o cadastro.", code: "DB_ERROR" },
      500,
    );
  }

  // O servidor diz a verdade sobre o envio: o booleano de issueEmailVerification
  // é false quando o provedor recusou (domínio não verificado, chave revogada) e
  // o token pendente já foi apagado. Sem isso a conta nascia "verificação
  // pendente" sem que ninguém soubesse que o link nunca saiu.
  let verificationDelivered = false;
  try {
    verificationDelivered = await issueEmailVerification(env.DB, env, {
      id: user.id,
      email: user.email,
    });
  } catch (error) {
    console.error("[auth/signup] verificação de e-mail não emitida", error);
  }

  try {
    const tokens = await createSessionTokens(env.DB, user, secret);
    return json(
      {
        ...tokens,
        user: publicUser(user, env),
        emailVerificationRequired: true,
        emailVerificationDelivery: verificationDelivered ? "sent" : "failed",
        ...(verificationDelivered
          ? {}
          : { blockedExternal: "BLOCKED_EXTERNAL_RESEND" }),
      },
      201,
    );
  } catch (error) {
    console.error("[auth/signup] sessão indisponível", error);
    return json(
      {
        created: true,
        error: "Conta criada. Faça login para continuar.",
        code: "AUTH_SESSION_UNAVAILABLE",
        emailVerificationDelivery: verificationDelivered ? "sent" : "failed",
        ...(verificationDelivered ? {} : { blockedExternal: "BLOCKED_EXTERNAL_RESEND" }),
      },
      503,
    );
  }
};
