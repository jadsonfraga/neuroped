import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dist = ensureClientBuild(process.cwd(), "authenticated");
const browser = await chromium.launch(auditBrowserLaunchOptions());
async function open(role) {
  const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: role }) });
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.goto(server.origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");
  return { server, context, page };
}

let operator, reader;
try {
  operator = await open("operator");
  const { page, context } = operator;
  const writes = [], errors = [];
  let acceptDialog = true;
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => acceptDialog ? dialog.accept() : dialog.dismiss());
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
  async function reset() {
    await button("Encerrar e revisar").click();
    await button("Descartar e iniciar outro roteiro").click();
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
  await current.getByText("Uma voz familiar", { exact: true }).last().click();
  await current.getByRole("button", { name: "Ver figuras do roteiro da equipe" }).click();
  await page.getByRole("dialog").getByText("Somente para a equipe: não exiba a tela à criança.").waitFor();
  await page.getByRole("button", { name: "Fechar roteiro" }).click();
  await reset();

  await age.fill("24");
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
  await button("Pular sem aplicar").click();
  await current.getByRole("heading", { name: "Ache a figura igual" }).waitFor();
  await current.getByText("Prepare:", { exact: true }).waitFor();
  await button("Mostrar estímulo à criança").click();
  const matching = page.getByRole("dialog", { name: "Tela da criança" });
  await matching.getByText("Modelo", { exact: true }).waitFor();
  assert.equal(await matching.getByText("🐱", { exact: true }).count(), 2, "um modelo, uma alternativa igual");
  await matching.getByRole("button", { name: "Voltar à aplicadora" }).click();
  await current.getByLabel("Apoio oferecido").selectOption("Mediação de acesso à resposta");
  assert.equal(await button("Pular sem aplicar").isDisabled(), true);
  await button("Encerrar e revisar").click();
  await summary.getByText("Não aplicado · etapa pulada", { exact: true }).waitFor();
  const visualEntry = summary.getByRole("listitem").filter({ hasText: "Ache a figura igual" });
  await visualEntry.getByText("Anotação parcial · desfecho não registrado", { exact: true }).waitFor();
  await visualEntry.getByText("Apoio: Mediação de acesso à resposta", { exact: true }).waitFor();
  assert.match(await summary.innerText(), /24 meses completos · Reconhecimento e pareamento visual/);
  await button("Descartar e iniciar outro roteiro").click();

  await start(48);
  await button("Pausar roteiro").click();
  assert.equal(await current.count(), 0);
  await button("Retomar roteiro").click();
  await current.getByLabel("O que aconteceu").selectOption("Observado com apoio");
  await current.getByLabel("Forma de resposta observada").selectOption("CAA habitual");
  await current.getByLabel("Compreensão da instrução").selectOption("Compreensão não confirmada");
  await current.getByLabel("Resposta observada e apoio").fill("MARCADOR_SINTETICO_AMANDA: apontou depois da demonstração.");
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "História em três cenas" }).waitFor();
  await current.getByRole("button", { name: "Mostrar estímulo à criança" }).click();
  const eonGame = page.getByTestId("eon-child-stage");
  await eonGame.getByRole("button", { name: "Semente brotando" }).tap();
  assert.equal(await eonGame.getByRole("button", { name: "Semente brotando" }).getAttribute("aria-pressed"), "true");
  await page.getByRole("dialog", { name: "Tela da criança" }).getByRole("button", { name: "Voltar à aplicadora" }).click();
  await button("Próxima etapa").click();
  await button("Próxima etapa").click();
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Mude a regra" }).waitFor();
  await current.getByRole("button", { name: "Abrir tarefa DIRECT-5" }).click();
  const direct = page.getByTestId("direct5-child");
  await direct.getByTestId("direct5-choice").first().tap();
  await direct.getByText("Toque registrado. Continue quando desejar.").waitFor();
  await direct.getByRole("button", { name: "Voltar à aplicadora" }).click();
  await current.getByLabel("O que aconteceu").selectOption("Preferiu parar ou não realizar");
  await button("Encerrar e revisar").click();
  for (const value of ["CAA habitual", "Compreensão não confirmada", "MARCADOR_SINTETICO_AMANDA", "Preferiu parar ou não realizar", "Sem registro nesta etapa"]) {
    assert.ok((await summary.innerText()).includes(value));
  }
  assert.equal(await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes("MARCADOR_SINTETICO_AMANDA")), false);
  acceptDialog = false;
  await button("Descartar e iniciar outro roteiro").click();
  await summary.waitFor();
  acceptDialog = true;
  await button("Descartar e iniciar outro roteiro").click();

  await start(84);
  await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Reparar um mal-entendido" }).waitFor();
  assert.equal(await current.getByRole("link", { name: /Pragmática/ }).count(), 0, "Amanda não abre o banco protegido na sessão da assistente");
  for (let i = 0; i < 4; i++) await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Quantos, não qual número" }).waitFor();
  await current.getByRole("button", { name: "Mostrar estímulo à criança" }).click();
  const child = page.getByRole("dialog", { name: "Tela da criança" });
  await child.getByText("● ● ●", { exact: true }).waitFor();
  assert.doesNotMatch(await child.innerText(), /prontuário|registro|escore/i);
  await child.getByRole("button", { name: "Voltar à aplicadora" }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await reset();
  await page.clock.install();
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
  await button("Descartar e iniciar outro roteiro").click();
  await start(48);
  for (let i = 0; i < 4; i++) await button("Próxima etapa").click();
  await current.getByRole("heading", { name: "Mude a regra" }).waitFor();
  await current.getByRole("button", { name: "Abrir tarefa DIRECT-5" }).click();
  await direct.getByTestId("direct5-choice").first().tap();
  await direct.getByText("Toque registrado. Continue quando desejar.").waitFor();
  await page.clock.fastForward(45 * 60_000 + 1000);
  await direct.waitFor({ state: "detached" });
  await button("Encerrar e revisar").click();
  const timed = summary.getByRole("group", { name: "Completar o registro da última atividade" });
  assert.equal(await timed.getByLabel("O que aconteceu").inputValue({ timeout: 3000 }), "", "toque não é interpretado automaticamente");
  await timed.getByLabel("O que aconteceu").selectOption("Observado com apoio");
  await timed.getByLabel("Resposta observada e apoio").fill("MARCADOR_SINTETICO_LIMITE: fez a escolha após demonstração.");
  await summary.getByRole("button", { name: "Concluir anotação" }).click();
  const lastEntry = summary.getByRole("listitem").filter({ hasText: "Mude a regra" });
  assert.match(await lastEntry.innerText(), /Observado com apoio/);
  assert.match(await lastEntry.innerText(), /MARCADOR_SINTETICO_LIMITE/);
  assert.equal(await summary.getByRole("button", { name: "Abrir tarefa DIRECT-5" }).count(), 0);
  assert.equal(await summary.getByRole("button", { name: "Próxima etapa" }).count(), 0);
  assert.equal(await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes("MARCADOR_SINTETICO_LIMITE")), false);
  assert.deepEqual(writes, [], "nenhuma gravação clínica");
  assert.deepEqual(errors, [], "nenhum erro JS");

  reader = await open("reader");
  await reader.page.getByRole("heading", { name: "Acesso não autorizado" }).waitFor();
  assert.equal(await reader.page.getByTestId("amanda-workspace").count(), 0);
  console.log("Amanda: Destaques, neonatal mediado, aplicação aos 48/84/216 meses, estímulos nativos EON/DIRECT-5, pausa, prioridade por foco, etapa pulada e anotação parcial distintas, CAA, resguardo de registro e reader bloqueado.");
} finally {
  for (const session of [reader, operator]) if (session) { await session.context.close(); await session.server.close(); }
  await browser.close();
}
