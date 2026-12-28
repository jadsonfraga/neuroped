import assert from "node:assert/strict";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dist = ensureClientBuild(process.cwd(), "authenticated");
const browser = await chromium.launch(auditBrowserLaunchOptions());
async function signIn(page, origin) {
  await page.goto(origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");
}

async function open(role) {
  const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: role, multiTenant: true }) });
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  await signIn(page, server.origin);
  return { server, context, page };
}

let operator, reader, expired;
try {
  for (const viewport of [{ width: 1024, height: 768 }, { width: 768, height: 1024 }]) {
    const firstScreen = await open("operator");
    try {
      const tablet = firstScreen.page;
      await tablet.setViewportSize(viewport);
      await tablet.getByLabel("Idade em meses completos").fill("48");
      await tablet.getByRole("button", { name: "Iniciar roteiro" }).click();
      const brief = tablet.getByTestId("amanda-step");
      await brief.getByText("Diga:", { exact: true }).waitFor();
      for (const label of ["Diga:", "Observe:", "Pare quando:"]) {
        const visible = await brief.getByText(label, { exact: true }).evaluate(node => {
          const rect = node.getBoundingClientRect();
          return rect.top >= 0 && rect.bottom <= innerHeight;
        });
        assert.equal(visible, true, `${label} precisa estar na primeira tela em ${viewport.width}×${viewport.height}`);
      }
    } finally {
      await firstScreen.context.close();
      await firstScreen.server.close();
    }
  }
  operator = await open("operator");
  const { page, context } = operator;
  const writes = [], errors = [];
  let acceptDialog = true;
  const warnings = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => { warnings.push(dialog.message()); return acceptDialog ? dialog.accept() : dialog.dismiss(); });
  context.on("request", request => {
    if (/\/api\//.test(new URL(request.url()).pathname) && !["GET", "HEAD", "OPTIONS"].includes(request.method()) && !/\/api\/auth\//.test(new URL(request.url()).pathname)) writes.push(request.url());
  });
  await page.getByRole("heading", { name: "Amanda", exact: true }).waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('.np-app-sidebar a[href="/amanda"] > .np-side-tile:visible').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const panel = page.getByTestId("amanda-workspace");
  const current = page.getByTestId("amanda-step");
  const summary = page.getByTestId("amanda-review");
  const age = panel.getByLabel("Idade em meses completos");
  const button = name => panel.getByRole("button", { name, exact: true });
  const outcome = scope => scope.getByRole("radiogroup", { name: "O que aconteceu", exact: true });
  const choose = (scope, label) => outcome(scope).getByRole("radio", { name: label, exact: true }).check();
  const chosen = scope => outcome(scope).locator("input:checked").inputValue({ timeout: 3000 });
  async function openMap() {
    const map = panel.getByRole("region", { name: "Mapa do circuito" });
    if (!(await map.isVisible())) await panel.getByText("Ver mapa completo", { exact: true }).click();
    return map;
  }
  async function discard() {
    await button("Descartar e iniciar outro roteiro").click();
    await page.getByRole("alertdialog", { name: /Descartar e iniciar outro roteiro/ })
      .getByRole("button", { name: "Descartar e iniciar outro", exact: true }).click();
    await age.waitFor();
  }
  async function reset() {
    await button("Encerrar e revisar").click();
    await discard();
  }
  async function start(m) {
    await age.fill(String(m));
    await button("Iniciar roteiro").tap();
    await current.waitFor();
  }
  await age.fill("240");
  assert.equal(await button("Iniciar roteiro").isDisabled(), true);
  await age.fill("0");
  assert.equal(await button("Iniciar roteiro").isDisabled(), true);
  await panel.getByLabel("Faixa nos primeiros dias").selectOption("early");
  await button("Iniciar roteiro").tap();
  await current.getByRole("heading", { name: "Uma voz familiar" }).waitFor();
  assert.equal(await current.getByRole("button", { name: "Mostrar estímulo à criança" }).count(), 0);
  await current.getByRole("button", { name: "Ver figuras do roteiro da equipe" }).click();
  await page.getByRole("dialog").getByText("Somente para a equipe: não exiba a tela à criança.").waitFor();
  await page.getByRole("button", { name: "Fechar roteiro" }).click();
  await button("Encerrar e revisar").click();
  const firstPending = summary.getByRole("listitem").filter({ hasText: "Uma voz familiar" });
  await firstPending.getByText("Pendente: nenhuma observação ou desfecho foi registrado nesta etapa.").waitFor();
  await discard();

  await age.fill("24");
  assert.equal(await panel.getByTestId("amanda-welcome").locator("svg").evaluate(node => getComputedStyle(node).display), "none", "movimento reduzido elimina o adorno sem alterar a atividade");
  await panel.getByRole("button", { name: "Marcar indisponível" }).first().click();
  const visualAccess = panel.getByRole("list", { name: "Sequência do roteiro" }).getByRole("listitem").filter({ hasText: "Ache a figura igual" });
  await visualAccess.getByRole("alert").getByText(/tablet carregado/i).waitFor();
  await visualAccess.getByRole("button", { name: "Pular sem aplicar" }).click();
  assert.equal(await visualAccess.getByRole("button", { name: "Pular sem aplicar" }).getAttribute("aria-pressed"), "true");
  await panel.getByLabel("Tablet carregado, com brilho confortável").check();
  assert.equal(await visualAccess.getByRole("alert").count(), 0, "disponibilidade confirmada remove a barreira");
  await panel.getByLabel("Como a criança costuma responder").selectOption("CAA habitual");
  await panel.getByLabel("Dispositivo de CAA habitual da criança").check();
  const focus = panel.getByLabel("O que você quer observar primeiro?");
  await focus.selectOption("visual");
  const preview = panel.getByRole("list", { name: "Sequência do roteiro" });
  assert.match(await preview.getByRole("listitem").nth(1).innerText(), /Ache a figura igual/);
  await age.fill("12");
  assert.equal(await focus.inputValue(), "");
  assert.equal(await focus.getByRole("option", { name: "Reconhecimento e pareamento visual" }).count(), 0);
  await age.fill("24");
  await focus.selectOption("visual");
  await button("Iniciar roteiro").tap();
  await current.getByRole("heading", { name: "Combinar como responder" }).waitFor();
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByTestId("page-mascot-decor").waitFor({ state: "attached" });
  assert.equal(await page.locator('[data-mascot-id="dr-jadson-guide"]').count(), 0, "sem ornamento sobre o roteiro");
  const nav = current.getByRole("group", { name: "Navegar pelo roteiro" });
  const advanceInNav = nav.getByRole("button", { name: "Próxima etapa" });
  const preparation = current.getByText("Diga:", { exact: true });
  for (const viewport of [{ width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await preparation.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
    const inViewport = await advanceInNav.evaluate(el => {
      const r = el.getBoundingClientRect();
      const top = document.querySelector(".np-app-mobile-header");
      const headerBottom = top?.getBoundingClientRect().bottom ?? 0;
      return r.top >= Math.max(0, headerBottom) && r.bottom < innerHeight &&
        el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    assert.equal(inViewport, true, `avanço acessível em ${viewport.width}×${viewport.height}`);
  }
  await button("Pular sem aplicar").click();
  await current.getByRole("heading", { name: "Ache a figura igual" }).waitFor();
  await current.getByText("Diga:", { exact: true }).waitFor();
  await button("Mostrar estímulo à criança").click();
  const matching = page.getByRole("dialog", { name: "Tela da criança" });
  await matching.getByText("Modelo", { exact: true }).waitFor();
  assert.equal(await matching.getByText("🐱", { exact: true }).count(), 2, "um modelo, uma alternativa igual");
  const choiceGroup = matching.getByRole("group", { name: "Cartões para escolher" });
  const choiceOne = choiceGroup.getByRole("button", { name: "Opção 1", exact: true });
  const choiceTwo = choiceGroup.getByRole("button", { name: "Opção 2", exact: true });
  assert.equal(await choiceGroup.getByRole("button").count(), 3, "só as alternativas, não o modelo, são tocáveis");
  await choiceOne.tap();
  assert.equal(await choiceOne.getAttribute("aria-pressed"), "true");
  await choiceTwo.press("Enter");
  assert.equal(await choiceTwo.getAttribute("aria-pressed"), "true");
  assert.equal(await choiceOne.getAttribute("aria-pressed"), "false");
  await matching.getByRole("button", { name: "Fazer uma pausa" }).press("Enter");
  await matching.getByRole("button", { name: "Voltar ao convite" }).press("Enter");
  assert.equal(await choiceTwo.getAttribute("aria-pressed"), "true", "pausa preserva seleção transitória");
  const choiceViolations = (await new AxeBuilder({ page }).include('dialog[aria-label="Tela da criança"][open]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations;
  assert.deepEqual(choiceViolations.map(v => [v.id, v.nodes.map(n => n.target)]), [], "WCAG automatizado dos cartões de escolha");

  assert.equal(await matching.getByTestId("amanda-stars").count(), 0, "sem recompensa nos cartões de escolha");
  // Pausa e Voltar da tela infantil: um toque não sai da tarefa; segurar sai; teclado ativa direto.
  const childBack = matching.getByRole("button", { name: "Voltar à aplicadora" });
  await childBack.tap();
  await matching.getByText("Segure o botão por 1 segundo.", { exact: true }).waitFor();
  assert.equal(await matching.isVisible(), true, "um toque não tira a criança da tarefa");
  const backBox = await childBack.boundingBox();
  await page.mouse.move(backBox.x + backBox.width / 2, backBox.y + backBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
  await matching.waitFor({ state: "hidden" });
  assert.equal(await chosen(current), "", "tocar opção não registra observação");
  await button("Mostrar estímulo à criança").click();
  assert.equal(await choiceTwo.getAttribute("aria-pressed"), "false", "fechar limpa seleção transitória");
  await childBack.press("Enter");
  await current.getByLabel("Apoio oferecido").selectOption("Mediação de acesso à resposta");
  await current.getByTestId("amanda-retry").getByText("Nova tentativa, com apoio (opcional)").click();
  await current.getByLabel("Desfecho da reapresentação").selectOption("Observado com apoio");
  await current.getByLabel("O que ocorreu na reapresentação").fill("Reapresentação sintética.");
  assert.equal(await button("Pular sem aplicar").isDisabled(), true);
  await button("Encerrar e revisar").click();
  await summary.getByText("Não aplicado · etapa pulada", { exact: true }).waitFor();
  assert.match(await summary.getByTestId("amanda-prep-review").innerText(), /Modo de resposta habitual informado: CAA habitual\..*dispositivo de CAA habitual da criança.*não é desempenho\./);
  const visualEntry = summary.getByRole("listitem").filter({ hasText: "Ache a figura igual" });
  await visualEntry.getByText("Anotação parcial · desfecho não registrado", { exact: true }).waitFor();
  await visualEntry.getByText("Com que apoio", { exact: true }).waitFor();
  await visualEntry.getByText("Mediação de acesso à resposta", { exact: true }).waitFor();
  await visualEntry.getByText("Registre a tentativa inicial antes da nova tentativa com apoio.", { exact: true }).waitFor();
  await visualEntry.getByText("Texto livre: Reapresentação sintética.", { exact: false }).waitFor();
  assert.match(await summary.innerText(), /24 meses completos · Reconhecimento e pareamento visual/);
  // Item 11: cancelar a confirmação mantém a revisão; confirmar descarta de verdade.
  await button("Descartar e iniciar outro roteiro").click();
  const discardDialog = page.getByRole("alertdialog", { name: /Descartar e iniciar outro roteiro/ });
  await discardDialog.getByText(/não poderão ser recuperadas/).waitFor();
  await discardDialog.getByRole("button", { name: "Manter roteiro", exact: true }).click();
  await summary.getByText(/24 meses completos/).waitFor();
  await discard();
  assert.equal(await age.inputValue(), "", "descartar limpa a idade e volta a Montar roteiro");
  assert.equal(await summary.count(), 0, "descartar limpa a revisão temporária");

  await start(48);
  await button("Pausar roteiro").click();
  assert.equal(await current.count(), 0);
  await button("Retomar roteiro").click();
  // Aplicadora: fase atual, cabeçalho compacto, registro por toque e resumo ao lado da navegação.
  const phaseNow = () => panel.locator('[role="group"][aria-label="Como aplicar"] [aria-current="step"]').innerText();
  assert.match(await phaseNow(), /2\. Apresentar e observar/);
  assert.equal(await panel.getByText("Uma seleção de atividades por idade", { exact: false }).count(), 0, "cabeçalho compacto durante a aplicação");
  const bar = panel.getByRole("group", { name: "Navegar pelo roteiro" });
  assert.equal(await outcome(current).getByRole("radio").count(), 10);
  assert.equal(await chosen(current), "");
  assert.match(await bar.innerText(), /Sem registro nesta etapa ainda/);
  const tally = (await openMap()).getByTestId("amanda-tally");
  assert.match(await tally.innerText(), /^0 etapas com desfecho/);
  await choose(current, "Observado espontaneamente");
  await choose(current, "Observado após convite");
  assert.equal(await outcome(current).locator("input:checked").count(), 1, "um único desfecho por etapa");
  assert.match(await bar.innerText(), /Registro: Observado após convite/);
  assert.match(await tally.innerText(), /^1 etapa com desfecho/);
  await choose(current, "Sem registro nesta etapa");
  assert.equal(await chosen(current), "");
  assert.match(await tally.innerText(), /^0 etapas com desfecho/);
  await choose(current, "Observado com apoio");
  await current.getByLabel("Forma de resposta observada").selectOption("CAA habitual");
  await current.getByLabel("Compreensão da instrução").selectOption("Compreensão não confirmada");
  await current.getByLabel("Resposta observada e apoio").fill("MARCADOR_SINTETICO_AMANDA: apontou depois da demonstração.");
  // "Observado com apoio" sem o apoio informado fica fora da prévia do laudo até ser completado.
  await current.getByTestId("amanda-record-issues").getByText("Registre qual apoio foi oferecido.").waitFor();
  await current.getByLabel("Apoio oferecido").selectOption("Demonstração");
  assert.equal(await current.getByTestId("amanda-record-issues").count(), 0, "registro completo sem pendência");
  await choose(current, "Observado espontaneamente");
  await current.getByTestId("amanda-record-issues").getByText(/Desfecho espontâneo não combina com apoio/).waitFor();
  await choose(current, "Observado com apoio");
  await current.getByTestId("amanda-retry").locator("summary").click();
  await current.getByLabel("Desfecho da reapresentação").selectOption("Observado com apoio");
  await current.getByLabel("Apoio usado na reapresentação").selectOption("Demonstração");
  await current.getByLabel("O que ocorreu na reapresentação").fill("MARCADOR_SINTETICO_REAPRESENTACAO: imitou o gesto.");
  assert.equal(await current.getByTestId("amanda-record-issues").count(), 0, "duas tentativas completas");
  await current.getByLabel("Iniciativa espontânea ou pedido de ajuda").fill("MARCADOR_SINTETICO_SONDA: mostrou o brinquedo antes do convite.");
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "História em três cenas" }).waitFor();
  await current.getByRole("button", { name: "Mostrar estímulo à criança" }).click();
  const eonGame = page.getByTestId("eon-child-stage");
  const eonScreen = page.getByRole("dialog", { name: "Tela da criança" });
  assert.equal(await eonScreen.getByTestId("amanda-child-guide").count(), 0, "acolhimento fica fora do estímulo");
  assert.equal(await eonScreen.getByTestId("amanda-stars").count(), 0, "sem toque, sem estrela");
  const sceneLabels = () => eonGame.getByRole("button").evaluateAll(tiles => tiles.map(tile => tile.getAttribute("aria-label")));
  const sceneOrder = await sceneLabels();
  assert.deepEqual([...sceneOrder].sort(), ["Planta crescida", "Plantar a semente", "Regar a terra"]);
  await eonGame.getByRole("button", { name: "Plantar a semente" }).tap();
  await eonGame.getByRole("button", { name: "Plantar a semente" }).tap();
  for (let i = 0; i < 6; i++) await eonGame.getByRole("button", { name: "Plantar a semente" }).tap();
  assert.equal(await eonScreen.getByTestId("amanda-stars").count(), 0, "toques repetidos não geram recompensa");
  assert.equal(await eonScreen.getByText("Obrigado por participar!").count(), 0, "sem elogio durante a coleta");
  assert.equal(await eonScreen.getByTestId("amanda-child-guide").count(), 0, "toques não mostram acolhimento durante a tarefa");
  assert.equal(await eonScreen.locator("audio, video").count(), 0, "sem som");
  await eonGame.getByRole("button", { name: "Plantar a semente" }).tap();
  assert.equal(await eonGame.getByRole("button", { name: "Plantar a semente" }).getAttribute("aria-pressed"), "true");
  const assembled = eonGame.getByLabel("Peças escolhidas");
  assert.equal(await assembled.locator("span").count(), 1, "figura repetida não entra duas vezes");
  await eonGame.getByRole("button", { name: "Regar a terra", exact: true }).tap();
  await eonScreen.getByRole("button", { name: "Retirar última peça (aplicadora)" }).tap();
  // Itens 16/17: em 974×521 o Voltar fica alcançável sem rolar e um toque em
  // Escape não fecha a tela; segurar Escape fecha preservando a sequência.
  await page.setViewportSize({ width: 974, height: 521 });
  const eonBackBox = await eonScreen.getByRole("button", { name: "Voltar à aplicadora" }).boundingBox();
  assert.ok(eonBackBox && eonBackBox.y >= 0 && eonBackBox.y + eonBackBox.height <= 521,
    "Voltar à aplicadora visível em 974×521 sem rolar");
  const tilesFit = await eonGame.evaluate(node => {
    const dialog = node.closest("dialog").getBoundingClientRect();
    return [...node.querySelectorAll("button")].every(tile => {
      const r = tile.getBoundingClientRect();
      return r.left >= dialog.left - 1 && r.right <= dialog.right + 1;
    });
  });
  assert.equal(tilesFit, true, "cartões EON sem corte horizontal em 974×521");
  await page.keyboard.press("Escape");
  await eonScreen.getByText(/segure Esc ou o botão/).waitFor();
  assert.equal(await eonScreen.isVisible(), true, "um toque em Escape não fecha a tela EON");
  assert.equal(await assembled.locator("span").count(), 1, "Escape não apaga a sequência montada");
  await page.keyboard.down("Escape");
  await page.waitForTimeout(1300);
  await page.keyboard.up("Escape");
  await eonScreen.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 390, height: 844 });
  await current.getByRole("button", { name: "Mostrar estímulo à criança" }).click();
  assert.equal(await assembled.locator("span").count(), 1, "sequência preservada após reapresentação");
  assert.deepEqual(await sceneLabels(), sceneOrder, "ordem apresentada preservada na reapresentação");
  await eonGame.getByRole("button", { name: "Planta crescida", exact: true }).tap();
  await eonScreen.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await current.getByLabel("Compreensão temporal observada").fill("MARCADOR_SINTETICO_TEMPORAL: mostrou o que veio depois.");
  await current.getByLabel("Narrativa espontânea").fill("MARCADOR_SINTETICO_NARRATIVA: contou a história por gestos.");
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Reto ou ondulado" }).waitFor();
  await current.getByRole("button", { name: "Abrir figuras e demonstração" }).click();
  const drawingDialog = page.getByRole("dialog", { name: "Reto ou ondulado · cena virtual" });
  const board = drawingDialog.getByTestId("exam-drawing-board");
  await board.waitFor();
  await board.scrollIntoViewIfNeeded();
  const bounds = await board.boundingBox();
  assert.ok(bounds);
  const capture = drawingDialog.getByRole("button", { name: "Registrar traçado nesta sessão (aplicadora)" });
  assert.equal(await capture.isDisabled(), true, "sem traço, sem captura");
  await page.mouse.move(bounds.x + 20, bounds.y + 30);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 70, bounds.y + 52, { steps: 4 });
  await page.mouse.up();
  await capture.click();
  await drawingDialog.getByText("Traçado disponível para revisar nesta sessão.", { exact: true }).waitFor();
  assert.equal(await capture.isDisabled(), true, "o mesmo traçado não é capturado duas vezes");
  await drawingDialog.getByRole("button", { name: "Fechar proposta virtual" }).press("Enter");
  await current.getByLabel("Coordenação visuomotora no tablet").fill("MARCADOR_SINTETICO_TRACADO: indicou o traço ondulado.");
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Mostre o que usamos para beber" }).waitFor();
  await current.getByLabel("Comunicação não verbal e referência compartilhada").fill("MARCADOR_SINTETICO_GESTO: apontou para compartilhar.");
  await button("Mostrar estímulo à criança").click();
  const pictures = page.getByRole("dialog", { name: "Tela da criança" });
  const figureTwo = pictures.getByRole("button", { name: "Figura 2", exact: true });
  await figureTwo.waitFor();
  await figureTwo.tap();
  assert.equal(await figureTwo.getAttribute("aria-pressed"), "true");
  assert.equal(await pictures.getByTestId("amanda-stars").count(), 0, "o toque não gera recompensa");
  await pictures.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Mude a regra" }).waitFor();
  await current.getByRole("button", { name: "Abrir tarefa DIRECT-5" }).click();
  const direct = page.getByTestId("direct5-child");
  await direct.getByTestId("direct5-choice").first().tap();
  await direct.getByText("Toque registrado. Continue quando desejar.").waitFor();
  await direct.getByTestId("direct5-rule").getByText("Regra 1", { exact: true }).waitFor();
  const secondRule = direct.getByRole("button", { name: "Iniciar segunda regra" });
  await secondRule.tap();
  await direct.getByText("Segure o botão por 1 segundo.", { exact: true }).waitFor();
  await direct.getByTestId("direct5-rule").getByText("Regra 1", { exact: true }).waitFor();
  await secondRule.press("Enter");
  await direct.getByTestId("direct5-rule").getByText("Regra 2", { exact: true }).waitFor();
  await direct.getByRole("button", { name: "🔵", exact: true }).tap();
  await direct.getByRole("button", { name: "Voltar à aplicadora" }).tap();
  await direct.getByText("Segure o botão por 1 segundo.", { exact: true }).waitFor();
  assert.equal(await direct.isVisible(), true, "um toque não tira a criança do DIRECT-5");
  await page.keyboard.press("Escape");
  await direct.getByText(/segure Esc ou o botão/).waitFor();
  assert.equal(await direct.isVisible(), true, "um toque em Escape não fecha o DIRECT-5");
  await direct.getByRole("button", { name: "Retomar", exact: true }).press("Enter");
  await direct.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await current.getByRole("button", { name: "Abrir tarefa DIRECT-5" }).click();
  await direct.getByTestId("direct5-rule").getByText("Regra 1", { exact: true }).waitFor();
  await direct.getByRole("button", { name: "🟡", exact: true }).tap();
  await direct.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await current.getByLabel("Observação e apoio na condição 2").fill("MARCADOR_SINTETICO_REGRA: confirmou a instrução apontando.");
  await choose(current, "Preferiu parar ou não realizar");
  const eonMap = (await openMap()).getByRole("listitem").filter({ hasText: "História em três cenas" });
  await eonMap.getByText("Anotação parcial", { exact: true }).waitFor();
  await button("Encerrar e revisar").click();
  assert.match(await phaseNow(), /3\. Revisar/);
  const eonReview = summary.getByRole("listitem").filter({ hasText: "História em três cenas" }).getByRole("region", { name: "Registro digital temporário" });
  await eonReview.getByText("Ordem apresentada: " + sceneOrder.join(" → "), { exact: true }).waitFor();
  await eonReview.getByText("Primeira escolha: Plantar a semente").waitFor();
  await eonReview.getByText("Sequência final: Plantar a semente → Planta crescida").waitFor();
  await eonReview.getByText("Retirada pela aplicadora (Apresentação 1): Regar a terra").waitFor();
  await eonReview.getByText("Reapresentação 1", { exact: true }).waitFor();
  await eonReview.getByText("Toques repetidos em figura já colocada: 8.", { exact: true }).waitFor();
  assert.equal(await eonReview.getByRole("list", { name: "Toques repetidos" }).getByRole("listitem").count(), 8);
  const directReview = summary.getByRole("listitem").filter({ hasText: "Mude a regra" }).getByRole("region", { name: "Registro digital temporário" });
  for (const line of ["Regra 1 · toque 1: 🔴", "Regra 2 · toque 2: 🔵", "Regra 1 · toque 3: 🟡", "Reapresentação 1", "Registrado pela tela compartilhada; não distingue quem tocou."]) {
    await directReview.getByText(line, { exact: true }).waitFor();
  }
  assert.match(await summary.getByTestId("amanda-tally").innerText(), /^Preenchimento do registro: 2 etapas com desfecho · 3 com anotação parcial · 1 ainda por vir\. É só contagem de registro, não avalia a criança\.$/);
  const reviewText = await summary.innerText();
  for (const value of ["CAA habitual", "Compreensão não confirmada", "MARCADOR_SINTETICO_AMANDA", "Preferiu parar ou não realizar",
    "MARCADOR_SINTETICO_SONDA", "MARCADOR_SINTETICO_TEMPORAL", "MARCADOR_SINTETICO_NARRATIVA", "MARCADOR_SINTETICO_TRACADO",
    "MARCADOR_SINTETICO_GESTO", "MARCADOR_SINTETICO_REGRA", "Iniciativa espontânea ou pedido de ajuda"]) {
    assert.ok(reviewText.includes(value), value);
  }
  // Prévia "Observação direta — Amanda": as tentativas com fato descrito são selecionadas separadamente; o texto preserva apoio,
  // compreensão, autoria e limite; "Preferiu parar" e etapas sem registro aparecem como lacunas.
  const findings = summary.getByTestId("amanda-findings");
  assert.match(await findings.innerText(), /prévia temporária, sem gravação no prontuário/i);
  const findingText = findings.getByTestId("amanda-findings-text");
  assert.equal(await findingText.inputValue(), "", "nada selecionado por padrão");
  assert.equal(await findings.getByRole("checkbox").count(), 2);
  await findings.getByRole("checkbox", { name: "Combinar como responder", exact: true }).check();
  assert.ok((await findingText.inputValue()).trim());
  assert.equal(await findings.getByTestId("salvar-prontuario-amanda-observacao-direta").count(), 0, "a prévia fresca é temporária mesmo para quem pode gravar no prontuário");
  const draft = await findingText.inputValue();
  for (const piece of ["Combinar como responder (Roteiro Amanda): observado com apoio.", "Anotação livre da aplicadora: MARCADOR_SINTETICO_AMANDA: apontou depois da demonstração.",
    "Apoio: demonstração.", "Compreensão da instrução: compreensão não confirmada.", "Observação da equipe neste encontro; a frequência em outros contextos permanece indeterminada."]) {
    assert.ok(draft.includes(piece), piece);
  }
  assert.doesNotMatch(draft, /\b(TEA|autis|déficit|atraso|escore|percentil)/i);
  assert.doesNotMatch(draft, /MARCADOR_SINTETICO_REAPRESENTACAO/);
  const retryFinding = findings.getByRole("checkbox", { name: "Combinar como responder · nova tentativa com apoio", exact: true });
  await retryFinding.check();
  assert.match(await findingText.inputValue(), /nova tentativa, com apoio: observado com apoio\..*MARCADOR_SINTETICO_REAPRESENTACAO/);
  const editedPreview = (await findingText.inputValue()) + " MARCADOR_SINTETICO_PREVIA.";
  await findingText.fill(editedPreview);
  assert.equal(await findingText.inputValue(), editedPreview);
  await retryFinding.uncheck();
  assert.equal(await findingText.inputValue(), draft, "a prévia atual reflete a seleção atual");
  assert.equal(await findings.getByRole("status").count(), 1, "avisa que os achados mudaram");
  await findings.getByText("Consultar edição anterior", { exact: true }).click();
  const oldPreview = findings.getByLabel("Edição anterior da prévia");
  assert.equal(await oldPreview.inputValue(), editedPreview, "mudar a seleção preserva o texto editado");
  assert.equal(await oldPreview.evaluate(node => node.readOnly), true);
  assert.equal(await findings.evaluate(node => node.scrollWidth <= node.clientWidth), true, "a edição anterior cabe na revisão em tela estreita");
  await retryFinding.check();
  assert.equal(await findingText.inputValue(), editedPreview, "restaurar a seleção restaura também a edição");
  await findings.getByText("Lacunas e registros fora da prévia", { exact: false }).click();
  assert.ok((await findings.getByTestId("amanda-findings-gaps").innerText()).includes("Preferiu parar ou não realizar"));
  assert.equal(await page.evaluate(() => /MARCADOR_SINTETICO_(AMANDA|REAPRESENTACAO|PREVIA)/.test(JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]))), false);
  assert.equal(await summary.getByRole("img", { name: "Traçado digital registrado 1" }).locator("path").count(), 1, "traçado capturado na revisão");
  const visualReview = summary.getByRole("listitem").filter({ hasText: "Mostre o que usamos para beber" }).getByRole("region", { name: "Registro digital temporário" });
  assert.match(await visualReview.innerText(), /figuras tocadas: (Caneca|Bola|Escova)\./i);
  assert.match(await visualReview.innerText(), /Ordem apresentada: .+ → .+ → .+\./);
  assert.equal(await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes("MARCADOR_SINTETICO_")), false);
  // Cancelar a confirmação na página mantém a revisão e a prévia editada.
  await button("Descartar e iniciar outro roteiro").click();
  await page.getByRole("alertdialog", { name: /Descartar e iniciar outro roteiro/ })
    .getByRole("button", { name: "Manter roteiro", exact: true }).click();
  await summary.waitFor();
  await discard();

  // Integridade da revisão aos 48 meses (P0): conciliação de apoio (F2), elegibilidade por tentativa (F3),
  // desfecho de aplicação distinto da observação parcial (F4) e prévia editada preservada na sessão (F1).
  await start(48);
  await current.getByRole("heading", { name: "Combinar como responder" }).waitFor();
  await choose(current, "Observado após convite");
  await current.getByLabel("Apoio oferecido").selectOption("Demonstração");
  await current.getByLabel("Resposta observada e apoio").fill("MARCADOR_F2: respondeu só depois da demonstração.");
  await current.getByTestId("amanda-record-issues").getByText(/antes ou depois do apoio/).waitFor();
  await current.getByLabel("Momento da resposta em relação ao apoio").selectOption("Depois do apoio");
  await current.getByTestId("amanda-record-issues").getByText(/após convite.*depois do apoio/).waitFor();
  assert.equal(await chosen(current), "Observado após convite", "o desfecho não é corrigido em silêncio");
  assert.equal(await current.getByLabel("Resposta observada e apoio").inputValue(), "MARCADOR_F2: respondeu só depois da demonstração.");
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "História em três cenas" }).waitFor();
  await choose(current, "Não demonstrou nesta oportunidade");
  await current.getByLabel("Resposta observada e apoio").fill("MARCADOR_F3_INICIAL: olhou as cenas sem tocar.");
  await current.getByTestId("amanda-retry").locator("summary").click();
  await current.getByLabel("Desfecho da reapresentação").selectOption("Observado com apoio");
  await current.getByLabel("Apoio usado na reapresentação").selectOption("Demonstração");
  await current.getByLabel("O que ocorreu na reapresentação").fill("MARCADOR_F3_REAPRESENTACAO: ordenou as cenas após a demonstração.");
  const f3Issues = current.getByTestId("amanda-record-issues");
  assert.match(await f3Issues.innerText(), /Tentativa inicial[\s\S]*compreensão/i, "lacuna atribuída à tentativa inicial");
  assert.doesNotMatch(await f3Issues.innerText(), /Nova tentativa/i, "a reapresentação completa não tem pendência");
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Reto ou ondulado" }).waitFor();
  await choose(current, "Interrompido antes de concluir");
  await current.getByLabel("Resposta observada e apoio").fill("MARCADOR_F4: tocou a primeira figura antes da interrupção.");
  await button("Encerrar e revisar").click();
  const p0Entry = title => summary.getByRole("listitem").filter({ has: page.getByText(title, { exact: true }) });
  const f4Facts = await p0Entry("Reto ou ondulado").getByTestId("amanda-review-facts").innerText();
  assert.doesNotMatch(f4Facts, /Nada observável/i, "interrupção com fato parcial não vira 'nada observável'");
  assert.match(f4Facts, /Desfecho da aplicação\s+Interrompido antes de concluir/);
  assert.match(f4Facts, /Observação parcial\s+Há observação parcial no texto livre da aplicadora; ela não altera o desfecho/);
  assert.match(f4Facts, /Texto livre da aplicadora\s+MARCADOR_F4: tocou a primeira figura antes da interrupção\./);
  assert.doesNotMatch(f4Facts, /Observado|Não demonstrou|Sem oportunidade de observar/, "interrupção não é reclassificada");
  const f2Facts = await p0Entry("Combinar como responder").getByTestId("amanda-review-facts").innerText();
  assert.match(f2Facts, /Momento da resposta\s+Depois do apoio/);
  assert.match(f2Facts, /MARCADOR_F2: respondeu só depois da demonstração\./, "relato preservado");
  assert.equal(await findings.getByRole("checkbox", { name: "Combinar como responder", exact: true }).count(), 0, "apoio mal classificado fica fora");
  assert.equal(await findings.getByRole("checkbox", { name: "História em três cenas", exact: true }).count(), 0, "inicial não vira achado negativo");
  assert.equal(await findings.getByRole("checkbox", { name: "Reto ou ondulado", exact: true }).count(), 0, "interrupção não vira achado");
  const p0Retry = findings.getByRole("checkbox", { name: "História em três cenas · nova tentativa com apoio", exact: true });
  assert.equal(await p0Retry.count(), 1, "reapresentação completa entra como achado distinto");
  await findings.getByText("Lacunas e registros fora da prévia", { exact: false }).click();
  const p0Gaps = await findings.getByTestId("amanda-findings-gaps").innerText();
  assert.match(p0Gaps, /Combinar como responder:.*após convite.*depois do apoio/);
  assert.match(p0Gaps, /História em três cenas:.*compreensão/i);
  assert.doesNotMatch(p0Gaps, /História em três cenas · nova tentativa com apoio:/);
  assert.match(p0Gaps, /Reto ou ondulado:.*Interrompido antes de concluir.*observação parcial/i);
  await p0Retry.check();
  const p0Draft = await findingText.inputValue();
  assert.match(p0Draft, /História em três cenas \(.+\): nova tentativa, com apoio: observado com apoio\./);
  assert.match(p0Draft, /MARCADOR_F3_REAPRESENTACAO/);
  assert.match(p0Draft, /não descreve a tentativa inicial/i);
  assert.doesNotMatch(p0Draft, /MARCADOR_F3_INICIAL|MARCADOR_F2|MARCADOR_F4|não demonstrou/i);
  // F1: editar, voltar ao roteiro e encerrar de novo preserva seleção e edição.
  const p0Edited = p0Draft + " MARCADOR_F1_EDICAO.";
  await findingText.fill(p0Edited);
  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").click();
  await button("Encerrar e revisar").click();
  await findingText.waitFor();
  assert.equal(await p0Retry.isChecked(), true, "seleção preservada");
  assert.equal(await findingText.inputValue(), p0Edited, "edição preservada após voltar ao roteiro");
  assert.equal(await findingText.evaluate(node => node.readOnly), false);
  // Edição após mudança da fonte: a prévia fica desatualizada e pede escolha explícita.
  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").click();
  await button("Anterior").click();
  await current.getByRole("heading", { name: "História em três cenas" }).waitFor();
  await current.getByLabel("O que ocorreu na reapresentação").fill("MARCADOR_F3_REAPRESENTACAO: ordenou as cenas após a demonstração e apontou a última.");
  await button("Encerrar e revisar").click();
  await findings.getByText("Prévia desatualizada", { exact: false }).waitFor();
  assert.equal(await findings.getAttribute("data-preview-state"), "stale");
  assert.equal(await findingText.evaluate(node => node.readOnly), true, "texto antigo não é apresentado como atual editável");
  assert.match(await findingText.inputValue(), /apontou a última/, "o texto atual vem da fonte atual");
  assert.doesNotMatch(await findingText.inputValue(), /MARCADOR_F1_EDICAO/);
  await findings.getByText("Consultar edição anterior", { exact: true }).click();
  assert.equal(await findings.getByLabel("Edição anterior da prévia").inputValue(), p0Edited);
  await findings.getByRole("button", { name: "Revisar edição anterior", exact: true }).click();
  assert.equal(await findings.getAttribute("data-preview-state"), "edited");
  assert.equal(await findingText.inputValue(), p0Edited, "revisar retoma a edição anterior por escolha explícita");
  assert.equal(await findingText.evaluate(node => node === document.activeElement && !node.readOnly), true);
  await findings.getByText("Edição anterior retomada após mudança dos achados", { exact: false }).waitFor();
  // Remoção de elegibilidade: o achado selecionado sai da lista e a perda é explicitada.
  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").click();
  await current.getByLabel("Apoio usado na reapresentação").selectOption("Sem apoio adicional");
  await button("Encerrar e revisar").click();
  await findings.getByText("Prévia desatualizada", { exact: false }).waitFor();
  assert.equal(await p0Retry.count(), 0);
  assert.match(await findings.innerText(), /História em três cenas · nova tentativa com apoio deixou de ser elegível/);
  assert.equal(await findingText.inputValue(), "");
  acceptDialog = false;
  await findings.getByRole("button", { name: "Descartar edição anterior", exact: true }).click();
  assert.match(warnings.at(-1), /Descartar a edição anterior da prévia/);
  assert.equal(await findings.getAttribute("data-preview-state"), "stale", "cancelar mantém a edição");
  acceptDialog = true;
  await findings.getByRole("button", { name: "Revisar edição anterior", exact: true }).click();
  assert.match(await findings.innerText(), /pode conter trechos de achados que deixaram de ser elegíveis: História em três cenas · nova tentativa com apoio/);
  await findings.getByRole("button", { name: "Desfazer edições e remontar pelos achados", exact: true }).click();
  assert.equal(await findings.getAttribute("data-preview-state"), "empty");
  assert.equal(await page.evaluate(() => /MARCADOR_F[1-4]/.test(JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]))), false);
  assert.deepEqual(writes, [], "revisão P0 sem gravação clínica");
  await discard();

  await age.fill("24");
  await panel.getByText("Trocar atividades, sem aumentar o tempo", { exact: true }).click();
  await panel.getByLabel("Alternativa para Ache a figura igual").selectOption("Prancha de figuras");
  await panel.getByLabel("Alternativa para Torre dos amigos").selectOption({ index: 1 });
  await panel.getByLabel("Alternativa para Onde estava?").selectOption("Comando simples");
  await panel.getByLabel("O que você quer observar primeiro?").selectOption("visual");
  const visualToggle = button("Visual tranquilo");
  await visualToggle.click();
  assert.equal(await panel.getAttribute("data-palette"), "calm");
  await button("Iniciar roteiro").tap();
  const map = await openMap();
  await map.locator('[aria-current="step"]').getByText("Combinar como responder").waitFor();
  await button("Pular sem aplicar").click();
  await map.locator('[aria-current="step"]').getByText("Prancha de figuras").waitFor();
  await map.getByText("Pulada", { exact: true }).waitFor();
  const assetPattern = "**/recognition-v3/*.svg";
  const unavailable = route => route.fulfill({ status: 404 });
  await page.route(assetPattern, unavailable);
  await button("Mostrar estímulo à criança").click();
  const childTrial = page.getByRole("dialog", { name: "Tela da criança" });
  await childTrial.getByRole("alert").getByText("Não foi possível verificar as figuras.", { exact: false }).waitFor();
  assert.equal(await childTrial.locator("img").count(), 0, "sem figura não verificada como estímulo");
  assert.equal(await childTrial.getByTestId("amanda-child-guide").count(), 0, "visual tranquilo não mostra guia nem estrelas");
  await childTrial.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await page.unroute(assetPattern, unavailable);
  const mismatched = route => route.fulfill({
    status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>',
  });
  await page.route(assetPattern, mismatched);
  await button("Mostrar estímulo à criança").click();
  await childTrial.getByRole("alert").getByText("Não foi possível verificar as figuras.", { exact: false }).waitFor();
  assert.equal(await childTrial.locator("img").count(), 0, "bytes de uma figura com SHA-256 incorreto não aparecem");
  await childTrial.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await page.unroute(assetPattern, mismatched);
  await button("Mostrar estímulo à criança").click();
  const native = page.getByTestId("amanda-native-visual");
  await native.getByText("Modelo", { exact: true }).waitFor();
  assert.equal(await native.locator("img.rv-art-kawaii").count(), 4);
  const childViolations = (await new AxeBuilder({ page }).include('dialog[aria-label="Tela da criança"][open]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations;
  assert.deepEqual(childViolations.map(v => [v.id, v.nodes.map(n => n.target)]), [], "WCAG automatizado da prancha infantil");

  const firstFigure = native.getByRole("button", { name: "Figura 1" });
  await firstFigure.focus();
  await page.keyboard.press("Enter");
  assert.equal(await firstFigure.getAttribute("aria-pressed"), "true");
  await native.getByRole("button", { name: "Figura 2" }).tap();
  assert.equal(await firstFigure.getAttribute("aria-pressed"), "false");
  assert.doesNotMatch(await native.innerText(), /corret[ao]|errou|acertou|ponto/i);
  await page.getByRole("dialog", { name: "Tela da criança" }).getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  assert.equal(await chosen(current), "", "sem desfecho marcado automaticamente");
  await button("Encerrar e revisar").click();
  await summary.getByText("Reconhecimento Visual · banco ilustrado", { exact: false }).waitFor();
  await summary.getByText("Comando simples", { exact: true }).waitFor();
  assert.equal(await summary.getByText("Torre dos amigos", { exact: true }).count(), 0);
  await discard();

  await start(60);
  await panel.getByRole("button", { name: "Próxima etapa", exact: true }).click();
  await button("Próxima etapa").click();
  await button("Próxima etapa").click();
  await button("Mostrar estímulo à criança").click();
  const many = page.getByRole("dialog", { name: "Tela da criança" }).getByRole("group", { name: "Cartões para escolher" });
  await many.getByRole("button", { name: "Opção 1", exact: true }).tap();
  await many.getByRole("button", { name: "Opção 3", exact: true }).tap();
  assert.equal(await many.locator('[aria-pressed="true"]').count(), 2);
  await many.getByRole("button", { name: "Opção 1", exact: true }).tap();
  assert.equal(await many.locator('[aria-pressed="true"]').count(), 1);
  await page.getByRole("dialog", { name: "Tela da criança" }).getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await reset();

  await start(84);
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Reparar um mal-entendido" }).waitFor();
  assert.equal(await current.getByRole("link", { name: /Pragmática/ }).count(), 0, "Amanda não abre o banco protegido na sessão da assistente");
  for (let i = 0; i < 4; i++) await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Quantos, não qual número" }).waitFor();
  await current.getByRole("button", { name: "Mostrar estímulo à criança" }).click();
  const child = page.getByRole("dialog", { name: "Tela da criança" });
  await child.getByText("● ● ●", { exact: true }).waitFor();
  await child.getByRole("group", { name: "Cartões para escolher" }).getByRole("button", { name: "Opção 2" }).tap();
  assert.doesNotMatch(await child.innerText(), /prontuário|registro|escore/i);
  await child.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await page.waitForFunction(() => document.activeElement?.textContent === "Mostrar estímulo à criança");
  await page.setViewportSize({ width: 320, height: 640 });
  assert.equal(await panel.evaluate(node => node.scrollWidth <= node.clientWidth), true);
  await page.setViewportSize({ width: 640, height: 850 });
  await page.evaluate(() => { document.body.style.zoom = "2"; });
  const launchUnderZoom = current.getByRole("button", { name: "Mostrar estímulo à criança", exact: true });
  const launchFits = await launchUnderZoom.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const parent = el.parentElement.getBoundingClientRect();
    return rect.left >= parent.left && rect.right <= parent.right && el.scrollWidth <= el.clientWidth;
  });
  assert.equal(launchFits, true, "o botão de apresentar precisa caber no próprio cartão com zoom de 200%");
  const zoomLayout = await panel.evaluate(node => {
    const panelRect = node.getBoundingClientRect();
    const sample = element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { tag: element.tagName, className: element.getAttribute("class"), sw: element.scrollWidth, cw: element.clientWidth,
        left: Math.round(rect.left), right: Math.round(rect.right), display: style.display, position: style.position,
        overflowX: style.overflowX, font: style.fontSize, zoom: style.zoom };
    };
    const candidates = node.scrollWidth > node.clientWidth ? Array.from(node.querySelectorAll("*"))
      .filter(element => element.getClientRects().length && element instanceof HTMLElement && element.clientWidth > 1
        && (element.scrollWidth > element.clientWidth || element.getBoundingClientRect().right > panelRect.right))
      .map(sample).slice(0, 40) : [];
    return { panel: sample(node), viewport: [innerWidth, innerHeight], candidates };
  });
  assert.ok(zoomLayout.panel.sw <= zoomLayout.panel.cw, `Amanda no zoom 200%: ${JSON.stringify(zoomLayout)}`);
  const zoomMap = await openMap();
  const narrowGroups = [
    outcome(current),
    zoomMap.getByRole("list"),
  ];
  for (const group of narrowGroups) {
    assert.equal(await group.evaluate(node => node.scrollWidth <= node.clientWidth), true,
      "controles e texto precisam caber dentro do próprio grupo com zoom de 200%");
  }
  assert.equal(await panel.evaluate(node => node.scrollWidth <= node.clientWidth), true, "mapa aberto cabe no zoom");
  await page.evaluate(() => { document.body.style.zoom = ""; });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await reset();
  await page.clock.install();
  await start(36);
  await current.getByLabel("Resposta observada e apoio").fill("AMANDA_REVISAO_REVERSIVEL");
  await page.clock.fastForward(6000);
  await button("Encerrar e revisar").click();
  await summary.getByText("Etapa não alcançada", { exact: true }).first().waitFor({ timeout: 3000 });
  await summary.getByText("Anotação parcial · desfecho não registrado", { exact: true }).waitFor();
  await summary.getByRole("button", { name: "Corrigir anotação", exact: true }).waitFor();
  const reviewClock = panel.getByRole("timer");
  const reviewTime = await reviewClock.textContent();
  await page.clock.fastForward(20_000);
  assert.equal(await reviewClock.textContent(), reviewTime);
  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").waitFor();
  await page.waitForFunction(() => document.activeElement?.textContent === "Retomar roteiro");
  assert.equal(await reviewClock.textContent(), reviewTime);
  await panel.getByRole("button", { name: "Retomar roteiro", exact: true }).press("Enter");
  assert.equal(await current.getByLabel("Resposta observada e apoio").inputValue(), "AMANDA_REVISAO_REVERSIVEL");
  await page.clock.fastForward(5000);
  assert.notEqual(await reviewClock.textContent(), reviewTime);
  await choose(current, "Observado após convite");
  await button("Encerrar e revisar").click();
  const reversibleFinding = findings.getByRole("checkbox").first();
  await reversibleFinding.check();
  const reversibleDraft = (await findingText.inputValue()) + " MARCADOR_SINTETICO_REVISAO_EDITADA.";
  await findingText.fill(reversibleDraft);
  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").click();
  await button("Encerrar e revisar").click();
  await findingText.waitFor();
  assert.equal(await reversibleFinding.isChecked(), true, "a mesma sessão preserva a seleção");
  assert.equal(await findingText.inputValue(), reversibleDraft, "voltar ao roteiro preserva a revisão editada");

  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").click();
  await current.getByLabel("Forma de resposta observada").selectOption("Sem resposta");
  await button("Próxima etapa").click();
  const stageBeforeCorrection = await current.getByRole("heading", { level: 2 }).textContent();
  await button("Encerrar e revisar").click();
  await findings.getByText("Nenhum registro elegível ainda.", { exact: false }).waitFor();
  assert.equal(await findingText.inputValue(), "", "registro contraditório sai da prévia atual");
  assert.equal(await findingText.evaluate(node => node.readOnly), true);
  await findings.getByText("Consultar edição anterior", { exact: true }).click();
  assert.equal(await oldPreview.inputValue(), reversibleDraft, "o rascunho anterior continua disponível para consulta");

  const correctionCard = summary.getByRole("listitem").filter({ hasText: "Combinar como responder" });
  assert.equal(await summary.getByRole("button", { name: "Corrigir anotação", exact: true }).count(), 1);
  await correctionCard.getByRole("button", { name: "Corrigir anotação", exact: true }).press("Enter");
  const correction = correctionCard.getByRole("group", { name: "Corrigir anotação da etapa" });
  await correction.waitFor();
  assert.equal(await correction.evaluate(node => node === document.activeElement), true);
  const pausedReviewTime = await reviewClock.textContent();
  await page.clock.fastForward(20_000);
  assert.equal(await reviewClock.textContent(), pausedReviewTime, "corrigir durante a revisão mantém o tempo em pausa");
  assert.equal(await current.count(), 0, "corrigir não reabre a aplicação");
  assert.equal(await correction.getByLabel("Resposta observada e apoio").inputValue(), "AMANDA_REVISAO_REVERSIVEL");
  await correction.getByLabel("Forma de resposta observada").selectOption("Gesto ou olhar");
  await correction.getByRole("button", { name: "Concluir ajuste", exact: true }).click();
  await correction.waitFor({ state: "detached" });
  assert.equal(await correctionCard.getByRole("heading", { name: "Combinar como responder" }).evaluate(node => node === document.activeElement), true);
  assert.equal(await correctionCard.getByTestId("amanda-record-issues").count(), 0);
  assert.equal(await reversibleFinding.isChecked(), true);
  assert.match(await findingText.inputValue(), /Forma de resposta: gesto ou olhar/);
  assert.doesNotMatch(await findingText.inputValue(), /MARCADOR_SINTETICO_REVISAO_EDITADA/);
  assert.equal(await oldPreview.inputValue(), reversibleDraft, "o ajuste não descarta a edição anterior");
  await findings.getByRole("button", { name: "Descartar edição anterior", exact: true }).click();
  assert.equal(await findingText.evaluate(node => node === document.activeElement && !node.readOnly), true);
  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").click();
  assert.equal(await current.getByRole("heading", { level: 2 }).textContent(), stageBeforeCorrection);
  await reset();
  // Item 18: aos 180 meses a linguagem é de adolescente, sem infantilizar.
  await age.fill("180");
  await panel.getByLabel("Como o adolescente costuma responder").waitFor();
  await button("Iniciar roteiro").tap();
  await current.waitFor();
  await panel.getByText("Ajustar para este adolescente", { exact: true }).waitFor();
  assert.equal(await panel.getByText("Ajustar para esta criança", { exact: true }).count(), 0);
  await reset();
  await start(192);
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Negociar uma mudança de plano" }).waitFor();
  await button("Anterior").click();
  await (await openMap()).getByRole("listitem")
    .filter({ hasText: "Negociar uma mudança de plano" }).getByText("Sem anotação", { exact: true }).waitFor();
  await button("Próxima etapa").click();
  await button("Próxima etapa").click();
  await button("Próxima etapa").click();
  await current.getByText("Segunda amostra, só oral:", { exact: true }).waitFor();
  await button("Mostrar estímulo ao adolescente").click();
  const reading = page.getByRole("dialog", { name: "Tela do adolescente" });
  await reading.getByText("Separe a lista dos materiais.", { exact: false }).waitFor();
  assert.equal(await reading.getByRole("group", { name: "Cartões para escolher" }).count(), 0);
  await reading.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await reset();

  // P1 — faixas sem cobertura E2E: neonatal `later`, 12–23m e 217–239m.
  await age.fill("0");
  await panel.getByLabel("Faixa nos primeiros dias").selectOption("later");
  await button("Iniciar roteiro").tap();
  await current.getByRole("heading", { name: "Olá e um silêncio" }).waitFor();
  assert.equal(await current.getByRole("button", { name: "Mostrar estímulo à criança" }).count(), 0, "later é mediado, sem tela para o bebê");
  await reset();
  await age.fill("12");
  const preview12 = panel.getByRole("list", { name: "Sequência do roteiro" });
  await preview12.getByRole("listitem").first().waitFor();
  assert.equal(await preview12.getByRole("listitem").count(), 4, "12 meses tem 4 etapas mediadas, 22 minutos");
  await button("Iniciar roteiro").tap();
  await current.getByRole("heading", { name: "A mão que se abre" }).waitFor();
  assert.equal(await current.getByRole("button", { name: "Mostrar estímulo à criança" }).count(), 0, "12 meses é mediado, sem tela para a criança");
  assert.ok(await panel.getByText(/\/ 22 min/).count(), "limite de 12 meses é 22 minutos, não 45");
  await reset();
  await start(217);
  await current.getByRole("heading", { name: "Combinar o formato" }).waitFor();
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Pedir ajuste em uma situação nova" }).waitFor();
  assert.equal(await current.getByRole("link", { name: /Pragmática/ }).count(), 0, "Pragmática termina aos 215 meses; 217 meses não abre o banco");
  assert.equal(await current.getByText("Segunda amostra, só oral:", { exact: false }).count(), 0, "segunda amostra oral só existe até 215 meses");
  await reset();

  await start(216);
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Pedir ajuste em uma situação nova" }).waitFor();
  assert.equal(await current.getByRole("link", { name: /Pragmática/ }).count(), 0);
  await button("Pausar roteiro").click();
  await page.clock.fastForward(600_000);
  await button("Retomar roteiro").click();
  await current.waitFor();
  await page.clock.fastForward(45 * 60_000 + 1000);
  await panel.getByText("Tempo planejado atingido.", { exact: false }).waitFor();
  assert.equal(await current.count(), 0);
  await button("Encerrar e revisar").click();
  await summary.getByText("Resumo temporário, não salvo.", { exact: false }).waitFor();
  await discard();
  await start(48);
  for (let i = 0; i < 4; i++) await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Mude a regra" }).waitFor();
  await current.getByRole("button", { name: "Abrir tarefa DIRECT-5" }).click();
  await direct.getByTestId("direct5-choice").first().tap();
  await direct.getByText("Toque registrado. Continue quando desejar.").waitFor();
  await direct.getByRole("button", { name: "Pausar", exact: true }).press("Enter");
  const clockText = panel.getByText(/\d+:\d+ \/ 45 min/);
  const held = await clockText.textContent();
  await page.clock.fastForward(15_000);
  assert.equal(await clockText.textContent(), held, "uma pausa na tela infantil congela o relógio da Amanda");
  await direct.getByRole("button", { name: "Retomar", exact: true }).press("Enter");
  await direct.getByText("Toque registrado. Continue quando desejar.").waitFor();
  await page.clock.fastForward(45 * 60_000 + 1000);
  await direct.waitFor({ state: "detached" });
  await button("Encerrar e revisar").click();
  const timed = summary.getByRole("group", { name: "Completar o registro da última atividade" });
  assert.equal(await chosen(timed), "", "toque não é interpretado automaticamente");
  await choose(timed, "Observado com apoio");
  await timed.getByLabel("Resposta observada e apoio").fill("MARCADOR_SINTETICO_LIMITE: fez a escolha após demonstração.");
  // Tempo esgotado: completar o último registro atualiza a prévia; uma edição anterior nunca é apresentada como atual.
  await timed.getByLabel("Apoio oferecido").selectOption("Demonstração");
  const timedFinding = findings.getByRole("checkbox", { name: "Mude a regra", exact: true });
  await timedFinding.check();
  const timedEdited = (await findingText.inputValue()) + " MARCADOR_SINTETICO_LIMITE_EDITADO.";
  await findingText.fill(timedEdited);
  assert.equal(await findings.getByTestId("salvar-prontuario-amanda-observacao-direta").count(), 0, "editar não libera gravação");
  await timed.getByLabel("Resposta observada e apoio").fill("MARCADOR_SINTETICO_LIMITE: fez a escolha após demonstração e parou.");
  await findings.getByText("Prévia desatualizada", { exact: false }).waitFor();
  assert.equal(await findings.getByTestId("salvar-prontuario-amanda-observacao-direta").count(), 0, "prévia desatualizada permanece temporária");
  assert.equal(await findingText.evaluate(node => node.readOnly), true);
  assert.match(await findingText.inputValue(), /e parou\./);
  assert.doesNotMatch(await findingText.inputValue(), /MARCADOR_SINTETICO_LIMITE_EDITADO/);
  await findings.getByRole("button", { name: "Revisar edição anterior", exact: true }).click();
  assert.equal(await findingText.inputValue(), timedEdited);
  await findings.getByText("Comparar com o texto dos achados atuais", { exact: true }).click();
  assert.match(await findings.getByLabel("Texto montado pelos achados atuais").inputValue(), /e parou\./);
  acceptDialog = false;
  await findings.getByRole("button", { name: "Desfazer edições e remontar pelos achados", exact: true }).click();
  assert.match(warnings.at(-1), /Desfazer as edições da prévia/);
  assert.equal(await findingText.inputValue(), timedEdited, "cancelar a confirmação preserva a edição");
  acceptDialog = true;
  await summary.getByRole("button", { name: "Concluir anotação" }).click();
  const lastEntry = summary.getByRole("listitem").filter({ hasText: "Mude a regra" });
  assert.match(await lastEntry.innerText(), /Observado com apoio/);
  assert.match(await lastEntry.innerText(), /MARCADOR_SINTETICO_LIMITE/);
  assert.equal(await summary.getByRole("button", { name: "Abrir tarefa DIRECT-5" }).count(), 0);
  assert.equal(await summary.getByRole("button", { name: "Próxima etapa" }).count(), 0);
  assert.equal(await button("Voltar ao roteiro sem descartar").count(), 0, "limite não permite nova aplicação");
  assert.equal(await summary.getByRole("button", { name: "Corrigir anotação", exact: true }).count(), 0,
    "com o tempo esgotado, vale apenas a conclusão da última anotação");
  assert.equal(await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes("MARCADOR_SINTETICO_LIMITE")), false);
  await discard();
  await start(48);
  await button("Próxima etapa").click();
  await button("Mostrar estímulo à criança").click();
  const eonDialog = page.getByRole("dialog", { name: "Tela da criança" });
  await eonDialog.getByRole("button", { name: "Fazer uma pausa" }).press("Enter");
  const heldEon = await clockText.textContent();
  await page.clock.fastForward(20_000);
  assert.equal(await clockText.textContent(), heldEon);
  await eonDialog.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
  await button("Retomar roteiro").waitFor();
  await page.clock.fastForward(20_000);
  assert.equal(await clockText.textContent(), heldEon, "fechar a tela em pausa não retoma o cronômetro");
  await button("Retomar roteiro").click();
  await current.getByRole("heading", { name: "História em três cenas" }).waitFor();
  await current.getByLabel("Resposta observada e apoio").fill("AMANDA_TESTE_TRANSICAO");
  const violations = (await new AxeBuilder({ page }).include('[data-testid="amanda-workspace"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations;
  assert.deepEqual(violations.map(v => [v.id, v.nodes.map(n => n.target)]), [], "WCAG automatizado do painel ativo");

  await page.setViewportSize({ width: 1440, height: 1000 });
  const clinic = page.getByTestId("select-active-clinic").filter({ visible: true });
  await clinic.waitFor();
  acceptDialog = false;
  const routeLink = page.locator('.np-app-sidebar a[href="#/configuracoes"]:visible').first();
  await routeLink.click();
  await current.getByLabel("Resposta observada e apoio").waitFor();
  assert.match(warnings.at(-1), /Sair descarta o roteiro/);
  await page.getByTestId("button-session-exit").filter({ visible: true }).click();
  assert.match(warnings.at(-1), /Encerrar a sessão descarta/);
  await clinic.selectOption("clinic-sintetica-beta");
  assert.match(warnings.at(-1), /Trocar de clínica descarta/);
  assert.equal(await clinic.inputValue(), "clinic-sintetica-alfa");
  assert.equal(await current.getByLabel("Resposta observada e apoio").inputValue(), "AMANDA_TESTE_TRANSICAO");
  acceptDialog = true;
  await choose(current, "Observado após convite");
  await button("Encerrar e revisar").click();
  await findings.getByRole("checkbox", { name: "História em três cenas", exact: true }).check();
  await findingText.fill("MARCADOR_SINTETICO_TROCA_CLINICA");
  acceptDialog = false;
  await clinic.selectOption("clinic-sintetica-beta");
  assert.match(warnings.at(-1), /Trocar de clínica descarta/);
  assert.equal(await clinic.inputValue(), "clinic-sintetica-alfa");
  assert.equal(await findingText.inputValue(), "MARCADOR_SINTETICO_TROCA_CLINICA", "cancelar a troca preserva a prévia editada");
  assert.equal(await findings.getByRole("checkbox", { name: "História em três cenas", exact: true }).isChecked(), true);
  acceptDialog = true;
  await clinic.selectOption("clinic-sintetica-beta");
  await page.waitForFunction(() => document.querySelector('[data-testid="select-active-clinic"]')?.value === "clinic-sintetica-beta" &&
    !!document.querySelector('[data-testid="amanda-workspace"] input'));
  assert.equal(await current.count(), 0);
  assert.equal(await age.inputValue(), "");
  assert.equal(await page.evaluate(() => /AMANDA_TESTE_TRANSICAO|MARCADOR_SINTETICO_TROCA_CLINICA/.test(JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]))), false);
  await start(48);
  await button("Encerrar e revisar").click();
  await findingText.waitFor();
  assert.equal(await findingText.inputValue(), "", "a clínica nova abre outra sessão de revisão");
  assert.equal(await oldPreview.count(), 0, "a clínica nova não recebe a edição anterior");
  await discard();
  // Limites de faixa no Chromium: cada par muda a faixa exibida; 240 não inicia.
  const bandHeading = () => panel.getByRole("heading", { level: 2 }).filter({ hasText: /· até \d+ min$/ }).innerText();
  for (const [last, first] of [[23, 24], [35, 36], [47, 48], [59, 60], [71, 72], [107, 108], [143, 144], [179, 180], [215, 216], [239, 240]]) {
    await age.fill(String(last));
    const before = await bandHeading();
    assert.equal(await button("Iniciar roteiro").isDisabled(), false, String(last));
    await age.fill(String(first));
    if (first === 240) {
      assert.equal(await button("Iniciar roteiro").isDisabled(), true, "240 meses fora do intervalo");
      continue;
    }
    assert.notEqual(await bandHeading(), before, `${last}/${first}`);
    assert.equal(await panel.getByText("Observação breve com cuidador.", { exact: false }).count(), 0, String(first));
    if (last === 23) assert.match(before, /até 22 min/);
  }
  await age.fill("");
  await start(48);
  await choose(current, "Observado após convite");
  await current.getByLabel("Apoio oferecido").selectOption("Demonstração");
  await current.getByLabel("Resposta observada e apoio").fill("Respondeu somente após a demonstração.");
  await current.getByTestId("amanda-record-issues").getByText(/momento da resposta/i).waitFor();
  await button("Encerrar e revisar").click();
  assert.equal(await findings.getByRole("checkbox").count(), 0, "convite e demonstração sem conciliação não entram na prévia");
  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").click();
  await choose(current, "Não demonstrou nesta oportunidade");
  await current.getByLabel("Resposta observada e apoio").fill("Não respondeu ao primeiro convite.");
  await current.getByLabel("Apoio oferecido").selectOption("Sem apoio adicional");
  await current.getByTestId("amanda-retry").locator("summary").click();
  await current.getByLabel("Desfecho da reapresentação").selectOption("Observado com apoio");
  await current.getByLabel("Apoio usado na reapresentação").selectOption("Demonstração");
  await current.getByLabel("O que ocorreu na reapresentação").fill("Apontou na reapresentação sintética.");
  await button("Encerrar e revisar").click();
  assert.equal(await findings.getByRole("checkbox").count(), 1, "só a reapresentação completa é elegível");
  await findings.getByRole("checkbox").check();
  assert.match(await findingText.inputValue(), /nova tentativa, com apoio/);
  assert.doesNotMatch(await findingText.inputValue(), /não demonstrou/i);
  await button("Voltar ao roteiro sem descartar").click();
  await button("Retomar roteiro").click();
  await choose(current, "Interrompido antes de concluir");
  await current.getByLabel("Resposta observada e apoio").fill("Apontou antes da interrupção.");
  await button("Encerrar e revisar").click();
  assert.doesNotMatch(await summary.innerText(), /Nada observável nesta vez/i);
  assert.match(await summary.innerText(), /Apontou antes da interrupção/);
  await discard();
  for (const item of [
    { months: 24, original: "Torre dos amigos", alternate: "Animal escondido" },
    { months: 36, original: "Detetive da floresta", alternate: "Pedido trocado" },
    { months: 48, original: "História em três cenas", alternate: "Arquiteto em dupla" },
    { months: 60, original: "Equipe do mapa", alternate: "Mestre das mudanças" },
  ]) {
    await age.fill(String(item.months));
    await panel.getByText("Trocar atividades, sem aumentar o tempo", { exact: true }).click();
    const swap = panel.getByLabel("Alternativa para " + item.original);
    await swap.selectOption(item.alternate);
    await button("Iniciar roteiro").tap();
    await button("Próxima etapa").click();
    await current.getByRole("heading", { name: item.alternate, exact: true }).waitFor();
    await button("Mostrar estímulo à criança").click();
    const eon = page.getByRole("dialog", { name: "Tela da criança" });
    await eon.getByTestId("eon-child-stage").getByTestId("eon-next-action").waitFor();
    if (item.months === 24) {
      await eon.getByRole("button", { name: "Revelar pista (aplicadora)" }).click();
    }
    const game = eon.getByTestId("eon-child-stage");
    await game.getByRole("button").first().waitFor();
    if (item.months === 36) {
      await game.getByRole("button", { name: "Carro", exact: true }).tap();
      await game.getByText("Urso", { exact: true }).waitFor();
      await eon.getByRole("button", { name: "Mostrar escolha original (aplicadora)" }).press("Enter");
      await game.getByText("Carro", { exact: true }).waitFor();
      assert.equal(await eon.getByRole("button", { name: "Mostrar escolha original (aplicadora)" }).count(), 0);
    }
    if (item.months === 60) {
      await eon.getByText("Rodada 1 de 2", { exact: true }).waitFor();
      await game.getByRole("button", { name: "Sol", exact: true }).tap();
      await eon.getByRole("button", { name: "Apresentar segunda situação (aplicadora)" }).press("Enter");
      await eon.getByText("Rodada 2 de 2", { exact: true }).waitFor();
      await game.getByTestId("eon-next-action").getByText("Agora toque na outra figura.").waitFor();
      await game.getByRole("button", { name: "Lua", exact: true }).tap();
    }
    await eon.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
    await button("Encerrar e revisar").click();
    if (item.months === 36) {
      await summary.getByText("Escolha na tela: Carro", { exact: true }).waitFor();
      await summary.getByText("Escolha original mostrada pela aplicadora.", { exact: true }).waitFor();
    }
    if (item.months === 60) {
      await summary.getByText("Rodada 1: Sol", { exact: true }).waitFor();
      await summary.getByText("Rodada 2: Lua", { exact: true }).waitFor();
    }
    await discard();
  }
  await start(72);
  await button("Próxima etapa").click();
  await button("Próxima etapa").click();
  await current.getByRole("button", { name: "Abrir figuras e demonstração" }).click();
  const tabletDialog = page.locator("dialog[open]");
  await tabletDialog.getByRole("button", { name: "Fazer uma pausa" }).press("Enter");
  const heldTablet = await clockText.textContent();
  await page.clock.fastForward(15_000);
  assert.equal(await clockText.textContent(), heldTablet, "pausa no Só tablet congela o relógio");
  await tabletDialog.getByRole("button", { name: "Voltar ao convite" }).press("Enter");
  await tabletDialog.getByRole("button", { name: "Fechar proposta virtual" }).press("Enter");
  await reset();

  await start(48);
  const logoutObservation = "AMANDA_TESTE_LOGOUT: apontou após o convite.";
  const logoutEdit = "MARCADOR_SINTETICO_PREVIA_LOGOUT";
  await choose(current, "Observado após convite");
  await current.getByLabel("Resposta observada e apoio").fill(logoutObservation);
  await button("Encerrar e revisar").click();
  const logoutFinding = findings.getByRole("checkbox", { name: "Combinar como responder", exact: true });
  await logoutFinding.check();
  assert.ok((await findingText.inputValue()).includes(logoutObservation));
  await findingText.fill((await findingText.inputValue()) + " " + logoutEdit);
  assert.ok((await findingText.inputValue()).includes(logoutEdit));

  const [logoutResponse] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/api/auth/logout" && response.request().method() === "POST"),
    page.waitForEvent("load"),
    page.getByTestId("button-session-exit").filter({ visible: true }).click(),
  ]);
  assert.equal(logoutResponse.status(), 200, "a sessão sintética foi encerrada");
  assert.match(warnings.at(-1), /Encerrar a sessão descarta/);
  await panel.waitFor({ state: "detached" });
  await page.waitForFunction(() => !/AMANDA_TESTE_LOGOUT|MARCADOR_SINTETICO_PREVIA_LOGOUT/.test(
    JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])), null, { timeout: 15000 });

  await signIn(page, operator.server.origin);
  assert.equal(await age.inputValue(), "");
  await start(48);
  assert.equal(await current.getByLabel("Resposta observada e apoio").inputValue(), "");
  await choose(current, "Observado após convite");
  await current.getByLabel("Resposta observada e apoio").fill(logoutObservation);
  await button("Encerrar e revisar").click();
  assert.equal(await logoutFinding.isChecked(), false, "novo login reinicia a seleção da prévia");
  assert.equal(await findingText.inputValue(), "", "novo login começa com prévia vazia");
  assert.equal(await oldPreview.count(), 0, "novo login descarta a edição anterior");
  await logoutFinding.check();
  const freshPreview = await findingText.inputValue();
  assert.ok(freshPreview.includes(logoutObservation));
  assert.ok(!freshPreview.includes(logoutEdit), "a mesma observação gera texto novo sem recuperar a edição anterior");
  assert.deepEqual(writes, [], "nenhuma gravação clínica");
  assert.deepEqual(errors, [], "nenhum erro JS");

  // P1 — expiração de sessão no meio da aplicação. `auth:expired` é o
  // evento que o próprio cliente emite quando o refresh falha
  // (authClient.ts); a consequência provada aqui é o descarte das
  // anotações temporárias e a volta ao login, sem persistência.
  expired = await open("operator");
  const expiredPage = expired.page;
  const expiredPanel = expiredPage.getByTestId("amanda-workspace");
  const expiredCurrent = expiredPage.getByTestId("amanda-step");
  await expiredPage.getByRole("heading", { name: "Amanda", exact: true }).waitFor();
  await expiredPanel.getByLabel("Idade em meses completos").fill("48");
  await expiredPanel.getByRole("button", { name: "Iniciar roteiro", exact: true }).tap();
  await expiredCurrent.waitFor();
  await expiredCurrent.getByLabel("Resposta observada e apoio").fill("AMANDA_TESTE_EXPIRACAO");
  await expiredPage.evaluate(() => window.dispatchEvent(new CustomEvent("auth:expired")));
  await expiredPage.getByTestId("login-form").waitFor();
  assert.equal(await expiredPanel.count(), 0, "expiração desmonta o roteiro e suas anotações");
  assert.equal(await expiredPage.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes("AMANDA_TESTE_EXPIRACAO")), false, "anotação expirada não fica em storage");

  reader = await open("reader");
  await reader.page.getByRole("heading", { name: "Acesso não autorizado" }).waitFor();
  assert.equal(await reader.page.getByTestId("amanda-workspace").count(), 0);
  console.log("Amanda: Destaques, neonatal mediado (early e later), aplicação aos 12/48/84/216/217 meses, sondas, traçado e figuras verificadas aos 48 meses, estímulos nativos EON/DIRECT-5, pausas da equipe e da tela infantil, aviso de troca de contexto, expiração de sessão sem persistência, axe/zoom, prioridade por foco, trocas EON/DIRECT-5/Reconhecimento Visual, mapa, arte verificada, etapa pulada e anotação parcial distintas, CAA, resguardo de registro, correção em revisão com tempo em pausa, prévia isolada no logout e novo login, e reader bloqueado.");
} finally {
  for (const session of [reader, expired, operator]) if (session) { await session.context.close(); await session.server.close(); }
  await browser.close();
}
