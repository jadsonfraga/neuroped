// Capturas comparáveis da Amanda (dados sintéticos): uso `node scripts/amanda-screens.mjs <raiz> <rótulo> <pasta>`.
import { resolve, join } from "node:path";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "./lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "./lib/synthetic-clinical-api.mjs";

const [rootArg, label, outArg] = process.argv.slice(2);
const root = resolve(rootArg), out = resolve(outArg);
mkdirSync(out, { recursive: true });
const dist = ensureClientBuild(root, "authenticated");
const browser = await chromium.launch(auditBrowserLaunchOptions());
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true }) });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
await context.addInitScript(storage => { for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v); }, ACCEPTED_FIRST_VISIT_STORAGE);
await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
const page = await context.newPage();
page.on("dialog", d => d.accept());
try {
  await page.goto(server.origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");
  const panel = page.getByTestId("amanda-workspace");
  await panel.getByLabel("Idade em meses completos").fill("24");
  await panel.getByRole("button", { name: "Iniciar roteiro", exact: true }).tap();
  const current = page.getByTestId("amanda-step");
  await current.waitFor();
  await page.screenshot({ path: join(out, `${label}-1-etapa.png`) });
  const next = panel.getByRole("button", { name: "Próxima etapa", exact: true });
  await next.tap();
  await current.getByRole("heading").first().waitFor();
  await current.getByRole("button", { name: "Mostrar estímulo à criança" }).click();
  const child = page.getByRole("dialog", { name: "Tela da criança" });
  const tiles = child.getByRole("button").filter({ hasNot: page.getByText("Voltar") });
  for (let i = 0; i < 3; i++) await child.locator("[data-testid=eon-child-stage] button").first().tap().catch(() => {});
  await page.screenshot({ path: join(out, `${label}-2-tela-crianca-apos-3-toques.png`) });
  console.log(label, "ok");
} finally { await browser.close(); await server.close?.(); }
