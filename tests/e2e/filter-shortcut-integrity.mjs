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
        if (localStorage.getItem("shortcut-test-seeded")) return;
        localStorage.setItem("shortcut-test-seeded", "1");
        localStorage.setItem("np_filtro_favoritos_v1", JSON.stringify(["q-chat-10", "world-123", "scale-retired-fixture"]));
        localStorage.setItem("np_filtro_recentes_v1", JSON.stringify([
          { id: "q-chat-10", name: "Rótulo antigo", route: "/mchat", at: 30 },
          { id: "world-123", name: "Ficha antiga", route: "/escalas-neuropsiquiatria", at: 20 },
          { id: "scale-retired-fixture", name: "Escala descontinuada", route: "/generic-scale/scale-retired-fixture", at: 10 },
        ]));
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      const page = await context.newPage();
      await page.goto(server.origin + "/#/filtro");
      const recents = page.getByTestId("filter-recents");
      await recents.waitFor();
      const links = recents.getByRole("link");
      assert.equal(await links.count(), 1, "recentes devem excluir referência e item retirado");
      const item = links.first();
      assert.equal(await item.getAttribute("href"), "/generic-scale/q-chat-10", "atalho usa a rota do instrumento, não a gravada anteriormente");
      assert.match(await item.innerText(), /Q.CHAT.10/i);
      const favorites = page.getByTestId("filter-favorites").getByRole("link");
      assert.equal(await favorites.count(), 1);
      assert.equal(await favorites.first().getAttribute("href"), "/generic-scale/q-chat-10");
      await item.click();
      await page.waitForURL(url => url.hash === "#/generic-scale/q-chat-10");
      await page.getByRole("radiogroup").first().waitFor();
      await page.goBack();
      await recents.waitFor();
      await recents.getByRole("button", { name: "Limpar instrumentos recentes" }).click();
      await recents.waitFor({ state: "hidden" });
      console.log(`[filter-shortcut-integrity] ${width}px: id e rota reconciliados, referência retirada, aplicação correta e limpeza.`);
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await server.close();
}
