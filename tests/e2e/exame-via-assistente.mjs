/** Route and role regression in Chromium; this guide must not write clinical data. */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const realUrl = process.env.NEUROPED_ASSISTANT_D1_URL;
const local = realUrl ? new URL(realUrl) : null;
if (local) assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(local.hostname));
const dist = local ? null : ensureClientBuild(process.cwd(), "authenticated");
const GUIDE = "/exame-via-assistente";
const MEDICAL = "/exame-neurologico-mental";
const path = (origin, hash) => origin + "/#" + hash;
const browser = await chromium.launch(auditBrowserLaunchOptions());
const servers = [];
const operatorEmail = process.env.NEUROPED_ASSISTANT_OPERATOR_EMAIL;
const professionalEmail = process.env.NEUROPED_ASSISTANT_PROFESSIONAL_EMAIL;
const realPassword = process.env.NEUROPED_ASSISTANT_PASSWORD;
if (local) {
  assert.ok(operatorEmail?.endsWith("@example.test") && professionalEmail?.endsWith("@example.test") && realPassword,
    "use somente credenciais sintéticas");
}

async function scenario(userRole) {
  const server = local ? { origin: local.origin } : await startStaticServer(dist, {
    port: 0, apiHandler: createSyntheticClinicalApi({
      patients: "empty", userRole, primaryRole: userRole === "operator" ? "assistant" : "owner",
    }),
  });
  if (!local) servers.push(server);
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, serviceWorkers: "block" });
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  await page.route("**/*", route => route.request().url().startsWith(server.origin + "/") ? route.continue() : route.abort());
  return { context, page, origin: server.origin };
}

async function signIn(page, origin, role, target) {
  await page.goto(origin + "/?next=" + encodeURIComponent(target) + "#/login");
  const credential = local
    ? { email: role === "operator" ? operatorEmail : professionalEmail, password: realPassword }
    : SYNTHETIC_CREDENTIALS;
  await page.locator("#login-email").fill(credential.email);
  await page.locator("#login-password").fill(credential.password);
  const auth = page.waitForResponse(response => new URL(response.url()).pathname === "/api/auth/login" && response.request().method() === "POST");
  await page.getByTestId("login-form").locator("button[type=submit]").click();
  assert.equal((await auth).status(), 200);
  await page.waitForURL(url => url.hash === "#" + target);
}

