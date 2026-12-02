import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const expectedEnabled = process.env.VITE_FILTER_VISUAL_PILOT === "1";
const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const [width, reducedMotion] of [[390, "reduce"], [820, "no-preference"], [1280, "no-preference"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion, serviceWorkers: "block" });
    try {
      await context.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      const page = await context.newPage();
      await page.goto(server.origin + "/#/filtro?idade=216m&queixas=sono&resp=pais&tempo=20");
      await page.getByTestId("filter-age-status").getByText("18 anos", { exact: true }).waitFor();
      const cards = page.getByTestId("filter-result-card");
      await cards.and(page.locator('[data-scale-id="bears"]')).waitFor();
      const pilot = page.locator('[data-filter-visual-pilot="on"]');
      assert.equal(await pilot.count(), Number(expectedEnabled), "a compilação só ativa o piloto por opção explícita");
      const chips = page.getByTestId("filter-applied-chips");
      await chips.getByRole("button", { name: /^Remover filtro Até 20 min$/ }).waitFor();
      if (expectedEnabled) {
        await chips.getByText("Critérios ativos", { exact: true }).waitFor();
        const dot = pilot.getByTestId("filter-pilot-result-mark");
        await dot.waitFor();
        assert.equal(await dot.evaluate(el => getComputedStyle(el).animationName === "none"), reducedMotion === "reduce");
      }
      const search = page.getByTestId("input-search");
      await search.focus();
      await search.pressSequentially("sono");
      assert.equal(await search.evaluate(el => el === document.activeElement), true);
      assert.equal(await search.inputValue(), "sono");
      await cards.and(page.locator('[data-scale-id="bears"]')).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      console.log(`[filter-visual-pilot] ${width}px • ${reducedMotion} • piloto ${expectedEnabled ? "ligado" : "desligado"}`);
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await server.close();
}
