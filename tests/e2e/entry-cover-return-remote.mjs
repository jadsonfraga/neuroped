// #1980 — a família ainda pode escolher na raiz depois da primeira capa.
// Build local com autenticação remota, sem credenciais ou dados de pacientes.
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const repo = fileURLToPath(new URL("../..", import.meta.url));
const dist = ensureClientBuild(repo, "authenticated");
const server = await startStaticServer(dist, { port: 0 });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const root = `${server.origin}/#/`;
  const family = page.getByRole("button", { name: /Sou da família/i });
  const professional = page.getByRole("button", { name: /Sou profissional/i });

  async function assertRootChoices(label) {
    await family.waitFor({ state: "visible", timeout: 10000 }).catch((cause) => {
      throw new Error(`${label}: escolha da família indisponível; URL ${page.url()}`, { cause });
    });
    await professional.waitFor({ state: "visible", timeout: 5000 });
    // A regressão só aparece quando a sessão resolve e o roteador redireciona.
    await page.waitForTimeout(2200);
    const skip = page.locator('[aria-labelledby="onboarding-title"]').getByRole("button", { name: "Pular" });
    if (await skip.isVisible()) await skip.click();
    if (new URL(page.url()).hash !== "#/" || !await family.isVisible() ||
        !await professional.isVisible() || await page.getByTestId("signature-login").count() ||
        await page.getByTestId("entry-cover").count()) {
      throw new Error(`${label}: as duas escolhas não permaneceram na raiz sem repetir a capa; URL ${page.url()}`);
    }
  }

  await page.goto(root, { waitUntil: "networkidle" });
  await page.getByTestId("entry-cover").waitFor({ state: "visible" });
  await family.click();
  await page.waitForURL("**/#/portal-familia");
  await page.getByRole("button", { name: /Li e entendi/ }).click();
  await page.goBack({ waitUntil: "domcontentloaded" });
  await assertRootChoices("Voltar do Portal das Famílias");
  await family.click();
  await page.waitForURL("**/#/portal-familia");
  await page.goto(root);
  await assertRootChoices("Revisita direta à raiz");
  await page.reload({ waitUntil: "networkidle" });
  await assertRootChoices("Recarregar a raiz na mesma sessão");
  await professional.click();
  await page.waitForURL("**/#/login");

  await page.goto(`${server.origin}/#/pacientes`);
  await page.waitForFunction(() => location.hash === "#/login" &&
    new URLSearchParams(location.search).get("next") === "/pacientes");
  console.log("entry-cover-return-remote: OK — Voltar, revisita, recarga e links profissionais protegidos");
} finally {
  await browser?.close();
  await server.close();
}
