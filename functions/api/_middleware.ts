/**
 * _middleware.ts — Middleware global para todas as functions/api/*
 * Aplicado automaticamente pelo Cloudflare Pages a todas as rotas filhas.
 */

import { writeApiMetric, type ApiMetricsEnv } from "./_observability";
import { tenantManagementAuthorization } from "./tenant/_managementAuthorization";

interface Env extends ApiMetricsEnv {
  DB?: D1Database;
  RATE_LIMIT_KV?: KVNamespace;
  ENVIRONMENT?: string;
  DEMO_API_WRITES_ENABLED?: string;
  NEUROPED_JWT_SECRET?: string;
  ADMIN_EMAIL?: string;
  NEUROPED_E2E_EMAIL?: string;
  NEUROPED_VISITOR_PASSWORD?: string;
  /** "true" exige segundo fator ativo de toda conta humana da equipe (desligado por padrão). */
  AUTH_MFA_REQUIRED?: string;
}

import { verifyJwt } from "./auth/_crypto";
import { getUserById, publicUser, type PublicUser } from "./auth/_shared";
import { isSessionFamilyActive, revokeSessionFamily } from "./auth/_sessions";
import {
  canReadAuditLog,
  canWriteClinicalData,
  type AuthContextData,
} from "./auth/_authorization";
import { resolveBillingClinicId } from "./billing/_guard";
import { VISITOR_ROLE, visitorApiAllowed, visitorSessionCurrent } from "./auth/_visitor";
import { getClinicMembership, membershipCanWriteClinical } from "./tenant/_core";
import { hasActiveFactor, mfaExempt, mfaRequiredForStaff } from "./auth/_mfa";

const inMemoryRateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "1; mode=block",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

const OFFICIAL_CROSS_ORIGINS: ReadonlySet<string> = new Set([
  "https://superneuroped.vercel.app",
] as const);

