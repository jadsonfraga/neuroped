/**
 * E2E — Circuito Amanda 60, PR2: a assistente apresenta a "História em três
 * cenas" (EON, 48 meses) DENTRO do fluxo do circuito.
 * Prova comportamental: chega à estação pelo painel adulto → "Apresentar esta
 * atividade" abre só a missão de origem na tela infantil → interage com a
 * sequência → fecha e reabre com ordem/toques preservados → volta ao mesmo
 * ponto do painel → registra e revisa. Sem navegar para /eon-digital, sem
 * segunda bateria, sem redigitar. Inclui os estados de visita da PR1 no mapa.
 * Dados 100% sintéticos; viewports tablet (768) e 320px.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

execFileSync("npm", ["run", "build:client"], {
  cwd: process.cwd(), env: { ...process.env, VITE_CIRCUITO_AMANDA_60: "1" }, stdio: "ignore",
});
const server = await startStaticServer(`${process.cwd()}/dist/public`, {
  port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true }),
});
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  for (const width of [768, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: "block" });
    await context.addInitScript(storage => {
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
    }, ACCEPTED_FIRST_VISIT_STORAGE);
    const page = await context.newPage();
    await page.goto(server.origin + "/?next=%2Famanda#/login");
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator('button[type="submit"]').click();
    await page.waitForURL(url => url.hash === "#/amanda");
    await page.getByRole("heading", { name: "Circuito Amanda 60" }).waitFor();
    await page.getByLabel("Idade em meses completos").fill("48");
    await page.getByRole("button", { name: "Iniciar circuito" }).click();

    // Painel adulto: estação de abertura → próxima é a História (EON).
    await page.getByRole("article", { name: "Painel da assistente" }).waitFor();
    await page.getByRole("button", { name: "Próxima estação" }).click();
    await page.getByRole("heading", { name: "História em três cenas" }).waitFor();

    // Apresentar abre SÓ a missão de origem, sem sair do fluxo do circuito.
    await page.getByRole("button", { name: "Apresentar esta atividade" }).click();
    const presentation = page.getByTestId("circuito60-presentation");
    await presentation.waitFor();
    assert.equal(page.url().includes("eon-digital"), false, "apresentação não pode navegar para /eon-digital");
    assert.match(await presentation.locator(".eon-scene").innerText(), /História do jardim/);
    assert.equal(await page.getByRole("article", { name: "Painel da assistente" }).count(), 0,
      "painel adulto não pode estar montado durante a apresentação");
    assert.equal(await page.getByText("Registrar desfecho").count(), 0,
      "registro clínico não pode aparecer na tela da criança");
    const axe = await new AxeBuilder({ page }).include('[data-testid="circuito60-presentation"]').analyze();
    assert.deepEqual(axe.violations.filter(v => ["critical", "serious"].includes(v.impact)), [],
      "apresentação contém violação grave de acessibilidade");

    // Confirma os três estímulos da fonte, não apenas os dois usados no teste.
    for (const name of ["Semente brotando", "Regar a planta", "Planta crescida"]) {
      const tile = presentation.getByRole("button", { name, exact: true });
      assert.equal(await tile.isVisible(), true);
      assert.ok((await tile.locator('[aria-hidden="true"]').innerText()).trim(), "figura sem conteúdo visual");
    }
    // Interage com a sequência: duas cenas, na ordem tocada.
    await presentation.getByRole("button", { name: "Semente brotando" }).click();
    await presentation.getByRole("button", { name: "Regar a planta" }).click();
    const assembled1 = await presentation.locator(".eon-assembly span[aria-label]")
      .evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
    assert.deepEqual(assembled1, ["Semente brotando", "Regar a planta"]);

    // Escape não fecha; retorno é deliberado, pelo adulto.
    await page.keyboard.press("Escape");
    assert.equal(await page.getByTestId("circuito60-presentation").count(), 1, "Escape fechou a apresentação");
    await presentation.getByRole("button", { name: "Chamar a assistente" }).click();
    const returnButtonFirst = presentation.getByRole("button", { name: /^Voltar ao painel/ });
    await returnButtonFirst.click();
    assert.equal(await presentation.isVisible(), true, "dois toques comuns não devem revelar o painel");
    await returnButtonFirst.press("Enter");
    await page.getByRole("heading", { name: "História em três cenas" }).waitFor();

    // Reabrir preserva ordem e toques — sem reiniciar a estação.
    await page.getByRole("button", { name: "Apresentar esta atividade" }).click();
    await presentation.waitFor();
    const assembled2 = await presentation.locator(".eon-assembly span[aria-label]")
      .evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
    assert.deepEqual(assembled2, assembled1, "reabrir a apresentação reiniciou a sequência");
    await presentation.getByRole("button", { name: "Chamar a assistente" }).click();
    const returnButtonSecond = presentation.getByRole("button", { name: /^Voltar ao painel/ });
    await returnButtonSecond.click();
    assert.equal(await presentation.isVisible(), true, "dois toques comuns não devem revelar o painel");
    await returnButtonSecond.press("Enter");
    await page.getByRole("heading", { name: "História em três cenas" }).waitFor();

    // Registra o desfecho no mesmo ponto do painel e visita a estação seguinte
    // sem registrar (para o mapa distinguir visitada de não visitada).
    await page.getByRole("button", { name: "Demonstrou com modelo ou gesto" }).click();
    await page.getByRole("button", { name: "Próxima estação" }).click();
    await page.getByRole("heading", { name: "Reto ou ondulado" }).waitFor();
    await page.getByRole("button", { name: "Encerrar e revisar" }).click();
    await page.getByTestId("circuito60-review").waitFor();
    // PR3: o resumo legível vem ANTES do mapa/detalhes na revisão.
    const summaryFirst = await page.evaluate(() => {
      const headings = [...document.querySelectorAll("h3")].map(h => h.textContent || "");
      const summaryIdx = headings.findIndex(t => t.includes("Resumo legível da sessão"));
      const mapIdx = headings.findIndex(t => t.includes("Mapa descritivo por domínio"));
      return summaryIdx >= 0 && mapIdx >= 0 && summaryIdx < mapIdx;
    });
    assert.equal(summaryFirst, true, "resumo legível deve aparecer antes do mapa na revisão");
    const reviewText = await page.getByTestId("circuito60-review").innerText();
    assert.match(reviewText, /História em três cenas: demonstrou com modelo ou gesto/,
      "mapa deve mostrar a História com o desfecho registrado");
    assert.match(reviewText, /Visitada sem registro:\s*\n?\s*- Reto ou ondulado/,
      "estação aberta sem registro deve ser 'Visitada sem registro'");
    assert.match(reviewText, /Não visitada\/não alcançada:\s*\n?\s*- Mude a regra/,
      "estação nunca aberta deve ser 'Não visitada/não alcançada'");

    const review = page.getByTestId("circuito60-review");
    const historyCard = review.locator("li").filter({ has: page.getByText("História em três cenas", { exact: true }) }).first();
    await historyCard.getByLabel("Nota da estação (sem identificador)").fill("Nota sintética preservada.");
    await historyCard.getByLabel("Desfecho").selectOption("");
    assert.equal(await historyCard.getByLabel("Desfecho").inputValue(), "", "a revisão deve permitir retirar a marcação");
    assert.match(await review.innerText(), /Apresentada sem registro:\s*\n?\s*- História em três cenas/);
    assert.doesNotMatch(await review.innerText(), /História em três cenas: demonstrou com modelo ou gesto/);
    await historyCard.getByRole("button", { name: "Restaurar marcação retirada" }).click();
    assert.equal(await historyCard.getByLabel("Desfecho").inputValue(), "demonstrou-com-modelo-ou-gesto");
    assert.equal(await historyCard.getByLabel("Nota da estação (sem identificador)").inputValue(), "Nota sintética preservada.");
    assert.match(await historyCard.innerText(), /toques registrados: 1/);

    const overflowing = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflowing, false, `${width}px com rolagem horizontal`);
    await context.close();
  }
  console.log("Circuito Amanda 60 PR2: apresentação da História em três cenas, preservação e estados de visita OK");
} finally {
  if (browser) await browser.close();
  await server.close();
  execFileSync("npm", ["run", "build:client"], {
    cwd: process.cwd(), env: { ...process.env, VITE_CIRCUITO_AMANDA_60: "0" }, stdio: "ignore",
  });
}
