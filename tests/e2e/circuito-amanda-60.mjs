import assert from "node:assert/strict";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Flag por clínica: o mesmo build serve as duas situações; só a API sintética muda.
const dist = ensureClientBuild(process.cwd(), "authenticated");
const offServer = await startStaticServer(dist, {
  port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true }),
});
const server = await startStaticServer(dist, {
  port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true, clinicFeatures: { amanda_circuito_60: true } }),
});
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  {
    // Flag desligada (padrão do catálogo): Amanda atual, sem circuito.
    const context = await browser.newContext({ viewport: { width: 1024, height: 800 }, serviceWorkers: "block" });
    await context.addInitScript(storage => {
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
    }, ACCEPTED_FIRST_VISIT_STORAGE);
    const page = await context.newPage();
    await page.goto(offServer.origin + "/?next=%2Famanda#/login");
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator('button[type="submit"]').click();
    await page.waitForURL(url => url.hash === "#/amanda");
    await page.getByRole("heading", { name: "Amanda", exact: true }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Circuito Amanda 60" }).count(), 0, "flag desligada mostrou o circuito");
    await context.close();
  }
  for (const width of [1024, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block" });
    await context.addInitScript(storage => {
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
    }, ACCEPTED_FIRST_VISIT_STORAGE);
    const page = await context.newPage();
    await page.goto(server.origin + "/?next=%2Famanda#/login");
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator('button[type="submit"]').click();
    await page.waitForURL(url => url.hash === "#/amanda");
    await page.getByRole("heading", { name: "Circuito Amanda 60" }).waitFor();
    await page.getByLabel("Idade em meses completos").fill("48");
    await page.getByRole("button", { name: "Iniciar circuito" }).click();
    await page.getByRole("button", { name: "Mostrar mapa à criança" }).click();
    await page.getByTestId("circuito60-child-only").waitFor();
    const childAxe = await new AxeBuilder({ page }).include('[data-testid="circuito60-child-only"]').analyze();
    assert.deepEqual(childAxe.violations.filter(v => ["critical", "serious"].includes(v.impact)), [],
      "mapa infantil contém violação grave de acessibilidade");
    assert.equal(await page.getByRole("article", { name: "Painel da assistente" }).count(), 0);
    assert.equal(await page.getByText("Registrar desfecho").count(), 0);
    assert.equal(await page.getByText("Cognição e conhecimento").count(), 0);
    await page.keyboard.press("Escape");
    assert.equal(await page.getByTestId("circuito60-child-only").count(), 1);
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => ({ inside: document.activeElement?.closest('[data-testid="circuito60-child-only"]') !== null, tag: document.activeElement?.outerHTML?.slice(0, 180) }));
      assert.equal(focus.inside, true, `foco escapou do mapa infantil: ${focus.tag}`);
    }
    await page.getByRole("button", { name: "Chamar a assistente" }).click();
    await page.getByRole("button", { name: "Voltar ao painel" }).click();
    await page.getByRole("article", { name: "Painel da assistente" }).waitFor();
    await page.getByRole("button", { name: "Demonstrou espontaneamente" }).click();
    await page.reload();
    await page.getByRole("heading", { name: "Circuito Amanda 60" }).waitFor();
    assert.equal(await page.getByRole("article", { name: "Painel da assistente" }).count(), 0,
      "recarregar restaurou um registro temporário");
    const overflowing = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflowing, false, `${width}px com rolagem horizontal`);
    await context.close();
  }
  console.log("Circuito Amanda 60: flag por clínica desligada e ligada, isolamento infantil, Escape e 320px OK");
} finally {
  if (browser) await browser.close();
  await server.close();
  await offServer.close();
}
