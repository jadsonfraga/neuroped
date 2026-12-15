import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await createServer({
  configFile: false, plugins: [react()], publicDir: false,
  resolve: { alias: { "@": resolve("client/src"), "@shared": resolve("shared"), "@assets": resolve("attached_assets") } },
  server: { host: "127.0.0.1", port: 0 },
});
await server.listen();
const { port } = server.httpServer.address();
const origin = `http://127.0.0.1:${port}`;
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const page = await browser.newPage({ viewport: { width: 768, height: 820 } });
  const errors = [];
  const outside = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", r => {
    if (r.request().url().startsWith(origin + "/")) return r.continue();
    outside.push(r.request().url());
    return r.abort();
  });
  await page.clock.install({ time: new Date("2026-12-14T12:00:00Z") });
  await page.goto(origin + "/tests/e2e/fixtures/amanda-duas-fases/");
  await page.getByLabel("Idade em meses completos").fill("48");
  await page.getByRole("button", { name: "Adicionar demonstração" }).click();
  await page.getByLabel("Idade em meses completos").fill("84");
  await page.getByRole("button", { name: "Adicionar demonstração" }).click();
  const a = page.getByRole("region", { name: "Sessão fictícia 1" });
  const b = page.getByRole("region", { name: "Sessão fictícia 2" });
  await a.getByRole("button", { name: "Selecionar sessão" }).click();
  await page.getByRole("button", { name: "Confirmar sessão fictícia 1" }).click();
  const apply = page.getByRole("region", { name: "Painel da assistente" });
  assert.match(await apply.innerText(), /Fase Pré/);
  const eon = apply.getByRole("article", { name: "História em três cenas" });
  // O planejador pode colocar a História na Sala. A apresentação precisa
  // funcionar em qualquer atribuição legítima, sem duplicar a estação.
  if (!(await eon.count())) {
    await page.clock.fastForward(30 * 60_000);
    await a.getByRole("button", { name: "Iniciar Fase Sala" }).click();
    await page.getByRole("button", { name: "Confirmar sessão fictícia 1" }).click();
  }
  const dialog = page.getByRole("dialog", { name: "Atividade de demonstração" });
  async function open() {
    await eon.getByRole("button", { name: "Apresentar esta atividade" }).click();
    await dialog.waitFor();
  }
  async function hold(name) {
    const locator = dialog.getByRole("button", { name });
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    assert.ok(box);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.clock.runFor(1200);
    await page.mouse.up();
  }
  async function close() {
    await hold("Chamar a assistente");
    await hold("Voltar ao painel");
    await dialog.waitFor({ state: "detached" });
  }
  await open();
  assert.equal(await apply.count(), 0);
  await dialog.getByRole("button", { name: "Semente brotando" }).click();
  await dialog.getByRole("button", { name: "Chamar a assistente" }).click();
  await dialog.getByRole("button", { name: "Chamar a assistente" }).click();
  await page.keyboard.press("Escape");
  assert.equal(await dialog.getByRole("button", { name: "Voltar ao painel" }).count(), 0);
  assert.equal(await dialog.count(), 1);
  await close();
  await open();
  assert.deepEqual(await dialog.locator(".eon-assembly span[aria-label]").evaluateAll(ns => ns.map(n => n.getAttribute("aria-label"))), ["Semente brotando"]);
  await close();
  await eon.getByRole("button", { name: "Demonstrou espontaneamente" }).click();
  if ((await apply.innerText()).includes("Fase Pré")) {
    await page.clock.fastForward(30 * 60_000);
    await a.getByRole("button", { name: "Iniciar Fase Sala" }).click();
    await page.getByRole("button", { name: "Confirmar sessão fictícia 1" }).click();
  }
  await page.clock.fastForward(30 * 60_000);
  await a.getByRole("button", { name: "Ver mapa final" }).click();
  const map = page.getByRole("region", { name: "Mapa final" });
  assert.match(await map.innerText(), /História em três cenas/);
  assert.match(await map.innerText(), /Demonstrou espontaneamente/);
  await b.getByRole("button", { name: "Selecionar sessão" }).click();
  await page.getByRole("button", { name: "Confirmar sessão fictícia 2" }).click();
  assert.match(await apply.innerText(), /Fase Pré/);
  assert.equal(await map.count(), 0);
  assert.equal(await page.getByText("História em três cenas", { exact:true }).count(),0);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0,0]);
  assert.deepEqual(outside, []);
  assert.deepEqual(errors,[]);
  console.log("Prévia Amanda: sequência EON preservada, saída protegida e A→B sem cruza de registro, com relógio sintético.");
} finally {
  await browser?.close();
  await server.close();
}
