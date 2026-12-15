/** Prova o comportamento dos dois HTMLs autorais, sem prontuário ou rede. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const tool of [
    { asset: "2-a-6", min: 24, max: 83, lastBand: "4" },
    { asset: "6-a-17", min: 72, max: 215, lastBand: "3" },
  ]) {
    const context = await browser.newContext({ viewport: { width: 320, height: 760 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await context.route("**/*", (route) => route.abort());
    const html = await readFile(new URL(`../../shared/superpowers/content/Oficina-de-Descobertas-${tool.asset}.html`, import.meta.url), "utf8");
    await page.setContent(html);
    const age = page.locator("#age");
    const mission = page.locator("#open");
    const register = page.locator("#add");
    const dialog = page.locator("#child");
    const report = page.locator("#report");
    if (tool.asset === "2-a-6") {
      const prepare = page.locator("#oficina-prepare");
      assert.equal(await prepare.isVisible(), true, "a primeira missão explica como preparar sem abrir o guia longo");
      assert.match(await prepare.textContent(), /Obrigatório/i);
      assert.match(await prepare.textContent(), /Opcional/i);
      assert.match(await prepare.textContent(), /O que observar/i);
      assert.match(await prepare.textContent(), /pausa/i);
    }
    // Pelo contrato atual, a aplicadora pode escolher a faixa sem informar idade.
    assert.equal(await mission.isEnabled(), true);
    await age.fill(String(tool.max));
    assert.equal(await page.locator("#band").inputValue(), tool.lastBand);
    assert.equal(await mission.isEnabled(), true);

    // Use uma tentativa sem oportunidade para isolar a validação da idade.
    await page.locator("#support").selectOption({ label: "Sem oportunidade" });
    await page.locator("#result").selectOption({ label: "Sem oportunidade" });
    await page.locator("#note").fill("Registro fictício");
    for (const invalid of [tool.min - 1, tool.max + 1, tool.min + 0.5]) {
      await age.fill(String(invalid));
      assert.equal(await mission.isDisabled(), true, "idade inválida não pode abrir a missão da faixa anterior");
      assert.equal(await age.getAttribute("aria-invalid"), "true", `${tool.asset}: idade ${invalid}`);
      assert.equal(await register.isDisabled(), true, "idade inválida não pode registrar tentativa");
      assert.doesNotMatch(await report.inputValue(), /Tentativa 1 ·/);
      assert.equal(await page.locator("#note").inputValue(), "Registro fictício");
      await page.locator("#practice").click();
      assert.equal(await dialog.getAttribute("open"), "");
      await page.locator("#returnAdult").click();
      await dialog.waitFor({ state: "hidden" });
    }

    // Corrigir a idade reabilita a sessão; registrar inclui somente uma tentativa.
    await age.fill(String(tool.max));
    assert.equal(await age.getAttribute("aria-invalid"), "false");
    await register.click();
    assert.match(await report.inputValue(), /Tentativa 1 ·/);
    assert.doesNotMatch(await report.inputValue(), /Tentativa 2 ·/);
    await mission.click();
    await dialog.waitFor({ state: "visible" });
    assert.match(await dialog.locator("#childTitle").textContent(), /\S/);
    if (tool.asset === "2-a-6") {
      assert.equal(await page.evaluate(() => document.activeElement?.id), "cue", "a primeira leitura da criança não cai na saída adulta");
      await page.locator("#returnAdult").click();
      await dialog.waitFor({ state: "hidden" });
      await page.locator("#map button").nth(1).click();
      await mission.click();
      const choice = dialog.locator("#choices button").first();
      await choice.click();
      assert.equal(await choice.getAttribute("aria-pressed"), "true");
      await page.locator("#pause").click();
      assert.equal(await page.locator("#show").isVisible(), false);
      await page.locator("#pause").click();
      assert.equal(await choice.getAttribute("aria-pressed"), "true", "pausar e retomar preserva a escolha sem registrá-la");
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, "sem rolagem horizontal em 320 px");
    await context.close();
  }
  console.log("[superpowers-oficinas] limites, frações, faixa, treino, recuperação do rascunho e tentativa válidos nas duas oficinas");
} finally {
  await browser.close();
}
