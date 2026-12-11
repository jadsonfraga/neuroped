import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions,
  ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd()), { port: 0 });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  await page.goto(server.origin + "/#/phqa");
  await page.getByRole("heading", { name: "PHQ-A", exact: true }).waitFor();
  assert.equal(await page.getByRole("radiogroup").count(), 9);
  const prompts = await page.locator("p").allTextContents();
  const firstQuestion = prompts.find(text => text.startsWith("Pouco interesse"));
  const ninthQuestion = prompts.find(text => text.startsWith("Pensamentos de que seria melhor"));
  assert.ok(firstQuestion && ninthQuestion);
  for (let index = 0; index < 8; index++) await page.locator(`label[for="phqa-q${index}-o0"]`).click();
  await page.locator('label[for="phqa-q8-o1"]').click();

  const alert = page.getByTestId("phqa-self-harm-alert");
  const outcome = page.getByRole("heading", { name: "Respostas registradas — PHQ-A" });
  const confirm = page.getByRole("checkbox", { name: "Confirmo que iniciei o protocolo de segurança." });
  const submit = page.getByRole("button", { name: "Confirmar protocolo de segurança" });
  await alert.waitFor();
  assert.equal(await alert.getByRole("link", { name: "Abrir avaliação C-SSRS" }).getAttribute("href"), "#/cssrs");
  await submit.focus();
  await page.keyboard.press("Enter");
  await alert.getByText("Confirme o início do protocolo antes de ver o resultado.", { exact: true }).waitFor();
  assert.equal(await outcome.count(), 0);
  await confirm.check();
  await page.locator('label[for="phqa-q8-o2"]').click();
  assert.equal(await confirm.isChecked(), false, "nova resposta positiva invalida a confirmação antiga");
  assert.equal(await submit.getAttribute("aria-disabled"), "true");
  assert.equal(await outcome.count(), 0);
  await confirm.check();
  await page.getByRole("button", { name: "Ver respostas" }).click();
  await outcome.waitFor();
  await page.getByTestId("phqa-self-harm-result-alert").waitFor();
  assert.equal(await page.getByText(firstQuestion, { exact: true }).count(), 1,
    "o resultado não deve mostrar o cartão repetido acima do relatório");
  assert.equal(await page.getByText(ninthQuestion, { exact: true }).count(), 1);
  const responses = page.getByRole("region", { name: "PHQ-A", exact: true });
  assert.equal(await responses.getByRole("listitem").count(), 10, "9 perguntas e uma nota de segurança (não é pergunta)");
  assert.equal(await responses.getByText("Nota de segurança — item 9 positivo", { exact: true }).count(), 1);
  assert.equal(await responses.getByText("Mais da metade dos dias", { exact: true }).count(), 1);
  await page.getByTestId("button-print-report").waitFor();

  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByTestId("button-copy-report").click();
  await page.getByRole("button", { name: "Copiado", exact: true }).waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(copied.includes(firstQuestion) && copied.includes(ninthQuestion));
  assert.match(copied, /Protocolo de segurança iniciado antes da conclusão/);
  assert.doesNotMatch(copied, /(?:^|\n)(?:escore|pontuação|classificação)\s*:/im);
  await page.getByRole("button", { name: "Nova Avaliação" }).click();
  await page.getByRole("heading", { name: "PHQ-A", exact: true }).waitFor();
  assert.equal(await page.getByRole("radio", { checked: true }).count(), 0);
  assert.equal(await page.getByTestId("phqa-self-harm-alert").count(), 0);
  await context.close();
  console.log("PHQ-A: um único relatório visual, transcrição integral e protocolo de segurança preservados.");
} finally {
  await browser?.close();
  await server.close();
}
