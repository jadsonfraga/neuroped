import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
    try {
      await context.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      const page = await context.newPage();
      const sent = [];
      page.on("request", req => sent.push(req.url() + (req.postData() ?? "")));
      await page.goto(server.origin + "/#/filtro?idade=96m&resp=pais");
      const panel = page.getByRole("region", { name: "Como preencher o filtro" });
      assert.equal(await panel.getByRole("button", { name: "Marcar manualmente" }).getAttribute("aria-pressed"), "true");
      await page.getByTestId("input-search").waitFor();
      await page.getByTestId("filter-complaint-search").fill("TDAH");
      const manualDiagnosis = page.getByTestId("filter-complaint-options").getByRole("button", { name: /^TDAH/ });
      await manualDiagnosis.click();
      assert.equal(await manualDiagnosis.getAttribute("aria-pressed"), "true");
      await panel.getByRole("button", { name: "Usar laudo" }).click();
      await panel.getByLabel("Trecho clínico do laudo").fill("MarcadorPrivadoTeste relata sonolência diurna. Nega crises, mas desperta várias vezes à noite.");
      await panel.getByRole("button", { name: "Sugerir sinais para revisar" }).click();
      assert.equal(await panel.getByRole("checkbox").count(), 2);
      assert.equal(await panel.getByRole("button", { name: "Aplicar sinais marcados" }).isEnabled(), false);
      await panel.getByRole("checkbox", { name: /despertares/i }).check();
      await panel.getByRole("button", { name: "Aplicar sinais marcados" }).click();
      await page.getByTestId("filter-specific-gap").waitFor();
      const specific = page.getByTestId("filter-specific-choice");
      const count = await specific.locator("ol > li").count();
      assert.ok(count <= 3);
      if (!count) await specific.getByText(/Nenhum instrumento aplicável/).waitFor();
      assert.equal(await manualDiagnosis.getAttribute("aria-pressed"), "false");
      assert.equal(await panel.getByText(/MarcadorPrivadoTeste/).count(), 0);
      await panel.getByRole("button", { name: "Usar laudo" }).click();
      await panel.getByRole("radio", { name: "Queixa da família" }).check();
      await panel.getByLabel("Medicação em uso (opcional)").fill("MarcadorMedicacaoTeste");
      assert.equal(await panel.getByRole("button", { name: "Sugerir sinais para revisar" }).isEnabled(), false);
      await panel.getByRole("button", { name: "Marcar manualmente" }).click();
      const browserData = await page.evaluate(() => location.href + JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
      assert.doesNotMatch(browserData, /MarcadorPrivadoTeste|MarcadorMedicacaoTeste|sono-despertares/);
      assert.doesNotMatch(sent.join("\n"), /MarcadorPrivadoTeste|MarcadorMedicacaoTeste/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      console.log("Filtro por laudo, revisão antes de aplicar e dados locais: " + width + "px");
    } finally { await context.close(); }
  }
} finally { await browser.close(); await server.close(); }
