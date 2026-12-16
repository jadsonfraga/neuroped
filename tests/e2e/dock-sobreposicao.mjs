/**
 * Sem barra inferior (ordem do titular, 16/12/2026): em 320, 360, 390, 430 e
 * 820 px, prova que nenhuma barra de navegação inferior é renderizada, que o
 * conteúdo não reserva espaço embaixo para ela e que o controle mais baixo
 * da página fica visível ao rolar até o fim. Sem login: rotas públicas.
 */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  ensureClientBuild,
  startStaticServer,
  auditBrowserLaunchOptions,
} from "../../scripts/lib/browser-audit-runtime.mjs";

const ROUTES = ["#/", "#/filtro"];
const WIDTHS = [320, 360, 390, 430, 820];
const dist = ensureClientBuild(process.cwd());
const server = await startStaticServer(dist, 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
const report = [];
try {
  for (const width of WIDTHS) {
    for (const route of ROUTES) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.addInitScript((storage) => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      await page.goto(`${server.origin}/${route}`, { waitUntil: "domcontentloaded" });
      await page.getByTestId("splash-screen").waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
      await page.locator("#main-content").waitFor({ state: "visible", timeout: 15000 });
      await page.waitForTimeout(600);
      const result = await page.evaluate(() => {
        const dock = document.querySelector('[data-testid="mobile-primary-dock"]');
        for (const s of [document.scrollingElement, document.querySelector("#main-content")]) {
          if (s) s.scrollTop = s.scrollHeight;
        }
        window.scrollTo(0, document.documentElement.scrollHeight);
        const main = document.querySelector("#main-content");
        const mainPaddingBottom = main ? Number.parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
        const controls = [...document.querySelectorAll("#main-content a[href], #main-content button, #main-content input, #main-content select, #main-content textarea")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            // checkVisibility exclui o que não é pintado (ex.: conteúdo de um
            // <details> fechado, cujo retângulo residual não é controle real).
            const painted = typeof el.checkVisibility === "function"
              ? el.checkVisibility({ checkVisibilityCSS: true })
              : cs.visibility !== "hidden" && cs.display !== "none";
            return r.width > 0 && r.height > 0 && painted;
          });
        let lowest = null;
        for (const el of controls) {
          if (!lowest || el.getBoundingClientRect().bottom > lowest.getBoundingClientRect().bottom) lowest = el;
        }
        const r = lowest?.getBoundingClientRect();
        return {
          dock: Boolean(dock),
          bodyDockClass: document.body.classList.contains("np-mobile-dock-active"),
          mainPaddingBottom,
          lowestBottom: r ? Math.round(r.bottom) : null,
          viewportHeight: window.innerHeight,
          lowestLabel: lowest ? (lowest.getAttribute("aria-label") || lowest.textContent || lowest.tagName).trim().slice(0, 60) : null,
        };
      });
      report.push({ width, route, ...result });
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
console.log(JSON.stringify(report, null, 1));
for (const item of report) {
  assert.equal(item.dock, false, `${item.width}px ${item.route}: a barra inferior não pode ser renderizada`);
  assert.equal(item.bodyDockClass, false, `${item.width}px ${item.route}: a classe de reserva do dock não pode voltar ao body`);
  assert.ok(item.mainPaddingBottom <= 1, `${item.width}px ${item.route}: #main-content reservou ${item.mainPaddingBottom}px embaixo para a barra removida`);
  if (item.lowestBottom != null) {
    assert.ok(item.lowestBottom <= item.viewportHeight + 1, `${item.width}px ${item.route}: controle "${item.lowestLabel}" fora da tela em ${item.lowestBottom}px`);
  }
}
console.log(`dock-sobreposicao: OK — sem barra inferior em ${report.length} combinações de largura e rota`);
