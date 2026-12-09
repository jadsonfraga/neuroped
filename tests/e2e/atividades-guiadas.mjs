import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { SUPERPOWERS_TOOLS } from "../../shared/superpowers/catalog.ts";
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
  page.setDefaultTimeout(7000);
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
  assert.equal(await nav.getByRole("link").count(), 21);
  const links = await nav.getByRole("link").evaluateAll(rows => rows.map(row => row.getAttribute("href")));
  assert.equal(new Set(links).size, 21);
  const age = page.getByRole("spinbutton", { name: "Idade em meses completos" });
  await age.fill("239");
  await nav.getByText("6 de 21 abas disponíveis").waitFor();
  await age.fill("240");
  await nav.getByText("6 de 21 abas disponíveis").waitFor();
  assert.equal(await nav.getByRole("link", { name: /20 anos ou mais/ }).count(), 2);
  await age.fill("23");
  assert.equal(await nav.locator('a[href$="/pequenas-descobertas"]').count(), 1);
  assert.equal(await nav.locator('a[href$="/circuito-visual"]').count(), 0);
  await age.fill("42");
  assert.equal(await nav.locator('a[href$="/pequenas-descobertas"]').count(), 1);
  await age.fill("43");
  assert.equal(await nav.locator('a[href$="/pequenas-descobertas"]').count(), 0);
  const group = nav.getByRole("combobox", { name: "O que você quer observar?" });
  await group.selectOption({ label: "Primeira infância" });
  await nav.getByText("Nenhuma aba para os critérios selecionados.").waitFor();
  await age.fill("42");
  await nav.getByText("1 de 21 abas disponíveis").waitFor();
  await nav.getByRole("link", { name: /Pequenas Descobertas/ }).click();
  await page.getByRole("link", { name: "Ver todas as abas" }).click();
  assert.equal(await age.inputValue(), "42");
  assert.equal(await group.inputValue(), "Primeira infância");
  await group.selectOption({ label: "Leitura, escrita e matemática" });
  await nav.getByRole("link", { name: /Expedição Escolar.*Confirme o ano escolar/ }).waitFor();
  await age.fill("48");
  await group.selectOption({ label: "Circuitos" });
  await nav.getByRole("link", { name: /Circuito Visual/ }).click();
  await page.getByRole("heading", { name: /Circuito Visual.*Superpowers/ }).waitFor();
  await page.goBack();
  await nav.getByText("3 de 21 abas disponíveis").waitFor();
  assert.equal(await age.inputValue(), "48");
  assert.equal(await group.inputValue(), "Circuitos");
  await nav.getByRole("button", { name: "Limpar objetivo" }).click();
  await page.getByRole("button", { name: "Limpar idade" }).click();
  for (const item of items) {
    if (item.superpowersTabId) {
      const target = SUPERPOWERS_TOOLS.find(tool => tool.tabId === item.superpowersTabId);
      assert.ok(target, item.id);
      assert.equal(await nav.locator(`a[href$="${route}/${item.id}"]`).count(), 0);
      const read = page.waitForResponse(r => new URL(r.url()).pathname === "/api/superpowers/" + target.tabId);
      await nav.locator(`a[href$="${target.route}"]`).click();
      await page.waitForURL(u => u.hash === "#" + target.route);
      assert.equal((await read).status(), 200, target.route);
      await page.getByRole("heading", { name: target.name, exact: true }).waitFor();
      const frame = page.frameLocator(`iframe[data-superpowers-id="${target.tabId}"]`);
      await frame.locator("h1, h2").first().waitFor({ state: "visible", timeout: 12000 });
      assert.deepEqual(failures, [], item.id);
      await page.goBack();
      await nav.getByRole("link").first().waitFor();
      console.log(item.id + ": rota Superpowers preservada, conteúdo carregado pela API real de teste.");
      continue;
    }
    assert.equal(await nav.locator(`a[href$="/${item.id}"]`).count(), 1);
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
      if (await input.count() && await input.evaluate(el => el instanceof HTMLInputElement)) {
        assert.equal(await input.isVisible(), false, item.id);
        assert.equal(await input.isDisabled(), true, item.id);
      }
    }
    if (await child.locator("select#band").count()) {
      const band = child.locator("#band");
      assert.ok(await band.locator("option").count() > 0, item.id);
      if (await band.locator("option").count() > 1 && await band.isVisible()) await band.selectOption({ index: 1 });
    }
    if (item.id === "social-12-19") {
      await child.locator("#support").selectOption({ label: "Não houve oportunidade" });
      await child.locator("#result").selectOption({ label: "Sem oportunidade" });
      await child.locator("#add").tap();
      await child.locator("#attempts").getByText(/Tentativa 1/).first().waitFor();
      assert.match(await child.locator("#preview").inputValue(), /Sem oportunidade/);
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
    if (item.id.startsWith("foco-")) {
      await child.locator("#outcome").selectOption("sem");
      await child.locator("#description").fill("Cena sintética não apresentada.");
      await child.locator("#save").tap();
      await child.locator("#review").tap();
      assert.match(await child.locator("#report").inputValue(), /Cena sintética não apresentada/);
    }
    if (item.id === "social-20-mais") {
      await child.locator('#nav button[data-view="activities"]').click();
      await child.locator("[data-station]").first().click();
      await child.locator("#showScene").tap();
      await child.locator("#scene h2").waitFor();
      await child.locator("#condition").fill("Ensaio sintético");
      await child.locator("#outcome").selectOption("semOportunidade");
      await child.locator("#response").fill("Cena sintética não apresentada.");
      await child.locator("#saveObs").tap();
      await child.locator('#nav button[data-view="review"]').tap();
      assert.match(await child.locator("#report").inputValue(), /Cena sintética não apresentada/);
    }
    if (item.id === "estudio-fala") {
      await child.locator("#present").tap();
      await child.getByRole("dialog").waitFor();
      await child.locator("#togglePause").tap();
      await child.locator("#closePlay").tap();
      await child.locator("#condition").selectOption({ label: "Não apresentada" });
      await child.locator("#outcome").selectOption({ label: "Sem oportunidade" });
      await child.locator("#register").tap();
      assert.match(await child.locator("#output").inputValue(), /Sem oportunidade/);
      await child.getByRole("button", { name: "Remover esta tentativa" }).click();
      await child.getByRole("dialog", { name: "Remover apenas esta tentativa?" }).getByRole("button", { name: "Cancelar" }).tap();
      assert.match(await child.locator("#output").inputValue(), /Sem oportunidade/);
    }
    if (item.id === "expedicao-escolar") {
      await child.locator("#year").selectOption("2");
      await child.locator("#openMap").tap();
      await child.getByRole("dialog").waitFor();
      await child.locator("#mapChoices button").first().tap();
      await child.locator("#pause").tap();
      await child.locator("#exitPlay").tap();
      await child.locator("#outcome").selectOption({ label: "Sem oportunidade" });
      await child.locator("#record").tap();
      assert.match(await child.locator("#export").inputValue(), /Sem oportunidade/);
    }
    if (item.id === "mapa-vida") {
      await child.getByRole("button", { name: "Registrar entrevista" }).tap();
      await child.locator("#context").selectOption({ label: "Casa" });
      await child.locator("#who").fill("Cuidador fictício");
      await child.locator("#period").fill("Uma semana");
      await child.locator("#task").fill("Guardar materiais");
      await child.locator("#opportunity").selectOption("sem");
      await child.locator("#exampleNote").fill("Exemplo sintético de autonomia.");
      await child.locator("#saveRecord").tap();
      await child.getByRole("button", { name: "Conferir mapa" }).tap();
      assert.match(await child.locator("#summary").inputValue(), /Exemplo sintético de autonomia/);
    }
    if (item.id === "ilha-formas") {
      await child.getByRole("button", { name: "Explorar a praia" }).tap();
      assert.ok(await child.locator("#choices svg").count() > 0);
      const stimulus = child.locator("#choices svg [fill^='var(']").first();
      if (await stimulus.count()) assert.notEqual(await stimulus.evaluate(el => getComputedStyle(el).fill), "rgb(0, 0, 0)");
      await child.locator("#toggle").click();
      await child.getByRole("region", { name: "Registro do aplicador" }).waitFor();
      await child.locator("#next").tap();
      await child.locator("#toggle").tap();
      for (const key of ["choice", "mode", "strategy", "help"]) await child.locator("#" + key).selectOption({ index: 1 });
      await child.getByRole("button", { name: "Registrar observação" }).tap();
      await child.getByText("Observação registrada nesta sessão.", { exact: true }).waitFor();
      await child.locator("#stop").tap();
      await child.getByRole("heading", { name: "O que foi observado" }).waitFor();
    }
    if (item.id === "pequenas-descobertas") {
      await child.getByRole("button", { name: "24 a 35 meses" }).tap();
      await child.locator(".mission-list button").first().tap();
      await child.locator("#detail .outcome").first().tap();
      await child.locator("#show-summary").tap();
      const summary = child.locator("#summary");
      await summary.getByRole("heading", { name: "Síntese da sessão" }).waitFor();
      assert.equal(await summary.locator("li").count(), 1);
    }
    if (item.id === "rotas-movimento") {
      await child.getByRole("button", { name: "20+ anos", exact: true }).tap();
      await child.getByRole("heading", { name: "20+ anos", exact: true }).waitFor();
      assert.ok(await child.locator("#routes > *").count() > 0);
      await child.getByRole("heading", { name: "O que fica no exame presencial" }).waitFor();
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
  // Um endereço de prévia antigo resolve para a rota única que entrou em main.
  await page.goto(new URL("/#" + route + "/circuito-visual", base).href);
  await page.waitForURL(u => u.hash === "#/superpowers-circuito-visual-2-6");
  await page.goBack();
  await nav.getByRole("link").first().waitFor();
  // A nova sessão não herda notas da sessão descartada.
  await nav.locator('a[href$="/estudio-fala"]').click();
  await page.getByRole("button", { name: "Abrir atividade" }).tap();
  await page.setViewportSize({ width: 360, height: 800 });
  const child = page.frameLocator('[data-testid="guided-activity-frame"]');
  await child.locator("#access").fill("Exemplo sintético");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  assert.equal(await page.getByTestId("guided-activity-frame").count(), 1);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await page.getByRole("button", { name: "Abrir atividade" }).tap();
  assert.equal(await child.locator("#access").inputValue(), "");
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
  for (const path of [route, route + "/estudio-fala", route + "/circuito-visual"]) {
    await operator.goto(new URL("/#" + path, base).href);
    await operator.getByRole("heading", { name: "Acesso não autorizado" }).waitFor();
    assert.equal(await operator.getByTestId("guided-activities").count(), 0);
    assert.equal(await operator.getByTestId("guided-activity-frame").count(), 0);
  }
  const operatorContent = operator.waitForResponse(r => new URL(r.url()).pathname === "/api/superpowers/circuito-visual-2-a-6");
  await operator.goto(new URL("/#/superpowers-circuito-visual-2-6", base).href);
  assert.equal((await operatorContent).status(), 200);
  await operator.frameLocator('iframe[data-superpowers-id="circuito-visual-2-a-6"]').locator("h1, h2").first().waitFor();
  console.log("Operador: acesso Superpowers preservado; catálogo e atividade suplementar bloqueados.");
} finally {
  await browser.close();
}
