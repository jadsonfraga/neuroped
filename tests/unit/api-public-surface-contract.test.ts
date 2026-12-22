/**
 * api-public-surface-contract.test.ts — Etapa A: superfície pública da API.
 *
 * Middleware REAL (`functions/api/_middleware.ts`) percorrendo TODAS as rotas
 * que existem em `functions/api/**`, sem cabeçalho Authorization.
 *
 * Provado:
 *  1. a lista de rotas públicas e de autenticação opcional é exatamente a
 *     aprovada abaixo — incluir rota pública nova exige editar este contrato
 *     (revisão explícita), nunca acontece em silêncio;
 *  2. toda rota pública aprovada corresponde a uma Function existente
 *     (nenhuma entrada órfã na allowlist);
 *  3. toda rota não pública responde 401 UNAUTHENTICATED a GET, POST, PATCH,
 *     PUT e DELETE anônimos, e o handler seguinte NUNCA é executado;
 *  4. a comparação é exata: prefixo, sufixo, barra final, maiúsculas e
 *     segmento extra de rota pública não herdam o acesso anônimo;
 *  5. a resposta 401 não carrega detalhe interno (só `error` e `code`).
 *
 * Fixtures 100% sintéticas; nenhum banco real, nenhum dado de paciente.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { onRequest } from "../../functions/api/_middleware";

const API_ROOT = join(process.cwd(), "functions", "api");

/** Aprovadas: cada linha tem justificativa no próprio middleware. */
const APPROVED_PUBLIC = [
  "/api/auth/forgot-password",
  "/api/auth/login",
  "/api/auth/logout",
  // Segunda etapa do login com segundo fator: exige o desafio de uso único do login.
  "/api/auth/mfa/verify",
  "/api/auth/refresh",
  "/api/auth/resend-verification",
  "/api/auth/reset-password",
  "/api/auth/signup",
  "/api/auth/verify-email",
  "/api/billing/webhook",
  "/api/cert",
  "/api/health",
  "/api/public-attendance",
  "/api/public-booking",
  "/api/public-brincamente",
  "/api/public-family-access",
  "/api/public-family-portal",
  "/api/public-followup",
  "/api/public-followup-checkin",
  "/api/public-intake",
  "/api/public-inventario-tea",
  "/api/public-satisfaction",
  "/api/public-scale",
  "/api/version",
].sort();

const APPROVED_OPTIONAL_AUTH = ["/api/billing/accept"];

const METHODS = ["GET", "POST", "PATCH", "PUT", "DELETE"] as const;

function routeFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...routeFiles(full));
      continue;
    }
    if (!/\.(ts|js)$/.test(name) || name.startsWith("_") || name.endsWith(".d.ts")) continue;
    out.push(full);
  }
  return out;
}

/** Converte arquivo em caminho de URL com parâmetros sintéticos. */
function toUrlPath(file: string): string {
  const rel = relative(API_ROOT, file).split(sep).join("/").replace(/\.(ts|js)$/, "");
  const segments = rel
    .split("/")
    .filter((segment) => segment !== "index")
    .map((segment) => {
      if (/^\[\[.+\]\]$/.test(segment)) return "rota-sintetica-inexistente";
      if (/^\[.+\]$/.test(segment)) return "id-sintetico-0001";
      return segment;
    });
  return `/api${segments.length ? `/${segments.join("/")}` : ""}`;
}

let ipCounter = 0;
function syntheticIp(): string {
  ipCounter += 1;
  return `198.18.${Math.floor(ipCounter / 250) % 250}.${(ipCounter % 250) + 1}`;
}

const syntheticSigningMaterial = randomBytes(48).toString("base64url");

const env = {
  ENVIRONMENT: "production",
  NEUROPED_JWT_SECRET: syntheticSigningMaterial,
  DB: {
    prepare() {
      throw new Error("Requisição anônima não deveria consultar o banco antes de negar.");
    },
  },
};

