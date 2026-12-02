import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const enabled = process.env.VITE_HOME_EDITORIAL_PILOT === "1";
const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const [width, reducedMotion] of [[390, "reduce"], [820, "no-preference"], [1280, "no-preference"]]) {
    const ctx = await browser.newContext({ viewport: {width, height: 900}, reducedMotion, serviceWorkers: "block" });
    try {
      await ctx.addInitScript(storage => { for (const [k,v] of Object.entries(storage)) localStorage.setItem(k,v); }, ACCEPTED_FIRST_VISIT_STORAGE);
      const page = await ctx.newPage();
      await page.goto(server.origin);
      await page.getByRole("heading", {name:"Menos ruído. Mais clareza clínica."}).waitFor();
      assert.equal(await page.locator('[data-home-editorial-pilot="on"]').count(), Number(enabled), "ativação explícita do piloto editorial");
      const search = page.getByRole("textbox", {name:"Buscar escala ou página"});
      await search.focus();
      await search.pressSequentially("SNAP");
      assert.equal(await search.evaluate(el => el === document.activeElement), true);
      await page.getByRole("region", {name:"Resultados da busca da home"}).waitFor();
      await page.getByRole("button", {name:"Limpar busca"}).click();
      const destinations = ["/snap", "/filtro", "/testes-diretos", "/marcos-desenvolvimento"];
      for (let i=0; i<destinations.length; i++) {
        const card = page.getByTestId(`home-flow-${i+1}`);
        assert.equal(await card.evaluate(el => el.closest("a")?.getAttribute("href")), destinations[i]);
      }
      if (enabled) {
        assert.equal(await page.locator(".np-home-orb").first().evaluate(el => getComputedStyle(el).display), "none");
        const timing = await page.getByTestId("home-flow-2").evaluate(el => ({property:getComputedStyle(el).transitionProperty, seconds:parseFloat(getComputedStyle(el).transitionDuration)}));
        if (reducedMotion === "reduce") assert.equal(timing.property, "none");
        else assert.equal(timing.seconds, 0.15);
      }
      const filter = page.getByTestId("home-flow-2").locator("..");
      await filter.focus();
      await page.keyboard.press("Enter");
      await page.getByRole("heading", {name:"Filtro Clínico Inteligente"}).waitFor();
      await page.goBack();
      await page.getByTestId("home-flow-2").waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),false);
      console.log(`[home-editorial-pilot] ${width}px • ${reducedMotion} • piloto ${enabled ? "ligado" : "desligado"}`);
    } finally { await ctx.close(); }
  }
} finally { await browser.close(); await server.close(); }
