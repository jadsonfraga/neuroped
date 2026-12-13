import assert from "node:assert/strict";
import {
  PUBLISHED_HEALTH_CHECKS,
  evaluatePublishedHealthCheck,
  resolveExpectedCommit,
} from "../../scripts/ci/published-health-core.mjs";

const sha = "a".repeat(40);
const otherSha = "b".repeat(40);

// Caracterização do comportamento que já existia e deve ser preservado.
assert.equal(
  evaluatePublishedHealthCheck(
    { platform: "cloudflare", kind: "api-health" },
    JSON.stringify({ status: "ok", authentication: { required: true, configured: true }, database: "ok" }),
    "",
  ),
  true,
);
assert.equal(
  evaluatePublishedHealthCheck(
    { platform: "vercel", kind: "public-shell" },
    "<title>NeuroPed</title>",
    "",
  ),
  true,
);
assert.throws(
  () => evaluatePublishedHealthCheck(
    { platform: "cloudflare", kind: "api-health" },
    JSON.stringify({ status: "degraded" }),
    "",
  ),
  /health sem status\/auth\/database esperados/,
);

// O SHA esperado é o do deploy Cloudflare que disparou o smoke. O espelho
// Vercel publica em workflow próprio e pode estar um deploy atrás sem que a
// produção canônica esteja errada; ele continua exigindo sentinela válida.
assert.equal(
  evaluatePublishedHealthCheck(
    { platform: "cloudflare", kind: "deploy-sentinel" },
    JSON.stringify({ provider: "cloudflare-pages", commit: sha }),
    sha,
  ),
  true,
);
assert.throws(
  () => evaluatePublishedHealthCheck(
    { platform: "cloudflare", kind: "deploy-sentinel" },
    JSON.stringify({ provider: "cloudflare-pages", commit: otherSha }),
    sha,
  ),
  /commit divergente/,
);
assert.equal(
  evaluatePublishedHealthCheck(
    { platform: "vercel", kind: "deploy-sentinel" },
    JSON.stringify({ provider: "vercel", commit: otherSha }),
    sha,
  ),
  true,
);

// Rotas críticas públicas, sem autenticação e sem dado clínico: sentinela,
// health e shell canônicos precisam estar na lista.
assert.ok(PUBLISHED_HEALTH_CHECKS.some(
  (check) => check.platform === "cloudflare" && check.kind === "public-shell" && check.url === "https://neuroped.pages.dev/",
));
assert.ok(PUBLISHED_HEALTH_CHECKS.some(
  (check) => check.platform === "cloudflare" && check.kind === "api-health",
));

// A rota pública depende do diretório para abrir o formulário sem sessão.
assert.ok(PUBLISHED_HEALTH_CHECKS.some(
  (check) => check.platform === "cloudflare" && check.kind === "booking-directory",
));
assert.equal(
  evaluatePublishedHealthCheck(
    { platform: "cloudflare", kind: "booking-directory" },
    JSON.stringify({ providers: [{ slug: "neuroped", displayName: "Profissional" }] }),
    "",
  ),
  true,
);
assert.throws(
  () => evaluatePublishedHealthCheck(
    { platform: "cloudflare", kind: "booking-directory" },
    JSON.stringify({ providers: [] }),
    "",
  ),
  /diretório público sem profissional/,
);

assert.ok(PUBLISHED_HEALTH_CHECKS.some(
  (check) => check.platform === "cloudflare" && check.kind === "booking-profile",
));
assert.equal(
  evaluatePublishedHealthCheck(
    { platform: "cloudflare", kind: "booking-profile" },
    JSON.stringify({ bookingEnabled: true, services: [{ id: "consulta" }], reviews: [] }),
    "",
  ),
  true,
);
assert.throws(
  () => evaluatePublishedHealthCheck(
    { platform: "cloudflare", kind: "booking-profile" },
    JSON.stringify({ bookingEnabled: true, services: [], reviews: [] }),
    "",
  ),
  /perfil público sem formulário de contato ativo/,
);

// Origem do SHA esperado: EXPECTED_COMMIT explícito vence; no pós-deploy
// (workflow_run) o payload do evento já traz o head_sha do deploy, sem
// precisar editar o workflow. Fora disso, vazio = só saúde, sem prova de SHA.
assert.equal(resolveExpectedCommit({ EXPECTED_COMMIT: ` ${sha} ` }, null), sha);
assert.equal(
  resolveExpectedCommit(
    { GITHUB_EVENT_NAME: "workflow_run" },
    JSON.stringify({ workflow_run: { head_sha: sha } }),
  ),
  sha,
);
assert.equal(resolveExpectedCommit({ GITHUB_EVENT_NAME: "schedule" }, "{}"), "");
assert.equal(resolveExpectedCommit({ GITHUB_EVENT_NAME: "workflow_run" }, "não-json"), "");

console.log("✅ published-health core: SHA canônico, espelho e rotas críticas.");
