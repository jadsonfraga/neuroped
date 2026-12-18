/**
 * E2E — Circuito Amanda 60, PR2: a assistente apresenta a "História em três
 * cenas" (EON, 48 meses) DENTRO do fluxo do circuito.
 * Prova comportamental: chega à estação pelo painel adulto → "Apresentar esta
 * atividade" abre só a missão de origem na tela infantil → interage com a
 * sequência → fecha e reabre com ordem/toques preservados → volta ao mesmo
 * ponto do painel → registra e revisa. Sem navegar para /eon-digital, sem
 * segunda bateria, sem redigitar. Inclui os estados de visita da PR1 no mapa.
 * Dados 100% sintéticos; viewports tablet (768) e 320px.
 * Estendido em 2026-12-15: a mesma jornada apresenta a CENA REAL da
 * Pragmática como estação do circuito em duas faixas distintas (48 e
 * 100 meses), com retorno ao mesmo ponto, registro de compreensão +
 * resposta literal e presença na revisão/mapa com a origem nomeada.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Saída da tela infantil é gesto deliberado do adulto: segurar o botão por
// ~1s (AdultHoldButton/useAdultHold). Toque comum NÃO age — regressão do
// alerta crítico de 2026-12-14 (dois toques comuns abriam o painel).
async function holdAdultButton(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box, "botão de adulto sem caixa visível para segurar");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
}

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
    // Piloto REATIVADO em 2026-12-14 por ordem direta expressa do Dr.
    // Jadson (CIRCUITO60_PILOT_SUSPENDED=false): com a flag do build
    // ligada, o Circuito TEM que montar — se não montar, a reativação
    // regrediu e este E2E falha. A jornada abaixo é a prova.
    const pilotActive = await page.getByRole("heading", { name: "Circuito Amanda 60" })
      .waitFor({ timeout: 8000 }).then(() => true, () => false);
    assert.equal(pilotActive, true,
      "piloto reativado: o Circuito precisa montar com a flag do build ligada");
    await page.getByLabel("Idade em meses completos").fill("48");
    await page.getByRole("button", { name: "Iniciar circuito" }).click();

    // Painel adulto: abertura → cobertura social autoral (2026-12-15 20:00:
    // a lacuna dos 4 anos virou a estação "Faz de conta a dois", essencial
    // logo após a abertura) → próxima é a História (EON).
    await page.getByRole("article", { name: "Painel da assistente" }).waitFor();
    await page.getByRole("button", { name: "Próxima estação" }).click();
    await page.getByRole("heading", { name: "Faz de conta a dois: cuidar e conversar" }).waitFor();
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

    // Interage com a sequência: duas cenas, na ordem tocada.
    await presentation.getByRole("button", { name: "Semente brotando" }).click();
    await presentation.getByRole("button", { name: "Regar a planta" }).click();
    assert.equal(await presentation.getByRole("button", { name: /aplicadora|minha vez|revelar pista/i }).count(), 0,
      "controles da aplicadora não podem ficar na tela infantil");
    const assembled1 = await presentation.locator(".eon-assembly span[aria-label]")
      .evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
    assert.deepEqual(assembled1, ["Semente brotando", "Regar a planta"]);
    // Regressão 2026-12-14: dois toques comuns NÃO saem da tela infantil.
    await presentation.getByRole("button", { name: /Chamar a assistente/ }).click();
    await presentation.getByRole("button", { name: /Chamar a assistente/ }).click();
    assert.equal(await presentation.getByRole("button", { name: /Voltar ao painel/ }).count(), 0,
      "dois toques comuns abriram a saída da apresentação infantil");
    assert.equal(await page.getByTestId("circuito60-presentation").count(), 1,
      "toque comum tirou a criança da apresentação");
    await holdAdultButton(page, presentation.getByRole("button", { name: /Chamar a assistente/ }));
    await holdAdultButton(page, presentation.getByRole("button", { name: /Usar controles da assistente/ }));
    assert.equal(await presentation.locator(".eon-child-stage").count(), 0,
      "o estímulo infantil não pode permanecer no painel de controles da assistente");
    await presentation.getByRole("button", { name: "Retirar última peça (aplicadora)" }).waitFor();
    await presentation.getByRole("button", { name: "Voltar à atividade da criança" }).click();
    assert.equal(await presentation.getByRole("button", { name: /aplicadora|minha vez|revelar pista/i }).count(), 0,
      "voltar à criança não pode reexpor controles adultos");

    // Escape não fecha; retorno é deliberado, pelo adulto (segurar).
    await page.keyboard.press("Escape");
    assert.equal(await page.getByTestId("circuito60-presentation").count(), 1, "Escape fechou a apresentação");
    await holdAdultButton(page, presentation.getByRole("button", { name: /Chamar a assistente/ }));
    // Um toque comum não sai e não deve mover o alvo do próximo gesto.
    const returnButton = presentation.getByRole("button", { name: /Voltar ao painel/ });
    await returnButton.scrollIntoViewIfNeeded();
    const returnBox = await returnButton.boundingBox();
    assert.ok(returnBox, "botão de retorno deve estar visível");
    await returnButton.click();
    assert.equal(await page.getByTestId("circuito60-presentation").count(), 1,
      "um toque comum em 'Voltar ao painel' saiu da apresentação infantil");
    assert.deepEqual(await returnButton.boundingBox(), returnBox,
      "a dica de segurar não pode deslocar nem redimensionar o alvo do gesto");
    await holdAdultButton(page, returnButton);
    await page.getByRole("heading", { name: "História em três cenas" }).waitFor();

    // Reabrir preserva ordem e toques — sem reiniciar a estação.
    await page.getByRole("button", { name: "Apresentar esta atividade" }).click();
    await presentation.waitFor();
    const assembled2 = await presentation.locator(".eon-assembly span[aria-label]")
      .evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
    assert.deepEqual(assembled2, assembled1, "reabrir a apresentação reiniciou a sequência");
    await holdAdultButton(page, presentation.getByRole("button", { name: /Chamar a assistente/ }));
    await holdAdultButton(page, presentation.getByRole("button", { name: /Voltar ao painel/ }));
    await page.getByRole("heading", { name: "História em três cenas" }).waitFor();

    // Registra o desfecho no mesmo ponto do painel e visita a estação seguinte
    // sem registrar (para o mapa distinguir visitada de não visitada).
    await page.getByRole("button", { name: "Demonstrou com modelo ou gesto" }).click();
    await page.getByRole("button", { name: "Próxima estação" }).click();
    await page.getByRole("heading", { name: "Reto ou ondulado" }).waitFor();
    // Estação sem missão incorporada: abrir o cartão não apresenta; a
    // apresentação fora da tela exige a confirmação explícita da assistente.
    await page.getByRole("button", { name: /Aplicar fora da tela/ }).click();
    await page.getByText("Apresentação fora da tela confirmada nesta sessão.").waitFor();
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
    assert.match(reviewText, /Apresentada sem registro:\s*\n?\s*- Reto ou ondulado/,
      "estação aplicada fora da tela com confirmação deve ser 'Apresentada sem registro'");
    assert.match(reviewText, /Não visitada\/não alcançada:\s*\n?\s*- Mude a regra/,
      "estação nunca aberta deve ser 'Não visitada/não alcançada'");

    // Integração 2026-12-15: a cena da Pragmática é estação da rota do
    // circuito. Descarta e inicia um circuito novo para apresentá-la de
    // verdade na faixa de 48 meses — a cena real, não uma cópia.
    await page.getByRole("button", { name: "Descartar e iniciar outro" }).click();
    await page.getByRole("button", { name: "Descartar", exact: true }).click();
    await page.getByLabel("Idade em meses completos").fill("48");
    await page.getByRole("button", { name: "Iniciar circuito" }).click();
    await page.getByRole("article", { name: "Painel da assistente" }).waitFor();
    for (let step = 0; step < 14; step += 1) {
      const heading = await page.getByRole("article", { name: "Painel da assistente" })
        .getByRole("heading").first().innerText();
      if (heading === "O presente escondido") break;
      await page.getByRole("button", { name: "Próxima estação" }).click();
    }
    await page.getByRole("heading", { name: "O presente escondido" }).waitFor();
    await page.getByRole("button", { name: "Apresentar esta atividade" }).click();
    const scenePresentation = page.getByTestId("circuito60-presentation");
    await scenePresentation.waitFor();
    await scenePresentation.locator(".pc-stage").waitFor();
    assert.match(await scenePresentation.locator(".pc-stage figcaption").innerText(),
      /Duda esconde uma caixinha|mãe pergunta|Duda sorri|Duda entrega a caixinha/,
      "a apresentação deve montar a cena real da Pragmática (palco e tempos dela)");
    assert.equal(await page.getByRole("article", { name: "Painel da assistente" }).count(), 0,
      "painel adulto não pode estar montado durante a cena");
    assert.equal(await scenePresentation.getByText("Registrar desfecho").count(), 0,
      "registro clínico não pode aparecer na tela da criança");
    // Isolamento #1842 também na cena: dois toques comuns não saem.
    await scenePresentation.getByRole("button", { name: /Chamar a assistente/ }).click();
    await scenePresentation.getByRole("button", { name: /Chamar a assistente/ }).click();
    assert.equal(await page.getByTestId("circuito60-presentation").count(), 1,
      "dois toques comuns tiraram a criança da cena");
    await holdAdultButton(page, scenePresentation.getByRole("button", { name: /Chamar a assistente/ }));
    await holdAdultButton(page, scenePresentation.getByRole("button", { name: /Voltar ao painel/ }));
    // Volta ao MESMO ponto do painel: a mesma estação de cena, pronta para registrar.
    await page.getByRole("heading", { name: "O presente escondido" }).waitFor();
    await page.getByLabel("Resposta literal da criança (cena)").fill("Ela escondeu para fazer surpresa");
    await page.getByRole("button", { name: "Entendeu", exact: true }).click();
    await page.getByRole("button", { name: "Encerrar e revisar" }).click();
    await page.getByTestId("circuito60-review").waitFor();
    const sceneReviewText = await page.getByTestId("circuito60-review").innerText();
    assert.match(sceneReviewText, /O presente escondido/, "revisão deve nomear a cena apresentada");
    assert.match(sceneReviewText, /compreensão registrada — Entendeu/,
      "revisão deve mostrar a compreensão registrada da cena");
    assert.match(sceneReviewText, /Ela escondeu para fazer surpresa/,
      "revisão/mapa deve mostrar a resposta literal registrada na cena");
    assert.match(sceneReviewText, /Pragmática · cenas animadas/,
      "mapa deve nomear a origem da estação de cena");

    // Segunda faixa distinta (100 meses, banda 96–119): a cena da faixa
    // também é estação, apresentada de verdade e registrada.
    await page.getByRole("button", { name: "Descartar e iniciar outro" }).click();
    await page.getByRole("button", { name: "Descartar", exact: true }).click();
    await page.getByLabel("Idade em meses completos").fill("100");
    await page.getByRole("button", { name: "Iniciar circuito" }).click();
    await page.getByRole("article", { name: "Painel da assistente" }).waitFor();
    for (let step = 0; step < 18; step += 1) {
      const heading = await page.getByRole("article", { name: "Painel da assistente" })
        .getByRole("heading").first().innerText();
      if (heading === "Dois jeitos de pedir") break;
      await page.getByRole("button", { name: "Próxima estação" }).click();
    }
    await page.getByRole("heading", { name: "Dois jeitos de pedir" }).waitFor();
    await page.getByRole("button", { name: "Apresentar esta atividade" }).click();
    const scenePresentation2 = page.getByTestId("circuito60-presentation");
    await scenePresentation2.waitFor();
    await scenePresentation2.locator(".pc-stage").waitFor();
    assert.match(await scenePresentation2.locator(".pc-stage figcaption").innerText(),
      /Lara quer sair|Para a professora|No recreio|amiga espera e elas saem/,
      "a segunda faixa deve montar a cena real da sua banda");
    await holdAdultButton(page, scenePresentation2.getByRole("button", { name: /Chamar a assistente/ }));
    await holdAdultButton(page, scenePresentation2.getByRole("button", { name: /Voltar ao painel/ }));
    await page.getByRole("heading", { name: "Dois jeitos de pedir" }).waitFor();
    await page.getByRole("button", { name: "Não entendeu", exact: true }).click();
    await page.getByRole("button", { name: "Encerrar e revisar" }).click();
    await page.getByTestId("circuito60-review").waitFor();
    const sceneReviewText2 = await page.getByTestId("circuito60-review").innerText();
    assert.match(sceneReviewText2, /Dois jeitos de pedir/, "revisão da segunda faixa deve nomear a cena");
    assert.match(sceneReviewText2, /compreensão registrada — Não entendeu/,
      "revisão da segunda faixa deve mostrar a compreensão registrada");

    const overflowing = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflowing, false, `${width}px com rolagem horizontal`);
    await context.close();
  }
  console.log("Circuito Amanda 60 PR2: apresentação da História em três cenas, preservação e estados de visita OK; cenas da Pragmática apresentadas em 48 e 100 meses OK");
} finally {
  if (browser) await browser.close();
  await server.close();
  execFileSync("npm", ["run", "build:client"], {
    cwd: process.cwd(), env: { ...process.env, VITE_CIRCUITO_AMANDA_60: "0" }, stdio: "ignore",
  });
}
