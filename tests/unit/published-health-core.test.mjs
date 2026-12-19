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
// O espelho precisa expor a saúde real do backend canônico, sem inventar
// uma resposta estática de sucesso nem absorver /api/health no shell.
assert.ok(PUBLISHED_HEALTH_CHECKS.some(
  (check) => check.platform === "vercel" && check.kind === "api-health" && check.url === "https://superneuroped.vercel.app/api/health",
));
{
  const { readFileSync } = await import("node:fs");
  const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));
  assert.ok(vercel.rewrites?.some((rewrite) =>
    rewrite.source === "/api/health" && rewrite.destination === "https://neuroped.pages.dev/api/health"
  ), "espelho deve encaminhar /api/health para a autoridade canônica");
}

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


// PWA publicado: identidade estável, pt-BR, ícone maskable próprio e nenhum
// serviço abandonado no manifesto; o ícone servido é PNG de verdade.
const manifestCheck = { platform: "cloudflare", kind: "pwa-manifest" };
const goodManifest = {
  id: "./",
  lang: "pt-BR",
  name: "NeuroPed",
  icons: [
    { src: "./icon-512.png", sizes: "512x512", purpose: "any" },
    { src: "./icon-maskable-512.png", sizes: "512x512", purpose: "maskable" },
  ],
};
assert.equal(evaluatePublishedHealthCheck(manifestCheck, JSON.stringify(goodManifest), ""), true);
assert.throws(
  () => evaluatePublishedHealthCheck(manifestCheck, JSON.stringify({ ...goodManifest, id: undefined }), ""),
  /id diferente do instalado/,
);
// Trocar o id muda a identidade do app já instalado: o smoke acusa.
assert.throws(
  () => evaluatePublishedHealthCheck(manifestCheck, JSON.stringify({ ...goodManifest, id: "/index.html" }), ""),
  /id diferente do instalado/,
);
assert.throws(
  () => evaluatePublishedHealthCheck(manifestCheck, JSON.stringify({ ...goodManifest, lang: "en" }), ""),
  /pt-BR/,
);
assert.throws(
  () => evaluatePublishedHealthCheck(
    manifestCheck,
    JSON.stringify({ ...goodManifest, icons: [{ src: "./icon-512.png", purpose: "any maskable" }] }),
    "",
  ),
  /maskable 512/,
);
assert.throws(
  () => evaluatePublishedHealthCheck(
    manifestCheck,
    JSON.stringify({ ...goodManifest, shortcuts: [{ name: "Nesplora", url: "/nesplora/" }] }),
    "",
  ),
  /serviço abandonado/,
);
const iconCheck = { platform: "cloudflare", kind: "pwa-maskable-icon" };
assert.equal(evaluatePublishedHealthCheck(iconCheck, "\uFFFDPNG\r\n\u001a\n", ""), true);
assert.throws(() => evaluatePublishedHealthCheck(iconCheck, "<!doctype html><title>NeuroPed</title>", ""), /não é PNG/);
assert.ok(PUBLISHED_HEALTH_CHECKS.some((check) => check.kind === "pwa-manifest" && check.url === "https://neuroped.pages.dev/manifest.json"));
assert.ok(PUBLISHED_HEALTH_CHECKS.some((check) => check.kind === "pwa-maskable-icon"));
// O manifesto real do repositório passa no mesmo critério do smoke.
{
  const { readFileSync } = await import("node:fs");
  const real = readFileSync(new URL("../../client/public/manifest.json", import.meta.url), "utf8");
  assert.equal(evaluatePublishedHealthCheck(manifestCheck, real, ""), true);
}
// Microsite retirado: o endereço antigo cai na página inicial, nunca no conteúdo antigo.
{
  const retired = { platform: "cloudflare", kind: "retired-microsite" };
  assert.ok(PUBLISHED_HEALTH_CHECKS.some((check) => check.kind === "retired-microsite" && check.url === "https://neuroped.pages.dev/nesplora/"));
  assert.equal(evaluatePublishedHealthCheck(retired, "<!doctype html><title>NeuroPed</title>", ""), true);
  assert.throws(() => evaluatePublishedHealthCheck(retired, "<!doctype html><title>Nesplora · NeuroPed</title>", ""), /microsite antigo/);
  assert.throws(() => evaluatePublishedHealthCheck(retired, "<!doctype html><title>Outra</title>", ""), /página inicial/);
  const { readFileSync, existsSync } = await import("node:fs");
  const publicDir = new URL("../../client/public/", import.meta.url);
  assert.equal(existsSync(new URL("nesplora", publicDir)), false, "pasta do microsite retirado voltou");
  const redirects = readFileSync(new URL("_redirects", publicDir), "utf8");
  assert.match(redirects, /^\/nesplora\s+\/\s+301$/m);
  assert.match(redirects, /^\/nesplora\/\*\s+\/\s+301$/m);
  assert.doesNotMatch(readFileSync(new URL("robots.txt", publicDir), "utf8"), /nesplora/i);
  assert.doesNotMatch(readFileSync(new URL("index.html", new URL("../", publicDir)), "utf8"), /nesplora/i);
}

console.log("✅ published-health core: SHA canônico, espelho e rotas críticas, PWA publicado.");
