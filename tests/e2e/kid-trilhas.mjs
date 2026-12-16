// Trilha de progresso e fim celebrado em Alfabeto e Expressões idiomáticas.
// Fixtures 100% sintéticas, sem rede externa e sem gravação clínica.
//   A · Alfabeto: barra de letras em cursiva e comemoração neutra ao virar as 26.
//   B · Expressões: trilha de cenas e "Ouvir a história" lê só a história, nunca o significado.
//   C · Arena: trilha das brincadeiras da missão, com a atual marcada.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(resolve(process.cwd(), "dist/public"), { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const results = [];

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(storage => {
    if (window.top !== window) return;
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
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
  page.setDefaultTimeout(10000);
  const errors = [], writes = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method()) && path !== "/api/auth/login") writes.push(path);
  });
  await page.route("**/*", route => (route.request().url().startsWith(server.origin + "/") ? route.continue() : route.abort()));
  return { context, page, errors, writes };
}

async function open(page, route, heading) {
  await page.goto(`${server.origin}/?next=${encodeURIComponent(route)}#/login`);
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator("button[type=submit]").click();
  await page.waitForURL(url => url.hash === "#" + route);
  await page.getByRole("heading", { name: heading, exact: true }).waitFor();
}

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

await scenario("A · Alfabeto: barra de letras e comemoração ao virar as 26", async page => {
  await open(page, "/alfabeto", "Alfabeto");
  const grid = page.getByRole("group", { name: "Letras do alfabeto" });
  const bar = page.getByTestId("alfabeto-progresso");
  await grid.locator("button:not([disabled])").first().waitFor();
  assert.equal(await bar.getAttribute("max"), "26");
  assert.equal(await bar.evaluate(el => el.value), 0);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const [i, letter] of [...letters].entries()) {
    await grid.getByRole("button", { name: "Letra " + letter, exact: true }).click();
    if (i < 25) assert.equal(await page.getByTestId("kid-part-done").count(), 0, "sem comemoração antes da última letra");
  }
  assert.equal(await bar.evaluate(el => el.value), 26);
  assert.equal(await bar.getAttribute("aria-label"), "Letras em cursiva: 26 de 26");
  const done = page.getByTestId("kid-part-done");
  await done.waitFor();
  assert.match(await done.innerText(), /Todas as letras viraram cursiva!/);
  assert.doesNotMatch(await done.innerText(), /acert|errou|certo|correto|pontos/i, "comemoração neutra");
  await grid.getByRole("button", { name: "Letra A", exact: true }).click();
  assert.equal(await done.count(), 0, "desvirar uma letra tira a comemoração");
  assert.equal(await bar.evaluate(el => el.value), 25);
  await page.getByRole("button", { name: "Embaralhar letras" }).click();
  assert.equal(await bar.evaluate(el => el.value), 0, "embaralhar zera a trilha");
  assert.equal(await page.getByTestId("kid-listen").count(), 0, "Alfabeto não lê letras em voz alta");
});

await scenario("B · Expressões: trilha de cenas e Ouvir lê só a história", async page => {
  await open(page, "/expressoes-idiomaticas", "Expressões idiomáticas");
  await page.getByRole("combobox", { name: "Faixa etária" }).selectOption("8-9");
  await page.getByRole("button", { name: "Começar atividade" }).click();
  await page.getByRole("heading", { name: "Cena 1 de 3" }).waitFor();
  const filled = () => page.getByTestId("expressoes-trilha").locator("span.bg-amber-300").count();
  assert.equal(await page.getByTestId("expressoes-trilha").locator("span").count(), 3);
  assert.equal(await filled(), 1);
  const listen = page.getByRole("button", { name: /^Ouvir a história/ });
  await listen.click();
  const said = await page.evaluate(() => window.__kidSpoken.slice());
  assert.deepEqual(said, ["Faltavam dez minutos para entregar o cartaz. A turma estava correndo contra o relógio."]);
  assert.doesNotMatch(said[0], /Apressar-se/i, "não lê o significado de referência");
  await page.getByRole("button", { name: "Próxima cena" }).click();
  await page.getByRole("heading", { name: "Cena 2 de 3" }).waitFor();
  assert.equal(await filled(), 2);
  await page.getByRole("button", { name: "Cena anterior" }).click();
  assert.equal(await filled(), 1);
});

await scenario("C · Arena: trilha das brincadeiras da missão", async page => {
  await open(page, "/neuropad-arena", "Arena");
  await page.getByTestId("comecar-missao").click();
  const game = page.getByTestId("missao-jogo");
  await game.waitFor();
  const steps = game.getByTestId("missao-trilha").locator("span");
  // .arena-label é uppercase no CSS: textContent lê o texto real, sem o "DE".
  const label = (await game.locator(".arena-label").first().textContent()) ?? "";
  const total = Number(label.trim().match(/de (\d+)$/i)?.[1]);
  assert.ok(total >= 2, "missão com mais de uma brincadeira");
  assert.equal(await steps.count(), total);
  assert.deepEqual(await steps.evaluateAll(nodes => nodes.map(n => n.dataset.etapa)),
    ["atual", ...Array(total - 1).fill("falta")]);
  assert.equal(await page.getByTestId("kid-part-done").count(), 0, "sem comemoração no começo");
});

await browser.close();
await server.close?.();
for (const r of results) console.log(`${r.ok ? "ok  " : "FAIL"} ${r.name} (${r.ms} ms)${r.ok ? "" : " · " + r.message}`);
if (results.some(r => !r.ok)) process.exit(1);
console.log(`kid-trilhas: ${results.length}/${results.length} cenários`);
