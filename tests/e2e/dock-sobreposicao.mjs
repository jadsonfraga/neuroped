/**
 * Dock mobile sobre o conteúdo: em 320, 360, 390, 430 e 820 px, rola até o fim da página e mede se o
 * controle mais baixo fica coberto pela barra inferior. Sem login: só rotas públicas com dock.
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
        if (!dock) return { dock: false };
        for (const s of [document.scrollingElement, document.querySelector("#main-content")]) {
          if (s) s.scrollTop = s.scrollHeight;
        }
        window.scrollTo(0, document.documentElement.scrollHeight);
        const dockTop = dock.getBoundingClientRect().top;
        const controls = [...document.querySelectorAll("#main-content a[href], #main-content button, #main-content input, #main-content select, #main-content textarea")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
          });
        let lowest = null;
        for (const el of controls) {
          if (!lowest || el.getBoundingClientRect().bottom > lowest.getBoundingClientRect().bottom) lowest = el;
        }
        if (!lowest) return { dock: true, dockTop: Math.round(dockTop), lowest: null, overlapPx: 0 };
        const r = lowest.getBoundingClientRect();
        return {
          dock: true,
          dockTop: Math.round(dockTop),
          lowestBottom: Math.round(r.bottom),
          lowestLabel: (lowest.getAttribute("aria-label") || lowest.textContent || lowest.tagName).trim().slice(0, 60),
          overlapPx: Math.max(0, Math.round(r.bottom - dockTop)),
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
const withDock = report.filter((item) => item.dock);
assert.ok(withDock.length > 0, "nenhuma rota pública exibiu o dock; a prova não se aplica");
for (const item of withDock) {
  assert.equal(item.overlapPx, 0, `${item.width}px ${item.route}: controle "${item.lowestLabel}" coberto pelo dock em ${item.overlapPx}px`);
}
console.log(`dock-sobreposicao: OK em ${withDock.length} combinações de largura e rota`);
