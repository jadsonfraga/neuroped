/** Prova de responsividade dos dez roteiros autorais, sem rede ou dados clínicos. */
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const contentDirectory = new URL("../../shared/superpowers/content/", import.meta.url);

export async function verifySuperpowersResponsive() {
  const files = (await readdir(contentDirectory)).filter((file) => file.endsWith(".html")).sort();
  assert.equal(files.length, 10, "dez fontes autorais");
  const browser = await chromium.launch(auditBrowserLaunchOptions());
  try {
    for (const viewport of [
      { width: 320, height: 760, label: "celular" },
      { width: 834, height: 1112, label: "tablet" },
    ]) {
      const context = await browser.newContext({
        viewport,
        hasTouch: true,
        reducedMotion: "reduce",
      });
      for (const file of files) {
        const page = await context.newPage();
        await page.setContent(await readFile(new URL(file, contentDirectory), "utf8"));
        const phases = page.locator("[data-phase-target]");
        assert.equal(await phases.count(), 3, `${file}: três fases em ${viewport.label}`);
        assert.equal(await page.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches), true);
        await page.keyboard.press("Tab");
        assert.notEqual(await page.evaluate(() => document.activeElement?.tagName), "BODY", `${file}: foco por teclado`);
        await phases.nth(1).tap();
        assert.equal(await phases.nth(1).getAttribute("aria-current"), "true", `${file}: toque troca para Mostrar`);
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
          true,
          `${file}: sem rolagem horizontal em ${viewport.label}`,
        );
        if (viewport.width === 320 && file.startsWith("Trilha-Observacao-6-a-12")) {
          // Wider system fonts and larger text must not push station buttons out of the grid.
          await page.addStyleTag({ content: 'body { font-family: "DejaVu Sans", sans-serif; font-size: 18px; }' });
          await page.evaluate(() => document.fonts.ready);
          const trail = page.locator("#trail");
          const layout = await trail.evaluate((element) => ({
            page: document.documentElement.scrollWidth,
            viewport: window.innerWidth,
            stations: element.scrollWidth,
            grid: element.clientWidth,
          }));
          assert.ok(
            layout.page <= layout.viewport && layout.stations <= layout.grid + 1,
            `${file}: estações com fonte ampliada ficam dentro da grade (${JSON.stringify(layout)})`,
          );
        }
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log("Superpowers: dez roteiros sem rolagem horizontal, com foco por teclado, toque e movimento reduzido em celular e tablet.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await verifySuperpowersResponsive();
}
