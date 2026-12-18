// Voz da instrução, trilha de progresso e comemoração neutra nas abas de teste.
// Fixtures 100% sintéticas, sem rede externa e sem gravar nada em prontuário.
//   A · Números: barra de cartões vistos avança e o fim celebra sem som.
//   B · Por Faixa Etária: "Ouvir" lê só a instrução do adulto (say), nunca a resposta.
//   C · Testes Cognitivos, Modo Fácil: "Ouvir" lê a fala do passo atual.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";
import { COGNITIVE_DOMAINS, itemsFor } from "../../client/src/features/cognitive-age/bank.ts";

ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(resolve(process.cwd(), "dist/public"), { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const results = [];

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 1024, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(storage => {
    if (window.top !== window) return;
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  // Voz sintética: registra o que seria falado, sem áudio real.
  await context.addInitScript(() => {
    window.__kidSpoken = [];
    if (typeof window.SpeechSynthesisUtterance === "undefined") {
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    }
    const stub = { speaking: false, pending: false, paused: false, onvoiceschanged: null,
      speak(u) { window.__kidSpoken.push(String(u.text)); }, cancel() {}, pause() {}, resume() {},
      getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => stub });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [], writes = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", dialog => dialog.dismiss());
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method()) && path !== "/api/auth/login") writes.push(path);
  });
  await page.route("**/*", route => (route.request().url().startsWith(server.origin + "/") ? route.continue() : route.abort()));
  return { context, page, errors, writes };
}

async function open(page, hash, heading) {
  await page.goto(server.origin + "/" + hash);
  const title = page.getByRole("heading", { name: heading, exact: true });
  const login = page.locator("#login-email");
  await title.or(login).first().waitFor();
  if (await login.isVisible().catch(() => false)) {
    await login.fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator("button[type=submit]").click();
    await title.waitFor();
  }
}

const spoken = page => page.evaluate(() => window.__kidSpoken.slice());

async function scenario(name, body) {
  const started = Date.now();
  const handle = await newPage();
  try {
    await body(handle.page);
    assert.deepEqual(handle.errors, [], "sem erro de página");
    assert.deepEqual(handle.writes, [], "nenhuma gravação clínica");
    results.push({ name, ok: true, ms: Date.now() - started });
  } catch (error) {
    results.push({ name, ok: false, message: String(error.message).split("\n")[0], ms: Date.now() - started });
  } finally {
    await handle.context.close();
  }
}

await scenario("A · Números: barra de progresso avança e o fim celebra sem som", async page => {
  await open(page, "#/numeros", "Números");
  const bar = page.getByTestId("numeros-progresso");
  const button = name => page.getByRole("button", { name, exact: true });
  const max = Number(await bar.getAttribute("max"));
  assert.ok(max > 1, "baralho com mais de um cartão");
  assert.equal(await bar.evaluate(el => el.value), 0);
  await button("Próximo").click();
  assert.equal(await bar.evaluate(el => el.value), 1);
  assert.equal(await bar.getAttribute("aria-label"), `Cartões vistos: 1 de ${max}`);
  for (let i = 1; i < max - 1; i += 1) await button("Próximo").click();
  assert.equal(await page.getByTestId("kid-part-done").count(), 0, "sem comemoração antes do fim");
  await button("Concluir").click();
  const done = page.getByTestId("kid-part-done");
  await done.waitFor();
  await page.getByText("Fim dos cartões", { exact: true }).waitFor();
  assert.equal(await bar.evaluate(el => el.value), max);
  assert.doesNotMatch(await done.innerText(), /acert|errou|certo|correto|pontos/i, "comemoração neutra");
  assert.equal(await page.getByTestId("kid-listen").count(), 0, "Números segue sem voz");
  assert.deepEqual(await spoken(page), []);
  await button("Anterior").click();
  assert.equal(await done.count(), 0, "voltar tira a comemoração");
});

await scenario("B · Por Faixa Etária: Ouvir lê só a instrução do adulto", async page => {
  await open(page, "#/por-faixa-etaria", "Por Faixa Etária");
  await page.locator("#idade-faixa").fill("5");
  await page.getByRole("button", { name: "Começar", exact: true }).click();
  const listen = page.getByTestId("kid-listen");
  await listen.waitFor();
  assert.equal(await listen.count(), 1);
  assert.equal(await listen.getAttribute("aria-label"), "Ouvir: ler a instrução em voz alta");
  await listen.click();
  const said = await spoken(page);
  assert.equal(said.length, 1, "um toque, uma fala");
  const bank = COGNITIVE_DOMAINS.flatMap(domain => itemsFor(5, domain));
  const item = bank.find(candidate => candidate.say === said[0]);
  assert.ok(item, "a fala é exatamente a instrução de um item do banco");
  if (item.kind === "tap" || item.kind === "say") assert.notEqual(said[0], item.answer, "não lê a resposta");
  const section = page.locator('section[aria-labelledby="active-block-title"]');
  assert.ok((await section.innerText()).includes(said[0].split("\n")[0]), "fala é a instrução visível");
});

await scenario("C · Testes Cognitivos (Modo Fácil): Ouvir lê a fala do passo", async page => {
  await open(page, "#/testes-cognitivos", "Testes Cognitivos por Faixa Etária");
  await page.getByTestId("cognitive-easy-tab").click();
  await page.getByLabel("Idade da criança (anos)").fill("6");
  await page.getByRole("button", { name: "Começar o jogo", exact: true }).click();
  const step = page.getByTestId("cognitive-easy-step");
  await step.waitFor();
  const listen = step.getByTestId("kid-listen");
  await listen.waitFor();
  await listen.click();
  const said = await spoken(page);
  assert.equal(said.length, 1, "um toque, uma fala");
  assert.ok(said[0].trim().length > 0);
  assert.ok((await step.innerText()).includes(said[0].split("\n")[0]), "fala é o texto do adulto no passo");
});

await browser.close();
await server.close?.();
for (const r of results) console.log(`${r.ok ? "ok  " : "FAIL"} ${r.name} (${r.ms} ms)${r.ok ? "" : " · " + r.message}`);
if (results.some(r => !r.ok)) process.exit(1);
console.log(`kid-voz-e-progresso: ${results.length}/${results.length} cenários`);
