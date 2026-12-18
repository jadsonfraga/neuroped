import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dist = ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", primaryRole: "assistant" }) });
const artifactDir = process.env.DIRECT5_ARTIFACT_DIR || "/tmp/direct5-e2e";
await mkdir(artifactDir, { recursive: true });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(storage => { for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value); }, ACCEPTED_FIRST_VISIT_STORAGE);
  // Voz sintética: registra o que a tela da criança fala, sem áudio real.
  await context.addInitScript(() => {
    window.__direct5Spoken = [];
    if (typeof window.SpeechSynthesisUtterance === "undefined") {
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    }
    const stub = { speaking: false, pending: false, paused: false, onvoiceschanged: null,
      speak(u) { window.__direct5Spoken.push(String(u.text)); }, cancel() {}, pause() {}, resume() {},
      getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => stub });
  });
  const page = await context.newPage();
  const errors = [], writes = [], external = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", dialog => dialog.accept());
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== server.origin) { external.push(url.origin); return route.abort(); }
    return route.continue();
  });
  await page.goto(server.origin + "/?next=%2Fdirect5#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/direct5");
  const panel = page.getByTestId("direct5-workspace");
  const child = page.getByTestId("direct5-child");
  const task = page.getByTestId("direct5-task");
  const stations = page.getByTestId("direct5-station");
  const button = (name, scope = panel) => scope.getByRole("button", { name, exact: true });
  await panel.waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });
  const sidebar = page.locator(".np-app-sidebar");
  const direct5Tile = sidebar.locator('a[href="/direct5"] > .np-side-tile:visible');
  await direct5Tile.waitFor();
  assert.equal(await direct5Tile.count(), 1, "atalho clínico próprio em Destaques");
  // A assistente não abre o jogo clínico de dislexia; o E2E de navegação
  // profissional confere os dois heróis visíveis nessa outra permissão.
  assert.deepEqual(await sidebar.locator(".np-side-hero:visible").evaluateAll(nodes =>
    nodes.map(node => node.closest("a")?.getAttribute("href"))), ["/super-neuropad-game"]);
  await page.setViewportSize({ width: 768, height: 1024 });
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/\/api\/(?:live\/assessments|results|clinical-documents|live\/patients)/.test(path) && !["GET","HEAD","OPTIONS"].includes(request.method())) writes.push(path);
  });
  const age = panel.getByLabel("Idade cronológica (meses completos)", { exact: true });
  for (const invalid of ["23","72","24.5"]) {
    await age.fill(invalid);
    assert.equal(await button("Iniciar cinco estações").isDisabled(), true);
  }
  const titles = [
    ["Toque dirigido","Imitação corporal","Interesse compartilhado","Minha vez, sua vez","Encontre o igual","Onde estava?","Nomeie","Comando simples","Escolha comunicativa","Seguir o gesto"],
    ["Dois alvos","Salto com os dois pés","Imitação social","Faz de conta","Agrupar por forma","Para que serve?","Descreva a ação","Comando de duas etapas","Imitação gestual","Comunicar sem falar"],
    ["Caminho de três alvos","Equilíbrio em movimento","Construção compartilhada","Quem precisa de ajuda?","Complete o padrão","Mude a regra","Conte o que vê","Explique a função","Mímica de ação","Expressão facial"],
    ["Sequência visuomotora","Apoio unipodal","Perspectivas diferentes","Conflito de turnos","Organize a sequência","Causa e consequência","História curta","Pergunta causal","Pista gestual","Intenção de ajudar"],
  ];
  const names = ["Motricidade","Social","Cognição","Linguagem verbal","Comunicação não verbal"];
  for (const [months, expected] of [[24,"Toque dirigido"],[35,"Toque dirigido"],[36,"Dois alvos"],[47,"Dois alvos"],[48,"Caminho de três alvos"],[59,"Caminho de três alvos"],[60,"Sequência visuomotora"],[71,"Sequência visuomotora"]]) {
    await age.fill(String(months));
    await stations.first().getByText(expected, { exact: true }).waitFor();
    assert.equal(await stations.count(), 5);
  }
  const touchIndices = [[0,4,5,7],[0,4,5,7],[0,4,5,9],[0,4,5]];
  async function apply(expected, touch, { pause = false } = {}) {
    await task.getByRole("heading", { name: expected, exact: true }).waitFor();
    await button("Abrir tela da criança").click();
    await child.waitFor();
    assert.equal(await panel.count(), 0, "orientações e prontuário não estão na tela da criança");
    const cue = child.getByTestId("direct5-child-cue");
    assert.ok((await cue.innerText()).trim(), "cada tarefa apresenta uma instrução infantil");
    if (expected === "Caminho de três alvos") assert.match(await cue.innerText(), /Toque no vermelho, no amarelo e no azul/);
    const listen = child.getByTestId("direct5-ouvir");
    if (await listen.count()) {
      const before = await page.evaluate(() => window.__direct5Spoken.length);
      await listen.press("Enter");
      const spoken = await page.evaluate(() => window.__direct5Spoken);
      assert.equal(spoken.length, before + 1, "Ouvir fala o enunciado uma vez");
      assert.equal(spoken.at(-1).trim(), (await cue.innerText()).trim(), "fala o mesmo enunciado da tela");
    }
    assert.doesNotMatch(await child.innerText(), /resposta esperada|critério clínico|diagnóstico|prontuário/i);
    if (pause) {
      await page.keyboard.press("Escape");
      await child.getByRole("heading", { name: "Atividade em pausa" }).waitFor();
      assert.equal(await child.getByTestId("direct5-choice").count(), 0);
      await button("Retomar", child).press("Enter");
    }
    const hide = child.getByRole("button", { name: "Ocultar estímulo (aplicadora)" });
    if (await hide.count()) {
      assert.equal(await child.getByTestId("direct5-choice").count(), 0, "a resposta ainda não está disponível durante a memorização");
      assert.match(await cue.innerText(), /Espere a aplicadora esconder a figura/);
      await hide.click();
      const left = await child.getByRole("button", { name: "Esquerda", exact: true }).boundingBox();
      const right = await child.getByRole("button", { name: "Direita", exact: true }).boundingBox();
      assert.ok(left && right && left.x < right.x, "posições da memória espacial preservadas");
    }
    const alternatives = child.getByTestId("direct5-choice");
    if (touch) {
      assert.ok(await alternatives.count() >= 2);
      if (expected === "Comando simples" || expected === "Comando de duas etapas") {
        assert.equal(await child.getByLabel("Estímulo visual", { exact: true }).count(), 0, "não duplica alternativas de resposta em estímulos inertes");
      }
      if (pause) await alternatives.first().press("Enter");
      else await alternatives.first().tap();
      assert.equal(await alternatives.first().getAttribute("data-last-tap"), "true", "último toque fica marcado");
    }
    else assert.equal(await alternatives.count(), 0);
    await button("Voltar à aplicadora", child).press("Enter");
    await task.waitFor();
    await panel.getByLabel("Controle de acesso e compreensão").selectOption({ label: "Acesso ou compreensão não confirmados" });
    await panel.getByLabel("Como respondeu?").selectOption({ label: touch ? "Toque direto pela criança" : "Ação corporal" });
    await panel.getByLabel("Após convite inicial", { exact: true }).check();
    await panel.getByLabel("Resposta literal, ação, apoio e interferentes").fill("Resposta sintética de teste E2E; não corresponde a paciente.");
    assert.equal(await panel.getByTestId("direct5-register").isDisabled(), true, "não classifica sem acesso confirmado");
    await panel.getByLabel("Controle de acesso e compreensão").selectOption({ label: "Acesso e compreensão suficientes para esta tarefa" });
    await panel.getByTestId("direct5-register").click();
  }
  for (let i=0; i<4; i++) {
    await age.fill(String(24 + i*12));
    assert.equal(await stations.count(), 5);
    for (const name of names) await stations.getByRole("heading", { name, exact: true }).waitFor();
    await page.screenshot({ path: artifactDir + "/stations-" + (24+i*12) + ".png" });
    if (i === 0) await page.getByTestId("direct5-conducted-by").fill("Aplicadora sintética");
    await button("Iniciar cinco estações").click();
    for (let j=0; j<10; j++) await apply(titles[i][j], touchIndices[i].includes(j), { pause: i === 0 && j === 0 });
    const report = panel.getByTestId("direct5-review");
    await report.waitFor();
    assert.equal(await report.getByTestId("direct5-report-item").count(), 10);
    assert.doesNotMatch(await report.innerText(), /Não aplicado nesta sessão/);
    assert.equal(await page.getByTestId("clinical-report-count").innerText(), "10 itens registrados");
    const header = page.getByTestId("clinical-session-header");
    assert.match(await header.innerText(), /Situação: concluída \(10 de 10\)/);
    assert.match(await header.innerText(), /Conduzido por: (Aplicadora sintética|Não informado)/);
    if (i === 0) assert.match(await header.innerText(), /Conduzido por: Aplicadora sintética/);
    assert.match(await header.innerText(), /Início: \d{2}:\d{2}/);
    assert.equal(await panel.getByText("Registro salvo no prontuário.", { exact: true }).count(), 0);
    assert.equal(await panel.getByTestId("button-whatsapp-report").count(), 0);
    assert.equal(await panel.getByTestId("button-send-email").count(), 0);
    // Record the app's native Blob without replacing the browser's download.
    // Some headless shells cancel writing the artifact after the event fires.
    await page.evaluate(() => {
      window.direct5ExportedText = null;
      if (window.direct5BlobObserved) return;
      window.direct5BlobObserved = true;
      const createObjectURL = URL.createObjectURL.bind(URL);
      URL.createObjectURL = blob => {
        if (blob.type.startsWith("text/plain")) window.direct5ExportedText = blob.text();
        return createObjectURL(blob);
      };
    });
    const download = page.waitForEvent("download");
    await panel.getByTestId("button-download-report").click();
    const file = await download;
    assert.match(file.suggestedFilename(), /direct-5.*respostas-completas\.txt$/i);
    const exported = await page.evaluate(() => window.direct5ExportedText);
    assert.equal(typeof exported, "string");
    for (const title of titles[i]) assert.ok(exported.includes(title), "exportação inclui " + title);
    assert.match(exported, /sem validação psicométrica/i);
    assert.match(exported, /\nItens registrados: 10\n/);
    await button("Nova sessão").click();
    await age.waitFor();
  }
  // Navegabilidade, estação avulsa, relatório parcial sem inventar observações.
  await age.fill("24");
  await stations.filter({ has: page.getByRole("heading", {name:"Cognição",exact:true}) }).getByRole("button", { name: "Aplicar estação", exact: true }).click();
  await apply("Encontre o igual", true);
  await apply("Onde estava?", true);
  await stations.first().waitFor();
  assert.equal(await panel.getByText("2 de 10 oportunidades registradas", {exact:true}).count(),1);
  assert.equal(await panel.getByRole("progressbar").getAttribute("value"), "2");
  assert.equal(await stations.filter({ has: page.getByRole("heading", {name:"Cognição",exact:true}) }).getByRole("button", {name:"Estação registrada",exact:true}).isDisabled(), true);
  await button("Revisar e encerrar").click();
  const review = panel.getByTestId("direct5-review");
  await review.waitFor();
  assert.equal(await review.getByText("Não aplicado nesta sessão", { exact: true }).count(), 8);
  // Não aplicados ficam fora do denominador e aparecem rotulados no relatório.
  assert.equal(await page.getByTestId("clinical-report-count").innerText(), "2 itens registrados · 8 não aplicados");
  assert.equal(await page.locator('[data-item-kind="not_applied"]').count(), 8);
  assert.equal(await page.locator('[data-item-kind="context"]').count(), 1);
  assert.equal(await page.locator('[data-item-kind="answer"]').count(), 2);
  await button("Voltar às estações").click();
  const social = stations.filter({ has: page.getByRole("heading", { name: "Social", exact: true }) });
  await social.getByRole("button", { name: "Aplicar estação", exact: true }).click();
  await task.getByRole("heading", { name: "Interesse compartilhado", exact: true }).waitFor();
  const note = panel.getByLabel("Resposta literal, ação, apoio e interferentes");
  await note.fill("Criança sintética preferiu parar antes da apresentação.");
  await panel.getByLabel("Controle de acesso e compreensão").selectOption({label:"Não foi possível verificar"});
  await panel.getByLabel("Como respondeu?").selectOption({label:"Sem resposta"});
  await panel.getByLabel("Preferiu não realizar ou parar", { exact: true }).check();
  await button("Voltar às estações").click();
  await social.getByRole("button", { name: "Aplicar estação", exact: true }).click();
  assert.equal(await note.inputValue(), "Criança sintética preferiu parar antes da apresentação.");
  assert.equal(await panel.getByLabel("Preferiu não realizar ou parar", {exact:true}).isChecked(), true);
  await panel.getByTestId("direct5-register").click();
  await task.getByRole("heading", { name: "Minha vez, sua vez", exact: true }).waitFor();
  await button("Encerrar parcialmente").click();
  await review.waitFor();
  assert.equal(await review.getByText("Não aplicado nesta sessão", {exact:true}).count(), 7);
  assert.equal(await page.getByTestId("clinical-report-count").innerText(), "3 itens registrados · 7 não aplicados");
  assert.match(await review.innerText(), /Preferiu não realizar ou parar; Estímulo aberto: não/);
  assert.match(await review.innerText(), /Criança sintética preferiu parar antes da apresentação/);
  assert.match(await page.getByTestId("clinical-session-header").innerText(), /Situação: encerrada antes do fim, parou em 3 de 10/);
  await button("Nova sessão").click();
  await age.waitFor();
  await page.setViewportSize({ width: 320, height: 740 });
  await age.fill("48");
  await stations.first().waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "interface cabe em 320 px");
  await page.screenshot({ path: artifactDir + "/mobile.png" });
  assert.deepEqual(writes, [], "assistente não escreve em prontuário nem cria paciente");
  assert.deepEqual(errors, [], "sem erros de página");
  await context.close();
  console.log("DIRECT-5: 40 tarefas, 4 faixas, estação avulsa, pausa, registro parcial, acesso e isolamento da tela infantil verificados.");
} finally {
  if (browser) await browser.close();
  await server.close();
}
