/**
 * Núcleo puro do smoke de produção publicado.
 *
 * Sem rede, sem autenticação e sem dado clínico: só classifica respostas de
 * rotas públicas (sentinela de deploy, /api/health e shell). Separado do
 * runner para poder ser testado sem tocar produção.
 */
export const PUBLISHED_HEALTH_CHECKS = Object.freeze([
  { platform: "cloudflare", kind: "deploy-sentinel", url: "https://neuroped.pages.dev/deploy-check.json" },
  { platform: "cloudflare", kind: "api-health", url: "https://neuroped.pages.dev/api/health" },
  { platform: "cloudflare", kind: "public-shell", url: "https://neuroped.pages.dev/" },
  { platform: "cloudflare", kind: "booking-directory", url: "https://neuroped.pages.dev/api/public-booking?action=providers" },
  { platform: "cloudflare", kind: "booking-profile", url: "https://neuroped.pages.dev/api/public-booking?action=profile" },
  // PWA instalável e base do app Android (TWA): o manifesto publicado precisa
  // manter a identidade estável e os ícones maskable que o Android recorta.
  { platform: "cloudflare", kind: "pwa-manifest", url: "https://neuroped.pages.dev/manifest.json" },
  { platform: "cloudflare", kind: "pwa-maskable-icon", url: "https://neuroped.pages.dev/icon-maskable-512.png" },
  // Microsite retirado: o endereço antigo precisa cair na página inicial.
  { platform: "cloudflare", kind: "retired-microsite", url: "https://neuroped.pages.dev/nesplora/" },
  { platform: "vercel", kind: "deploy-sentinel", url: "https://superneuroped.vercel.app/deploy-check.json" },
  { platform: "vercel", kind: "api-health", url: "https://superneuroped.vercel.app/api/health" },
  { platform: "vercel", kind: "public-shell", url: "https://superneuroped.vercel.app/" },
  { platform: "github-pages", kind: "canonical-redirector", url: "https://jadsonfraga.github.io/neuroped/" },
]);

/**
 * SHA esperado do deploy canônico.
 * EXPECTED_COMMIT explícito vence. No pós-deploy, o payload do evento
 * workflow_run já traz workflow_run.head_sha — sem precisar editar workflow.
 * Fora disso retorna "" (smoke só de saúde, sem prova de SHA).
 * Payload ilegível também retorna "": o smoke de saúde continua, e a ausência
 * de prova fica visível no relatório (expectedCommit null).
 */
export function resolveExpectedCommit(env, eventPayloadText) {
  const explicit = env?.EXPECTED_COMMIT?.trim();
  if (explicit) return explicit;
  if (env?.GITHUB_EVENT_NAME !== "workflow_run" || !eventPayloadText) return "";
  try {
    const payload = JSON.parse(eventPayloadText);
    return payload.workflow_run?.head_sha?.trim() ?? "";
  } catch {
    return "";
  }
}

/**
 * @param {{platform: string, kind: string}} check
 * @param {string} body
 * @param {string} expectedCommit SHA do deploy Cloudflare que disparou o smoke ("" fora de pós-deploy)
 * @returns {true}
 */
export function evaluatePublishedHealthCheck(check, body, expectedCommit) {
  if (check.kind === "booking-profile") {
    const json = JSON.parse(body);
    if (json.bookingEnabled !== true || !Array.isArray(json.services) || json.services.length === 0 || !Array.isArray(json.reviews)) {
      throw new Error("perfil público sem formulário de contato ativo");
    }
    return true;
  }
  if (check.kind === "booking-directory") {
    const json = JSON.parse(body);
    if (!Array.isArray(json.providers) || !json.providers.some((provider) => typeof provider?.slug === "string" && provider.slug.trim())) {
      throw new Error("diretório público sem profissional para contato");
    }
    return true;
  }
  if (check.kind === "api-health") {
    const json = JSON.parse(body);
    const ok = json.status === "ok"
      && json.authentication?.required === true
      && json.authentication?.configured === true
      && json.database === "ok";
    if (!ok) throw new Error("health sem status/auth/database esperados");
    return true;
  }
  if (check.kind === "deploy-sentinel") {
    const json = JSON.parse(body);
    const ok = json.status === "deployed" || Boolean(json.provider && json.commit);
    if (!ok) throw new Error("sentinela sem estado publicado");
    // O SHA esperado prova o deploy canônico (Cloudflare). O espelho Vercel
    // publica em workflow próprio e pode estar um deploy atrás; para ele basta
    // a sentinela válida, senão o alarme dispararia por defasagem do espelho.
    if (expectedCommit && check.platform === "cloudflare") {
      if (!String(json.commit).startsWith(expectedCommit.slice(0, 12))) {
        throw new Error(`commit divergente: ${json.commit}`);
      }
    }
    return true;
  }
  if (check.kind === "pwa-manifest") {
    const json = JSON.parse(body);
    if (json.id !== "./") throw new Error(`manifesto com id diferente do instalado: ${json.id}`);
    if (json.lang !== "pt-BR") throw new Error("manifesto sem lang pt-BR");
    const maskable = (json.icons ?? []).filter((icon) => String(icon.purpose ?? "").split(/\s+/).includes("maskable"));
    if (!maskable.some((icon) => /icon-maskable-512\.png$/.test(String(icon.src)))) {
      throw new Error("manifesto sem ícone maskable 512 próprio");
    }
    if (/nesplora|\beeg\b|eletroencefalograma/i.test(body)) {
      throw new Error("manifesto cita serviço abandonado");
    }
    return true;
  }
  if (check.kind === "pwa-maskable-icon") {
    // fetch().text() troca o byte 0x89 da assinatura PNG por U+FFFD; o resto
    // da assinatura continua legível.
    if (body.slice(1, 4) !== "PNG") throw new Error("ícone maskable não é PNG");
    return true;
  }
  if (check.kind === "retired-microsite") {
    if (/nesplora/i.test(body)) throw new Error("endereço retirado ainda serve o microsite antigo");
    if (!/neuroped/i.test(body)) throw new Error("endereço retirado não caiu na página inicial");
    return true;
  }
  if (!/neuroped|NeuroPed|canonical/i.test(body)) {
    throw new Error("shell/redirecionador sem marca esperada");
  }
  return true;
}