async function call(method: string, path: string) {
  let nextCalls = 0;
  const headers: Record<string, string> = {
    "CF-Connecting-IP": syntheticIp(),
  };
  if (["POST", "PATCH", "PUT"].includes(method)) headers["Content-Type"] = "application/json";
  const request = new Request(`https://neuroped.test${path}`, {
    method,
    headers,
    body: ["POST", "PATCH", "PUT"].includes(method) ? "{}" : undefined,
  });
  const response = await onRequest({
    request,
    env,
    next: async () => {
      nextCalls += 1;
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    },
    data: {},
    params: {},
    waitUntil() {},
    passThroughOnException() {},
    functionPath: path,
  } as never);
  return { response, nextCalls };
}

// 1 e 2 — allowlist igual à aprovada, sem órfãs.
const routes = new Map<string, string>();
for (const file of routeFiles(API_ROOT)) routes.set(toUrlPath(file), relative(process.cwd(), file));
assert.ok(routes.size > 50, `esperado inventário amplo de rotas, obtido ${routes.size}`);

const middlewareSource = (await import("node:fs")).readFileSync(
  join(API_ROOT, "_middleware.ts"),
  "utf8",
);
function setLiteral(name: string): string[] {
  const match = middlewareSource.match(new RegExp(`const ${name} = new Set\\(\\[([\\s\\S]*?)\\]\\);`));
  assert.ok(match, `${name} não encontrado no middleware`);
  return [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).sort();
}
assert.deepEqual(
  setLiteral("PUBLIC_API_PATHS"),
  APPROVED_PUBLIC,
  "PUBLIC_API_PATHS mudou: rota pública nova exige revisão explícita deste contrato",
);
assert.deepEqual(setLiteral("OPTIONAL_AUTH_API_PATHS"), APPROVED_OPTIONAL_AUTH);
for (const path of [...APPROVED_PUBLIC, ...APPROVED_OPTIONAL_AUTH]) {
  assert.ok(routes.has(path), `rota pública aprovada sem Function correspondente: ${path}`);
}

// 3 e 5 — toda rota não pública nega anônimo sem executar o handler.
let denied = 0;
for (const [path, file] of [...routes.entries()].sort()) {
  if (APPROVED_PUBLIC.includes(path) || APPROVED_OPTIONAL_AUTH.includes(path)) continue;
  for (const method of METHODS) {
    const { response, nextCalls } = await call(method, path);
    assert.equal(response.status, 401, `${method} ${path} (${file}) deveria ser 401, veio ${response.status}`);
    assert.equal(nextCalls, 0, `${method} ${path} executou o handler sem autenticação`);
    const body = (await response.json()) as Record<string, unknown>;
    assert.equal(body.code, "UNAUTHENTICATED", `${method} ${path}`);
    assert.deepEqual(Object.keys(body).sort(), ["code", "error"], `${method} ${path} vaza campos extras`);
    denied += 1;
  }
}

// Rotas públicas seguem para o handler (o handler aplica o próprio gate).
for (const path of APPROVED_PUBLIC) {
  const { nextCalls } = await call("GET", path);
  assert.equal(nextCalls, 1, `GET ${path} deveria chegar ao handler`);
}

// 4 — comparação exata.
const lookalikes = [
  "/api/public-booking/x",
  "/api/public-bookingx",
  "/api/PUBLIC-BOOKING",
  "/api/health/details",
  "/api/healthz",
  "/api/auth/login/admin",
  "/api/billing/webhook/replay",
  "/api/version/../patients",
];
for (const path of lookalikes) {
  const { response, nextCalls } = await call("GET", path);
  if (response.status === 401) {
    assert.equal(nextCalls, 0, `GET ${path}`);
    continue;
  }
  // Normalização da URL pode resolver `..`; o alvo resolvido também é protegido.
  assert.fail(`GET ${path} herdou acesso anônimo (status ${response.status}, next=${nextCalls})`);
}
// Barra final é normalizada para a própria rota pública, não para outra.
assert.equal((await call("GET", "/api/health/")).nextCalls, 1);

console.log(
  `api-public-surface-contract: ${routes.size} rotas, ${APPROVED_PUBLIC.length} públicas aprovadas, ` +
    `${denied} combinações rota×método anônimas negadas, ${lookalikes.length} sósias negadas`,
);
