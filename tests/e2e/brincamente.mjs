import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const dir = process.env.BRINCAMENTE_ARTIFACT_DIR || "/tmp/brincamente-artifacts";
await mkdir(dir, { recursive: true });
const server = await startStaticServer(process.env.BRINCAMENTE_BUILD_DIR || "/tmp/brincamente-preview", { port: 0 });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const page = await browser.newPage({ viewport: { width: 320, height: 840 } });
  async function checkA11y(stage) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: axePath });
    const findings = await page.evaluate(async () => (await window.axe.run(".bm-panel", {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    })).violations.map(v => [v.id, v.nodes.map(n => n.target)]));
    assert.deepEqual(findings, [], stage);
  }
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
  assert.equal(await page.getByRole("button").count(), 1);
  assert.equal(await page.getByRole("button", {name: "Olhou, guardou!", exact: true}).count(), 1);
  assert.equal(await page.locator(".bm-hero svg[aria-hidden=true]").count(), 1, "ilustração decorativa na abertura");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await checkA11y("Abertura");
  await page.screenshot({ path: dir + "/00-inicio-320.png", fullPage: true });
  await page.keyboard.press("Tab");
  assert.equal(await page.locator(":focus span:first-child").textContent(), "Olhou, guardou!");
  await page.keyboard.press("Enter");
  const guide = page.getByRole("heading", { name: "Guia do adulto" });
  await guide.waitFor();
  assert.equal(await page.locator(":focus").textContent(), "Olhou, guardou!");
  assert.ok(await page.getByText("Não substitui terapia nem avaliação.", { exact: false }).isVisible());
  await checkA11y("Guia");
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
  await checkA11y("Brincadeira");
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
  await checkA11y("Registro");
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
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole("button", { name: "Voltar às brincadeiras" }).click();
  await page.getByRole("button", { name: "Olhou, guardou!" }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 768);
  await page.screenshot({ path: dir + "/04-guia-768.png", fullPage: true });
  assert.deepEqual(external, []);
  assert.deepEqual(failures, []);
  console.log("BrincaMente: flag desligada/valor inválido, liberação e faixa, teclado, memória, registro e retomada verificados.");
} finally {
  await browser?.close();
  await server.close();
}
