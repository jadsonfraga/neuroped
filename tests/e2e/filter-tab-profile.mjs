import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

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
      await page.goto(server.origin + "/#/filtro?idade=216m&queixas=sono&resp=pais&tempo=20");
      const years = page.getByTestId("filter-age-years");
      const status = page.getByTestId("filter-age-status");
      const cards = page.getByTestId("filter-result-card");
      const bears = cards.and(page.locator('[data-scale-id="bears"]'));
      const search = page.getByTestId("input-search");
      await status.getByText("18 anos", { exact: true }).waitFor();
      await search.fill("sono");
      await page.waitForFunction(() => {
        const saved = JSON.parse(sessionStorage.getItem("np_filtro_session_v1") || "{}");
        return saved.search === "sono" && saved.timeBudget === 20;
      });
      await page.locator("#filter-authorial-tab").click();
      await page.getByTestId("regula20-app").waitFor();
      await page.locator("#filter-recovered-tab").click();
      await page.locator("#filter-recovered-panel").waitFor();
      await page.locator("#filter-general-tab").click();
      assert.equal(await search.inputValue(), "sono");
      assert.equal(await years.inputValue(), "18");
      assert.equal(await page.getByRole("button", { name: "Tempo disponível: ≤ 20 min", exact: true }).getAttribute("aria-pressed"), "true");

      await page.evaluate(() => { location.hash = "#/filtro?idade=240m&queixas=sono&resp=pais"; });
      await status.getByText("idade a conferir", { exact: true }).waitFor({ timeout: 6000 });
      assert.equal(await cards.count(), 0);
      assert.equal(await search.inputValue(), "");
      await page.evaluate(() => { location.hash = "#/filtro?idade=216m&queixas=sono&resp=pais"; });
      await bears.waitFor();
      await page.goBack();
      await status.getByText("idade a conferir", { exact: true }).waitFor();
      assert.equal(await bears.count(), 0);
      await page.goForward();
      await bears.waitFor();
      await page.evaluate(() => { location.hash = "#/filtro?idade=216m&queixas=sono&resp=pais&q=sono"; });
      await page.waitForFunction(() => document.querySelector('[data-testid="input-search"]')?.value === "sono" &&
        !new URLSearchParams(location.hash.split("?")[1]).has("q"));
      assert.equal(await page.getByRole("button", { name: "Respondente: pais ou cuidador", exact: true }).getAttribute("aria-pressed"), "true");
      console.log(`[filter-tab-profile] ${width}px: subabas mantêm perfil; novo link e histórico recarregam os critérios corretos.`);
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await server.close();
}
