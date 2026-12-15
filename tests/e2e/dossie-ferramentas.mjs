// E2E: itens 12 e 20 do dossiê 11/12/2026 (curvas + shell). Dados fictícios.
// Prova no navegador: extremos das curvas bloqueados com erro e sem
// percentil/IMC; 404 com voltar/início; busca global pública com escopo
// explicado, lista inicial contida e resultado ao digitar.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { startStaticServer, auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dir = process.env.FERRAMENTAS_ARTIFACT_DIR || "/tmp/dossie-ferramentas";
await mkdir(dir, { recursive: true });
const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "populated" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
await context.addInitScript((st) => { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); }, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

try {
  // ── Item 12: extremos bloqueados ────────────────────────────────────────
  await page.goto(`${server.origin}/#/curvas-crescimento`);
  await page.waitForLoadState("networkidle");
  // Curadoria de 15/12/2026: curvas são da equipe; no build com login, entra antes.
  if (await page.locator("#login-email").count()) {
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.locator('[data-testid="login-form"] button[type="submit"]').click();
    await page.getByTestId("input-age-years").waitFor();
  }
  await page.getByTestId("input-age-years").fill("25");
  await page.getByTestId("input-age-months").fill("99");
  await page.getByTestId("input-weight-growth").fill("999");
  await page.getByTestId("input-height").fill("999");
  await page.getByTestId("input-hc").fill("999");
  const growthErrors = page.getByTestId("growth-input-errors");
  await growthErrors.waitFor();
  assert.match(await growthErrors.innerText(), /Confira os valores/);
  const bodyText = await page.locator("body").innerText();
  assert.doesNotMatch(bodyText, /Resultados —/, "sem percentil com dado inválido");
  assert.doesNotMatch(bodyText, /IMC calculado/, "sem IMC com dado inválido");
  assert.equal(await page.getByTestId("input-weight-growth").getAttribute("aria-invalid"), "true");
  await page.screenshot({ path: `${dir}/curvas-extremos-390.png`, fullPage: true });

  // Negativo/zero também avisam; valor válido volta a calcular.
  await page.getByTestId("input-age-years").fill("8");
  await page.getByTestId("input-age-months").fill("6");
  await page.getByTestId("input-weight-growth").fill("-10");
  await page.getByTestId("input-height").fill("0");
  await page.getByTestId("input-hc").fill("");
  assert.match(await growthErrors.innerText(), /Peso/);
  await page.getByTestId("input-weight-growth").fill("25,5");
  await page.getByTestId("input-height").fill("128");
  await page.getByText(/Resultados —/).waitFor();
  assert.equal(await growthErrors.count(), 0);

  // ── Item 20: busca global em rota pública ───────────────────────────────
  await page.keyboard.press("Control+k");
  const scope = page.getByTestId("command-palette-scope");
  await scope.waitFor();
  assert.match(await scope.innerText(), /conteúdo público/i);
  const initialItems = await page.locator("[cmdk-item]").count();
  assert.ok(initialItems <= 5, `lista inicial contida (veio ${initialItems} itens)`);
  const paletteInput = page.locator("[cmdk-input]");
  await paletteInput.fill("curvas");
  await page.getByText("Curvas de crescimento").first().waitFor();
  await page.keyboard.press("Escape");

  // ── Item 20: 404 com voltar/início ──────────────────────────────────────
  await page.goto(`${server.origin}/#/rota-inexistente-dossie`);
  await page.getByTestId("not-found-back").waitFor({ timeout: 20000 });
  assert.match(await page.getByTestId("not-found-back").innerText(), /Voltar/);
  assert.match(await page.getByTestId("not-found-home").innerText(), /início/i);
  await page.screenshot({ path: `${dir}/404-390.png`, fullPage: true });
  await page.getByTestId("not-found-home").click();
  await page.waitForFunction(() => !location.hash.includes("rota-inexistente-dossie"));

  assert.deepEqual(errors, [], `erros de página: ${errors.join(" | ")}`);
  console.log("✓ dossiê ferramentas: curvas bloqueiam extremos, busca pública contida com escopo, 404 com voltar/início");
} finally {
  await browser.close();
  await server.close();
}
