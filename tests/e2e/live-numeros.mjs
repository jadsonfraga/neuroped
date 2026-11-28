import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
assert.ok(process.env.LIVE_DISCOVERY_EMAIL?.endsWith("@example.test"));
const url = path => new URL(path, base).href;
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 720 }, hasTouch: true, serviceWorkers: "block" });
  await ctx.route("**/*", route => route.request().url().startsWith(base.origin + "/") ? route.continue() : route.abort());
  await ctx.addInitScript(data => {
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(url("/#/numeros"));
  await page.waitForURL(u => u.hash.startsWith("#/login"));
  assert.equal(await page.getByRole("heading", { name: "Números", exact: true }).count(), 0);
  await page.locator("#login-email").fill(process.env.LIVE_DISCOVERY_EMAIL);
  await page.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
  const login = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
  await page.getByTestId("login-form").locator("button[type=submit]").click();
  assert.equal((await login).status(), 200);
  await page.getByRole("heading", { name: "Números", exact: true }).waitFor();
  const mutations = [];
  page.on("request", req => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith("/api/") && !["GET","HEAD","OPTIONS"].includes(req.method())) mutations.push(path);
  });
  const button = name => page.getByRole("button", { name, exact: true });
  const current = page.getByTestId("numero-atual");
  assert.equal(await button("Anterior").isDisabled(), true);
  const start = await current.innerText();
  await button("Próximo").tap();
  assert.notEqual(await current.innerText(), start);
  await button("Anterior").press("Enter");
  assert.equal(await current.innerText(), start);
  await button("0 a 20").tap();
  await button("Todos os números").tap();
  const grid = page.getByRole("list", { name: "Números embaralhados" });
  const read = () => grid.getByRole("listitem").allTextContents();
  const first = await read();
  const expected = Array.from({ length: 21 }, (_, i) => String(i));
  assert.deepEqual([...first].sort((a,b) => Number(a)-Number(b)), expected);
  assert.notDeepEqual(first, expected);
  await button("Embaralhar").press("Enter");
  const second = await read();
  assert.notDeepEqual(second, first);
  assert.deepEqual([...second].sort((a,b) => Number(a)-Number(b)), expected);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await button("Um por vez").tap();
  for (const [i, n] of second.entries()) {
    assert.equal(await current.innerText(), n);
    await button(i < second.length - 1 ? "Próximo" : "Concluir").tap();
  }
  await page.getByText("Fim dos cartões", { exact: true }).waitFor();
  assert.deepEqual(mutations, []);
  await page.reload();
  await page.getByText("Cartão 1 de 10",{exact:true}).waitFor();
  await page.goto(url("/#/alfabeto"));
  await page.getByRole("heading", { name: "Alfabeto", exact: true }).waitFor();
  if (process.env.NEUROPED_ASSISTANT_OPERATOR_EMAIL) {
    const operator = await ctx.newPage();
    await operator.goto(url("/#/numeros"));
    await operator.waitForURL(u => u.hash.startsWith("#/login"));
    await operator.locator("#login-email").fill(process.env.NEUROPED_ASSISTANT_OPERATOR_EMAIL);
    await operator.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
    const operatorLogin = operator.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
    await operator.getByTestId("login-form").locator("button[type=submit]").click();
    assert.equal((await operatorLogin).status(), 200);
    await operator.getByRole("heading", {name:"Números",exact:true}).waitFor();
    await operator.goto(url("/#/prontuario"));
    await operator.getByRole("heading", {name:"Acesso não autorizado"}).waitFor();
  }
  console.log("Números em Chromium/Pages/D1: login protegido, toque e teclado, duas faixas, reembaralhamento, conclusão, 320 px, sem POST de atividade; Alfabeto preservado.");
} finally {
  await browser.close();
}
