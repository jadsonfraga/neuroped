/**
 * POST /api/auth/login — autentica e emite tokens (access + refresh).
 *
 * Resposta (contrato da UI): { accessToken, refreshToken, expiresIn, user }.
 * Mensagens genéricas em falha (não revela se o e-mail existe).
 */
import {
  type Env,
  json,
  publicUser,
  getUserByEmail,
  isLocked,
  registerFailedAttempt,
  registerSuccessfulLogin,
  bootstrapAdmin,
  bootstrapE2EAccount,
} from "./_shared";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "./_crypto";
import { createSessionTokens } from "./_sessions";
import { isPlainObject } from "../_request";
import { AUTH_INPUT_LIMITS } from "./_limits";
import { enforceLoginAbuseLimit, registerLoginAbuseFailure } from "./_rateLimit";
import {
  ensureVisitorAccount,
  isVisitorLoginName,
  visitorFingerprint,
  visitorPasswordMatches,
} from "./_visitor";
import { createMfaChallenge, hasActiveFactor, mfaExempt, mfaRequiredForStaff } from "./_mfa";

const INVALID = { error: "Credenciais inválidas.", code: "INVALID_CREDENTIALS" };

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { env, request } = context;

  const secret = env.NEUROPED_JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    return json(
      { error: "Autenticação não configurada (NEUROPED_JWT_SECRET ausente).", code: "AUTH_NOT_CONFIGURED" },
      503,
    );
  }
  if (!env.DB) {
    return json({ error: "Banco indisponível.", code: "DB_UNAVAILABLE" }, 503);
  }

  // ADMIN_EMAIL e NEUROPED_E2E_EMAIL são identidades mutuamente exclusivas.
  // Esta validação precisa ocorrer antes de bootstrapAdmin(): em banco novo,
  // detectar a colisão somente depois criaria uma conta privilegiada no e-mail
  // reservado à sentinela técnica antes de falhar fechado.
  const adminEmail = env.ADMIN_EMAIL?.toLowerCase().trim();
  const e2eEmail = env.NEUROPED_E2E_EMAIL?.toLowerCase().trim();
  const e2ePassword = env.NEUROPED_E2E_PASSWORD;
  if (adminEmail && e2eEmail && adminEmail === e2eEmail) {
    console.error("[auth/login] ADMIN_EMAIL colide com NEUROPED_E2E_EMAIL reservado");
    return json(
      { error: "Autenticação temporariamente indisponível.", code: "AUTH_CONFIGURATION_INVALID" },
      503,
    );
  }

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return json({ error: "Corpo inválido.", code: "INVALID_JSON" }, 400);
  }
  if (!isPlainObject(parsed)) {
    return json({ error: "Corpo deve ser um objeto JSON.", code: "INVALID_JSON" }, 400);
  }
  const body = parsed as { email?: unknown; password?: unknown };

  const rawEmail = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (
    rawEmail.length > AUTH_INPUT_LIMITS.email ||
    password.length > AUTH_INPUT_LIMITS.password
  ) {
    return json(
      { error: "Credenciais excedem o tamanho permitido.", code: "VALIDATION_ERROR" },
      400,
    );
  }
  const email = rawEmail.toLowerCase().trim();
  if (!email || !password) {
    return json({ error: "Informe e-mail e senha.", code: "MISSING_FIELDS" }, 400);
  }

  // Credential stuffing entre múltiplas contas precisa de um limite distribuído,
  // além do lockout por conta e do limiter geral do middleware.
  try {
    const abuseLimit = await enforceLoginAbuseLimit(env, request, secret);
    if (abuseLimit) return abuseLimit;
  } catch {
    // O lockout por conta continua disponível; falha do limitador auxiliar não
    // transforma indisponibilidade de telemetria em indisponibilidade de login.
  }

  // Login de visitante (somente escalas): autentica SÓ contra o segredo do
  // ambiente, em tempo constante, e nunca passa pelo lockout por conta (uma
  // conta compartilhada trancada por terceiros negaria acesso a todos; o teto
  // distribuído por IP acima continua valendo). Sem o segredo: 401 genérico.
  if (isVisitorLoginName(email)) {
    if (!(await visitorPasswordMatches(env, password))) {
      try {
        await registerLoginAbuseFailure(env, request, secret);
      } catch {
        // Resposta externa permanece genérica mesmo se o bucket auxiliar falhar.
      }
      return json(INVALID, 401);
    }
    try {
      const fingerprint = await visitorFingerprint(env);
      const visitor = fingerprint ? await ensureVisitorAccount(env.DB, fingerprint) : null;
      if (!visitor) return json(INVALID, 401);
      const tokens = await createSessionTokens(env.DB, visitor, secret);
      return json({ ...tokens, user: publicUser(visitor, env) }, 200);
    } catch (error) {
      console.error("[auth/login] visitante: sessão indisponível:", error);
      return json(
        { error: "Sessão de autenticação indisponível.", code: "AUTH_SESSION_UNAVAILABLE" },
        503,
      );
    }
  }

  // Provisiona o admin inicial (idempotente) antes de buscar o usuário, somente
  // depois de provar que sua identidade não colide com a sentinela E2E.
  try {
    await bootstrapAdmin(env.DB, env);
  } catch {
    /* bootstrap é best-effort; não bloqueia login de usuários já existentes */
  }

  // O e-mail E2E é uma identidade reservada. Qualquer tentativa com esse e-mail
  // precisa apresentar exatamente o secret técnico atual; nunca pode cair no
  // fluxo humano normal, ainda que exista uma conta humana colidindo no banco.
  const isReservedE2EIdentity = !!e2eEmail && email === e2eEmail;
  if (isReservedE2EIdentity) {
    if (!e2ePassword || password !== e2ePassword) {
      try {
        await registerLoginAbuseFailure(env, request, secret);
      } catch {
        // Resposta externa permanece genérica mesmo se o bucket auxiliar falhar.
      }
      return json(INVALID, 401);
    }
    try {
      await bootstrapE2EAccount(env.DB, env, password);
    } catch {
      return json(INVALID, 401);
    }
  }

  const user = await getUserByEmail(env.DB, email);
  const locked = user ? isLocked(user) : false;

  // Mesmo quando o e-mail não existe, executa PBKDF2 sobre um hash sentinela.
  // Estado inexistente/inativo/bloqueado e senha incorreta compartilham a mesma
  // resposta externa para não funcionar como oráculo de cadastro.
  const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_PASSWORD_HASH);
  if (!user || !user.is_active || locked || !ok) {
    if (user && user.is_active && !locked && !ok) {
      await registerFailedAttempt(env.DB, user);
      try {
        await registerLoginAbuseFailure(env, request, secret);
      } catch {
        // O contador atômico por conta já foi registrado.
      }
    } else {
      try {
        await registerLoginAbuseFailure(env, request, secret);
      } catch {
        // A resposta externa continua genérica mesmo sem o bucket distribuído.
      }
    }
    return json(INVALID, 401);
  }

  // Segundo fator: com TOTP ativo, a senha certa só abre um desafio de uso
  // único (5 min, 5 tentativas). O contador de falhas da conta NÃO é zerado
  // aqui — só quando o segundo fator também confere (auth/mfa/verify) — para
  // que a senha vazada não renove as tentativas de adivinhar o código.
  const exemptFromMfa = isReservedE2EIdentity || mfaExempt(user, env);
  if (!exemptFromMfa) {
    try {
      if (await hasActiveFactor(env.DB, user.id)) {
        const mfaToken = await createMfaChallenge(env.DB, user.id);
        return json({ mfaRequired: true, mfaToken, methods: ["totp", "recovery"] }, 200);
      }
    } catch (error) {
      console.error("[auth/login] segundo fator indisponível:", error instanceof Error ? error.name : "erro");
      return json(
        { error: "Sessão de autenticação indisponível.", code: "AUTH_SESSION_UNAVAILABLE" },
        503,
      );
    }
  }

  // Entre a leitura e este ponto a conta pode ter sido desativada/bloqueada.
  // O UPDATE condicional impede emitir sessão para um estado que deixou de valer.
  if (!(await registerSuccessfulLogin(env.DB, user))) {
    return json(INVALID, 401);
  }
  try {
    // Para a identidade E2E reservada, a ausência de clinic_membership entra
    // na própria SQL que emite a sessão inicial: uma membership criada entre
    // a revalidação atômica do bootstrap e este ponto zera as linhas afetadas
    // em vez de emitir tokens para uma sentinela que acabou de ganhar acesso.
    const tokens = await createSessionTokens(env.DB, user, secret, {
      requireNoClinicMembership: isReservedE2EIdentity,
    });
    // Mesmo contrato do /api/auth/me: a UI sabe já no login se a clínica exige
    // o segundo fator e esta conta ainda não o ativou (aqui, sem fator ativo).
    return json(
      {
        ...tokens,
        user: {
          ...publicUser(user, env),
          mfaEnabled: false,
          mfaEnrollmentRequired: !exemptFromMfa && mfaRequiredForStaff(env),
        },
      },
      200,
    );
  } catch (error) {
    console.error("[auth/login] não foi possível criar sessão revogável:", error);
    return json(
      { error: "Sessão de autenticação indisponível.", code: "AUTH_SESSION_UNAVAILABLE" },
      503,
    );
  }
};