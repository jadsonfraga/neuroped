// Após npm run build:client, rode node tests/e2e/public-overlays-preview.mjs.
// Somente a prévia local e perfis efêmeros, sem login ou dados clínicos.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const browser = await chromium.launch(auditBrowserLaunchOptions());
let server;
try {
  server = await preview({
    configFile: false,
    build: { outDir: "dist/public" },
    preview: { host: "127.0.0.1", port: 43973, strictPort: true },
  });
  const base = "http://127.0.0.1:43973/";
  for (const [width, height] of [[320, 568], [360, 640], [1350, 940], [1920, 1080]]) {
    const page = await browser.newPage({ viewport: { width, height }, serviceWorkers: "block" });
    await page.route("**/*", route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    await page.goto(base + "#/novidades-neuropediatria");
    await page.getByTestId("button-aviso-aceitar").click();
    await page.getByTestId("button-floating-help").waitFor();
    await page.locator("h2").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const hits = await page.evaluate(() => {
      const help = document.querySelector('[data-testid="button-floating-help"]').getBoundingClientRect();
      const titles = [...document.querySelectorAll("main h1, main h2")];
      if (titles.length < 2) throw Error("Feed sem títulos para a prova");
      return titles.filter(title => {
        const range = document.createRange();
        range.selectNodeContents(title);
        return [...range.getClientRects()].some(r =>
          r.right > help.left && r.left < help.right && r.bottom + scrollY > help.top &&
          r.top + scrollY < document.documentElement.scrollHeight - innerHeight + help.bottom);
      }).length;
    });
    assert.equal(hits, 0, "Título sob a ajuda em " + width);
    await page.goto(base + "#/familia");
    const tour = page.getByTestId("parent-tour");
    // Desde 30/12/2026 a tour só abre pelo botão (não abre sozinha).
    await page.getByTestId("familia-rever-tour").click();
    await tour.waitFor();
    for (let i = 1; i <= 6; i++) {
      await tour.getByText(new RegExp("passo " + i + " de 6", "i")).waitFor();
      const rect = await tour.boundingBox();
      assert.ok(rect && rect.y >= 0 && rect.y + rect.height <= height + 0.5, "Tour fora da janela em " + width);
      await tour.getByRole("button", { name: "Fechar o tour" }).click({ trial: true });
      if (i === 2 || i === 5) {
        const scene = tour.locator(".pt-stage");
        const result = await scene.evaluate(stage => {
          const frame = stage.getBoundingClientRect();
          const controls = [...stage.querySelectorAll("button, img")].map(el => el.getBoundingClientRect());
          const subjects = [...stage.querySelectorAll(".pt-step-dot, .pt-chart-dot, .pt-line")];
          const animations = stage.getAnimations({ subtree: true });
          for (const time of [0, 3500]) {
            for (const animation of animations) {
              animation.pause();
              animation.currentTime = time;
            }
            for (const el of subjects) {
              const r = el.getBoundingClientRect();
              if (!r.width || !r.height || r.left < frame.left || r.top < frame.top ||
                  r.right > frame.right || r.bottom > frame.bottom) return "fora da cena";
              if (controls.some(c => r.left < c.right && r.right > c.left &&
                  r.top < c.bottom && r.bottom > c.top)) return "sob o logo ou o botão de fechar";
            }
          }
          return subjects.length;
        });
        assert.equal(result, i === 2 ? 8 : 5, "Sujeitos da cena " + i + " em " + width + "px");
      }
      if (i < 6) await page.keyboard.press("ArrowRight");
    }
    await page.keyboard.press("Escape");
    await tour.waitFor({ state: "hidden" });
    await page.close();
    console.log(width + "px OK, títulos sem sobreposição e seis passos acessíveis");
  }
} finally {
  await browser.close();
  await server?.close();
}
