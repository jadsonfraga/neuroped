import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";

let server, browser;
before(async () => {
  server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), { port: 0 });
  browser = await chromium.launch(auditBrowserLaunchOptions());
});
after(async () => {
  try { await browser?.close(); } finally { await server?.close(); }
});

async function open(t) {
  const context = await browser.newContext({ serviceWorkers: "block", reducedMotion: "reduce" });
  t.after(() => context.close());
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript(storage => Object.entries(storage).forEach(([key, value]) => localStorage.setItem(key, value)), ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  await page.goto(server.origin + "/#/curvas-crescimento");
  await page.getByRole("heading", { name: "Curvas de Crescimento" }).waitFor();
  return {
    page, years: page.getByTestId("input-age-years"), months: page.getByTestId("input-age-months"),
    weight: page.getByTestId("input-weight-growth"), height: page.getByTestId("input-height"), hc: page.getByTestId("input-hc"),
    result: page.getByRole("heading", { name: /^Resultados/ }), bmi: page.getByText("IMC calculado:", { exact: true }),
  };
}

test("idade fora da tabela não produz percentil nem IMC", async t => {
  const { page, years, months, weight, height, hc, result, bmi } = await open(t);
  await years.fill("25"); await months.fill("99"); await weight.fill("999"); await height.fill("999"); await hc.fill("999");
  assert.equal(await result.count(), 0);
  assert.equal(await bmi.count(), 0);
  assert.equal(await years.getAttribute("aria-invalid"), "true");
  await page.getByRole("alert").filter({ hasText: "216 meses" }).waitFor();
  await years.fill("4"); await months.fill("0"); await weight.fill("18"); await height.fill("103"); await hc.fill("51");
  await result.waitFor();
  await bmi.waitFor();
  for (const [y, m] of [["18", "1"], ["-1", "0"], ["4.5", "0"], ["4", "12"], ["4", "-1"], ["4", "0.5"]]) {
    await years.fill(y); await months.fill(m);
    assert.equal(await result.count(), 0, [y, m].join("/"));
    assert.equal(await bmi.count(), 0, [y, m].join("/"));
    assert.equal(await months.getAttribute("aria-invalid"), "true");
  }
  await years.fill("18"); await months.fill("0");
  await page.getByRole("heading", { name: /Resultados.*18a 0m/ }).waitFor();
});

test("medida inválida não produz linha nem cálculo derivado; zero de idade explícito é distinto", async t => {
  const { page, years, months, weight, height, hc, result, bmi } = await open(t);
  await weight.fill("3.3");
  assert.equal(await result.count(), 0, "idade ausente não é convertida em nascimento");
  await years.fill("0"); await months.fill("0");
  await page.getByRole("heading", { name: /Resultados.*0a 0m/ }).waitFor();
  await page.getByText("Peso para Idade", { exact: true }).waitFor();

  await years.fill("4"); await weight.fill("0"); await height.fill("-1"); await hc.fill("0");
  const warnings = page.getByRole("alert").filter({ hasText: "Informe um número maior que zero" });
  await warnings.nth(2).waitFor();
  assert.equal(await result.count(), 0);
  assert.equal(await bmi.count(), 0);
  for (const input of [weight, height, hc]) {
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    const id = await input.getAttribute("aria-describedby");
    assert.ok(id && (await page.locator(`[id="${id}"]`).textContent()).includes("maior que zero"));
  }
  await weight.fill("18"); await height.fill("103"); await hc.fill("");
  await result.waitFor(); await bmi.waitFor();
  assert.equal(await warnings.count(), 0);
});

test("PC não é avaliado após 60 meses; IMC por idade não é extrapolado antes de 24 meses", async t => {
  const { page, years, months, weight, height, hc, bmi } = await open(t);
  await years.fill("5"); await months.fill("0"); await hc.fill("52");
  await page.getByText("Perímetro Cefálico para Idade", { exact: true }).waitFor();
  await months.fill("1");
  assert.equal(await page.getByText("Perímetro Cefálico para Idade", { exact: true }).count(), 0);
  await page.getByText(/Perímetro cefálico: referência (OMS )?disponível até 5 anos/).waitFor();
  await years.fill("1"); await months.fill("11"); await weight.fill("12"); await height.fill("85");
  await bmi.waitFor();
  assert.equal(await page.getByText("IMC para Idade", { exact: true }).count(), 0);
  await page.getByText(/IMC para idade: referência disponível a partir de 2 anos/).waitFor();
  await years.fill("2"); await months.fill("0");
  await page.getByText("IMC para Idade", { exact: true }).waitFor();
});
