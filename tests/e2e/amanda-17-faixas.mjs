// Amanda — matriz E2E das 17 faixas etárias (0–239 meses), com dados 100% sintéticos.
// Cada faixa é exercida nos meses inicial e final dela. Por rodada: início, etapas (avançar,
// voltar), registro (escolha única e "sem registro" sem perda), pausa da equipe e da tela infantil,
// revisão parcial reversível, encerrar cedo, descarte, teclado, 320 px, tablet, axe e ausência de
// escrita em API/armazenamento. Asserções não são afrouxadas; o resultado de cada faixa é impresso.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CLINICS, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Faixas de client/src/data/assistantAgeRouting.ts (endingByLabel). Faixa 2 inclui 0 m (tardio) e 2 m.
const BANDS = [
  { n: 1, label: "Nascimento a 27 dias", runs: [{ month: 0, neonatal: "early" }] },
  { n: 2, label: "28 dias a 2 meses", runs: [{ month: 0, neonatal: "later" }, { month: 2 }] },
  { n: 3, label: "3 a 5 meses", runs: [{ month: 3 }, { month: 5 }] },
  { n: 4, label: "6 a 8 meses", runs: [{ month: 6 }, { month: 8 }] },
  { n: 5, label: "9 a 11 meses", runs: [{ month: 9 }, { month: 11 }] },
  { n: 6, label: "12 a 14 meses", runs: [{ month: 12 }, { month: 14 }] },
  { n: 7, label: "15 a 17 meses", runs: [{ month: 15 }, { month: 17 }] },
  { n: 8, label: "18 a 23 meses", runs: [{ month: 18 }, { month: 23 }] },
  { n: 9, label: "2 anos", runs: [{ month: 24 }, { month: 35 }, { month: 24, picture: true }] },
  { n: 10, label: "3 anos", runs: [{ month: 36 }, { month: 47 }, { month: 36, picture: true }] },
  { n: 11, label: "4 anos", runs: [{ month: 48 }, { month: 59 }, { month: 59, picture: true }] },
  { n: 12, label: "5 anos", runs: [{ month: 60 }, { month: 71 }, { month: 60, picture: true }, { month: 71, picture: true }] },
  { n: 13, label: "6 a 8 anos", runs: [{ month: 72 }, { month: 107 }] },
  { n: 14, label: "9 a 11 anos", runs: [{ month: 108 }, { month: 143 }] },
  { n: 15, label: "12 a 14 anos", runs: [{ month: 144 }, { month: 179 }] },
  { n: 16, label: "15 a 17 anos", runs: [{ month: 180 }, { month: 215 }] },
  { n: 17, label: "18 a 19 anos", runs: [{ month: 216 }, { month: 239 }] },
];
const SENTINEL = "MARCADOR_SINTETICO_FAIXA17";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const dist = ensureClientBuild(process.cwd(), "authenticated");
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function openSession(circuit) {
  const synthetic = createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true });
  const apiHandler = (request, response, path, params) => {
    if (circuit && request.method === "GET" && path === `/api/tenants/${SYNTHETIC_CLINICS.primary.id}/features`) {
      response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      response.end(JSON.stringify({
        clinicId: circuit === "wrong-clinic" ? SYNTHETIC_CLINICS.secondary.id : SYNTHETIC_CLINICS.primary.id,
        features: [{ key: "amanda_circuito_60", enabled: circuit !== "off", source: circuit === "off" ? "default" : "clinic" }],
      }));
      return true;
    }
    return synthetic(request, response, path, params);
  };
  const server = await startStaticServer(dist, { port: 0, apiHandler });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(storage => { for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value); }, ACCEPTED_FIRST_VISIT_STORAGE);
  const writes = [];
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  context.on("request", request => {
    const url = new URL(request.url());
    if (/\/api\//.test(url.pathname) && !["GET", "HEAD", "OPTIONS"].includes(request.method()) && !/\/api\/auth\//.test(url.pathname)) writes.push(`${request.method()} ${url.pathname}`);
  });
  const page = await context.newPage();
  const pageErrors = [], dialogs = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  // beforeunload é recusado (prova de confirmação ao recarregar); confirmações nativas do próprio fluxo, como descartar, são aceitas.
  page.on("dialog", dialog => { dialogs.push(dialog.type()); (dialog.type() === "beforeunload" ? dialog.dismiss() : dialog.accept()).catch(() => {}); });
  const features = circuit ? page.waitForResponse(response => new URL(response.url()).pathname.endsWith("/features")) : null;
  await page.goto(server.origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");
  await page.getByRole("heading", { name: "Amanda", exact: true }).waitFor();
  if (features) await features;
  return { server, context, page, writes, pageErrors, dialogs };
}

async function storageText(page) {
  return page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
}

async function runRound(env, band, run) {
  const { page, writes, pageErrors, dialogs } = env;
  const month = run.month;
  const panel = page.getByTestId("amanda-workspace");
  const current = page.getByTestId("amanda-step");
  const summary = page.getByTestId("amanda-review");
  const age = panel.getByLabel("Idade em meses completos");
  const btn = (name, scope = panel) => scope.getByRole("button", { name, exact: true });
  const preview = panel.getByRole("list", { name: "Sequência do roteiro" });
  const nav = current.getByRole("group", { name: "Navegar pelo roteiro" });
  const outcome = current.getByRole("radiogroup", { name: "O que aconteceu", exact: true });
  const radio = label => outcome.getByRole("radio", { name: label, exact: true });
  const swapToggle = panel.getByText("Trocar atividades, sem aumentar o tempo", { exact: true });
  const stepTitle = async () => (await current.getByRole("heading").first().innerText()).trim();
  async function waitTitleChange(previous) {
    for (let i = 0; i < 100; i++) {
      const now = await stepTitle().catch(() => "");
      if (now && now !== previous) return now;
      await page.waitForTimeout(50);
    }
    throw new Error(`a etapa não avançou a partir de "${previous}"`);
  }
  const result = { swap: "não ofertada", stimSteps: 0, steps: 0, planned: 0, childImgs: 0 };

  // 1) Início: idade, faixa neonatal, tela inicial e acessibilidade automatizada.
  await age.fill(String(month));
  if (run.neonatal) await panel.getByLabel("Faixa nos primeiros dias").selectOption(run.neonatal);
  await preview.waitFor();
  assert.equal(await btn("Iniciar roteiro").isDisabled(), false, "início habilitado para idade válida");
  const screenText = await panel.innerText();
  assert.ok(screenText.includes(band.label), `faixa exibida: "${band.label}"`);
  if (band.n === 1) {
    for (const bad of ["240", "-1", "", "12.5", "abc"]) {
      await age.fill(bad);
      assert.equal(await btn("Iniciar roteiro").isDisabled(), true, `idade "${bad}" não inicia roteiro`);
    }
    await age.fill(String(month));
    if (run.neonatal) await panel.getByLabel("Faixa nos primeiros dias").selectOption(run.neonatal);
  }
  const axeStart = (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations;
  assert.deepEqual(axeStart.map(v => v.id), [], "axe WCAG 2.1 AA na tela inicial");

  // 2) Modo por idade e troca de atividades (sem aumentar o tempo).
  const plannedTitles = await preview.getByRole("listitem").allInnerTexts();
  result.planned = plannedTitles.length;
  const swapCount = await swapToggle.count();
  if (month < 24) {
    assert.equal(swapCount, 0, "abaixo de 24 meses não há troca de atividades");
    assert.ok(screenText.includes("Observação breve com cuidador"), "abaixo de 24 meses: observação mediada, com cuidador");
  } else if (month <= 71) {
    assert.equal(swapCount, 1, "24 a 71 meses: troca de atividades disponível");
  }
  if (swapCount === 1) {
    await swapToggle.click();
    const selects = panel.locator("details select");
    const optionTexts = await panel.locator("details select option").allInnerTexts();
    if (month > 71) assert.ok(!optionTexts.some(t => /Reconhecimento Visual/.test(t)), "acima de 71 meses, sem troca pela figura do Reconhecimento Visual");
    const selectCount = await selects.count();
    if (selectCount > 0) {
      const before = await preview.getByRole("listitem").allInnerTexts();
      await selects.first().selectOption({ index: 1 });
      const after = await preview.getByRole("listitem").allInnerTexts();
      assert.equal(after.length, before.length, "troca preserva o número de etapas");
      assert.equal(after.filter((t, i) => t !== before[i]).length, 1, "troca altera exatamente uma etapa");
      await selects.first().selectOption({ index: 0 });
      assert.deepEqual(await preview.getByRole("listitem").allInnerTexts(), before, "\"Manter\" restaura a sequência original");
      result.swap = `${selectCount} alternativa(s); troca altera 1 etapa`;
    } else result.swap = "disclosure sem alternativa";
  }

  // 3) Início, registro (escolha única, limpar sem perda), pausa da equipe e teclado.
  await btn("Iniciar roteiro").tap();
  await current.waitFor({ timeout: 8000 }).catch(e => { throw new Error("[etapa não visível, ponto 1] " + e.message.split("\n")[0]); });
  await outcome.getByRole("radio").first().waitFor();
  assert.equal(await outcome.getByRole("radio").count(), 10, "dez desfechos disponíveis por etapa");
  await radio("Observado após convite").check();
  assert.equal(await outcome.locator("input:checked").count(), 1, "um único desfecho por etapa");
  await radio("Sem registro nesta etapa").check();
  assert.equal(await outcome.locator("input:checked").inputValue(), "", "\"Sem registro\" limpa o desfecho (valor vazio, sem registro)");
  await radio("Observado após convite").check();
  await radio("Observado com apoio").check();
  await current.getByLabel("Resposta observada e apoio").fill(SENTINEL);
  assert.equal((await storageText(page)).includes(SENTINEL), false, "anotação temporária fora de localStorage/sessionStorage");
  await radio("Observado após convite").check();
  const firstTitle = await stepTitle();
  await btn("Pausar roteiro").click();
  assert.equal(await current.count(), 0, "pausa da equipe oculta a etapa");
  await btn("Retomar roteiro").click();
  await current.waitFor({ timeout: 8000 }).catch(e => { throw new Error("[etapa não visível, ponto 2] " + e.message.split("\n")[0]); });
  assert.equal(await stepTitle(), firstTitle, "retomar volta à mesma etapa");
  assert.equal(await radio("Observado após convite").isChecked(), true, "pausa preserva o registro");

  // 4) Avançar, estímulo da criança (quando existe), registro das etapas e volta.
  // A figura é buscada pelo app (recognition-v3 = kawaii; recognition-v2 = sóbrio) e mostrada em blob:,
  // então o estilo é verificado pelas requisições de rede durante toda a rodada, não pelo src do <img>.
  const assetFolders = [];
  const onAsset = request => {
    const match = /\/recognition-v([23])\/[^/]+\.svg$/.exec(new URL(request.url()).pathname);
    if (match) assetFolders.push(`recognition-v${match[1]}`);
  };
  page.on("request", onAsset);
  const walk = [];
  for (let guard = 0; guard < 25; guard++) {
    const title = await stepTitle();
    const stimButton = current.getByRole("button", { name: "Mostrar estímulo à criança", exact: true });
    const hasStim = (await stimButton.count()) > 0;
    walk.push({ title, hasStim });
    if (hasStim) {
      result.stimSteps++;
      await stimButton.click();
      const child = page.getByRole("dialog", { name: "Tela da criança" });
      await child.waitFor();
      const srcs = await child.locator("img").evaluateAll(imgs => imgs.map(img => img.getAttribute("src") ?? ""));
      result.childImgs += srcs.length;
      const back = child.getByRole("button", { name: "Voltar à aplicadora", exact: true });
      await back.tap();
      await child.getByText("Segure o botão por 1 segundo.", { exact: true }).waitFor();
      assert.equal(await child.isVisible(), true, "um toque não tira a criança da tarefa");
      const box = await back.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(1300);
      await page.mouse.up();
      await child.waitFor({ state: "hidden" });
      assert.equal(await radio("Observado após convite").isChecked(), walk.length === 1, "sair da tela infantil não altera registros de outras etapas");
    }
    const next = nav.getByRole("button", { name: "Próxima etapa", exact: true });
    if ((await next.count()) === 0 || (await next.isDisabled())) break;
    await next.click();
    await waitTitleChange(title);
  }
  page.off("request", onAsset);
  result.steps = walk.length;
  assert.equal(walk.length, plannedTitles.length, `todas as ${plannedTitles.length} etapas planejadas são percorridas`);
  const stimTotal = walk.filter(w => w.hasStim).length;
  if (month < 24) {
    assert.equal(stimTotal, 0, "abaixo de 24 meses nenhuma etapa mostra estímulo à criança");
    assert.equal(result.childImgs, 0, "abaixo de 24 meses nenhuma imagem à criança");
  } else if (month <= 71) assert.ok(stimTotal >= 1, "24 a 71 meses: ao menos uma etapa com estímulo à criança");
  const folders = [...new Set(assetFolders)];
  result.assetFolders = folders.length ? folders.join("+") : "nenhuma";
  const expectedFolder = month <= 59 ? "recognition-v3" : "recognition-v2";
  if (month < 24) assert.equal(assetFolders.length, 0, "abaixo de 24 meses nenhuma figura de reconhecimento é carregada");
  else assert.ok(assetFolders.every(folder => folder === expectedFolder), `mês ${month}: figuras devem vir de ${expectedFolder} (kawaii até 59 m, sóbrio a partir de 60 m); carregado: ${result.assetFolders}`);

  // 5) Voltar etapa a etapa até a primeira (verificando títulos) e avançar pelo teclado.
  for (let i = walk.length - 2; i >= 0; i--) {
    await panel.getByRole("button", { name: "Anterior", exact: true }).click();
    assert.equal(await stepTitle(), walk[i].title, `voltar leva à etapa ${i + 1}`);
  }
  assert.equal(await radio("Observado após convite").isChecked(), true, "voltar à primeira etapa preserva o registro");
  const nextByKeyboard = nav.getByRole("button", { name: "Próxima etapa", exact: true });
  await nextByKeyboard.focus();
  await page.keyboard.press("Enter");
  if (walk.length > 1) {
    assert.equal(await waitTitleChange(walk[0].title), walk[1].title, "Enter no teclado avança a etapa");
    await panel.getByRole("button", { name: "Anterior", exact: true }).click();
    assert.equal(await stepTitle(), walk[0].title, "volta à primeira etapa antes da revisão");
  }

  // 6) Revisão parcial reversível, encerrar cedo e descarte (registro da primeira etapa).
  await btn("Encerrar e revisar").click();
  await summary.waitFor();
  assert.ok((await summary.innerText()).includes("Observado após convite"), "revisão mostra o registro parcial");
  await btn("Voltar ao roteiro sem descartar").click();
  // A revisão devolve ao roteiro PAUSADO: retomar é ação explícita (mesmo fluxo de tests/e2e/amanda.mjs).
  await btn("Retomar roteiro").click();
  await current.waitFor({ timeout: 8000 }).catch(e => { throw new Error("[etapa não visível, ponto 3] " + e.message.split("\n")[0]); });
  assert.equal(await radio("Observado após convite").isChecked(), true, "revisão reversível preserva o registro");
  await btn("Encerrar e revisar").click();
  await summary.waitFor();
  // Recarregar com sessão ativa precisa pedir confirmação (beforeunload), sem perda silenciosa.
  dialogs.length = 0;
  await Promise.race([page.reload().catch(() => {}), page.waitForTimeout(4000)]);
  assert.ok(dialogs.includes("beforeunload"), "recarregar com sessão ativa pede confirmação (beforeunload)");
  await summary.waitFor();
  await btn("Descartar e iniciar outro roteiro").click();
  // Descarte pede confirmação na página (dossiê item 11), sem window.confirm.
  await btn("Descartar e iniciar outro", page).click();
  await age.waitFor();
  assert.equal(await current.count(), 0, "descarte encerra a etapa");
  assert.equal((await storageText(page)).includes(SENTINEL), false, "descarte não deixa anotação no armazenamento");

  // 7) Tamanhos de tela sem rolagem horizontal; sem escrita de API; sem erro de página.
  for (const viewport of [{ width: 320, height: 640 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, `sem rolagem horizontal em ${viewport.width} px (sobra ${overflow} px)`);
  }
  assert.deepEqual(writes, [], "nenhuma escrita de API durante a aplicação");
  assert.deepEqual(pageErrors, [], "sem erro de página");
  return result;
}

// Rodada com a troca pela prancha do Reconhecimento Visual (24–71 m): a figura mostrada à criança
// precisa seguir o estilo do mês completo — kawaii até 59 meses, sóbrio a partir de 60.
async function runPictureRound(env, band, run) {
  const { page, writes, pageErrors } = env;
  const month = run.month;
  const panel = page.getByTestId("amanda-workspace");
  const current = page.getByTestId("amanda-step");
  const age = panel.getByLabel("Idade em meses completos");
  const btn = name => panel.getByRole("button", { name, exact: true });
  const preview = panel.getByRole("list", { name: "Sequência do roteiro" });
  const nav = current.getByRole("group", { name: "Navegar pelo roteiro" });
  await age.fill(String(month));
  await preview.waitFor();
  await panel.getByText("Trocar atividades, sem aumentar o tempo", { exact: true }).click();
  const selects = panel.locator("details select");
  let picked = false;
  for (let i = 0; i < await selects.count(); i++) {
    const index = await selects.nth(i).locator("option").evaluateAll(opts => opts.findIndex(o => /Reconhecimento Visual/.test(o.textContent ?? "")));
    if (index > 0) { await selects.nth(i).selectOption({ index }); picked = true; break; }
  }
  assert.ok(picked, "a troca pela prancha do Reconhecimento Visual é oferecida nesta faixa");
  assert.ok((await preview.innerText()).includes("Prancha de figuras"), "a sequência mostra a prancha escolhida");
  await btn("Iniciar roteiro").tap();
  await current.waitFor({ timeout: 8000 });
  const expected = month <= 59 ? "recognition-v3" : "recognition-v2";
  // O SVG é buscado pelo app (recognition-v3 = kawaii; recognition-v2 = sóbrio) e depois mostrado em blob:
  // por isso o estilo é lido nas requisições feitas durante a etapa, não no atributo src da imagem.
  const assetRequests = [];
  const onRequest = request => { if (/\/recognition-v[23]\/[^/]+\.svg$/.test(new URL(request.url()).pathname)) assetRequests.push(new URL(request.url()).pathname); };
  page.on("request", onRequest);
  let checked = 0, figures = [];
  const expectedFolder = month <= 59 ? "recognition-v3" : "recognition-v2";
  for (let guard = 0; guard < 25; guard++) {
    const mark = assetRequests.length;
    const title = (await current.getByRole("heading").first().innerText()).trim();
    const stimButton = current.getByRole("button", { name: "Mostrar estímulo à criança", exact: true });
    if (/Prancha de figuras|Reconhecimento Visual/.test(await current.innerText()) && (await stimButton.count()) > 0) {
      await stimButton.click();
      const child = page.getByRole("dialog", { name: "Tela da criança" });
      await child.waitFor();
      await page.waitForTimeout(400);
      const folders = assetRequests.slice(mark).map(p => p.split("/").find(part => /^recognition-v[23]$/.test(part)));
      assert.ok(folders.length > 0, `prancha com figura carregada (mês ${month}, etapa "${title}")`);
      assert.ok(folders.every(folder => folder === expectedFolder), `mês ${month}: figura deve vir de ${expectedFolder} (kawaii até 59 m, sóbrio a partir de 60 m); carregado: ${[...new Set(folders)].join(", ")}`);
      figures.push(...assetRequests.slice(mark).map(p => p.split("/").pop()));
      checked++;
      const back = child.getByRole("button", { name: "Voltar à aplicadora", exact: true });
      await back.tap();
      await child.getByText("Segure o botão por 1 segundo.", { exact: true }).waitFor();
      const box = await back.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(1300);
      await page.mouse.up();
      await child.waitFor({ state: "hidden" });
    }
    const next = nav.getByRole("button", { name: "Próxima etapa", exact: true });
    if ((await next.count()) === 0 || (await next.isDisabled())) break;
    await next.click();
    for (let i = 0; i < 100; i++) {
      const now = (await current.getByRole("heading").first().innerText()).trim();
      if (now !== title) break;
      await page.waitForTimeout(50);
    }
  }
  page.off("request", onRequest);
  assert.ok(checked > 0, "a etapa da prancha tem tela da criança com figura");
  assert.deepEqual(writes, [], "nenhuma escrita de API");
  assert.deepEqual(pageErrors, [], "sem erro de página");
  return { swap: "prancha escolhida", picture: checked, figures: [...new Set(figures)].join(" ") };
}

async function checkCircuitPilot() {
  for (const state of ["off", "wrong-clinic", "on"]) {
    const env = await openSession(state);
    const { page, writes, pageErrors } = env;
    try {
      const panel = page.getByTestId("amanda-workspace");
      const pilot = page.getByTestId("amanda-circuito-60");
      await page.setViewportSize({ width: 320, height: 640 });
      await panel.getByLabel("Idade em meses completos").fill("24");
      await panel.getByRole("list", { name: "Sequência do roteiro" }).waitFor();
      if (state !== "on") {
        assert.equal(await pilot.count(), 0, `Circuito indisponível: ${state}`);
        continue;
      }
      await pilot.waitFor();
      assert.equal(await pilot.getByRole("heading", { level: 3 }).count(), 6);
      await pilot.getByTestId("amanda-circuito-motor-grosso").getByText(/aguardando decisão clínica/).waitFor();
      await pilot.getByRole("checkbox", { name: "Sono diferente do habitual" }).check();
      const checked = await new AxeBuilder({ page }).include('[data-testid="amanda-circuito-60"]').withTags(WCAG).analyze();
      assert.deepEqual(checked.violations.map(item => item.id), []);
      assert.ok(await pilot.evaluate(element => element.scrollWidth <= element.clientWidth + 1), "painel não transborda em 320 px");
      await panel.getByRole("button", { name: "Iniciar roteiro", exact: true }).click();
      assert.equal(await pilot.count(), 0, "painel de planejamento não aparece durante estímulo");
      await panel.getByRole("button", { name: "Encerrar e revisar", exact: true }).click();
      await pilot.getByText(/Contexto informado: Sono diferente do habitual/).waitFor();
      await pilot.getByText(/Etapa não alcançada/).first().waitFor();
      assert.doesNotMatch(await storageText(page), /Sono diferente do habitual|amanda_circuito_60/);
      assert.deepEqual(writes, []);
      assert.deepEqual(pageErrors, []);
    } finally {
      await env.context.close();
      await env.server.close();
    }
  }
  console.log("Circuito 60: off, clínica divergente e on; preparo/revisão temporários, axe e 320 px OK.");
}

const rows = [];
let failed = 0;
try {
  await checkCircuitPilot();
  const only = process.env.AMANDA_17_ONLY ? process.env.AMANDA_17_ONLY.split(",").map(Number) : null;
  for (const band of BANDS.filter(b => !only || only.includes(b.n))) {
    for (const run of band.runs) {
      if (process.env.AMANDA_17_PICTURE === "only" && !run.picture) continue;
      if (process.env.AMANDA_17_PICTURE !== "only" && process.env.AMANDA_17_PICTURE === "none" && run.picture) continue;
      const started = Date.now();
      const label = `faixa ${band.n} · ${run.month} m${run.neonatal ? ` (${run.neonatal})` : ""}${run.picture ? " · prancha" : ""}`;
      const env = await openSession();
      try {
        const detail = run.picture ? await runPictureRound(env, band, run) : await runRound(env, band, run);
        rows.push({ band: band.n, label: band.label, month: run.month, neonatal: run.neonatal ?? "", status: "OK", ms: Date.now() - started, ...detail });
        console.log(`OK    ${label} · ${detail.planned ?? detail.figures ? (detail.planned ?? "prancha") : "-"} etapas · estímulo em ${detail.stimSteps ?? detail.picture} · troca: ${detail.swap}`);
      } catch (error) {
        failed++;
        // Estado visível no ponto da falha (texto do painel), para diagnóstico sem depurar à mão.
        const state = await env.page.getByTestId("amanda-workspace").innerText({ timeout: 2000 }).then(t => t.replace(/\s+/g, " ").slice(0, 500)).catch(() => "(painel indisponível)");
        const message = String(error.message).slice(0, 700).replace(/\s+/g, " ");
        rows.push({ band: band.n, label: band.label, month: run.month, neonatal: run.neonatal ?? "", status: "FAIL", ms: Date.now() - started, error: message, state });
        console.log(`FAIL  ${label} · ${message}\n      estado: ${state}`);
      } finally {
        await env.context.close().catch(() => {});
        await env.server.close().catch(() => {});
      }
    }
  }
} finally {
  await browser.close();
}

const summary = { total: rows.length, ok: rows.length - failed, failed, bands: BANDS.length, rows };
const out = resolve(process.env.AMANDA_17_REPORT ?? "amanda-17-faixas-report.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(summary, null, 2));
console.log(`Amanda 17 faixas: ${summary.ok}/${summary.total} rodadas OK em ${BANDS.length} faixas. Relatório: ${out}`);
if (failed) process.exitCode = 1;
