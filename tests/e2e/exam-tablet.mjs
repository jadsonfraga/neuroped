/** Exercita as 34 propostas com sinais e observações inteiramente sintéticos. */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { tabletExamCards } from "../../client/src/data/assistantTabletExam.ts";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), {
  port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", primaryRole: "assistant" }),
});
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({
    viewport: { width: 768, height: 1024 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block",
  });
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const writes = [];
  const external = [];
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== server.origin) {
      external.push(url.origin);
      return route.abort();
    }
    return route.continue();
  });
  const route = "/exame-via-assistente";
  await page.goto(server.origin + "/?next=" + encodeURIComponent(route) + "#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator("button[type=submit]").click();
  await page.waitForURL(url => url.hash === "#" + route);
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method())) writes.push(path);
  });
  const guide = page.getByTestId("assistant-exam-guide");
  const button = (name, scope = guide) => scope.getByRole("button", { name, exact: true });
  const age = guide.getByLabel("Faixa etária", { exact: true });
  const tabletTab = guide.getByRole("tab", { name: "Só tablet", exact: true });
  const presenceTab = guide.getByRole("tab", { name: "Roteiro presencial", exact: true });
  assert.equal(await presenceTab.getAttribute("aria-selected"), "true");
  await presenceTab.focus();
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "tab" && document.activeElement?.textContent?.trim() === "Só tablet");
  await page.keyboard.press("Enter");
  assert.equal(await tabletTab.getAttribute("aria-selected"), "true");
  await guide.getByRole("tabpanel", { name: "Só tablet", exact: true }).waitFor();
  for (const [band, exercises] of Object.entries(tabletExamCards)) {
    await age.selectOption({ label: band });
    assert.equal(await guide.getByTestId("exam-material-checklist").count(), 0);
    const neuro = guide.getByTestId("tablet-neuro-brief");
    await neuro.locator("summary").press("Enter");
    assert.equal(await neuro.getByTestId("tablet-neuro-domain").count(), 5);
    assert.equal(await neuro.getByText("Não examinado no tablet", {exact: true}).count(), 2);
    assert.ok(await neuro.getByText("Não estimule a planta do pé.", {exact: false}).isVisible());
    await neuro.locator("summary").press("Enter");
    const motor = guide.getByTestId("tablet-motor-guide");
    await motor.locator("summary").press("Enter");
    assert.ok(await motor.getByText("Sem oportunidade não significa incapacidade.", { exact: false }).isVisible());
    assert.equal(await motor.getByText("Sem tela para o bebê.", { exact: false }).count(),
      exercises[0].audience === "adult" ? 1 : 0);
    await motor.locator("summary").press("Enter");
    for (const exercise of exercises) {
      await button("Abrir: " + exercise.title).press("Enter");
      const card = guide.getByTestId("assistant-tablet-activity").filter({ hasText: exercise.title });
      assert.equal(await card.locator("summary").evaluate(el => el === document.activeElement), true, exercise.title);
      const adult = exercise.audience === "adult";
      const opener = button(adult ? "Ver figuras do roteiro da equipe" : "Abrir figuras e demonstração", card);
      await opener.click();
      const modal = page.getByRole("dialog", { name: exercise.title + (adult ? " · somente para a equipe" : " · cena virtual"), exact: true });
      await modal.waitFor();
      const heading = modal.getByRole("heading", { name: exercise.title, exact: true });
      assert.equal(await heading.evaluate(el => el === document.activeElement), true, "ao abrir, o foco deve anunciar o título da atividade");
      assert.equal(await modal.getByText("Somente para a equipe: não exiba a tela à criança.", { exact: true }).count(), adult ? 1 : 0);
      assert.equal(await modal.getByTestId("exam-drawing-board").count(), exercise.draw ? 1 : 0);
      assert.equal(await button("Ver animação curta", modal).count(), 0);
      if (!adult) {
        const firstFigure = modal.getByRole("list", { name: "Figuras da cena" }).getByRole("button").first();
        await firstFigure.tap();
        assert.equal(await firstFigure.getAttribute("aria-pressed"), "true");
      }
      await button("Próxima cena", modal).press("Enter");
      assert.ok((await modal.locator("figcaption").textContent()).includes("Cena 2 de"));
      await page.keyboard.press("Escape");
      await modal.waitFor({ state: "hidden" });
      assert.equal(await opener.evaluate(el => el === document.activeElement), true, "Escape devolve o foco ao botão da atividade");
      assert.equal(await age.isEnabled(), true, "ver estímulo não registra nada");
      assert.equal(await guide.getByRole("list", { name: "Observações temporárias" }).count(), 0);
    }
  }
  // O evento nativo "close" é assíncrono. Se o próximo atalho já moveu
  // o foco, o fechamento do roteiro anterior não deve roubá-lo.
  const [firstCard, secondCard] = tabletExamCards["15 a 17 meses"];
  await age.selectOption({ label: "15 a 17 meses" });
  const cardByTitle = title => guide.getByTestId("assistant-tablet-activity").filter({ hasText: title });
  await button("Abrir: " + firstCard.title).press("Enter");
  await button("Ver figuras do roteiro da equipe", cardByTitle(firstCard.title)).click();
  const closingDialog = page.getByRole("dialog", { name: firstCard.title + " · somente para a equipe", exact: true });
  const nextShortcut = button("Abrir: " + secondCard.title);
  const nextShortcutHandle = await nextShortcut.elementHandle();
  await closingDialog.evaluate((dialog, shortcut) => new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(), { once: true });
    const close = [...dialog.querySelectorAll("button")].find(el => el.textContent === "Fechar roteiro");
    close.click();
    shortcut.click();
  }), nextShortcutHandle);
  const nextSummary = cardByTitle(secondCard.title).locator("summary");
  assert.equal(await nextSummary.evaluate(el => el === document.activeElement), true,
    "fechar o roteiro anterior não pode roubar o foco do próximo cartão");

  // Carrega a regressão do primeiro traço do PR #1527 na prancha consolidada.
  await age.selectOption({label:"3 anos"});
  const drawCard = guide.getByTestId("assistant-tablet-activity").filter({hasText:"Um risco de referência"});
  await button("Abrir: Um risco de referência").click();
  await button("Abrir figuras e demonstração",drawCard).click();
  const drawModal = page.getByRole("dialog", {name:"Um risco de referência · cena virtual",exact:true});
  const drawBoard = drawModal.getByTestId("exam-drawing-board");
  await drawBoard.tap({position:{x:40,y:40}});
  await drawBoard.locator("path").first().waitFor({state:"attached"});
  const firstStroke = await drawBoard.locator("path").first().getAttribute("d");
  // Dois toques numa mesma tarefa provocam atualizadores de estado adiados.
  // IDs sintéticos não têm captura nativa; o primeiro toque acima usa captura real.
  await drawBoard.evaluate(el => {
    Object.defineProperty(el, "setPointerCapture", {configurable:true,value:()=>{}});
    const {left,top} = el.getBoundingClientRect();
    try {
      for (const [pointerId,x] of [[101,55],[102,100]]) {
        el.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerId,pointerType:"touch",isPrimary:true,button:0,clientX:left+x,clientY:top+45}));
        el.dispatchEvent(new PointerEvent("pointercancel",{bubbles:true,pointerId,isPrimary:true}));
      }
    } finally { delete el.setPointerCapture; }
  });
  await drawBoard.locator("path").nth(2).waitFor({state:"attached"});
  await page.setViewportSize({width:1024,height:768});
  await drawBoard.tap({position:{x:150,y:55}});
  await drawBoard.locator("path").nth(3).waitFor({state:"attached"});
  assert.equal(await drawBoard.locator("path").first().getAttribute("d"),firstStroke);
  await button("Desfazer último traço",drawModal).click();
  assert.equal(await drawBoard.locator("path").count(),3);
  await button("Limpar desenho",drawModal).click();
  assert.equal(await drawBoard.locator("path").count(),0);
  await page.setViewportSize({width:768,height:1024});
  await page.keyboard.press("Escape");
  await drawModal.waitFor({state:"hidden"});
  await age.selectOption({ label: "4 anos" });
  const example = tabletExamCards["4 anos"][1];
  await button("Abrir: " + example.title).click();
  const card = guide.getByTestId("assistant-tablet-activity").filter({ hasText: example.title });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button("Abrir figuras e demonstração", card).click();
  const modal = page.getByRole("dialog", { name: example.title + " · cena virtual", exact: true });
  await button("Ver animação curta", modal).click();
  await modal.getByText("Cena 2 de 2", { exact: true }).waitFor();
  await button("Fazer uma pausa", modal).click();
  assert.equal(await modal.getByTestId("exam-drawing-board").count(), 0);
  await button("Fechar proposta virtual", modal).tap();
  assert.equal(await button("Abrir figuras e demonstração", card).evaluate(el => el === document.activeElement), true,
    "fechar com toque devolve o foco ao botão da atividade");
  await button("Sem oportunidade de observar", card).click();
  let review = await guide.getByRole("list", { name: "Observações temporárias" }).innerText();
  assert.ok(review.includes("Sem oportunidade de observar.") && review.includes(example.limit));
  assert.ok(!review.includes("Observação direta:"), "sem oportunidade não gera observação inventada");
  assert.equal(await presenceTab.isDisabled(), true);
  page.once("dialog", dialog => dialog.accept());
  await button("Encerrar e limpar").click();
  assert.equal(await age.inputValue(), "");
  await presenceTab.click();
  assert.equal(await guide.getByTestId("tablet-neuro-brief").count(), 0);
  await guide.getByRole("tabpanel", { name: "Roteiro presencial", exact: true }).waitFor();
  await age.selectOption({ label: "3 anos" });
  assert.equal(await guide.getByTestId("exam-material-checklist").count(), 1);
  const nav = page.getByRole("navigation", { name: "Navegação principal em grupos recolhíveis" });
  const menu = page.getByRole("button", { name: "Abrir menu de navegação" });
  const visitTool = async (label, path) => {
    if (await menu.isVisible()) await menu.click();
    const link = nav.getByTestId("nav-" + label);
    assert.equal(await link.getAttribute("data-nav-href"), path);
    assert.equal(await link.getAttribute("data-tone"), "priority");
    await link.click();
    await page.getByRole("main").getByRole("heading", { name: label, exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, "#" + path);
  };
  await page.setViewportSize({ width: 1280, height: 860 });
  await visitTool("Só tablet", "/so-tablet");
  const selectExactAge = async (area, value, expected) => {
    const field = area.getByLabel("Localizar faixa pela idade em meses");
    await field.fill(String(value));
    await area.getByRole("button", {name:"Usar faixa", exact:true}).click();
    await area.getByTestId("assistant-first-action").getByText(expected, {exact:true}).waitFor();
  };
  await selectExactAge(guide, 48, "4 anos");
  await guide.getByRole("button", {name:"Abrir primeira proposta", exact:true}).click();
  const firstTabletCard = guide.getByTestId("assistant-tablet-activity").first();
  assert.ok(await firstTabletCard.evaluate(node => node.open));
  assert.equal(await guide.getByRole("tablist").count(), 0, "página própria sem subabas");
  await guide.getByText("0 de 2 atividades com registro", { exact: true }).waitFor();
  assert.equal(await guide.getByTestId("assistant-tablet-activity").count(), 2);
  await button("Abrir: " + example.title).click();
  await button("Sem oportunidade de observar", card).click();
  const exitDialog = page.waitForEvent("dialog", { timeout: 5000 });
  const leaving = nav.getByTestId("nav-Guia Neurológico").click();
  const warn = await exitDialog;
  await warn.dismiss();
  await leaving;
  assert.match(warn.message(), /anotações temporárias do Só tablet/);
  assert.match(await guide.getByRole("list", { name: "Observações temporárias" }).innerText(), /Sem oportunidade de observar/);
  await guide.getByText("1 de 2 atividades com registro", { exact: true }).waitFor();
  page.once("dialog", dialog => dialog.accept());
  await button("Encerrar e limpar").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await visitTool("Observação Motora", "/observacao-motora");
  const refAge = page.getByTestId("tablet-reference").getByLabel("Faixa etária", { exact: true });
  assert.equal(await refAge.locator("option").count(), 18);
  const ref = page.getByTestId("tablet-reference");
  const monthsField = ref.getByLabel("Localizar faixa pela idade em meses");
  await monthsField.fill("0");
  await ref.getByRole("button", {name:"Usar faixa", exact:true}).click();
  await ref.getByRole("alert").getByText(/27 dias/).waitFor();
  assert.equal(await refAge.inputValue(), "");
  await refAge.selectOption({ index: 1 });
  await ref.getByRole("button", {name:"Ir para o roteiro motor", exact:true}).click();
  await ref.getByRole("heading", {name:"Observar", exact:true}).waitFor();
  await page.getByTestId("tablet-motor-guide").getByText("Sem tela para o bebê.", { exact: false }).waitFor();
  const routine = page.getByRole("navigation", { name: "Etapas do guia" });
  const expectFocusedInViewport = async (target) => {
    await target.waitFor();
    await page.waitForFunction(element => {
      const rect = element.getBoundingClientRect();
      const header = document.querySelector(".np-app-mobile-header");
      const dock = document.querySelector('[data-testid="mobile-primary-dock"]')?.getBoundingClientRect();
      const top = Math.max(55, header?.getBoundingClientRect().bottom ?? 0);
      const bottom = dock?.height ? Math.min(innerHeight, dock.top) : innerHeight;
      return document.activeElement === element && rect.top >= top && rect.bottom <= bottom;
    }, await target.elementHandle(), { timeout: 2500 });
  };
  await page.setViewportSize({ width: 320, height: 390 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "32px"; });

  await routine.getByRole("button", { name: "Revisar limites", exact: true }).click();
  await expectFocusedInViewport(page.getByRole("heading", { name: "Revisar limites", exact: true }));
  await routine.getByRole("button", { name: "Preparar", exact: true }).press("Enter");
  await expectFocusedInViewport(refAge);
  await page.setViewportSize({ width: 844, height: 390 });
  await visitTool("Guia Neurológico", "/guia-neurologico");
  assert.equal(await refAge.inputValue(), "", "a referência abre como sessão independente");
  await selectExactAge(ref, 36, "3 anos");
  const neuroGuide = page.getByTestId("tablet-neuro-brief");
  assert.equal(await neuroGuide.getByText("Não examinado no tablet", { exact: true }).count(), 2);
  await neuroGuide.getByText("Não estimule a planta do pé.", { exact: false }).waitFor();
  assert.equal(await routine.getByRole("button", { name: "Preparar", exact: true }).getAttribute("aria-current"), "step");
  await ref.getByRole("button", {name:"Ir para o guia neurológico", exact:true}).press("Enter");
  await expectFocusedInViewport(ref.getByRole("heading", {name:"Observar", exact:true}));
  await routine.getByRole("button", { name: "Revisar limites", exact: true }).click();
  assert.equal(await routine.getByRole("button", { name: "Revisar limites", exact: true }).getAttribute("aria-current"), "step");
  await expectFocusedInViewport(page.getByRole("heading", { name: "Revisar limites", exact: true }));
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await neuroGuide.getByText("Não examinado no tablet", { exact: true }).count(), 2);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  assert.deepEqual(writes, [], "nenhuma gravação");
  assert.deepEqual(errors, []);
  await context.close();
  console.log("[exam-tablet] 34 cartões em 17 faixas, navegação tátil/teclado, animação, controle de acesso, observação sem envio e retorno ao roteiro presencial.");
  if (external.length) console.log("[exam-tablet] requisições externas do shell bloqueadas pelo teste:", [...new Set(external)].join(", "));
} finally {
  await browser?.close();
  await server.close();
}
