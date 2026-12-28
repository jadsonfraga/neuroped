// Prova de navegador da NeuroPed COGNITIVA com API sintética (sem dado real).
// Cobre: chave por clínica desligada (nada oferecido), uma atividade jogada de
// ponta a ponta em cada um dos 8 núcleos, gravação no prontuário com o
// contrato idempotente, comparação longitudinal, observação mediada abaixo de
// 3 anos, acessibilidade (axe) e ausência de transbordo no celular.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { startStaticServer, auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dir = process.env.COGNITIVA_ARTIFACT_DIR || "/tmp/cognitiva";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const errors = [];
const covered = [];

async function openApp(scenario) {
  const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi(scenario) });
  const context = await browser.newContext({ viewport: { width: 1180, height: 920 } });
  await context.addInitScript((storage) => { for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value); }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(`${server.origin}/#/cognitiva`);
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  return { server, context, page };
}

async function axe(page, selector, name) {
  const audit = await new AxeBuilder({ page }).include(selector).analyze();
  await writeFile(`${dir}/${name}-axe.json`, JSON.stringify(audit.violations, null, 2));
  assert.deepEqual(audit.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })), [], `${name}: axe`);
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}

const runner = (page) => page.locator(".cg-runner");
async function startActivity(page, id) {
  await page.locator(`[data-activity="${id}"]`).click();
  await runner(page).waitFor();
  await page.getByTestId("cg-intro").waitFor();
  await page.locator(".cg-start").click();
}

async function answerChoicesUntilResult(page, chooser = () => 0) {
  for (let guard = 0; guard < 60; guard++) {
    if (await page.getByTestId("cg-result").count()) return;
    const story = page.getByTestId("cg-story");
    if (await story.count()) {
      await story.locator(".cg-big-button").click();
      continue;
    }
    const choice = page.getByTestId("cg-choice");
    await choice.waitFor({ timeout: 10_000 });
    const options = choice.locator(".cg-options .cg-option");
    const count = await options.count();
    await options.nth(chooser(count, guard) % count).click();
  }
  await page.getByTestId("cg-result").waitFor();
}

async function saveAndCheck(page, activityId) {
  const request = page.waitForRequest((req) => req.url().includes("/api/live/events") && req.method() === "POST");
  await page.getByRole("button", { name: "Gravar no prontuário" }).click();
  const body = JSON.parse((await request).postData() ?? "{}");
  await page.getByText("Gravação confirmada no prontuário.").waitFor();
  assert.equal(body.eventType, "observation");
  assert.equal(body.provenanceSource, "clinician");
  assert.equal(body.payload.findingStatus, "not_assessed");
  assert.equal(body.payload.cognitiva.activityId, activityId);
  assert.equal(body.payload.cognitiva.validation, "nao_validado_psicometricamente");
  assert.match(body.sourceRecordReference, /^npcg-save-v1-[0-9a-f-]{36}-0$/);
  assert.match(body.payload.valueText, /Não validado psicometricamente/);
  assert.ok(!/percentil \d|\bQI\b/.test(JSON.stringify(body)), "registro sem saída normativa");
  covered.push(activityId);
  return body;
}

const back = (page) => page.getByRole("button", { name: "← Voltar às atividades" }).click();

