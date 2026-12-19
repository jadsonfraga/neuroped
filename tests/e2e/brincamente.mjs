import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const dir = process.env.BRINCAMENTE_ARTIFACT_DIR || "/tmp/brincamente-artifacts";
await mkdir(dir, { recursive: true });
const server = await startStaticServer(process.env.BRINCAMENTE_BUILD_DIR || "/tmp/brincamente-preview", { port: 0 });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const page = await browser.newPage({ viewport: { width: 320, height: 840 } });
  const external = [];
  const failures = [];
  page.on("request", req => { if (!req.url().startsWith(server.origin + "/")) external.push(req.url()); });
  page.on("pageerror", err => failures.push(err.message));

  for (const mode of ["", "?enabled=TRUE"]) {
    await page.goto(server.origin + "/" + mode);
    await page.getByText("Demonstração sintética").waitFor();
    assert.equal(await page.getByRole("region", { name: "BrincaMente" }).count(), 0);
  }
  await page.goto(server.origin + "/?enabled=true&failOnce");
  await page.getByRole("heading", { name: "BrincaMente" }).waitFor();
  assert.deepEqual(await page.getByRole("button").allTextContents(), ["Olhou, guardou!"]);
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus").textContent(), "Olhou, guardou!");
  await page.keyboard.press("Enter");
  const guide = page.getByRole("heading", { name: "Guia do adulto" });
  await guide.waitFor();
  assert.equal(await page.locator(":focus").textContent(), "Olhou, guardou!");
  assert.ok(await page.getByText("Não substitui terapia nem avaliação.", { exact: false }).isVisible());
  await page.screenshot({ path: dir + "/01-guia-320.png", fullPage: true });

  await page.getByRole("button", { name: "Começar a brincar" }).click();
  assert.ok(await page.locator(".bm-model").filter({ hasText: "Peixe" }).isVisible());
  assert.equal(await page.getByRole("button", { name: "Peixe", exact: true }).count(), 0);
  await page.getByRole("button", { name: "Esconder o modelo e mostrar as escolhas" }).click();
  assert.equal(await page.locator(".bm-model").count(), 0);
  const choice = page.getByRole("button", { name: "Gato", exact: true });
  assert.ok((await choice.boundingBox()).height >= 48);
  await choice.click();
  assert.equal(await choice.getAttribute("aria-pressed"), "true");
  assert.match(await page.getByRole("status").textContent(), /Obrigado por brincar/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await page.screenshot({ path: dir + "/02-brincadeira-320.png", fullPage: true });

  await page.getByRole("button", { name: "Próxima rodada" }).click();
  assert.ok(await page.locator(".bm-model").filter({ hasText: "Livro" }).isVisible());
  assert.equal(await page.getByRole("button", { name: "Livro", exact: true }).count(), 0);
  await page.getByRole("button", { name: "Parar e registrar" }).click();
  assert.deepEqual(await page.locator("input[type=radio]").evaluateAll(els => els.map(el => el.value)), [
    "fez sem apoio", "fez com apoio", "recusou", "sem oportunidade", "não observado",
  ]);
  await page.getByRole("radio", { name: "fez com apoio", exact: true }).check();
  await page.getByLabel("Tempo de engajamento").fill("43");
  await page.getByLabel("Observação livre").fill("Pediu para olhar outra vez.");
  await page.screenshot({ path: dir + "/03-registro-320.png", fullPage: true });
  await page.getByRole("button", { name: "Enviar registro" }).click();
  await page.getByRole("alert").waitFor();
  assert.equal(await page.getByLabel("Observação livre").inputValue(), "Pediu para olhar outra vez.");
  assert.equal(await page.evaluate(() => window.brincamenteSyntheticSession), undefined);
  await page.getByRole("button", { name: "Enviar registro" }).click();
  await page.getByRole("heading", { name: "Registro recebido" }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.brincamenteSyntheticSession), {
    activityId: "lembra-duas", outcome: "fez com apoio", engagementSeconds: 43, observation: "Pediu para olhar outra vez.",
  });
  assert.deepEqual(external, []);
  assert.deepEqual(failures, []);
  console.log("BrincaMente: flag desligada/valor inválido, liberação e faixa, teclado, memória, registro e retomada verificados.");
} finally {
  await browser?.close();
  await server.close();
}
