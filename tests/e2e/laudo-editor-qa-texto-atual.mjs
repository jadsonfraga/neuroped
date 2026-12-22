// Prova de navegador do buffer em edição (sem prontuário, PDF ou assinatura).
import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import {
  createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS,
} from "../../scripts/lib/synthetic-clinical-api.mjs";

const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi() });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.route("**/*", (route) => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  await page.goto(server.origin + "/#/laudo-neuroped");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.locator('[data-testid="login-form"] button[type="submit"]').click();

  await page.getByTestId("input-paciente").fill("Criança Sintética Alfa");
  await page.getByTestId("textarea-cid10").fill("F84.0");
  await page.getByTestId("textarea-cid11").fill("6A02.0");
  await page.getByTestId("textarea-hipoteseDiagnostica").fill("Transtorno do espectro autista (F84.0).");
  await page.getByRole("button", { name: "Gerar laudo", exact: true }).click();
  const buffer = page.getByTestId("textarea-laudo-integral");
  const original = await buffer.inputValue();
  assert.match(original, /^CID-11: 6A02\.0$/m, "a capa precisa manter o código");
  assert.match(original, /\| CID-11: 6A02\.0/, "a linha de diagnóstico também precisa ter código");
  assert.equal(await page.getByText(/Emissão bloqueada por esta trava/).count(), 0, "o texto de referência não deve reprovar");

  const edited = original.replace(" | CID-11: 6A02.0", "");
  await buffer.fill(edited);
  assert.notEqual(edited, original);
  assert.match(await buffer.inputValue(), /^CID-11: 6A02\.0$/m);
  const violation = page.getByText(/diagnóstico 1: CID-11 ausente ou inválido no texto/);
  const blocked = page.getByText(/Emissão bloqueada por esta trava/);
  await violation.waitFor({ state: "visible", timeout: 3_000 }).catch(() => {
    throw new Error("O Editor não reprovou a linha diagnóstica após retirar o CID-11 do texto atual.");
  });
  await blocked.waitFor({ state: "visible" });
  await page.getByText("QA de doutrina do texto atual: REPROVADO", { exact: true }).waitFor({ state: "visible" });
  assert.equal(await page.getByText("QA de doutrina do texto atual: APROVADO", { exact: true }).count(), 0);

  // Aguarda a gravação do texto editado antes de recarregar: nada de sleep.
  await page.waitForFunction((expected) => Object.keys(localStorage).some((key) =>
    key.startsWith("neuroped:laudo-editor:rascunho:v1") &&
    JSON.parse(localStorage.getItem(key) ?? "{}").texto === expected), edited);
  await page.reload();
  await page.getByText(/Rascunho recuperado deste aparelho/).waitFor({ state: "visible" });
  assert.equal(await buffer.inputValue(), edited);
  await violation.waitFor({ state: "visible" });
  await blocked.waitFor({ state: "visible" });

  await buffer.fill(original);
  await page.getByText("QA de doutrina do texto atual: APROVADO", { exact: true }).waitFor({ state: "visible" });
  await blocked.waitFor({ state: "hidden" });
  assert.equal(await violation.count(), 0);
  assert.equal(await page.getByText(/PDF ainda não liberado/).isVisible(), true, "passar no QA não dispensa 5-A nem aprovação do PDF");
  console.log("Editor: remove CID-11 → reprova e bloqueia → recarrega reprovado → restaura e reaplica os gates.");
} finally {
  await browser?.close();
  await server.close();
}
