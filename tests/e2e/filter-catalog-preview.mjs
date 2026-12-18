import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";

const { escalas } = JSON.parse(readFileSync("data/neuroped_escalas_neuropsiquiatria_infantil_100.json", "utf8"));
const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    try {
      await context.route("**/*", route =>
        new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort(),
      );
      await context.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      const page = await context.newPage();
      await page.goto(server.origin + "/#/filtro");
      await page.getByTestId("filter-age-years").fill("8");
      const section = page.locator("section").filter({ hasText: "prévia do catálogo filtrado" }).last();
      const cards = section.locator(".filter-260-card");
      const heading = section.getByRole("heading");
      const more = section.getByRole("button", { name: /Mostrar mais/ });
      await cards.first().waitFor();
      const total = Number((await heading.innerText()).match(/\bde (\d+)/)?.[1]);
      assert.ok(total > 48, "o perfil de teste precisa de mais de duas páginas");
      assert.equal(await cards.count(), 24, "a tela inicial continua leve");
      assert.equal(await more.count(), 1, `sem continuidade para os demais ${total - 24} resultados deste recorte`);

      while (await more.count()) {
        const before = await cards.count();
        await more.focus();
        await more.press("Enter");
        assert.equal(await cards.count(), Math.min(before + 24, total));
        assert.equal(await cards.nth(before).evaluate(card => document.activeElement === card), true,
          "teclado deve chegar ao início do novo lote");
      }
      assert.equal(await cards.count(), total);
      assert.match(await heading.innerText(), new RegExp(`${total} de ${total}`));
      const ids = await cards.evaluateAll(elements => elements.map(e => e.dataset.previewScaleId));
      assert.equal(new Set(ids).size, total, "cada resultado aparece uma única vez");

      await page.getByTestId("filter-sort-mode").selectOption("nome");
      assert.equal(await cards.count(), 24, "nova ordenação reinicia a prévia");
      await more.click();
      await page.getByRole("button", { name: "Respondente: pais ou cuidador", exact: true }).click();
      assert.equal(await cards.count(), 24, "novo recorte não herda a expansão anterior");
      const narrowedTotal = Number((await heading.innerText()).match(/\bde (\d+)/)?.[1]);
      assert.ok(narrowedTotal > 24 && narrowedTotal < total);
      await page.getByRole("button", { name: "Limpar sintomas selecionados", exact: true }).click();
      assert.equal(await cards.count(), 0, "limpar não oferece o catálogo sem recorte");
      assert.equal(await more.count(), 0);

      // Catálogo fora da pasta pública (curadoria 15/12/2026): o build sem
      // backend o leva no próprio pacote; o total esperado vem da fonte única.
      await page.goto(server.origin + "/#/escalas-neuropsiquiatria");
      const catalogTitle = page.getByRole("heading", { level: 1, name: new RegExp(`^${escalas.length} escalas`) });
      await catalogTitle.waitFor();
      const totals = page.getByRole("group", { name: "Totais globais do catálogo" });
      assert.ok(await totals.isVisible());
      await page.locator("#escalas-busca").fill("TOWRE-2");
      assert.match(await page.getByRole("status").innerText(), /1 instrumentos encontrados/);
      assert.match(await totals.innerText(), new RegExp(String(escalas.length)));
      console.log(`Prévia do filtro ${width}px: ${total} de ${total}, sem duplicação; foco, reinício e totais globais conferidos.`);
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await server.close();
}
