/** Prova isolada dos três HTML originais de circuito, com dados sintéticos. */
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const cases = [
  ["Circuito-Visual-2-a-6.html", 24, 83],
  ["Circuito-de-Habilidades-2-a-6.html", 24, 83],
  ["Circuito-de-Habilidades-6-a-13.html", 72, 167],
];

export async function verifyCircuitAge() {
  const browser = await chromium.launch(auditBrowserLaunchOptions());
  try {
    for (const [file, min, max] of cases) {
      const page = await browser.newPage();
      try {
        await page.goto(pathToFileURL(resolve("shared/superpowers/content", file)).href);
        const age = page.locator("#age");
        const actions = ["#open", "#add", "#copy"].map(id => page.locator(id));
        const enabled = async (expected, label) => {
          for (const button of actions) assert.equal(await button.isEnabled(), expected, file + " · " + label + " · " + await button.getAttribute("id"));
        };
        await enabled(true, "idade não informada continua opcional");
        // A pausa esconde os estímulos sem oferecer um controle que apague a escolha.
        await page.locator("#practice").click();
        const tile = page.locator("#choices button").first();
        await tile.click();
        assert.equal(await tile.getAttribute("aria-pressed"), "true");
        await page.locator("#pause").click();
        assert.equal(await tile.isVisible(), false);
        assert.equal(await page.locator("#clearSelection").isVisible(), false, file + " · Limpar escolha não deve ficar disponível durante a pausa");
        await page.locator("#pause").click();
        assert.equal(await tile.getAttribute("aria-pressed"), "true");
        assert.equal(await page.locator("#clearSelection").isVisible(), true);
        await page.locator("#returnAdult").click();
        await age.fill(String(min - 1));
        await enabled(false, "fora do limite inferior deve pausar aplicação, registro e cópia");
        assert.equal(await age.getAttribute("aria-invalid"), "true");
        assert.equal(await age.getAttribute("aria-describedby"), "ageHint");
        await age.fill(String(max + 1));
        await enabled(false, "fora do limite superior");
        await age.fill(String(min + 0.5));
        await enabled(false, "não aceita mês fracionário");
        for (const endpoint of [min, max]) {
          await age.fill(String(endpoint));
          await enabled(true, "idade-limite válida");
          assert.match(await page.locator("#report").inputValue(), new RegExp(endpoint + " meses"));
        }
        await page.locator("#support").selectOption({ label: "Sem oportunidade" });
        await page.locator("#result").selectOption({ label: "Sem oportunidade" });
        await page.locator("#add").click();
        assert.match(await page.locator("#report").inputValue(), /Tentativa 1/);
        await age.fill(String(max + 1));
        await enabled(false, "idade inválida não apaga tentativa anterior");
        await age.fill("");
        await enabled(true, "apagar idade restaura as ações sem apagar a tentativa");
        assert.match(await page.locator("#report").inputValue(), /Tentativa 1/);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  console.log("Superpowers: limites, idade opcional, ações e tentativa preservada nos três circuitos.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await verifyCircuitAge();
}
