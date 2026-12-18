/**
 * Regressões da auditoria de 10/12/2026 no DOM real do build.
 * API sintética apenas para entrar no formulário PANT; nenhuma escrita clínica.
 * npm run build:client não precisa ser executado antes: ensureClientBuild
 * invalida o build conforme perfil e fontes.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import {
  createSyntheticClinicalApi,
  SYNTHETIC_CREDENTIALS,
} from "../../scripts/lib/synthetic-clinical-api.mjs";

const clinicalWrites = [];
let server;
let browser;

before(async () => {
  const dist = ensureClientBuild(process.cwd(), "authenticated");
  server = await startStaticServer(dist, {
    port: 0,
    apiHandler: createSyntheticClinicalApi({ patients: "empty" }),
  });
  browser = await chromium.launch(auditBrowserLaunchOptions());
});

after(async () => {
  try {
    await browser?.close();
  } finally {
    await server?.close();
  }
  assert.deepEqual(clinicalWrites, [], "nenhuma escrita clínica nesta regressão de interface");
});

async function open(t, route, viewport) {
  const context = await browser.newContext({ serviceWorkers: "block", reducedMotion: "reduce", viewport });
  t.after(() => context.close());
  // A navegação roda apenas na máquina de teste; bloquear qualquer domínio externo.
  await context.route("**/*", (request) =>
    new URL(request.request().url()).origin === server.origin ? request.continue() : request.abort());
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (/^\/api\/(?!auth\/)/.test(pathname) && !["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      clinicalWrites.push(`${request.method()} ${pathname}`);
    }
  });
  page.setDefaultTimeout(15000);
  await page.goto(`${server.origin}/#${route}`);
  return page;
}

async function focused(locator) {
  assert.equal(await locator.evaluate((node) => node === document.activeElement), true, "foco esperado no controle");
}

test("Orientação aos Pais: rótulo associado, nome acessível, foco e busca pelo teclado", async (t) => {
  const page = await open(t, "/orientacao-parental", { width: 390, height: 844 });
  await page.getByRole("heading", { name: "Orientação para Pais" }).waitFor();
  const field = page.getByTestId("input-search-disorder");
  assert.deepEqual(
    await field.evaluate((input) => [...input.labels].map((label) => label.textContent.trim())),
    ["Buscar orientações"],
    "placeholder não substitui a associação nativa entre campo e rótulo",
  );
  const search = page.getByRole("searchbox", { name: "Buscar orientações", exact: true });
  assert.equal(await search.count(), 1, "campo de busca pelo papel e nome acessível");
  await search.focus();
  await focused(search);
  await page.keyboard.type("epilepsia");
  await page.getByRole("heading", { name: "Epilepsia", exact: true }).waitFor();
  await search.fill("termo-neuroped-inexistente");
  await page.getByText(/Nenhum resultado para/).waitFor();
  await focused(search);
  await search.fill("");
  await page.getByRole("heading", { name: "Epilepsia", exact: true }).waitFor();
});

