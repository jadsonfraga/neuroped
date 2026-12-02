import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    try {
      await context.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      const page = await context.newPage();
      const loaded = page.waitForResponse(r => r.url().endsWith("/data/neuroped_escalas_neuropsiquiatria_infantil_100.json") && r.ok());
      await page.goto(server.origin + "/#/escalas-neuropsiquiatria");
      await loaded;
      const card = name => page.locator("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
      await card("TOWRE-2").waitFor();
      await card("EVGS").waitFor();
      const band = page.getByRole("button", { name: "18–19 anos completos", exact: true });
      assert.equal(await band.count(), 1, "faixa até o fim dos 19 anos deve existir no catálogo");
      await band.click();
      assert.equal(await band.getAttribute("aria-pressed"), "true");
      await card("TOWRE-2").waitFor();
      assert.match(await card("TOWRE-2").innerText(), /6 a 24 anos(?! anos)/);
      assert.doesNotMatch(await card("TOWRE-2").innerText(), /anos anos/);
      assert.equal(await card("EVGS").count(), 0, "sem faixa explícita não entra em filtro etário");
      assert.equal(await card("GARS-3").count(), 1, "respeita intervalo declarado que alcança os 19 anos");
      await page.getByRole("button", { name: "Limpar filtros", exact: true }).click();
      await card("EVGS").waitFor();
      assert.equal(await band.getAttribute("aria-pressed"), "false");
      assert.equal(await page.getByRole("button", { name: "Limpar filtros", exact: true }).isDisabled(), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      console.log(`catálogo ${width}px: idade declarada, exclusão indeterminada, limpeza e layout aprovados`);
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await server.close();
}
