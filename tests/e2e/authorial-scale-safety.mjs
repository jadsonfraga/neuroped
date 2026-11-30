// Prova sintética do bloqueio de risco durante a aplicação autoral.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startStaticServer, auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE, ensureClientBuild } from "../../scripts/lib/browser-audit-runtime.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const server = await startStaticServer(ensureClientBuild(root, "open"), { port: 0 });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await context.addInitScript((storage) => {
  for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
}, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));

async function revealItem(text) {
  const item = page.locator(".np-scale-item").filter({ hasText: text });
  for (let count = 0; count < 12 && !(await item.count()); count += 1) {
    await page.getByRole("button", { name: "Carregar próximas perguntas" }).click();
  }
  await item.waitFor();
  return item;
}

try {
  await page.goto(`${server.origin}/#/generic-scale/idafeni`);
  const regression = await revealItem("Há perda de habilidades previamente adquiridas.");
  await regression.locator("label").nth(1).click();
  const gate = page.getByRole("alert").filter({ hasText: "Alerta de segurança — interrompa a aplicação" });
  await gate.waitFor();
  assert.match(await gate.innerText(), /Perda de habilidade já adquirida exige avaliação médica/);
  assert.doesNotMatch(await gate.innerText(), /Pensamentos de morte, autolesão ou tentativa/);
  assert.match(await gate.innerText(), /não é monitorada em tempo real/);

  await gate.getByRole("button", { name: "Voltar e revisar respostas" }).click();
  await regression.locator("label").first().click();
  const ideation = await revealItem("Há fala de morte, desejo de desaparecer ou ideação autolesiva.");
  await ideation.locator("label").nth(1).click();
  await gate.waitFor();
  assert.match(await gate.innerText(), /Pensamentos de morte, autolesão ou tentativa exigem avaliação de segurança imediata/);
  assert.deepEqual(errors, []);
  console.log("Sentinelas autorais: bloqueios de regressão e autolesão verificados.");
} finally {
  await browser.close();
  await server.close();
}