function getCorsHeaders(origin: string | null, requestOrigin: string): Record<string, string> {
  const allowed = origin === requestOrigin || Boolean(origin && OFFICIAL_CROSS_ORIGINS.has(origin));
  if (!allowed || !origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, X-Tenant-Id",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

const PUBLIC_API_PATHS = new Set([
  "/api/health",
  "/api/version",
  "/api/cert",
  "/api/auth/login",
  "/api/auth/refresh",
  "/api/auth/logout",
  // Segunda etapa do login com segundo fator: acontece antes de existir sessão.
  // Exige o desafio de uso único emitido pelo /api/auth/login após a senha.
  "/api/auth/mfa/verify",
  "/api/auth/signup",
  // Recuperação de senha self-service: por definição acontece SEM sessão.
  // forgot-password é anti-enumeração (202 genérico) e rate-limited por IP;
  // reset-password exige o token de uso único enviado por e-mail.
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  // Confirmação de posse do e-mail: quem abre o link do e-mail normalmente
  // ainda não tem sessão. verify-email exige o token de uso único; o reenvio é
  // anti-enumeração (202 genérico) e rate-limited.
  "/api/auth/verify-email",
  "/api/auth/resend-verification",
  "/api/public-booking",
  "/api/public-intake",
  "/api/public-scale",
  "/api/public-family-portal",
  // Área da família (login de 6 meses): o login é a própria credencial
  // (login + código) e as demais visões exigem o token de sessão familiar;
  // o handler valida a credencial/sessão em cada uso, como no portal.
  "/api/public-family-access",
  // BrincaMente da família: o handler exige sessão familiar válida e a flag
  // BRINCAMENTE_ENABLED (desligada, responde 503 antes de qualquer leitura).
  "/api/public-brincamente",
  // Inventário TEA da família: o handler exige sessão familiar válida e a
  // flag INVENTARIO_TEA_ENABLED (desligada, responde 503 antes de qualquer
  // leitura). A família só vê/responde transversais e perguntas da faixa
  // autorizada da aplicação em andamento.
  "/api/public-inventario-tea",
  "/api/public-followup",
  "/api/public-followup-checkin",
  // Confirmação de presença a partir do lembrete (desligada por padrão por
  // ATTENDANCE_CONFIRMATION_ENABLED; sem a flag responde 404). O handler valida
  // o token de 256 bits do link; só registra presença, nunca remarca/cancela.
  "/api/public-attendance",
  // Pesquisa curta pós-consulta (desligada por padrão por SATISFACTION_SURVEY_ENABLED;
  // sem a flag responde 404). O handler valida o token de 256 bits do link.
  "/api/public-satisfaction",
  // O webhook do provedor de cobrança se autentica sozinho por
  // `asaas-access-token` (comparação em tempo constante, ≥32 caracteres,
  // functions/api/billing/_provider.ts validateAsaasWebhook) e falha fechado
  // (503) se o segredo não estiver configurado. O provedor nunca envia
  // `Authorization: Bearer`, então exigir sessão de usuário aqui bloqueava
  // toda notificação de pagamento antes de chegar ao handler.
  "/api/billing/webhook",
]);

// Rotas onde a autenticação é opcional: sem Authorization a requisição segue
// anônima (o handler valida seu próprio token de convite); com Authorization,
// a validação completa de sessão se aplica — necessário para o caso "convidado
// que já possui conta", que exige provar ser o destinatário do convite.
const OPTIONAL_AUTH_API_PATHS = new Set([
  "/api/billing/accept",
]);

const PASSWORD_CHANGE_ALLOWED_PATHS = new Set([
  "/api/auth/me",
  "/api/auth/change-password",
]);

// Com AUTH_MFA_REQUIRED ligado, quem ainda não ativou o segundo fator só
// alcança o necessário para ativá-lo (e trocar a senha, se também for exigido).
const MFA_ENROLLMENT_ALLOWED_PATHS = new Set([
  "/api/auth/me",
  "/api/auth/change-password",
  "/api/auth/mfa/status",
  "/api/auth/mfa/setup",
  "/api/auth/mfa/activate",
]);

function apiError(message: string, code: string, status: number): Response {
  return new Response(JSON.stringify({ error: message, code }), {
    status,
    headers: { "Content-Type": "application/json", ...SECURITY_HEADERS },
  });
}

interface AuthorizationResult {
  failure: Response | null;
  user: PublicUser | null;
}

function passwordChangeFailure(request: Request, user: PublicUser): Response | null {
  if (!user.mustChangePassword) return null;
  const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  if (PASSWORD_CHANGE_ALLOWED_PATHS.has(path)) return null;
  return apiError(
    "Troca de senha obrigatória antes de acessar dados clínicos.",
    "PASSWORD_CHANGE_REQUIRED",
    403,
  );
}

function roleFailure(request: Request, user: PublicUser): Response | null {
  const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (path === "/api/audit-log" && !canReadAuditLog(user)) {
    return apiError("Acesso restrito ao administrador.", "FORBIDDEN", 403);
  }

  const isWrite = ["POST", "PATCH", "PUT", "DELETE"].includes(method);
  const isOwnConsentWrite = path === "/api/consents" && method === "POST";
  const isOwnPasswordChange = path === "/api/auth/change-password" && method === "POST";
  // Segundo fator é segurança da própria conta (recepção incluída), não dado clínico.
  const isOwnMfaWrite = path.startsWith("/api/auth/mfa/") && method === "POST";
  // Aceitar convite de clínica é uma ação da própria conta, gated pelo token
  // do convite — um convidado com papel global 'reader'/'operator' precisa
  // conseguir aceitar mesmo sem permissão de escrita clínica.
  const isOwnInvitationAccept = path === "/api/billing/accept" && method === "POST";
  // Perfil profissional próprio (emissor de documentos) é dado da conta, não
  // dado clínico de paciente.
  const isOwnProfileWrite = path === "/api/me/profile" && method === "PUT";
  // `operator` pode escrever somente no endpoint operacional. A própria função
  // /api/operations resolve o vínculo com o profissional e filtra as ações;
  // nenhuma rota clínica herda esta exceção.
  const isDelegatedOperationalWrite =
    user.role === "operator" && path === "/api/operations" && method === "POST";
  // A recepção apenas acusa recebimento; esta rota tem seu próprio gate de vínculo e escopo.
  const isFollowupReceiptWrite =
    (user.role === "operator" || user.role === "reader") &&
    path === "/api/operations/followup-receipts" && method === "POST";
  // A recepção libera/revoga brincadeiras do BrincaMente (ato operacional);
  // a rota tem seu próprio gate de membership (brincamente.release) e não
  // concede leitura de relatos nem de notas clínicas.
  const isBrincamenteReleaseWrite =
    user.role === "operator" &&
    path === "/api/live/brincamente" &&
    (method === "POST" || method === "PATCH");

  if (
    isWrite &&
    !isOwnConsentWrite &&
    !isOwnPasswordChange &&
    !isOwnMfaWrite &&
    !isOwnInvitationAccept &&
    !isOwnProfileWrite &&
    !isDelegatedOperationalWrite &&
    !isFollowupReceiptWrite &&
    !isBrincamenteReleaseWrite &&
    !canWriteClinicalData(user)
  ) {
    return apiError("Perfil sem permissão para alterar dados clínicos.", "FORBIDDEN", 403);
  }
  return null;
}

/**
 * S10 (docs/saas/spiral/BACKLOG.md): `roleFailure` decide escrita pelo papel
 * GLOBAL do usuário, mas o Clinical Core LIVE (functions/api/live/**) já
 * decide por MEMBERSHIP da clínica (requireBillingEntitlement escopo
 * "clinical", membershipCanWriteClinical nos próprios handlers). Uma conta
 * pode ter membership `owner`/`clinic_admin`/`professional` numa clínica —
 * com `clinical.write` concedido e entitlement ativo — e ainda assim carregar
 * um papel global desatualizado (ex.: `billing/accept.ts` só define o papel
 * global na PRIMEIRA conta criada; convites seguintes para papéis de
 * clínica mais altos não o revisitam). Esta função reautoriza a escrita LIVE
 * pela mesma fonte de verdade que o próprio Clinical Core usa, sem enfraquecer
 * nada: quando a clínica não é resolvível ou a membership não concede
 * `clinical.write`, cai no gate global de sempre (`roleFailure`), preservando
 * o fail-closed de `/api/patients` e demais rotas legadas, que esta função
 * nunca toca.
 */
async function liveClinicalWriteAuthorization(
  db: D1Database,
  request: Request,
  user: PublicUser,
): Promise<{ handled: false } | { handled: true; failure: Response | null }> {
  const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();
  if (!path.startsWith("/api/live/") || !["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    return { handled: false };
  }
  try {
    const clinicId = await resolveBillingClinicId(db, user.id, request);
    if (!clinicId) return { handled: false };
    const membership = await getClinicMembership(db, clinicId, user);
    if (!membership || !membershipCanWriteClinical(membership)) return { handled: false };
    return { handled: true, failure: null };
  } catch {
    return { handled: false };
  }
}

async function authorizeClinicalApi(request: Request, env: Env): Promise<AuthorizationResult> {
  if (!env.DB) return { failure: null, user: null };
  const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  if (PUBLIC_API_PATHS.has(path)) return { failure: null, user: null };
  // Auth opcional: sem header a requisição segue anônima e o handler aplica o
  // próprio gate (token de convite); com header, validação integral abaixo.
  if (OPTIONAL_AUTH_API_PATHS.has(path) && !request.headers.get("Authorization")) {
    return { failure: null, user: null };
  }

  const secret = env.NEUROPED_JWT_SECRET;
  if (!secret?.trim() || secret.trim().length < 32) {
    return { failure: apiError("Autenticação do servidor não configurada.", "AUTH_NOT_CONFIGURED", 503), user: null };
  }

  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const payload = token ? await verifyJwt(token, secret) : null;
  if (!payload || payload.type !== "access") {
    return { failure: apiError("Não autenticado.", "UNAUTHENTICATED", 401), user: null };
  }

  let row;
  try {
    row = await getUserById(env.DB, payload.sub);
    if (!row || !row.is_active) return { failure: apiError("Sessão inválida.", "INVALID_SESSION", 401), user: null };
    if (!(await isSessionFamilyActive(env.DB, row.id, payload.sid))) {
      return { failure: apiError("Sessão revogada.", "INVALID_SESSION", 401), user: null };
    }

    // Comparação de string barata em toda requisição autenticada; a consulta
    // extra de clinic_memberships só ocorre quando o e-mail casa com a
    // identidade E2E reservada (tráfego clínico normal nunca entra aqui).
    // Cobre o access token de curta duração já emitido antes de uma
    // membership ser criada para essa identidade — sem depender de o
    // cliente chamar /api/auth/refresh para que a reserva seja aplicada.
    const reservedE2EEmail = env.NEUROPED_E2E_EMAIL?.toLowerCase().trim();
    if (reservedE2EEmail && row.email.toLowerCase().trim() === reservedE2EEmail) {
      const membership = await env.DB
        .prepare(
          `SELECT 1 AS has_membership FROM clinic_memberships WHERE user_id = ? LIMIT 1`,
        )
        .bind(row.id)
        .first<{ has_membership: number }>();
      if (row.role !== "reader" || membership) {
        if (payload.sid) {
          await revokeSessionFamily(env.DB, payload.sid, row.id, "account_disabled");
        }
        return { failure: apiError("Sessão inválida.", "INVALID_SESSION", 401), user: null };
      }
    }
  } catch {
    return { failure: apiError("Autenticação temporariamente indisponível.", "AUTH_UNAVAILABLE", 503), user: null };
  }

  const user = publicUser(row, env);

  // Visitante (somente escalas): deny-by-default, antes de qualquer outro gate.
  // O segredo do ambiente é o interruptor: removido, as sessões já emitidas
  // deixam de valer na próxima requisição. Fora da allowlist: 403, sem exceção
  // para troca de senha, consentimento, perfil ou convite.
  if (user.role === VISITOR_ROLE) {
    // Segredo removido ou trocado desde que a sessão foi emitida: revoga a
    // família na hora (não depende de a aba chamar refresh) e nega.
    if (!(await visitorSessionCurrent(env, row.password_hash))) {
      if (payload.sid) {
        try {
          await revokeSessionFamily(env.DB, payload.sid, row.id, "account_disabled");
        } catch {
          // A negação não depende da revogação ter sido gravada.
        }
      }
      return { failure: apiError("Sessão inválida.", "INVALID_SESSION", 401), user: null };
    }
    const pathname = new URL(request.url).pathname;
    if (!visitorApiAllowed(request.method, pathname)) {
      return {
        failure: apiError("Acesso de visitante restrito às escalas.", "VISITOR_RESTRICTED", 403),
        user,
      };
    }
    return { failure: null, user };
  }

  // Exigência do segundo fator (AUTH_MFA_REQUIRED, desligada por padrão). Vem
  // antes do gate de troca de senha; a lista liberada inclui a troca de senha,
  // então quem precisa trocar a senha continua barrado por aquele gate.
  if (mfaRequiredForStaff(env) && !mfaExempt(row, env) && !MFA_ENROLLMENT_ALLOWED_PATHS.has(path)) {
    let enrolled: boolean;
    try {
      enrolled = await hasActiveFactor(env.DB, row.id);
    } catch {
      return {
        failure: apiError("Autenticação temporariamente indisponível.", "AUTH_UNAVAILABLE", 503),
        user,
      };
    }
    if (!enrolled) {
      return {
        failure: apiError(
          "Ative a verificação em duas etapas antes de continuar.",
          "MFA_ENROLLMENT_REQUIRED",
          403,
        ),
        user,
      };
    }
  }
  const passwordFailure = passwordChangeFailure(request, user);
  if (passwordFailure) return { failure: passwordFailure, user };
  const tenantAuthorization = await tenantManagementAuthorization(env.DB, request, user);
  if (tenantAuthorization.handled) {
    return { failure: tenantAuthorization.failure, user };
  }
  // A busca nominal usa POST só para manter nomes fora de URLs. A função
  // verifica clinical.read, membership e entitlement como o GET de pacientes.
  if (path === "/api/live/patients/search" && request.method === "POST") {
    return { failure: null, user };
  }
  const liveAuthorization = await liveClinicalWriteAuthorization(env.DB, request, user);
  if (liveAuthorization.handled) {
    return { failure: liveAuthorization.failure, user };
  }
  return { failure: roleFailure(request, user), user };
}

function getRateLimitKey(request: Request): string {
  // `X-Forwarded-For` é livremente definido pelo cliente; só o cabeçalho que
  // a borda da Cloudflare sobrescreve (`CF-Connecting-IP`) é confiável para
  // chavear o limite — do contrário bastaria girar o header para burlá-lo.
  // Consistente com functions/api/auth/_rateLimit.ts.
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  return `rl:${ip}`;
}

async function checkRateLimit(
  key: string,
  kv?: KVNamespace,
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const now = Date.now();
  const blockKey = `rate-limit:block:${key}`;
  if (kv) {
    try {
      const distributedReset = Number(await kv.get(blockKey));
      if (Number.isFinite(distributedReset) && distributedReset > now) {
        return { allowed: false, remaining: 0, resetAt: distributedReset };
      }
    } catch {
      // KV é reforço distribuído; falha dele não derruba a API nem elimina o teto local.
    }
  }

  let entry = inMemoryRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
    inMemoryRateMap.set(key, entry);
  }
  entry.count += 1;
  const remaining = Math.max(0, RATE_LIMIT_MAX - entry.count);
  const allowed = entry.count <= RATE_LIMIT_MAX;
  if (!allowed && kv) {
    try {
      await kv.put(blockKey, String(entry.resetAt), { expirationTtl: 60 });
    } catch {
      // Mantém o bloqueio local mesmo se a propagação distribuída falhar.
    }
  }
  if (inMemoryRateMap.size > 10_000) {
    for (const [k, v] of inMemoryRateMap.entries()) if (now > v.resetAt) inMemoryRateMap.delete(k);
  }
  return { allowed, remaining, resetAt: entry.resetAt };
}

const executeRequest: PagesFunction<Env> = async (context) => {
  const { request, env, next } = context;
  const origin = request.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin, new URL(request.url).origin);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...corsHeaders, ...SECURITY_HEADERS } });
  }

  const rl = await checkRateLimit(getRateLimitKey(request), env.RATE_LIMIT_KV);
  if (!rl.allowed) {
    return new Response(JSON.stringify({
      error: "Muitas requisições. Aguarde antes de tentar novamente.",
      code: "RATE_LIMIT_EXCEEDED",
      retryAfter: Math.ceil((rl.resetAt - Date.now()) / 1000),
    }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(Math.ceil((rl.resetAt - Date.now()) / 1000)),
        "X-RateLimit-Remaining": "0",
        ...corsHeaders,
        ...SECURITY_HEADERS,
      },
    });
  }

  if (["POST", "PATCH", "PUT"].includes(request.method)) {
    const ct = (request.headers.get("Content-Type") ?? "").toLowerCase();
    const bodyPath = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
    const multipartAllowed =
      request.method === "POST" &&
      bodyPath === "/api/integrations/boaconsulta/import" &&
      ct.includes("multipart/form-data");
    if (!ct.includes("application/json") && !multipartAllowed) {
      return new Response(JSON.stringify({ error: "Content-Type deve ser application/json", code: "INVALID_CONTENT_TYPE" }), {
        status: 415,
        headers: { "Content-Type": "application/json", ...corsHeaders, ...SECURITY_HEADERS },
      });
    }
  }

  const requestPathBeforeAuth = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  const isProductionBeforeAuth = (env.ENVIRONMENT ?? "").toLowerCase() === "production";
  if (
    isProductionBeforeAuth &&
    !env.DB &&
    !PUBLIC_API_PATHS.has(requestPathBeforeAuth)
  ) {
    return new Response(JSON.stringify({
      error: "Backend persistente indisponível. A rota protegida falhou fechada.",
      code: "DB_REQUIRED",
    }), {
      status: 503,
      headers: { "Content-Type": "application/json", ...corsHeaders, ...SECURITY_HEADERS },
    });
  }

  const authorization = await authorizeClinicalApi(request, env);
  if (authorization.failure) {
    const headers = new Headers(authorization.failure.headers);
    for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
    return new Response(authorization.failure.body, { status: authorization.failure.status, headers });
  }
  if (authorization.user) {
    const mutableContext = context as typeof context & { data?: AuthContextData };
    if (!mutableContext.data) mutableContext.data = {};
    mutableContext.data.authUser = authorization.user;
  }

  const isProduction = (env.ENVIRONMENT ?? "").toLowerCase() === "production";
  const demoWritesEnabled = env.DEMO_API_WRITES_ENABLED === "true";
  const isAuthRoute = new URL(request.url).pathname.startsWith("/api/auth/");
  if (!isProduction && !env.DB && !demoWritesEnabled && !isAuthRoute && ["POST", "PATCH", "PUT", "DELETE"].includes(request.method)) {
    return new Response(JSON.stringify({
      error: "API demo em modo somente leitura. Escritas clinicas exigem backend autenticado oficial.",
      code: "DEMO_API_READ_ONLY",
    }), {
      status: 403,
      headers: { "Content-Type": "application/json", ...corsHeaders, ...SECURITY_HEADERS },
    });
  }

  const response = await next();
  const newHeaders = new Headers(response.headers);
  for (const [k, v] of Object.entries({ ...corsHeaders, ...SECURITY_HEADERS })) newHeaders.set(k, v);
  const requestPath = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  if (requestPath === "/api/health") newHeaders.set("Cache-Control", "no-cache");
  newHeaders.set("X-RateLimit-Remaining", String(rl.remaining));

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders,
  });
};
/** Preserve the exact API response/error while recording metadata-only performance. */
export const onRequest: PagesFunction<Env> = async (context) => {
  const startedAt = performance.now();
  try {
    const response = await executeRequest(context);
    writeApiMetric(context, startedAt, response.status, "response");
    return response;
  } catch (error) {
    writeApiMetric(context, startedAt, 500, "exception");
    throw error;
  }
};
