// Exercita a rota real com Chromium e a API fictícia, em loopback.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { expect } from "playwright/test";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dist = ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty" }) });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions({ args: ["--disable-gpu"] }));
  const context = await browser.newContext({
    viewport: { width: 320, height: 600 }, reducedMotion: "reduce", serviceWorkers: "block",
  });
  await context.addInitScript(storage => {
    if (location.origin === "null") return;
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route =>
    new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  await page.goto(server.origin + "/#/rota-ficticia-inexistente-qa");
  const body = page.getByRole("main");
  const heading = body.getByRole("heading", { name: "Página não encontrada", exact: true });
  await expect(heading).toBeVisible();
  const link = body.getByRole("link", { name: "Ir para o início", exact: true });
  await expect(link).toBeVisible();
  await expect(link).toBeInViewport();
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForURL(url => url.hash === "#/familia");
  await expect(body.getByRole("heading", { name: /Bem-vindo.*NeuroPed/ })).toBeVisible();
  await expect(heading).toHaveCount(0);

  // A recuperação não altera a exigência de login nas rotas clínicas.
  await page.goto(server.origin + "/#/documentos");
  await page.waitForURL(url => /^#\/login(?:\?|$)/.test(url.hash));
  await expect(page.getByTestId("login-form")).toBeVisible();
  const loginUrl = new URL(page.url());
  assert.equal(loginUrl.searchParams.get("next") ?? new URLSearchParams(loginUrl.hash.split("?")[1]).get("next"), "/documentos");
  await page.goto(server.origin + "/?next=%2F#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await expect(page.getByTestId("text-page-title")).toHaveText("Cockpit clínico");
  await page.goto(server.origin + "/#/rota-ficticia-inexistente-qa");
  await expect(link).toHaveAttribute("href", "/");
  await link.press("Enter");
  await page.waitForURL(url => url.hash === "#/");
  await expect(page.getByTestId("text-page-title")).toHaveText("Cockpit clínico");
  await page.goto(server.origin + "/#/especialidades");
  await expect(page.getByTestId("especialidades-premium-surface")).toBeVisible();
  await expect(link).toHaveCount(0);
  console.log("404: retorno por teclado ao início familiar e clínico; portal público e proteção de documentos preservados.");
} finally {
  await browser?.close();
  await server.close();
}