try {
  // 1) Chave desligada: nada é oferecido.
  {
    const { server, context, page } = await openApp({ clinicFeatures: { cognitiva: false } });
    await page.getByTestId("cg-disabled").waitFor({ timeout: 45_000 });
    assert.equal(await page.locator("[data-activity]").count(), 0, "sem atividades com a chave desligada");
    await axe(page, ".cg-page", "01-desligada");
    await context.close();
    await server.close();
  }

  // 2) Chave ligada: uma atividade por núcleo, com gravação e histórico.
  const { server, context, page } = await openApp({ clinicFeatures: { cognitiva: true }, persistLiveEvents: true });
  await page.getByTestId("cg-page").waitFor({ timeout: 45_000 });
  // Idade manual: um campo inválido não vira outra faixa nem libera atividades.
  const anosDemo = page.getByLabel("Anos completos", { exact: true });
  const mesesDemo = page.getByLabel("Meses adicionais", { exact: true });
  await anosDemo.fill("8");
  await mesesDemo.fill("11");
  assert.match(await page.getByTestId("cg-band").innerText(), /6 a 8 anos/);
  for (const meses of ["12", "99"]) {
    await mesesDemo.fill(meses);
    assert.equal(await page.getByTestId("cg-band").count(), 0, `idade inválida: ${meses} meses não define faixa`);
    assert.equal(await page.locator("[data-activity]").count(), 0, "sem atividades até corrigir os meses");
    assert.equal(await mesesDemo.getAttribute("aria-invalid"), "true", "erro associado ao campo");
    await page.getByRole("alert").filter({ hasText: "Informe de 0 a 11 meses adicionais." }).waitFor();
  }
  await mesesDemo.fill("0");
  assert.match(await page.getByTestId("cg-band").innerText(), /6 a 8 anos/);
  assert.ok(await page.locator("[data-activity]").count() > 0, "corrigir o campo restaura as atividades");
  await anosDemo.fill("");

  await axe(page, ".cg-page", "02-inicio");
  // Busca visual: teclas numéricas e espaço entram pelo mesmo caminho do toque.
  await page.getByLabel("Anos completos", { exact: true }).fill("7");
  await page.getByLabel("Forma de resposta", { exact: true }).selectOption("teclado");
  await startActivity(page, "caca-estrelas");
  const gridBusca = page.getByTestId("cg-search");
  const figuraUm = gridBusca.getByRole("button", { name: "Figura 1", exact: true });
  const figuraDez = gridBusca.getByRole("button", { name: "Figura 10", exact: true });
  assert.equal(await figuraUm.getAttribute("aria-pressed"), "false");
  await figuraUm.press("1");
  assert.equal(await figuraUm.getAttribute("aria-pressed"), "true", "tecla 1 responde pela primeira figura no modo teclado");
  await figuraDez.press("Space");
  assert.equal(await figuraDez.getAttribute("aria-pressed"), "true", "Espaço ainda alcança figuras acima de 9");
  await page.getByRole("button", { name: "⏹ Encerrar" }).click();
  await page.getByRole("button", { name: "Confirmar encerramento" }).click();
  await page.getByTestId("cg-result").waitFor();
  assert.equal(await page.getByRole("button", { name: "Gravar no prontuário" }).count(), 0, "sem gravação no modo demonstração");
  await back(page);
  await page.getByLabel("Forma de resposta", { exact: true }).selectOption("toque");

  await page.getByLabel("Paciente").selectOption({ label: "Paciente Sintético Alfa" });
  await page.getByTestId("cg-band").waitFor();
  assert.match(await page.getByTestId("cg-band").innerText(), /9 a 11 anos/);
  assert.equal(await page.locator('[data-activity="brincar-junto"]').count(), 0, "observação mediada não aparece aos 9 anos");
  await axe(page, ".cg-page", "03-atividades-9-anos");

  // Núcleo visuoespacial — Arquiteto de Formas (escolha), duas vezes para o histórico.
  await startActivity(page, "arquiteto-formas");
  await axe(page, ".cg-runner", "04-runner-arquiteto");
  await answerChoicesUntilResult(page);
  await page.getByTestId("cg-summary").waitFor();
  await saveAndCheck(page, "arquiteto-formas");
  await back(page);
  await startActivity(page, "arquiteto-formas");
  await answerChoicesUntilResult(page, (count, i) => i + 1);
  await page.getByTestId("cg-history").locator("table tbody tr").first().waitFor({ timeout: 10_000 });
  assert.ok(await page.getByTestId("cg-history").locator("table tbody tr").count() >= 1, "comparação longitudinal lista a aplicação anterior");
  await axe(page, ".cg-page", "05-resultado-historico");
  await saveAndCheck(page, "arquiteto-formas");
  await back(page);

  // Núcleo memória — Histórias Perdidas (história + perguntas).
  await startActivity(page, "historias-perdidas");
  await page.getByTestId("cg-story").waitFor();
  await answerChoicesUntilResult(page);
  await saveAndCheck(page, "historias-perdidas");
  await back(page);

  // Núcleo linguagem — Detetive Social.
  await startActivity(page, "detetive-social");
  await answerChoicesUntilResult(page);
  await saveAndCheck(page, "detetive-social");
  await back(page);

  // Núcleo leitura e números — Ilha dos Números, com auxílio registrado no 1º ensaio.
  await startActivity(page, "ilha-numeros");
  await page.getByLabel("Auxílio no próximo ensaio").selectOption("demonstracao");
  await answerChoicesUntilResult(page);
  const numbers = await saveAndCheck(page, "ilha-numeros");
  assert.equal(numbers.payload.cognitiva.trials[0].assistance, "demonstracao");
  assert.ok(numbers.payload.cognitiva.trials.slice(1).every((trial) => trial.assistance === "nenhum"), "auxílio vale só para o ensaio seguinte");
  await back(page);

  // Núcleo inibição e flexibilidade — Fábrica de Poções (mudança de regra).
  await startActivity(page, "fabrica-pocoes");
  for (let guard = 0; guard < 80; guard++) {
    if (await page.getByTestId("cg-result").count()) break;
    if (await page.getByTestId("cg-switch-announce").count()) {
      await page.getByRole("button", { name: "Entendi ➜" }).click();
      continue;
    }
    const stage = page.getByTestId("cg-switch");
    await stage.waitFor({ timeout: 10_000 });
    const rule = (await stage.locator(".cg-rule-chip").innerText()).includes("COR") ? "cor" : "forma";
    const card = await stage.locator(".cg-stimulus").getAttribute("aria-label");
    // Caldeirão 1 = estrela vermelha; caldeirão 2 = lua azul.
    const bin = rule === "cor" ? (card.includes("vermelha") ? 1 : 2) : (card.startsWith("estrela") ? 1 : 2);
    await stage.getByRole("button", { name: new RegExp(`^Caldeirão ${bin}:`) }).click();
  }
  await page.getByTestId("cg-result").waitFor();
  assert.match(await page.getByTestId("cg-summary").innerText(), /Antes e depois da mudança de regra/);
  const switchBody = await saveAndCheck(page, "fabrica-pocoes");
  assert.ok(new Set(switchBody.payload.cognitiva.trials.map((trial) => trial.rulePhase)).size >= 2);
  await back(page);

  // Núcleo atenção — Caça às Estrelas (busca) e Pega-Vagalume (tempo de reação).
  await startActivity(page, "caca-estrelas");
  for (let round = 0; round < 2; round++) {
    const stage = page.getByTestId("cg-search");
    await stage.waitFor();
    const cells = stage.locator(".cg-cell");
    const total = await cells.count();
    for (let i = 0; i < total; i++) if ((await cells.nth(i).innerText()).trim() === "⭐") await cells.nth(i).click();
    await stage.getByRole("button", { name: "Pronto ✔" }).click();
  }
  await page.getByTestId("cg-result").waitFor();
  const search = await saveAndCheck(page, "caca-estrelas");
  assert.ok(search.payload.cognitiva.trials.every((trial) => trial.outcome === "acerto"), "todas as estrelas encontradas");
  await back(page);

  await startActivity(page, "pega-vagalume");
  for (let guard = 0; guard < 40; guard++) {
    if (await page.getByTestId("cg-result").count()) break;
    const windowEl = page.locator('.cg-stream-window[data-visible="1"]');
    try {
      await windowEl.waitFor({ timeout: 6_000 });
    } catch {
      continue;
    }
    await page.locator(".cg-stream-button").click();
  }
  await page.getByTestId("cg-result").waitFor({ timeout: 60_000 });
  const stream = await saveAndCheck(page, "pega-vagalume");
  assert.ok(stream.payload.cognitiva.trials.filter((trial) => trial.outcome === "acerto").length >= 1, "respostas registradas com tempo");
  await back(page);

  // Núcleo executivas — Supermercado Virtual (lista + cupom).
  await startActivity(page, "supermercado");
  await page.getByTestId("cg-shelves-list").waitFor();
  const list = (await page.locator(".cg-list-item").allInnerTexts()).map((text) => text.replace(/^\S+\s/, "").trim());
  await page.getByRole("button", { name: "Já guardei! Ir às compras 🛒" }).click();
  for (let shelf = 0; shelf < 10; shelf++) {
    if (await page.getByTestId("cg-result").count()) break;
    const stage = page.getByTestId("cg-shelves");
    await stage.waitFor();
    for (const label of list) {
      const item = stage.getByRole("button", { name: label, exact: true });
      if (await item.count()) await item.click();
    }
    if (await stage.locator(".cg-coupon").count()) await stage.getByRole("button", { name: "🎟️ Usar cupom" }).click();
    await stage.getByRole("button", { name: "Próximo corredor ➜" }).click();
  }
  await page.getByTestId("cg-result").waitFor();
  const shop = await saveAndCheck(page, "supermercado");
  assert.ok(shop.payload.cognitiva.trials.every((trial) => trial.outcome === "acerto"), "lista e cupons completos");
  await back(page);

  // Interrupção com motivo registrado.
  await startActivity(page, "oceano-rimas");
  await page.getByRole("button", { name: "⏹ Encerrar" }).click();
  await page.getByLabel("Motivo").selectOption("cansaco_ou_desregulacao");
  await page.getByRole("button", { name: "Confirmar encerramento" }).click();
  await page.getByTestId("cg-result").waitFor();
  const stopped = await saveAndCheck(page, "oceano-rimas");
  assert.equal(stopped.payload.cognitiva.phase, "interrompida");
  assert.equal(stopped.payload.cognitiva.stopReason, "cansaco_ou_desregulacao");
  await back(page);

  // Celular: execução sem transbordo horizontal.
  await page.setViewportSize({ width: 390, height: 844 });
  await startActivity(page, "detetive-social");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "sem transbordo no celular");
  await axe(page, ".cg-runner", "06-runner-celular");
  await page.getByRole("button", { name: "⏹ Encerrar" }).click();
  await page.getByRole("button", { name: "Confirmar encerramento" }).click();
  await page.getByTestId("cg-result").waitFor();
  await back(page);
  await page.setViewportSize({ width: 1180, height: 920 });

  // 3) Abaixo de 3 anos (demonstração): só observação mediada, sem gravação.
  await page.getByLabel("Paciente").selectOption({ label: "Demonstração (sem paciente, não grava)" });
  await page.getByLabel("Anos completos").fill("1");
  await page.getByLabel("Meses adicionais").fill("8");
  assert.match(await page.getByTestId("cg-band").innerText(), /18 a 23 meses.*só observação mediada/s);
  assert.equal(await page.locator('[data-activity="patrulha-espacial"]').count(), 0, "sem tarefa em tela abaixo de 3 anos");
  await startActivity(page, "brincar-junto");
  const observe = page.getByTestId("cg-observe");
  await observe.waitFor();
  const groups = observe.locator("fieldset.cg-observe-item");
  for (let i = 0; i < await groups.count(); i++) await groups.nth(i).getByLabel("Observado", { exact: true }).check();
  await axe(page, ".cg-runner", "07-observacao-mediada");
  await observe.getByRole("button", { name: "Concluir observação" }).click();
  await page.getByTestId("cg-result").waitFor();
  assert.equal(await page.getByRole("button", { name: "Gravar no prontuário" }).count(), 0, "demonstração não grava");
  await page.getByText("Demonstração sem paciente: este registro não é gravado.").waitFor();
  covered.push("brincar-junto");

  await context.close();
  await server.close();
  assert.deepEqual(errors, [], "sem erro de página");
  const nuclei = new Set(["inicial", "atencao", "inibicao", "memoria", "visuoespacial", "linguagem", "academico", "executivas"]);
  const byActivity = { "brincar-junto": "inicial", "caca-estrelas": "atencao", "pega-vagalume": "atencao", "fabrica-pocoes": "inibicao", "historias-perdidas": "memoria", "arquiteto-formas": "visuoespacial", "detetive-social": "linguagem", "ilha-numeros": "academico", "oceano-rimas": "academico", supermercado: "executivas" };
  assert.deepEqual(new Set(covered.map((id) => byActivity[id])), nuclei, "uma atividade por núcleo");
  await writeFile(`${dir}/cobertura.json`, JSON.stringify({ covered: [...new Set(covered)] }, null, 2));
  console.log(`cognitiva e2e ok: ${[...new Set(covered)].join(", ")}`);
} finally {
  await browser.close();
}
