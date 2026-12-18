/**
 * Varredura axe no modo LIVE autenticado (perfil igual ao de produção),
 * em todas as rotas conhecidas sem parâmetro (client/src/security/knownRoutes.ts).
 * Complementa `npm run audit:a11y:full`, que audita o perfil aberto/local: aqui
 * aparecem os estados que só existem com sessão LIVE (avisos de bloqueio,
 * guardas de rota, contexto de clínica).
 *
 * API clínica sintética (sem paciente real), tráfego externo bloqueado e
 * nenhuma escrita clínica permitida. Falha com qualquer violação serious ou
 * critical. Relatório completo em test-results/axe-rotas-live-<largura>.json.
 * AXE_VIEWPORT=390x844 repete a varredura em largura de celular.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import {
  createSyntheticClinicalApi,
  SYNTHETIC_CREDENTIALS,
} from "../../scripts/lib/synthetic-clinical-api.mjs";

const repoRoot = process.cwd();
const knownSource = readFileSync(resolve(repoRoot, "client/src/security/knownRoutes.ts"), "utf8");
const navigationSource = readFileSync(resolve(repoRoot, "client/src/data/navigation.ts"), "utf8");
const menuRoutes = new Set([...navigationSource.matchAll(/href:\s*["']([^"'?#]+)/g)].map((match) => match[1]));
const ROUTES = [...new Set([...knownSource.matchAll(/^\s*"(\/[^"]*)"/gm)].map((match) => match[1]))]
  .filter((route) => !route.includes(":"))
  .filter((route) => !process.env.AXE_ROUTES || process.env.AXE_ROUTES.split(",").includes(route));

// Largura x altura, ex.: AXE_VIEWPORT=390x844 para a varredura em celular.
const [viewportWidth, viewportHeight] = (process.env.AXE_VIEWPORT ?? "1280x800").split("x").map(Number);
const reportName = `axe-rotas-live-${viewportWidth}.json`;

const clinicalWrites = [];
let server;
let browser;

before(async () => {
  const dist = ensureClientBuild(repoRoot, "authenticated");
  server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({}) });
  browser = await chromium.launch(auditBrowserLaunchOptions());
});

after(async () => {
  try {
    await browser?.close();
  } finally {
    await server?.close();
  }
});

async function loginIfNeeded(page) {
  const email = page.locator("#login-email");
  if (!(await email.isVisible().catch(() => false))) return;
  await email.fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  await email.waitFor({ state: "detached", timeout: 15000 });
}

async function settle(page) {
  await page.getByTestId("splash-screen").waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  // O framer-motion mantém o fade de opacidade mesmo com movimento reduzido;
  // medir contraste no meio da animação gera violação transitória. Espera as
  // animações finitas terminarem (as infinitas, como spinners, são ignoradas).
  await page.waitForFunction(() => document.getAnimations().every((animation) => {
    const timing = animation.effect?.getComputedTiming?.();
    return animation.playState !== "running" || !timing || timing.iterations === Infinity;
  }), null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(250);
}

test(`axe LIVE ${viewportWidth}px: zero violações serious/critical em ${ROUTES.length} rotas`, { timeout: 30 * 60 * 1000 }, async () => {
  assert.ok(process.env.AXE_ROUTES ? ROUTES.length > 0 : ROUTES.length > 100, "lista de rotas lida de knownRoutes.ts");
  const context = await browser.newContext({
    serviceWorkers: "block",
    reducedMotion: "reduce",
    viewport: { width: viewportWidth, height: viewportHeight },
  });
  await context.route("**/*", (route) =>
    new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (/^\/api\/(?!auth\/)/.test(pathname) && !["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      clinicalWrites.push(`${request.method()} ${pathname}`);
    }
  });

  await page.goto(`${server.origin}/#/agenda`);
  await settle(page);
  await loginIfNeeded(page);

  const report = [];
  const blocking = [];
  for (const route of ROUTES) {
    await page.goto(`${server.origin}/#${route}`);
    await settle(page);
    await loginIfNeeded(page);
    await settle(page);
    if (!page.url().startsWith(server.origin)) {
      report.push({ route, menu: menuRoutes.has(route), skipped: "navegação externa" });
      continue;
    }
    const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
    const entry = {
      route,
      menu: menuRoutes.has(route),
      finalHash: await page.evaluate(() => location.hash),
      violations: results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.length,
        targets: violation.nodes.flatMap((node) => node.target).slice(0, 6),
      })),
    };
    report.push(entry);
    for (const violation of entry.violations) {
      if (violation.impact === "serious" || violation.impact === "critical") {
        blocking.push(`${route}: ${violation.id} (${violation.impact}, ${violation.nodes} nós) ${violation.targets.join(" | ")}`);
      }
    }
  }
  await context.close();

  mkdirSync(resolve(repoRoot, "test-results"), { recursive: true });
  writeFileSync(resolve(repoRoot, "test-results", reportName), JSON.stringify({ viewport: [viewportWidth, viewportHeight], routes: report, blocking }, null, 2));
  assert.deepEqual(clinicalWrites, [], "nenhuma escrita clínica durante a varredura");
  assert.deepEqual(blocking, [], `violações serious/critical no modo LIVE:\n${blocking.join("\n")}`);
});
