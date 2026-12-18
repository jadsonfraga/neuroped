import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
try {
  const browser = await chromium.launch(auditBrowserLaunchOptions());
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    // This public observational tool has no need for any external network.
    await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
    await context.addInitScript(storage => {
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
    }, ACCEPTED_FIRST_VISIT_STORAGE);
    const page = await context.newPage();
    await page.goto(`${server.origin}/#/marcos-desenvolvimento`);
    await page.getByRole("heading", { name: "Marcos do Desenvolvimento", exact: true }).waitFor();
    const panel = page.getByRole("tabpanel");
    const observed = panel.getByRole("combobox");
    // Curadoria de 15/12/2026: aviso aos pais sem rótulo diagnóstico, como status (não alerta).
    const warnings = panel.locator('[data-testid="marcos-aviso-consulta"], [data-testid="marcos-aviso-dominio"]');
    assert.equal(await panel.getByRole("checkbox", { checked: true }).count(), 0, "a abertura não pode marcar marcos como atingidos");
    assert.equal(await observed.count(), 12);
    assert.equal(await panel.getByText("12 não avaliados", { exact: true }).count(), 1);
    assert.equal(await warnings.count(), 0);
    const first = observed.nth(0);
    assert.equal(await first.inputValue(), "unassessed");
    await first.selectOption("present");
    await panel.getByText("1 atingido", { exact: true }).waitFor();
    await panel.getByText("11 não avaliados", { exact: true }).waitFor();
    for (const index of [1, 2]) await observed.nth(index).selectOption("absent");
    await panel.getByText("2 não atingidos", { exact: true }).waitFor();
    await warnings.getByText(/2 ou mais marcos não atingidos numa mesma área\. Leve estas respostas à consulta/).waitFor();
    for (const index of [3, 4]) await observed.nth(index).selectOption("absent");
    await warnings.getByText(/4 marcos marcados como não atingidos/).waitFor();
    assert.equal(await panel.getByText(/encaminhar para avalia|Considerar avalia/i).count(), 0, "sem rótulo diagnóstico para os pais");
    await first.selectOption("unassessed");
    await panel.getByText("0 atingidos", { exact: true }).waitFor();
    await page.getByRole("tab", { name: "2 meses", exact: true }).click();
    await panel.getByText("12 não avaliados", { exact: true }).waitFor();
    assert.equal(await warnings.count(), 0);
    await page.getByRole("tab", { name: "12 meses", exact: true }).click();
    await warnings.getByText(/4 marcos marcados como não atingidos/).waitFor();
    await page.reload();
    await panel.getByText("12 não avaliados", { exact: true }).waitFor();
    assert.equal(await warnings.count(), 0, "o módulo não persiste observações após reload");
    await context.close();
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