test("Curvas de Crescimento: rádio com nome, foco, seleção e recálculo por teclado", async (t) => {
  const page = await open(t, "/curvas-crescimento", { width: 1024, height: 768 });
  // Curadoria de 15/12/2026: curvas são da equipe; sem sessão a rota pede login.
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  await page.getByRole("heading", { name: "Curvas de Crescimento" }).waitFor();
  const group = page.getByRole("group", { name: "Sexo", exact: true });
  assert.equal(await group.count(), 1, "seletor Sexo é um grupo de opções nomeado");
  const male = group.getByRole("radio", { name: "Masculino", exact: true });
  const female = group.getByRole("radio", { name: "Feminino", exact: true });
  assert.equal(await group.getByRole("radio").count(), 2);
  assert.equal(await male.isChecked(), true, "opção inicial anunciada como marcada");
  assert.equal(await female.isChecked(), false);
  // As curvas preservam texto bruto para explicar valores inválidos.
  // Os campos continuam com nome acessível e teclado numérico adequado.
  const age = page.getByRole("textbox", { name: "Idade (anos)", exact: true });
  const weight = page.getByRole("textbox", { name: "Peso (kg)", exact: true });
  assert.equal(await age.getAttribute("inputmode"), "numeric");
  assert.equal(await weight.getAttribute("inputmode"), "decimal");
  await age.fill("4");
  await weight.fill("18");
  await page.getByRole("heading", { name: /Resultados — Masculino/ }).waitFor();
  await male.focus();
  await focused(male);
  await page.keyboard.press("ArrowRight");
  await focused(female);
  const ring = await group.getByText("Feminino", { exact: true }).evaluate((label) => getComputedStyle(label).boxShadow);
  assert.notEqual(ring, "none", "foco do rádio aparece no cartão visível");
  assert.equal(await female.isChecked(), true);
  assert.equal(await male.isChecked(), false);
  await page.getByRole("heading", { name: /Resultados — Feminino/ }).waitFor();
  await page.keyboard.press("Tab");
  await focused(age);
  await page.keyboard.press("Shift+Tab");
  await focused(female);
  await page.keyboard.press("ArrowLeft");
  await focused(male);
  assert.equal(await male.isChecked(), true);
  await page.getByRole("heading", { name: /Resultados — Masculino/ }).waitFor();
  await page.getByText("Feminino", { exact: true }).click();
  assert.equal(await female.isChecked(), true, "ativação por ponteiro também marca");
  await page.getByRole("heading", { name: /Resultados — Feminino/ }).waitFor();
});

test("PANT formulário: cinco botões e painéis nomeados, expansão exclusiva e foco por teclado", async (t) => {
  const page = await open(t, "/pant", { width: 1024, height: 768 });
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  await page.getByRole("heading", { name: /PANT — 100 Escalas Passivas/ }).waitFor();
  const domains = page.getByRole("button", { name: /^Macrodomínio \d:/ });
  assert.equal(await domains.count(), 5, "os cinco macrodomínios continuam botões acessíveis");
  assert.deepEqual(
    await domains.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-expanded"))),
    ["true", "false", "false", "false", "false"],
    "estado inicial dos cinco domínios sincronizado com a interface",
  );
  const controls = new Set();
  await page.getByTestId("button-rate-1-2").click();
  for (let index = 0; index < 5; index += 1) {
    const domain = domains.nth(index);
    const buttonId = await domain.getAttribute("id");
    const panelId = await domain.getAttribute("aria-controls");
    assert.ok(buttonId && panelId && !controls.has(panelId), "botão controla um painel próprio");
    controls.add(panelId);
    const panel = page.locator(`[id="${panelId}"]`);
    assert.equal(await panel.count(), 1, "painel referenciado permanece no DOM mesmo fechado");
    assert.equal(await panel.getAttribute("aria-labelledby"), buttonId);
    await domain.focus();
    await focused(domain);
    if ((await domain.getAttribute("aria-expanded")) === "true") {
      await page.keyboard.press("Enter");
      assert.equal(await panel.isVisible(), false);
    }
    await page.keyboard.press(index % 2 === 0 ? "Enter" : "Space");
    await focused(domain);
    assert.deepEqual(
      await domains.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-expanded"))),
      Array.from({ length: 5 }, (_, i) => String(i === index)),
    );
    assert.equal(await panel.isVisible(), true);
    assert.equal(await page.getByRole("region", { name: new RegExp(`^Macrodomínio ${index + 1}:`) }).count(), 1);
  }
  await domains.first().press("Enter");
  await page.getByText(/Nível 2:/).waitFor();
  assert.equal(await page.getByText("1 de 100 respondidas").count(), 1, "troca de domínio preserva resposta");
  assert.equal(await page.getByTestId("button-submit").isDisabled(), true, "revisão continua bloqueada com formulário incompleto");
});
