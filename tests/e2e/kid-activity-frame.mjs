import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Modo criança: em toda aba de teste a tela fica acesa e o toque tem retorno
// visual; fora delas, nada muda. Só dados sintéticos, nenhuma gravação.
const KID_ROUTES = [
  "/super-neuropad-game", "/super-neuropad-nao-verbal", "/neuropad-arena", "/dyslexia-risk", "/amanda",
  "/direct5", "/avaliacao-pre-consulta-faixa-etaria", "/observa-tea-2a6", "/testes-diretos",
  "/testes-reconhecimento", "/testes-cognitivos", "/por-faixa-etaria", "/avaliar-direto", "/eon-digital",
  "/so-tablet", "/observacao-motora", "/social-mind", "/pragmatica", "/habilidades-sociais",
  "/expressoes-idiomaticas", "/exame-neurologico-mental", "/exame-via-assistente", "/alfabeto", "/numeros",
  "/atividades-guiadas", "/atividades-guiadas/foco-4-10", "/superpowers-circuito-visual-2-6",
  "/superpowers-trilha-6-12-ed1",
];
const ADULT_ROUTES = ["/pacientes", "/agenda", "/superpowers", "/caa"];

const dist = ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "professional", primaryRole: "professional" }) });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: "block" });
  // Só o documento principal: os iframes em sandbox das atividades guiadas não têm localStorage.
  await context.addInitScript(storage => {
    if (window.top !== window) return;
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  // Wake Lock sintético: conta pedidos e liberações da tela acesa.
  await context.addInitScript(() => {
    window.__wake = { requested: 0, released: 0 };
    const wakeLock = { request: () => {
      window.__wake.requested += 1;
      let onRelease = null;
      return Promise.resolve({ release: () => { window.__wake.released += 1; onRelease?.(); return Promise.resolve(); },
        addEventListener: (type, fn) => { if (type === "release") onRelease = fn; } });
    } };
    Object.defineProperty(navigator, "wakeLock", { configurable: true, get: () => wakeLock });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => dialog.dismiss());
  await page.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await page.goto(server.origin + "/?next=%2Fpacientes#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/pacientes");

  const frame = page.locator('[data-kid-frame="on"]');
  const go = async route => { await page.evaluate(target => { window.location.hash = target; }, route); await page.waitForFunction(target => window.location.hash === "#" + target, route); };

  for (const route of ADULT_ROUTES) {
    await go(route);
    await page.waitForTimeout(150);
    assert.equal(await frame.count(), 0, `modo criança desligado em ${route}`);
  }
  assert.equal(await page.evaluate(() => window.__wake.requested), 0, "nenhuma tela acesa fora das abas de teste");

  for (const route of KID_ROUTES) {
    await go(route);
    await frame.waitFor({ state: "attached", timeout: 10_000 });
    await page.locator('[data-kid-frame="on"][data-kid-wake="on"]').waitFor({ state: "attached", timeout: 10_000 });
  }
  const wake = await page.evaluate(() => window.__wake);
  assert.ok(wake.requested >= 1, "tela acesa pedida nas abas de teste");

  // Retorno visual ao toque: o botão encolhe enquanto pressionado e volta ao soltar.
  await go("/alfabeto");
  const letter = page.getByRole("button", { name: /^Letra [A-Z]$/ }).first();
  await letter.waitFor();
  await page.waitForFunction(() => !document.querySelector('button[aria-label^="Letra "]')?.disabled, null, { timeout: 15_000 }).catch(() => undefined);
  const shuffle = page.getByRole("button", { name: "Embaralhar letras" });
  const box = await shuffle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  assert.equal(await shuffle.evaluate(node => getComputedStyle(node).scale), "0.96", "botão pressionado encolhe");
  await page.mouse.up();
  assert.notEqual(await shuffle.evaluate(node => getComputedStyle(node).scale), "0.96", "botão solto volta ao tamanho");

  // Sair das abas de teste libera a tela.
  await go("/pacientes");
  await page.waitForFunction(() => window.__wake.released >= 1);
  assert.equal(await frame.count(), 0);
  assert.deepEqual(errors, [], "sem erro de página");
  console.log(`modo criança: ${KID_ROUTES.length} abas com tela acesa e retorno ao toque; ${ADULT_ROUTES.length} abas sem mudança`);
} finally {
  await browser?.close();
  await server.close();
}
