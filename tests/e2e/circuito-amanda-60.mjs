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
  for (const width of [1024, 320]) {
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
    // regrediu e este E2E falha. A jornada profunda abaixo é a prova.
    const pilotActive = await page.getByRole("heading", { name: "Circuito Amanda 60" })
      .waitFor({ timeout: 8000 }).then(() => true, () => false);
    assert.equal(pilotActive, true,
      "piloto reativado: o Circuito precisa montar com a flag do build ligada");
    await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await page.getByLabel("Idade em meses completos").fill("48");
    await page.getByText(/Domínios com estações hoje:/).waitFor();
    await page.getByRole("button", { name: "Iniciar circuito" }).click();
    // Pausa explícita: com a sessão pausada, nenhum desfecho é aceito.
    await page.getByRole("button", { name: "Pausar" }).click();
    assert.equal(await page.getByRole("button", { name: "Demonstrou espontaneamente" }).isDisabled(), true,
      "em pausa, o registro de desfecho precisa estar bloqueado");
    await page.getByRole("button", { name: "Retomar" }).click();
    await page.getByRole("button", { name: "Mostrar mapa à criança" }).click();
    await page.getByTestId("circuito60-child-only").waitFor();
    const childAxe = await new AxeBuilder({ page }).include('[data-testid="circuito60-child-only"]').analyze();
    assert.deepEqual(childAxe.violations.filter(v => ["critical", "serious"].includes(v.impact)), [],
      "mapa infantil contém violação grave de acessibilidade");
    assert.equal(await page.getByRole("article", { name: "Painel da assistente" }).count(), 0);
    assert.equal(await page.getByText("Registrar desfecho").count(), 0);
    assert.equal(await page.getByText("Cognição e conhecimento").count(), 0);
    assert.equal(await page.getByTestId("circuito60-protocol-version").count(), 0);
    await page.keyboard.press("Escape");
    assert.equal(await page.getByTestId("circuito60-child-only").count(), 1);
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => ({ inside: document.activeElement?.closest('[data-testid="circuito60-child-only"]') !== null, tag: document.activeElement?.outerHTML?.slice(0, 180) }));
      assert.equal(focus.inside, true, `foco escapou do mapa infantil: ${focus.tag}`);
    }
    // Regressão 2026-12-14: dois toques comuns NÃO saem da tela infantil.
    await page.getByRole("button", { name: /Chamar a assistente/ }).click();
    await page.getByRole("button", { name: /Chamar a assistente/ }).click();
    assert.equal(await page.getByRole("button", { name: /Voltar ao painel/ }).count(), 0,
      "dois toques comuns abriram a saída do mapa infantil");
    assert.equal(await page.getByTestId("circuito60-child-only").count(), 1,
      "toque comum tirou a criança do mapa");
    await holdAdultButton(page, page.getByRole("button", { name: /Chamar a assistente/ }));
    // Nem na confirmação um toque comum sai: "Voltar ao painel" exige segurar.
    await page.getByRole("button", { name: /Voltar ao painel/ }).click();
    assert.equal(await page.getByTestId("circuito60-child-only").count(), 1,
      "um toque comum em 'Voltar ao painel' saiu do mapa infantil");
    await holdAdultButton(page, page.getByRole("button", { name: /Voltar ao painel/ }));
    await page.getByRole("article", { name: "Painel da assistente" }).waitFor();
    // Mapa rápido da rota (só no painel adulto): uma bolinha por estação, a atual marcada.
    const routeNav = page.getByRole("navigation", { name: "Estações da rota" });
    assert.equal(await routeNav.locator('[aria-current="step"]').count(), 1, "mapa rápido sem estação atual");
    await page.getByRole("button", { name: "Demonstrou espontaneamente" }).click();
    assert.match(await routeNav.locator('[aria-current="step"]').getAttribute("aria-label"), /com registro|estação atual/,
      "mapa rápido não refletiu a estação atual");
    if (width === 1024) {
      await page.getByRole("button", { name: "Mostrar mapa à criança" }).click();
      await page.clock.fastForward(60 * 60 * 1000 + 1000);
      await page.getByTestId("circuito60-child-only").waitFor();
      assert.equal(await page.getByRole("article", { name: "Painel da assistente" }).count(), 0,
        "ao atingir 60 min a tela infantil revelou o painel");
      await holdAdultButton(page, page.getByRole("button", { name: /Chamar a assistente/ }));
      await holdAdultButton(page, page.getByRole("button", { name: /Voltar ao painel/ }));
      await page.getByTestId("circuito60-review").waitFor();
      assert.equal(await page.getByRole("button", { name: "Voltar ao circuito sem perder registros" }).isDisabled(), true,
        "aplicação voltou a rodar após 60 min");
    } else {
      await page.getByRole("button", { name: "Encerrar e revisar" }).click();
    }
    // Limpar desfecho é ação explícita: some o desfecho, sem apagar a estação.
    const recordedCard = page.getByTestId("circuito60-review").locator("li",
      { hasText: "Combinar como responder" }).filter({ has: page.locator("select") }).first();
    assert.match(await recordedCard.innerText(), /toques registrados/, "a estação precisa ter registro antes de limpar");
    // Painel de apoio por domínio (revisão logada): célula da estação com o apoio registrado,
    // descritivo, sem escore; e cópia local para o prontuário.
    const supportPanel = page.getByRole("region", { name: "Painel de apoio por domínio" });
    await supportPanel.waitFor();
    const socialCard = page.getByTestId("circuito60-review").locator("li",
      { hasText: "Faz de conta a dois: cuidar e conversar" }).filter({ has: page.locator("select") }).first();
    await socialCard.locator("select").selectOption("demonstrou-com-apoio-verbal");
    const supportCell = supportPanel.locator("li", { hasText: "Faz de conta a dois: cuidar e conversar" }).last();
    assert.match(await supportCell.innerText(), /Com apoio verbal/, "painel não mostrou o apoio registrado na revisão");
    assert.doesNotMatch(await supportPanel.innerText(), /escore|percentil|ponto de corte|diagnóstico/i,
      "painel de apoio não pode pontuar nem concluir");
    assert.equal(await page.getByRole("button", { name: "Copiar resumo e revisão" }).count(), 1);
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: server.origin });
    const summary = await page.getByRole("heading", { name: "Resumo legível da sessão" })
      .locator("xpath=following-sibling::pre[1]").textContent();
    assert.match(summary, /Faz de conta a dois: cuidar e conversar/i);
    const copy = page.getByRole("button", { name: "Copiar só o resumo", exact: true });
    assert.equal(await copy.count(), 1, "a revisão completa ultrapassa o limite da anamnese");
    await copy.click();
    await page.getByText(/Resumo copiado/).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), summary);
    await page.getByRole("button", { name: "Copiar resumo e revisão" }).click();
    await page.getByText(/Resumo e revisão copiados/).waitFor();
    const full = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(full.startsWith(summary) && full.includes("Revisão para o médico"));
    assert.ok(full.length > 1000 && summary.length <= 1000);
    await recordedCard.getByRole("button", { name: /Limpar desfecho/ }).click();
    assert.equal(await recordedCard.locator("select").inputValue(), "",
      "após limpar, o desfecho some da revisão (nota/toques/visita preservados no motor)");
    await socialCard.getByRole("button", { name: /Limpar desfecho/ }).click();
    assert.match(await supportCell.innerText(), /Sem desfecho registrado/,
      "após limpar, o painel mostra 'sem registro', nunca falha");
    const protocol = page.getByTestId("circuito60-protocol-version");
    await protocol.locator("summary").click();
    assert.match(await protocol.locator("code").innerText(), /^[a-f0-9]{64}$/);
    assert.ok(await protocol.locator("li").count() >= 5, "identifica todas as estações e lacunas da rota escolhida");
    await page.reload();
    await page.getByRole("heading", { name: "Circuito Amanda 60" }).waitFor();
    assert.equal(await page.getByRole("article", { name: "Painel da assistente" }).count(), 0,
      "recarregar restaurou um registro temporário");
    const overflowing = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflowing, false, `${width}px com rolagem horizontal`);
    await context.close();
  }
  console.log("Circuito Amanda 60: isolamento infantil, Escape e 320px OK");
} finally {
  if (browser) await browser.close();
  await server.close();
  execFileSync("npm", ["run", "build:client"], {
    cwd: process.cwd(), env: { ...process.env, VITE_CIRCUITO_AMANDA_60: "0" }, stdio: "ignore",
  });
}
