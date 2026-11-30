import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce",
  serviceWorkers: "block", permissions: ["clipboard-read", "clipboard-write"] });
await context.addInitScript(storage => {
  for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
}, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
page.on("dialog", dialog => dialog.accept());
await page.route("**/*", route => route.request().url().startsWith(server.origin + "/") ? route.continue() : route.abort());
const url = server.origin + "/#/testes-cognitivos";
const writes = [];
page.on("request", request => {
  if (/\/(assessments|results|documents|events|notes)(?:[/?]|$)/.test(request.url())
    && ["POST", "PATCH", "PUT"].includes(request.method())) writes.push(request.url());
});
const button = name => page.getByRole("button", { name, exact: true });

try {
  await page.goto(url);
  await page.waitForURL(current => current.hash.includes("login") || current.hash.includes("testes-cognitivos"));
  await page.getByRole("heading", { name: "Testes Cognitivos por Faixa Etária", exact: true }).or(page.locator("#login-email")).waitFor();
  if (await page.locator("#login-email").isVisible()) {
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator("button[type=submit]").click();
  }
  const age = page.getByLabel("Idade da criança (anos)");
  await age.fill("1");
  const begin = button("Iniciar observação sem tela");
  await begin.waitFor({ timeout: 2500 });
  assert.equal(await begin.isDisabled(), true, "não adivinhar meses a partir de anos completos");
  await page.getByLabel("Meses adicionais").fill("0");
  assert.equal(await button("Iniciar aventura").count(), 0);
  assert.equal(await page.getByRole("tablist", { name: "Modo de aplicação" }).count(), 0);
  await begin.click();
  const physical = page.getByRole("region", { name: "Exploração sensório-motora mediada" });
  await physical.getByText("Idade registrada: 12 meses", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("cognitive-easy-child").count(), 0);
  await physical.getByRole("heading", { name: "Buscar o objeto", exact: true }).waitFor();
  await physical.getByLabel("O que você observou diretamente").fill("Levantou o pano (teste).");
  await physical.getByLabel("O que o acompanhante relatou").fill("A mãe disse que faz em casa (teste).");
  await physical.getByLabel("Apoio oferecido nesta atividade").fill("Adulto mostrou o material (teste).");
  await physical.getByLabel("Condições ou limites da observação").fill("Brinquedo conhecido (teste).");
  await button("Registrar observação").click();
  await button("Pular atividade").click();
  await button("Interromper aplicação").click();
  const review = physical.getByRole("region", { name: "Revisão descritiva" });
  await review.getByText("Levantou o pano (teste).", { exact: true }).waitFor();
  await review.getByText("A mãe disse que faz em casa (teste).", { exact: true }).waitFor();
  await review.getByText("Adulto mostrou o material (teste).", { exact: true }).waitFor();
  await review.getByText("Brinquedo conhecido (teste).", { exact: true }).waitFor();
  await review.getByText("Pulado pelo adulto", { exact: true }).waitFor();
  await review.getByText("Interrompida pelo adulto", { exact: true }).waitFor();
  assert.equal(await button("Registrar observação").count(), 0);
  await button("Copiar rascunho para revisão").click();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(clipboard, /Atividade exploratória de observação funcional não validada/);
  assert.match(clipboard, /Observação direta: Levantou o pano \(teste\)/);
  assert.match(clipboard, /Relato do acompanhante: A mãe disse que faz em casa \(teste\)/);
  assert.equal(writes.length, 0);

  await page.reload();
  await age.fill("1");
  await page.getByLabel("Meses adicionais").fill("12");
  assert.equal(await begin.isDisabled(), true);
  await page.getByRole("alert").getByText("Use de 0 a 11 meses adicionais.", { exact: true }).waitFor();
  await page.getByLabel("Meses adicionais").fill("11");
  await begin.press("Enter");
  await physical.getByText("Idade registrada: 23 meses", { exact: true }).waitFor();
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const fit = await physical.evaluate(el => el.scrollWidth <= el.clientWidth + 1);
    assert.ok(fit, "painel sem rolagem horizontal em " + width + "px");
  }
  await context.setOffline(true);
  assert.equal(await physical.getByText("Levantou o pano (teste).", { exact: true }).count(), 0);
  await button("Sem resposta observável").click();
  await button("Sem oportunidade de observar").click();
  await button("Pular atividade").click();
  await review.getByText("Sem resposta observável", { exact: true }).waitFor();
  await review.getByText("Sem oportunidade de observar", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }).includes("Levantou o pano")), false);
  assert.equal(writes.length, 0);
  await context.setOffline(false);

  await page.reload();
  await age.fill("2");
  await page.getByRole("tab", { name: /Direto ao teste/ }).click();
  await button("Iniciar aventura").click();
  await page.getByText("Floresta dos Olhos", { exact: true }).first().waitFor();
  assert.equal(await physical.count(), 0, "24 meses mantém o fluxo original");
  await age.fill("19");
  await button("Iniciar aventura").click();
  await page.getByText("Floresta dos Olhos", { exact: true }).first().waitFor();
  await page.getByText(/19 anos ·/).first().waitFor();
  assert.equal(await physical.count(), 0, "19 anos completos mantém o fluxo original por anos inteiros");
  assert.equal(await page.getByLabel("Meses adicionais").count(), 0, "a rota antiga registra anos completos sem fingir guardar meses");
  assert.equal(writes.length, 0);
  console.log("[cognitive-sensorial] ✓ 12/23 meses sem estímulo digital; 24 meses e perfil de 19 anos preservados; fontes, apoio, recusa, interrupção, offline, três larguras e descarte");
} finally {
  await context.close();
  await browser.close();
  await server.close();
}
