/**
 * Lote 1 (auditoria de 10/12/2026): título semântico das telas bloqueadas no
 * modo LIVE e texto de /fluxograma íntegro em UTF-8 no DOM real do build.
 * API clínica sintética; tráfego externo bloqueado; nenhuma escrita clínica.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { findMojibake } from "../../scripts/lib/mojibake.mjs";
import {
  createSyntheticClinicalApi,
  SYNTHETIC_CREDENTIALS,
} from "../../scripts/lib/synthetic-clinical-api.mjs";

const clinicalWrites = [];
let server;
let browser;

before(async () => {
  const dist = ensureClientBuild(process.cwd(), "authenticated");
  server = await startStaticServer(dist, {
    port: 0,
    apiHandler: createSyntheticClinicalApi({ patients: "empty" }),
  });
  browser = await chromium.launch(auditBrowserLaunchOptions());
});

after(async () => {
  try {
    await browser?.close();
  } finally {
    await server?.close();
  }
  assert.deepEqual(clinicalWrites, [], "nenhuma escrita clínica nesta regressão de interface");
});

async function openLive(t, route, { javascriptWithoutCharset = false } = {}) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  t.after(() => context.close());
  await context.route("**/*", async (request) => {
    const url = new URL(request.request().url());
    if (url.origin !== server.origin) return request.abort();
    if (javascriptWithoutCharset && url.pathname.endsWith(".js")) {
      // Igual ao Cloudflare Pages hoje: "application/javascript" sem charset.
      const response = await request.fetch();
      const headers = { ...response.headers(), "content-type": "application/javascript" };
      delete headers["content-encoding"];
      return request.fulfill({ status: response.status(), headers, body: await response.body() });
    }
    return request.continue();
  });
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (/^\/api\/(?!auth\/)/.test(pathname) && !["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      clinicalWrites.push(`${request.method()} ${pathname}`);
    }
  });
  page.setDefaultTimeout(15000);
  await page.goto(`${server.origin}/#${route}`);
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  return page;
}

for (const { route, testId, moduleName } of [
  { route: "/conecta", testId: "page-conecta-live-blocked", moduleName: "NeuroPed Conecta" },
  { route: "/memoria-clinica", testId: "page-memoriaclinica-live-blocked", moduleName: "Memória clínica" },
]) {
  test(`${route} no LIVE: o aviso de bloqueio é o título h1 da tela e explica o motivo`, async (t) => {
    const page = await openLive(t, route);
    const screen = page.getByTestId(testId);
    await screen.waitFor();
    const heading = screen.getByRole("heading", {
      level: 1,
      name: `${moduleName} indisponível no modo clínico LIVE.`,
      exact: true,
    });
    assert.equal(await heading.count(), 1, "título semântico de nível 1 dentro da tela bloqueada");
    assert.equal(await heading.isVisible(), true);
    await screen.getByText(/não lê nem grava nada nesta sessão/).waitFor();
    await screen.getByText(/Registros anteriores não foram apagados nem enviados/).waitFor();
  });
}

for (const javascriptWithoutCharset of [false, true]) {
  test(`/fluxograma: título e texto íntegros em UTF-8 no DOM (JS ${javascriptWithoutCharset ? "sem" : "com"} charset)`, async (t) => {
    const page = await openLive(t, "/fluxograma", { javascriptWithoutCharset });
    const heading = page.getByRole("heading", { level: 1, name: /Fluxograma Clínico Inteligente/ });
    await heading.waitFor();
    const title = await heading.innerText();
    assert.equal(title.codePointAt(0), 0x1f9e0, "emoji do título chega como um único caractere");
    assert.equal(title.trim(), "\u{1F9E0} Fluxograma Clínico Inteligente");
    assert.deepEqual(findMojibake(await page.locator("body").innerText()), [], "nenhum mojibake no texto da página");
  });
}