try {
  const anon = await scenario("operator");
  for (const target of [GUIDE, MEDICAL, "/prontuario"]) {
    await anon.page.goto(path(anon.origin, target));
    await anon.page.waitForURL(url => url.hash.startsWith("#/login"));
    assert.equal(await anon.page.getByTestId("assistant-exam-guide").count(), 0);
    assert.equal(await anon.page.getByText("Abrir ficha médica completa", { exact: true }).count(), 0);
  }
  await anon.context.close();

  const { context, page, origin } = await scenario("operator");
  await signIn(page, origin, "operator", "/recepcao");
  const button = name => page.getByRole("button", { name, exact: true });
  const writes = [];
  const clinicalReads = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method())) writes.push(url.pathname);
    if (/^\/api\/(?:live\/|clinical-core\/|patients(?:\/|$)|prontuario)/.test(url.pathname)) clinicalReads.push(url.pathname);
  });
  await page.getByTestId("assistant-exam-reception-link").click();
  const guide = page.getByTestId("assistant-exam-guide");
  await guide.getByRole("heading", { name: "Exame via assistente", exact: true }).waitFor();
  const age = guide.getByLabel("Faixa etária", { exact: true });
  assert.equal(await age.locator("option").count(), 18, "17 faixas e opção vazia");
  await age.selectOption({ label: "Nascimento a 27 dias" });
  assert.equal(await guide.getByRole("button", { name: "Mostrar cartão de chegada" }).count(), 0);
  await guide.getByText(/sem apresentar uma tela/).waitFor();
  await guide.getByText("Rosto conhecido", { exact: true }).click();
  assert.equal(await guide.getByTestId("assistant-activity-art").filter({ visible: true }).count(), 1, "ilustração fica na ficha da equipe");
  assert.equal(await button("Mostrar convite na tela").count(), 0);
  assert.equal(await button("Abrir recurso da atividade").count(), 0);
  await age.selectOption({ label: "12 a 14 meses" });
  await guide.getByText("Conferir materiais das atividades guiadas", { exact: true }).click();
  await guide.getByRole("checkbox", { name: /cesto ou pote grande/i }).check();
  assert.equal(await age.isDisabled(), false, "preparo não é anotação");
  await age.selectOption({ label: "3 anos" });
  const welcome = button("Mostrar cartão de chegada");
  assert.equal(await welcome.count(), 0, "o cartão é opcional e começa recolhido");
  await guide.locator("summary").filter({ hasText: /^Acolhimento opcional$/ }).press("Enter");
  await welcome.press("Enter");
  const arrival = page.getByRole("dialog", { name: "Cantinho de chegada" });
  await arrival.waitFor();
  assert.equal(await arrival.locator("input,textarea,video,audio").count(), 0);
  await page.keyboard.press("Escape");
  await arrival.waitFor({ state: "hidden" });
  assert.equal(await welcome.evaluate(el => document.activeElement === el), true);
  assert.equal(await age.isDisabled(), false);
  assert.match(await guide.locator("#assistant-exam-review + p").textContent(), /Nenhuma observação/);
  await guide.locator("summary").filter({ hasText: "Copiar um risco" }).click();
  assert.equal(await guide.getByRole("heading", { name: "3. Registre" }).count(), 1);
  const teaching = guide.getByTestId("exam-teaching-aid").filter({ visible: true });
  assert.equal(await teaching.getByRole("img").count(), 0, "material de equipe não abre por padrão");
  await teaching.locator("summary").press("Enter");
  await teaching.getByRole("img", { name: "Uma folha e um giz grosso sobre uma mesa" }).waitFor();
  await teaching.getByText(/Fez uma marca com giz/).waitFor();
  assert.equal(await guide.getByLabel("O que aconteceu · Copiar um risco", { exact: true }).inputValue(), "");
  await teaching.locator("summary").press("Enter");
  assert.equal(await button("Abrir recurso da atividade").count(), 0, "somente o preparo essencial abre no cartão");
  await guide.getByText("Materiais e recurso desta atividade", { exact: true }).filter({ visible: true }).click();
  await guide.getByText("Acrescentar proposta e apoio", { exact: true }).filter({ visible: true }).click();
  const contextNote = guide.locator("details").filter({ has: page.locator("summary").filter({ hasText: "Copiar um risco" }) }).locator("textarea").last();
  await contextNote.fill("Contexto fictício antes da classificação");
  const assistantMissingWithNote = await button("Registrar falta de material").isVisible();
  await contextNote.clear();
  await button("Registrar falta de material").click();
  assert.match(await guide.getByRole("list", { name: "Observações temporárias" }).innerText(), /Não aplicado: faltou material/);
  assert.equal(await guide.getByLabel("O que aconteceu · Copiar um risco", { exact: true }).isDisabled(), true);
  await button("Retirar marcação").click();
  assert.equal(await age.isDisabled(), false);
  await button("Abrir recurso da atividade").press("Enter");
  const kit = page.getByRole("dialog", { name: "Modelo de um traço" });
  await kit.getByRole("img", { name: "Traço reto" }).waitFor();
  const board = kit.getByTestId("exam-drawing-board");
  const box = await board.boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x + 15, box.y + 15);
  await page.mouse.down();
  await page.mouse.move(box.x + 180, box.y + 62, { steps: 5 });
  await page.mouse.up();
  assert.equal(await board.locator("path").count(), 1);
  await page.keyboard.press("Escape");
  await kit.waitFor({ state: "hidden" });
  await button("Abrir recurso da atividade").press("Enter");
  assert.equal(await board.locator("path").count(), 0, "prancha não reaparece");
  await kit.getByRole("button", { name: "Fechar recurso", exact: true }).click();
  await button("Mostrar convite na tela").press("Enter");
  const dialog = page.getByRole("dialog", { name: "Copiar um risco" });
  await dialog.waitFor();
  assert.equal(await dialog.getByTestId("exam-teaching-aid").count(), 0);
  assert.equal(await dialog.getByTestId("assistant-activity-art").count(), 0, "nenhuma pista ilustrada no estímulo");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  const trail = guide.getByRole("navigation", { name: "Trilha da sessão" });
  await trail.getByTestId("assistant-journey").waitFor();
  assert.match(await trail.locator('[aria-current="step"]').textContent(), /Preparar/);
  await trail.getByRole("button", { name: "Revisar", exact: true }).press("Enter");
  assert.equal(await page.locator(":focus").textContent(), "Revisar e encerrar");
  assert.match(await trail.locator('[aria-current="step"]').textContent(), /Revisar/);
  assert.match(await guide.locator("#assistant-exam-review + p").textContent(), /Nenhuma observação/);
  await trail.getByRole("button", { name: "Atividades", exact: true }).press("Enter");
  assert.equal(await page.locator(":focus").getAttribute("id"), "assistant-exam-activities");
  const sentinel = "Registro fictício do ensaio isolado 82715";
  const note = guide.getByLabel("O que aconteceu · Copiar um risco", { exact: true });
  await note.fill(sentinel);
  await guide.getByRole("button", { name: "Preferiu parar", exact: true }).click();
  assert.match(await guide.getByRole("list", { name: "Observações temporárias" }).innerText(), /Preferiu parar/);
  assert.equal(await note.inputValue(), sentinel, "marcar a recusa não substitui o que foi observado");
  assert.equal(await welcome.count(), 0);
  await trail.getByRole("button", { name: "Revisar", exact: true }).press("Enter");
  assert.equal(await note.inputValue(), sentinel, "navegação não apaga o registro");
  assert.match(await guide.getByRole("list", { name: "Observações temporárias" }).innerText(), /Observação direta: Registro fictício/);
  assert.equal(await age.isDisabled(), true);
  await guide.getByText(/Você pode abrir outra atividade desta faixa/).waitFor();
  await guide.locator("summary").filter({ hasText: "Passeio do boneco" }).click();
  assert.equal(await note.inputValue(), sentinel, "a segunda atividade mantém a nota da primeira");
  assert.equal(await page.getByText("Abrir ficha médica completa", { exact: true }).count(), 0);
  const persisted = await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));
  assert.ok(!persisted.includes(sentinel));
  assert.deepEqual(writes, []);
  assert.deepEqual(clinicalReads, []);

  page.once("dialog", event => event.dismiss());
  await button("Encerrar e limpar").click();
  assert.equal(await age.isDisabled(), true, "cancelar limpeza preserva rascunho");
  page.once("dialog", event => event.accept());
  await button("Encerrar e limpar").click();
  assert.equal(await age.inputValue(), "");
  await age.selectOption({ label: "3 anos" });
  await guide.locator("summary").filter({ hasText: "Copiar um risco" }).click();
  assert.equal(await note.inputValue(), "");
  await note.fill(sentinel);
  await page.reload();
  await guide.getByRole("heading", { name: "Exame via assistente", exact: true }).waitFor();
  assert.equal(await age.inputValue(), "");
  assert.equal(await guide.getByText(sentinel, { exact: true }).count(), 0);
  await guide.getByRole("link", { name: "Abrir Observação Social", exact: true }).click();
  await page.getByRole("heading", { name: "Escolher atividade" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Observação social", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByRole("combobox", { name: "Idade na data da observação" }).selectOption({ label: "18–23 meses" });
  await page.getByRole("button", { name: /Janela do quintal/ }).click();
  assert.equal(await button("Apresentar no tablet").count(), 0);
  await button("Registrar sem usar a tela").click();
  assert.equal(await page.getByText("Somente para revisão do profissional", { exact: true }).count(), 0);
  await page.getByRole("textbox", { name: "O que você observou presencialmente?" }).fill("Observação objetiva sintética");
  await page.getByRole("button", { name: /^Revisar sessão/ }).click();
  await page.getByText(/Observação direta: Observação objetiva sintética/).waitFor();
  for (const target of [MEDICAL, "/prontuario"]) {
    await page.goto(path(origin, target));
    await page.getByRole("heading", { name: "Acesso não autorizado" }).waitFor();
    assert.equal(await page.getByText("Abrir ficha médica completa", { exact: true }).count(), 0);
  }
  const tablet = { page, context, origin };
  const tabletWrites = [];
  tablet.page.on("request", req => {
    if (new URL(req.url()).pathname.startsWith("/api/") && !["GET","HEAD","OPTIONS"].includes(req.method())) tabletWrites.push(req.url());
  });
  await tablet.page.goto(path(origin, GUIDE));
  await tablet.page.getByRole("button", {name:"Modo tablet sem objetos", exact:true}).click();
  const tabletAge = tablet.page.getByLabel("Faixa etária", {exact:true});
  const entries = await tabletAge.locator("option").evaluateAll(options => options.slice(1).map(o => o.value));
  for (const [index, value] of entries.entries()) {
    await tabletAge.selectOption(value);
    const cards = tablet.page.getByTestId("assistant-tablet-task");
    assert.equal(await cards.count(), 2);
    for (const card of await cards.all()) {
      await card.locator("summary").click();
      await card.getByRole("img").first().waitFor();
      await card.getByText("O que não concluir", {exact:true}).waitFor();
      assert.equal(await card.getByRole("button", {name:"Apresentar no tablet"}).count(), index < 8 ? 0 : 1);
      assert.equal(await card.locator("video").count(), 0, "não carrega vídeo até a equipe pedir");
    }
  }
  await tabletAge.selectOption({label:"5 anos"});
  const sequence = tablet.page.getByTestId("assistant-tablet-task").nth(1);
  await sequence.locator("summary").click();
  await sequence.getByRole("button", {name:"Apresentar no tablet"}).click();
  const tabletDialog = tablet.page.getByRole("dialog");
  await tabletDialog.getByRole("button", {name:"Livro",exact:true}).press("Enter");
  await tabletDialog.getByRole("button", {name:"Garrafa",exact:true}).click();
  await tabletDialog.getByText("Livro → Garrafa",{exact:true}).waitFor();
  await tabletDialog.getByRole("button", {name:"Livro",exact:true}).click();
  await tabletDialog.getByText("Garrafa",{exact:true}).last().waitFor();
  await tablet.page.keyboard.press("Escape");
  await tabletDialog.waitFor({state:"hidden"});
  const sketch = tablet.page.getByTestId("assistant-tablet-task").first();
  await sketch.locator("summary").click();
  await sketch.getByRole("button", {name:"Apresentar no tablet"}).click();
  const canvas = tabletDialog.getByRole("img", {name:/Área de traço livre/});
  await canvas.tap({position:{x:40,y:40}});
  assert.equal(await canvas.locator("circle").count(),1);
  await tabletDialog.getByRole("button",{name:"Desfazer último traço"}).click();
  assert.equal(await canvas.locator("circle").count(),0);
  // Force two starts into one browser task so React can defer a state updater.
  // Synthetic pointer IDs do not have native capture; real tap above uses it.
  await canvas.evaluate(el => {
    Object.defineProperty(el, "setPointerCapture", {configurable:true, value:() => {}});
    const {left,top}=el.getBoundingClientRect();
    try {
      for (const [pointerId,x] of [[101,50],[102,100]]) {
        el.dispatchEvent(new PointerEvent("pointerdown", {bubbles:true,pointerId,button:0,clientX:left+x,clientY:top+40}));
        el.dispatchEvent(new PointerEvent("pointercancel", {bubbles:true,pointerId}));
      }
    } finally { delete el.setPointerCapture; }
  });
  await canvas.locator("circle").nth(1).waitFor();
  const firstPoint = await canvas.locator("circle").first().getAttribute("cx");
  await tablet.page.setViewportSize({width:1024,height:768});
  await canvas.tap({position:{x:150,y:55}});
  await canvas.locator("circle").nth(2).waitFor();
  assert.equal(await canvas.locator("circle").first().getAttribute("cx"),firstPoint,"rotation must preserve the earlier mark");
  await tabletDialog.getByRole("button",{name:"Desfazer último traço"}).click();
  assert.equal(await canvas.locator("circle").count(),2);
  await tablet.page.setViewportSize({width:768,height:1024});
  await tablet.page.keyboard.press("Escape");
  await tabletAge.selectOption({label:"2 anos"});
  const activity = tablet.page.getByTestId("assistant-tablet-task").first();
  if (!(await activity.locator("summary").evaluate(el => el.parentElement.open))) await activity.locator("summary").click();
  const mediaResponse = tablet.page.waitForResponse(res => res.url().endsWith("/media/assistant-tablet/scene.mp4"));
  await activity.getByRole("button", {name:"Ver demonstração da equipe"}).click();
  assert.ok((await mediaResponse).ok(), "MP4 disponível na mesma origem");
  const video = activity.locator("video");
  assert.equal(await video.getAttribute("autoplay"), null);
  assert.match(await video.getAttribute("src"), /\.mp4$/);
  await activity.getByRole("button", {name:"Apresentar no tablet"}).click();
  const presentation = tablet.page.getByRole("dialog");
  await presentation.getByRole("button", {name:"Mostrar próxima cena"}).click();
  await presentation.getByRole("button", {name:"Sair da atividade"}).click();
  await activity.getByLabel("Registro do que aconteceu").fill("Cena fictícia, indicou com gesto.");
  await tablet.page.getByRole("list", {name:"Observações temporárias"}).getByText(/Cena fictícia/).waitFor();
  assert.equal(await tabletAge.isDisabled(), true);
  await tablet.page.getByRole("button", {name:"Modo tablet sem objetos",exact:true}).click();
  await tablet.page.getByRole("list", {name:"Observações temporárias"}).getByText(/Cena fictícia/).waitFor();
  assert.deepEqual(tabletWrites, []);
  console.log("Tablet: 17 faixas, 34 cartões, vídeo local, escolhas por teclado, desenhos por toque e revisão sem gravação.");
  await context.close();

  const professional = await scenario("professional");
  await signIn(professional.page, professional.origin, "professional", GUIDE);
  await professional.page.getByTestId("assistant-exam-guide").waitFor();
  await professional.page.goto(path(professional.origin, MEDICAL));
  await professional.page.getByRole("heading", { name: "Exame neurológico e mental", exact: true }).waitFor();
  const medicalAge = professional.page.getByLabel("Faixa etária", { exact: true });
  await medicalAge.selectOption({ label: "12 a 14 anos" });
  await professional.page.locator("summary").filter({ hasText: /^Acolhimento opcional$/ }).click();
  await professional.page.getByRole("button", { name: "Mostrar cartão de chegada" }).click();
  const adolescent = professional.page.getByRole("dialog", { name: "Antes de começar" });
  await adolescent.waitFor();
  await adolescent.getByRole("button", { name: "Fechar acolhimento" }).click();
  await adolescent.waitFor({ state: "hidden" });
  assert.equal(await medicalAge.isDisabled(), false);
  await medicalAge.selectOption({ label: "3 anos" });
  const medicalTrail = professional.page.getByRole("navigation", { name: "Trilha da sessão" });
  await medicalTrail.getByRole("button", { name: "Revisar", exact: true }).press("Enter");
  assert.equal(await professional.page.locator(":focus").getAttribute("id"), "exam-review");
  assert.equal(await professional.page.getByRole("list", { name: "Registros do exame" }).count(), 0);
  await professional.page.getByText("Abrir ficha médica completa", { exact: true }).click();
  const medicalAid = professional.page.getByTestId("exam-teaching-aid").filter({ visible: true });
  await medicalAid.locator("summary").click();
  await medicalAid.getByRole("img").waitFor();
  await medicalAid.getByText(/Repetiu o traço após rever o modelo/).waitFor();
  assert.equal(await professional.page.getByRole("list", { name: "Registros do exame" }).count(), 0);
  await medicalAid.locator("summary").click();
  await professional.page.getByText("Conferir materiais da ficha médica", { exact: true }).click();
  await professional.page.getByRole("checkbox", { name: "Martelo de reflexos" }).waitFor();
  const medical = professional.page.getByRole("list", { name: "Materiais · Olhos, face e comunicação" });
  await medical.getByText("Copo grande e leve", { exact: true }).waitFor();
  const firstMedical = professional.page.locator("details").filter({ has: medical }).last();
  const medicalMissing = firstMedical.getByRole("button", { name: "Registrar falta de material", exact: true });
  const medicalNote = firstMedical.locator("textarea");
  await medicalNote.fill("Observação fictícia sem classificação");
  const medicalMissingWithNote = await medicalMissing.isVisible();
  await medicalNote.clear();
  await firstMedical.getByRole("button", { name: "Registrar falta de material", exact: true }).click();
  assert.match(await professional.page.getByRole("list", { name: "Registros do exame" }).innerText(), /Não aplicado por falta de material/);
  const medicalResource = firstMedical.getByRole("button", { name: "Abrir recurso da atividade", exact: true });
  assert.equal(await medicalResource.count(), 0, "o recurso não abre com item marcado como não aplicado");
  await firstMedical.getByLabel("Como foi avaliado · Olhos, face e comunicação", { exact: true }).selectOption("");
  await medicalResource.click();
  const staticTarget = professional.page.getByRole("dialog", { name: "Alvo visual estático, sem brilho" });
  await staticTarget.getByRole("img", { name: "Bola" }).waitFor();
  await staticTarget.getByRole("button", { name: "Fechar recurso", exact: true }).click();
  await professional.context.close();
  assert.deepEqual({ assistantMissingWithNote, medicalMissingWithNote },
    { assistantMissingWithNote: false, medicalMissingWithNote: false },
    "O atalho não deve reclassificar um item com anotação preexistente");
  console.log("Exame via assistente: Chromium tablet, anônimo bloqueado, operador só no guia, profissional preservado, dados voláteis e cartões sem escrita clínica.");
} finally {
  await browser.close();
  for (const server of servers) await server.close();
}
