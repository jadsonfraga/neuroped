import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const items = JSON.parse(readFileSync(new URL("../../client/src/features/atividades-guiadas/manifest.json", import.meta.url)));
const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.ok(["127.0.0.1", "localhost"].includes(base.hostname));
const email = process.env.LIVE_DISCOVERY_EMAIL;
const password = process.env.LIVE_DISCOVERY_PASSWORD;
assert.ok(email?.endsWith("@example.test") && password);
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(items => {
    if (window.top !== window) return;
    for (const [k,v] of Object.entries(items)) localStorage.setItem(k,v);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  const failures = [];
  page.on("pageerror", error => failures.push(error.message));
  page.on("console", m => { if (m.type() === "error" && /Content Security Policy|script/.test(m.text())) console.error(m.text()); });
  const requests = [];
  page.on("request", r => requests.push(r));
  const route = "/atividades-guiadas";
  await page.goto(new URL(`/?next=${encodeURIComponent(route)}#/login`, base).href);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  const login = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  assert.equal((await login).status(), 200);
  const nav = page.getByRole("navigation", { name: "Abas das atividades" });
  await nav.getByRole("link").first().waitFor();
  assert.equal(await nav.getByRole("link").count(), 15);
  const age = page.getByRole("spinbutton", { name: "Idade em meses completos" });
  await age.fill("239");
  await nav.getByText("2 de 15 abas disponíveis").waitFor();
  await age.fill("240");
  await nav.getByText("2 de 15 abas disponíveis").waitFor();
  assert.equal(await nav.getByRole("link", { name: /20 anos ou mais/ }).count(), 2);
  await age.fill("23");
  await nav.getByText("Nenhuma aba para esta idade.").waitFor();
  await page.getByRole("button", { name: "Limpar idade" }).click();
  for (const item of items) {
    await nav.locator(`a[href$="/${item.id}"]`).click();
    await page.waitForURL(x => x.hash.endsWith("/" + item.id));
    await page.getByRole("button", { name: "Abrir atividade" }).tap();
    const host = page.getByTestId("guided-activity-frame");
    assert.equal(await host.getAttribute("sandbox"), "allow-scripts");
    const child = page.frameLocator('[data-testid="guided-activity-frame"]');
    const quiet = child.getByRole("button", { name: "Visual tranquilo" });
    await quiet.waitFor({ timeout: 5000 });
    await quiet.press("Enter");
    assert.equal(await quiet.getAttribute("aria-pressed"), "true");
    assert.equal(await child.locator("html").evaluate(() => window.origin), "null");
    for (const id of ["code", "observer"]) {
      const input = child.locator("#" + id);
      if (await input.count()) {
        assert.equal(await input.isVisible(), false, item.id);
        assert.equal(await input.isDisabled(), true, item.id);
      }
    }
    if (await child.locator("#band").count()) {
      const band = child.locator("#band");
      assert.ok(await band.locator("option").count() > 0, item.id);
      if (await band.locator("option").count() > 1 && await band.isVisible()) await band.selectOption({ index: 1 });
    }
    if (item.id === "circuito-visual") {
      await child.locator("#open").tap();
      await child.locator("#choices button").first().tap();
      await child.locator("#pause").tap();
      await child.getByText("Podemos continuar quando você quiser.").waitFor();
      await child.locator("#returnAdult").click();
      for (const key of ["support", "result"]) await child.locator("#" + key).selectOption({ label: "Sem oportunidade" });
      await child.locator("#add").click();
      const remove = child.getByRole("button", { name: "Remover tentativa 1" });
      await remove.click();
      const question = child.getByRole("dialog", { name: "Remover somente esta tentativa?" });
      await question.getByRole("button", { name: "Cancelar" }).click();
      await remove.waitFor();
      await remove.click();
      await question.getByRole("button", { name: "Confirmar" }).click();
      await remove.waitFor({ state: "detached" });
    }
    if (item.id === "foco-4-10") {
      await child.locator("#station-0").click();
      await child.locator("#start").tap();
      await child.getByRole("button", { name: "Responder", exact: true }).press("Enter");
      await child.getByRole("button", { name: "Próximo cartão" }).tap();
      await child.getByText("Eventos da interface (não são achados)", { exact: true }).click();
      await child.locator("#event-log").getByText("Eventos de botão: 1", { exact: false }).waitFor();
      await child.getByRole("button", { name: "Parar sequência" }).tap();
    }
    if (item.id === "social-20-mais") {
      await child.locator('#nav button[data-view="activities"]').click();
      await child.locator("[data-station]").first().click();
      await child.locator("#showScene").tap();
      await child.locator("#scene h2").waitFor();
    }
    const next = child.locator("#next, #station-1").first();
    if (await next.count() && await next.isVisible() && await next.isEnabled()) await next.click();
    assert.deepEqual(failures, [], item.id);
    const domains = requests.filter(r => {
      try { return r.frame().parentFrame() && new URL(r.url()).origin !== base.origin; } catch { return false; }
    });
    assert.equal(domains.length, 0, item.id);
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Encerrar sessão" }).click();
    await host.waitFor({ state: "detached" });
    await nav.getByRole("link").first().waitFor();
    console.log(item.id + ": abriu, respondeu ao controle, encerrou.");
  }
  // A nova sessão não herda idade, notas ou escolha do iframe anterior.
  await nav.locator('a[href$="/circuito-visual"]').click();
  await page.getByRole("button", { name: "Abrir atividade" }).tap();
  await page.setViewportSize({ width: 360, height: 800 });
  const child = page.frameLocator('[data-testid="guided-activity-frame"]');
  await child.locator("#age").fill("67");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  assert.equal(await page.getByTestId("guided-activity-frame").count(), 1);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await page.getByRole("button", { name: "Abrir atividade" }).tap();
  assert.equal(await child.locator("#age").inputValue(), "");
  assert.deepEqual(failures, []);
  const operatorEmail = process.env.LIVE_GUIDED_ACTIVITIES_OPERATOR_EMAIL;
  assert.ok(operatorEmail?.endsWith("@example.test"));
  const operatorContext = await browser.newContext({ serviceWorkers: "block" });
  await operatorContext.addInitScript(items => {
    if (window.top === window) for (const [k,v] of Object.entries(items)) localStorage.setItem(k,v);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const operator = await operatorContext.newPage();
  await operator.goto(new URL(`/?next=${encodeURIComponent("/recepcao")}#/login`, base).href);
  await operator.locator("#login-email").fill(operatorEmail);
  await operator.locator("#login-password").fill(password);
  const operatorLogin = operator.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
  await operator.getByTestId("login-form").locator('button[type="submit"]').click();
  assert.equal((await operatorLogin).status(), 200);
  await operator.waitForURL(u => u.hash === "#/recepcao");
  for (const path of [route, route + "/circuito-visual"]) {
    await operator.goto(new URL("/#" + path, base).href);
    await operator.getByRole("heading", { name: "Acesso não autorizado" }).waitFor();
    assert.equal(await operator.getByTestId("guided-activities").count(), 0);
    assert.equal(await operator.getByTestId("guided-activity-frame").count(), 0);
  }
  console.log("Operador administrativo autenticado: catálogo e link direto bloqueados.");
} finally {
  await browser.close();
}
