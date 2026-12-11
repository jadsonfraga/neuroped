import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), {
  port: 0, apiHandler: createSyntheticClinicalApi({ userRole: "admin" }),
});
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ viewport: { width: 974, height: 580 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  const patientQueries = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname === "/api/patients" && url.searchParams.has("q")) patientQueries.push(url.searchParams.get("q"));
  });

  await page.goto(server.origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");
  await page.getByRole("heading", { name: "Amanda", exact: true }).waitFor();
  await page.waitForLoadState("networkidle");
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("combobox");
  const options = dialog.getByRole("option");
  await page.keyboard.press("Control+k");
  await input.waitFor();
  await page.waitForLoadState("networkidle");
  const emptyCount = await options.count();
  assert.ok(emptyCount > 0 && emptyCount <= 9, `consulta vazia deve exibir apenas atalhos úteis, mas exibiu ${emptyCount} opções`);
  assert.equal(await page.getByRole("dialog", { name: "Busca global" }).count(), 1);
  assert.equal(await input.evaluate(node => node === document.activeElement), true);
  assert.ok(await dialog.getByText(/nomes de pacientes/).isVisible());
  assert.ok(await dialog.getByText(/não pesquisa o conteúdo do prontuário/i).isVisible());
  assert.equal(patientQueries.length, 0, "nenhuma consulta antes de digitar");
  await input.fill("a");
  await dialog.getByText(/ao menos 2 caracteres/i).waitFor();
  assert.equal(patientQueries.length, 0, "uma letra não consulta pacientes");
  const patientResponse = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/patients" && url.searchParams.get("q") === "sintetico alfa";
  });
  await input.fill("Sintético Alfa");
  assert.equal((await patientResponse).status(), 200);
  const syntheticPatient = dialog.getByRole("option", { name: /Paciente Sintético Alfa/ });
  await syntheticPatient.waitFor();
  assert.equal(await syntheticPatient.count(), 1);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.keyboard.press("Control+k");
  await input.waitFor();
  assert.equal(await input.inputValue(), "", "reabrir começa com nova consulta em branco");
  await input.fill("GAD-7");
  await dialog.getByRole("option", { name: /GAD-7/ }).first().waitFor();
  await input.fill("Marcos do desenvolvimento");
  const milestonesPage = dialog.getByRole("option", { name: "Marcos do desenvolvimento", exact: true });
  await milestonesPage.waitFor();
  for (let step = 0, count = await options.count(); step < count && (await milestonesPage.getAttribute("aria-selected")) !== "true"; step++) {
    await page.keyboard.press("ArrowDown");
  }
  assert.equal(await milestonesPage.getAttribute("aria-selected"), "true");
  await page.keyboard.press("Enter");
  await dialog.waitFor({ state: "hidden" });
  await page.waitForURL(url => url.hash === "#/marcos-desenvolvimento");
  await page.getByRole("heading", { name: "Marcos do Desenvolvimento", exact: true }).waitFor();

  const privateQueries = patientQueries.length;
  await page.keyboard.press("Control+k");
  await input.waitFor();
  assert.ok(await dialog.getByText(/somente páginas públicas/i).isVisible());
  assert.equal(await input.inputValue(), "");
  assert.ok((await options.count()) > 0 && (await options.count()) <= 9);
  await input.fill("Sintético Alfa");
  await dialog.getByText("Nenhum resultado encontrado.", { exact: true }).waitFor();
  assert.equal(patientQueries.length, privateQueries);
  assert.equal(await syntheticPatient.count(), 0);
  await input.fill("Amanda");
  assert.equal(await dialog.getByRole("option", { name: "Amanda", exact: true }).count(), 0,
    "a busca aproximada pode sugerir páginas públicas, mas a rota clínica não deve aparecer");
  assert.equal(patientQueries.length, privateQueries);
  await input.fill("Orientação parental");
  await dialog.getByRole("option", { name: /Orientação parental/i }).waitFor();
  await page.keyboard.press("Enter");
  await page.waitForURL(url => url.hash === "#/orientacao-parental");
  assert.equal(patientQueries.length, privateQueries);
  await context.close();
  console.log(`Busca global: ${emptyCount} atalhos iniciais, teclado, consulta por intenção e escopo público/privado preservados.`);
} finally {
  await browser?.close();
  await server.close();
}
