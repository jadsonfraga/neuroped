import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const route = "/observa-tea-2a6";
const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), {
  port: 0, emulateHeaders: true,
  apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "professional", multiTenant: true }),
});
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, serviceWorkers: "block", reducedMotion: "reduce" });
  await context.addInitScript(storage => {
    if (window.top === window) for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", req => new URL(req.request().url()).origin === server.origin ? req.continue() : req.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(`${server.origin}/?next=${encodeURIComponent(route)}#/login`);
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const age = page.getByRole("textbox", { name: "Idade em meses" });
  // Faixa da trilha 24–83 meses: fora dela aparece o alerta já na casa Preparar.
  await page.getByTestId("trilha-idade").fill("10");
  await page.getByTestId("trilha-idade-fora").waitFor();
  assert.equal(await page.getByTestId("trilha-idade").getAttribute("aria-invalid"), "true");
  await page.getByTestId("trilha-idade").fill("");
  await page.getByTestId("trilha-idade-fora").waitFor({ state: "detached" });
  await age.fill("42");
  const leave = accept => Promise.all([
    page.waitForEvent("dialog", { timeout: 5000 }).then(async dialog => {
      assert.match(dialog.message(), /apaga o rascunho/);
      await (accept ? dialog.accept() : dialog.dismiss());
    }),
    page.evaluate(() => { window.location.hash = "/sobre-neuroped"; }),
  ]);
  await leave(false);
  await page.waitForURL(url => url.hash === "#" + route);
  assert.equal(await age.inputValue(), "42");
  await leave(true);
  await page.waitForURL(url => url.hash === "#/sobre-neuroped");
  await page.getByRole("heading", { name: "Natureza da ferramenta" }).waitFor();
  await age.waitFor({ state: "detached" });
  await page.evaluate(path => { window.location.hash = path; }, route);
  await page.waitForURL(url => url.hash === "#" + route);
  await age.and(page.locator('input[value=""]')).waitFor();
  assert.equal(await age.inputValue(), "");
  console.log("OBSERVA-TEA: cancelar preserva o preparo; confirmar descarta; nenhum prontuário usado.");
} finally {
  await browser?.close();
  await server.close();
}
