import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Dados 100% sintéticos. Cobre PED-01: idade e faixa separadas, origem por item,
// e nenhuma gravação sem clique explícito em "Salvar".
const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), {
  port: 0,
  apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "professional", primaryRole: "professional" }),
});
const results = [];
async function scenario(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, message: String(error.message).split("\n")[0] });
  }
}

let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript(data => {
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);

  await page.goto(server.origin + "/?next=%2Ftde2#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.getByRole("heading", { name: "Ficha pedagógica autoral", exact: true }).waitFor();

  // Escritas HTTP só são contadas depois do login; nenhuma deve ocorrer sem clique em "Salvar".
  const writes = [];
  page.on("request", request => {
    if (request.url().includes("/api/") && request.method() !== "GET") {
      writes.push(`${request.method()} ${new URL(request.url()).pathname}`);
    }
  });

  const ageInput = page.getByTestId("input-child-age");
  const startButton = page.getByTestId("button-start");

  await scenario("idade 7 com faixa 12–14 bloqueia o início sem justificativa", async () => {
    await ageInput.fill("7");
    await page.getByTestId("age-group-12-14").click();
    assert.ok(await startButton.isDisabled(), "o início deveria estar bloqueado");
    const reason = await page.getByTestId("start-block-reason").textContent();
    assert.match(reason ?? "", /fora da faixa/);
  });

  await scenario("justificativa escrita libera o início e, apagada, bloqueia de novo", async () => {
    const justification = page.getByTestId("input-band-justification");
    await justification.fill("Leitura em nível de 1º ano");
    assert.ok(await startButton.isEnabled(), "com justificativa o início deveria liberar");
    await justification.fill("");
    assert.ok(await startButton.isDisabled(), "sem justificativa o início deveria bloquear");
  });

  await scenario("trocar a faixa invalida a justificativa, inclusive ao voltar para a anterior", async () => {
    const justification = page.getByTestId("input-band-justification");
    await justification.fill("Justificativa exclusiva para a faixa de 12 a 14");
    await page.getByTestId("age-group-8-9").click();
    const blockedAndEmpty = await startButton.isDisabled() && (await justification.inputValue()) === "";
    await page.getByTestId("age-group-12-14").click();
    const oldBandAlsoBlockedAndEmpty = await startButton.isDisabled() && (await justification.inputValue()) === "";
    await justification.fill("");
    assert.ok(blockedAndEmpty, "a nova faixa não pode herdar a justificativa anterior");
    assert.ok(oldBandAlsoBlockedAndEmpty, "voltar à faixa anterior não pode reativar o texto descartado");
  });

  await scenario("corrigir a idade cronológica invalida a justificativa mesmo quando ainda há incompatibilidade", async () => {
    const justification = page.getByTestId("input-band-justification");
    await justification.fill("Justificativa para a idade anterior");
    await ageInput.fill("6");
    const blockedAndEmpty = await startButton.isDisabled() && (await justification.inputValue()) === "";
    await justification.fill("");
    assert.ok(blockedAndEmpty, "a nova idade não pode herdar a justificativa anterior");
  });

  await scenario("idade ausente bloqueia o início", async () => {
    await ageInput.fill("");
    await page.getByTestId("age-group-8-9").click();
    assert.ok(await startButton.isDisabled());
    const reason = await page.getByTestId("start-block-reason").textContent();
    assert.match(reason ?? "", /Informe a idade/);
  });

  await scenario("idade 7 na faixa 6–7 inicia sem justificativa", async () => {
    await ageInput.fill("7");
    await page.getByTestId("age-group-6-7").click();
    assert.ok(await startButton.isEnabled());
    assert.equal(await page.getByTestId("input-band-justification").count(), 0);
  });

  await scenario("resposta pontuada exige origem antes da revisão", async () => {
    await startButton.click();
    await page.getByTestId("card-item-0-0").getByText("2 — Consegue", { exact: true }).click();
    assert.ok(await page.getByTestId("button-submit").isDisabled(), "sem origem a revisão deveria estar bloqueada");
    await page.getByTestId("origin-0-0").selectOption("observada");
    assert.ok(await page.getByTestId("button-submit").isEnabled(), "com origem a revisão deveria liberar");
  });

  await scenario("registro separa idade, faixa e escolaridade e grava a origem por item", async () => {
    await page.getByTestId("card-item-0-1").getByText("Não observado", { exact: true }).click();
    await page.getByTestId("button-submit").click();
    await page.getByText("Contexto · idade cronológica", { exact: true }).waitFor();
    assert.ok(await page.getByText("7 anos", { exact: true }).count() > 0, "idade cronológica ausente");
    assert.ok(await page.getByText(/origem: observada pelo profissional/).count() > 0, "origem do item ausente");
    assert.ok(await page.getByText("Contexto · escolaridade", { exact: true }).count() > 0, "escolaridade ausente");
  });

  await scenario("nenhuma gravação ocorre antes de clique explícito", async () => {
    assert.deepEqual(writes, []);
  });

  await scenario("faixa diferente com justificativa fica registrada no contexto", async () => {
    await page.getByTestId("button-reset").click();
    await ageInput.fill("7");
    await page.getByTestId("age-group-12-14").click();
    await page.getByTestId("input-band-justification").fill("Leitura em nível de 1º ano");
    await startButton.click();
    await page.getByTestId("card-item-0-0").getByText("1 — Com dificuldade", { exact: true }).click();
    await page.getByTestId("origin-0-0").selectOption("relatada_escola");
    await page.getByTestId("button-submit").click();
    await page.getByText(/justificativa: Leitura em nível de 1º ano/).first().waitFor();
    assert.ok(await page.getByText(/origem: relatada pela escola/).count() > 0);
  });

  await scenario("nenhuma gravação ocorre em todo o percurso", async () => {
    assert.deepEqual(writes, []);
  });
} finally {
  await browser?.close();
  await server.close();
}

for (const result of results) {
  console.log(`${result.ok ? "PASS" : "FAIL"} ${result.name}${result.ok ? "" : ` — ${result.message}`}`);
}
const failed = results.filter(result => !result.ok).length;
console.log(`${results.length - failed}/${results.length} cenários verdes`);
process.exitCode = failed === 0 ? 0 : 1;
