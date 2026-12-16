import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const dist = process.env.SOCIAL_MIND_TEST_DIST || ensureClientBuild(repoRoot, "open");
const artifacts = process.env.SOCIAL_MIND_UI_ARTIFACT_DIR;
if (artifacts) await mkdir(artifacts, { recursive: true });
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());

try {
  const context = await browser.newContext({ viewport: { width: 320, height: 740 } });
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${server.origin}/#/social-mind?socialMind=1&months=48`);
  await page.waitForLoadState("networkidle");
  if (await page.locator("#login-email").count()) {
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  }

  const workspace = page.getByTestId("social-mind");
  await workspace.waitFor();
  const age = workspace.getByLabel("Idade cronológica em meses");
  assert.equal(await age.inputValue(), "48");
  await workspace.getByTestId("assistant-first-action").getByText("4 anos", {exact:true}).waitFor();
  assert.equal(await workspace.getByRole("button", { name: "Selecionar tarefa", exact: true }).count(), 16);
  await age.fill("47");
  await workspace.getByText("36–47 meses", { exact: true }).waitFor();
  await age.fill("23");
  await workspace.getByText("12–23 meses", { exact: true }).waitFor();
  assert.equal(await workspace.getByRole("button", { name: "Selecionar tarefa", exact: true }).count(), 8);
  await age.fill("48");
  await workspace.getByText("48–59 meses", { exact: true }).waitFor();

  const support = workspace.getByLabel("Nível de suporte");
  await support.selectOption("level-1");
  assert.equal(await workspace.getByRole("button", { name: "Selecionar tarefa", exact: true }).count(), 16);
  await support.selectOption("level-2");
  assert.equal(await workspace.getByRole("button", { name: "Selecionar tarefa", exact: true }).count(), 16);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "painel cabe em 320 px");
  if (artifacts) {
    await page.setViewportSize({ width: 1280, height: 960 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: resolve(artifacts, "01-painel-profissional.png") });
    await page.setViewportSize({ width: 320, height: 740 });
  }

  await workspace.getByRole("button", { name: "Usar tarefa sugerida", exact: true }).waitFor();
  await workspace.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Qual dos dois?", exact: true }) })
    .getByRole("button", { name: "Selecionar tarefa", exact: true }).click();
  await workspace.getByRole("heading", { name: "Brincadeira mediada fora da tela", exact: true }).waitFor();
  await workspace.getByText("Duas fichas redondas grandes, de cores ou texturas diferentes.", { exact: false }).waitFor();
  assert.equal(await workspace.getByRole("button", { name: "Abrir tela da criança", exact: true }).count(), 0);
  await workspace.getByRole("button", { name: "Preparar sessão", exact: true }).click();
  await workspace.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "O laço no cesto", exact: true }) })
    .getByRole("button", { name: "Selecionar tarefa", exact: true }).click();
  const handoffCode = (await workspace.getByTestId("social-mind-handoff-code").innerText()).trim();
  assert.match(handoffCode, /^\d{6}$/);
  await workspace.getByLabel("Mediação e pistas").fill("Leitura feita pela assistente sintética.");
  await workspace.getByRole("button", { name: "Abrir tela da criança", exact: true }).press("Enter");
  const child = page.getByTestId("social-mind-child");
  await child.waitFor();
  assert.equal(await workspace.count(), 0, "a área clínica é desmontada inteiramente");
  assert.equal(await child.getByText(handoffCode, { exact: true }).count(), 0, "o código não é renderizado na atividade");
  assert.doesNotMatch(await child.innerText(), /gabarito|resposta esperada|pontuação|incorret/i);
  assert.equal(await child.getByRole("heading", { name: "Vamos ver uma história" }).count(), 1);
  await child.getByRole("button", { name: "Experimentar o toque", exact: true }).click();
  await child.getByRole("button", { name: "Tocar na folha", exact: true }).click();
  await child.getByText("Toque recebido.", { exact: true }).waitFor();
  await child.getByRole("button", { name: "Voltar à história", exact: true }).click();
  await child.getByText("Cena 1 de 2", { exact: true }).waitFor();
  const nextScene = await child.getByRole("button", { name: "Avançar cena", exact: true }).boundingBox();
  assert.ok(nextScene && nextScene.y + nextScene.height <= 740, "a ação principal aparece sem rolagem no primeiro quadro em 320 px");
  if (artifacts) await page.screenshot({ path: resolve(artifacts, "02-atividade-infantil-320px.png") });
  await child.getByRole("button", { name: "Baixa estimulação", exact: true }).click();
  assert.equal(await child.getByRole("button", { name: "Baixa estimulação", exact: true }).getAttribute("aria-pressed"), "true");
  await page.evaluate(() => { document.documentElement.style.fontSize = "32px"; });
  assert.ok(await child.evaluate((surface) => surface.scrollWidth <= surface.clientWidth + 1), "a atividade cabe em 320 px com zoom de texto de 200%");
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  const childAxe = await new AxeBuilder({ page }).include('[data-testid="social-mind-child"]').analyze();
  assert.deepEqual(childAxe.violations.map((violation) => violation.id), []);
  await child.getByRole("button", { name: "Avançar cena", exact: true }).press("Enter");
  await child.getByText("Cena 2 de 2", { exact: true }).waitFor();
  await child.getByRole("button", { name: "Ver pergunta", exact: true }).press("Enter");
  await child.getByText("Toque ou mostre a caixa que a Lia pediu.", { exact: true }).waitFor();
  await child.getByRole("button", { name: "Voltar uma cena", exact: true }).click();
  await child.getByText("Cena 2 de 2", { exact: true }).waitFor();
  await child.getByRole("button", { name: "Ver pergunta", exact: true }).click();
  const option = child.getByRole("group", { name: "Opções de resposta" }).getByRole("button", { name: "A caixa de laço liso do cesto", exact: true });
  await option.press("Enter");
  assert.equal(await option.getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Escape");
  await child.getByRole("heading", { name: "Atividade em pausa" }).waitFor();
  assert.equal(await workspace.count(), 0, "o intervalo ainda protege a área clínica");
  await child.getByRole("button", { name: "Continuar", exact: true }).click();
  await child.getByRole("button", { name: "Concluir história", exact: true }).click();
  const code = child.getByLabel("Código profissional");
  await code.fill(handoffCode === "111111" ? "222222" : "111111");
  await child.getByRole("button", { name: "Abrir painel do profissional", exact: true }).click();
  await child.getByRole("alert").filter({ hasText: "Código profissional inválido" }).waitFor();
  assert.equal(await workspace.count(), 0, "um código incorreto não revela a área profissional");
  await code.fill(handoffCode);
  await child.getByRole("button", { name: "Abrir painel do profissional", exact: true }).click();
  await workspace.waitFor();
  assert.equal(await workspace.getByLabel("Resposta apresentada").inputValue(), "A caixa de laço liso do cesto");
  assert.equal(await workspace.getByLabel("Modalidade apresentada").inputValue(), "visual");
  await workspace.getByText("Cenas revistas na tela · 1", { exact: true }).waitFor();
  assert.equal(await workspace.getByLabel("Mediação e pistas").inputValue(), "Leitura feita pela assistente sintética.");

  await workspace.getByRole("combobox", { name: "Resultado da tarefa" }).selectOption("independent");
  await workspace.getByRole("combobox", { name: /Resultado do controle/ }).first().selectOption("fail");
  assert.equal(await workspace.getByRole("combobox", { name: "Resultado da tarefa" }).inputValue(), "not-evaluable");
  await workspace.getByLabel("Resposta apresentada").fill("Registro sintético do teste de interface.");
  await workspace.getByRole("button", { name: "Salvar registro", exact: true }).click();
  await workspace.getByRole("button", { name: /Revisar registros/ }).click();
  await workspace.getByRole("button", { name: "Reabrir tarefa", exact: true }).click();
  assert.equal(await workspace.getByLabel("Resposta apresentada").inputValue(), "Registro sintético do teste de interface.");
  assert.equal(await workspace.getByRole("combobox", { name: /Resultado do controle/ }).first().inputValue(), "fail");
  assert.equal(await workspace.getByRole("button", { name: "Marcar como não aplicada" }).isDisabled(), true);
  await workspace.getByRole("combobox", { name: "Resultado da tarefa" }).selectOption("refused");
  assert.equal(await workspace.getByRole("combobox", { name: "Resultado da tarefa" }).inputValue(), "refused", "recusa permanece distinta da falha em controles");
  await workspace.getByRole("button", { name: /Revisar registros/ }).click();
  await workspace.getByRole("heading", { name: "Rascunhos da sessão" }).waitFor();
  const report = workspace.getByTestId("social-mind-record");
  assert.equal(await report.count(), 0, "o prontuário fica indisponível enquanto houver alterações não salvas");
  await workspace.getByRole("button", { name: "Descartar rascunho", exact: true }).click();
  await page.getByRole("button", { name: "Descartar alterações", exact: true }).click();
  await report.waitFor();
  // Uma tarefa registrada: as omitidas ficam fora do total e aparecem rotuladas como não aplicadas.
  assert.match(await report.getByTestId("clinical-report-count").innerText(), /^1 item registrado · \d+ não aplicados?$/);
  assert.equal(await report.locator('[data-item-kind="answer"]').count(), 1);
  assert.equal(await report.locator('[data-item-kind="context"]').count(), 1);
  assert.ok(await report.locator('[data-item-kind="not_applied"]').count() > 0);
  await workspace.getByRole("button", { name: "Reabrir tarefa", exact: true }).click();
  assert.equal(await workspace.getByRole("combobox", { name: "Resultado da tarefa" }).inputValue(), "not-evaluable");
  assert.deepEqual(errors, []);
  console.log("[social-mind] faixa e suporte, tela infantil, axe e registro de controles verificados.");
} finally {
  await browser.close();
  await server.close();
}
