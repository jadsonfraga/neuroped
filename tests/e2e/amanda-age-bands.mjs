import assert from "node:assert/strict";
import { chromium } from "playwright";
import { expect } from "playwright/test";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Independent age-boundary expectations, not computed from the production router.
const bands = [
  ["Nascimento a 27 dias", 0, 0, "early"],
  ["28 dias a 2 meses", 0, 2, "later"],
  ["3 a 5 meses", 3, 5], ["6 a 8 meses", 6, 8], ["9 a 11 meses", 9, 11],
  ["12 a 14 meses", 12, 14], ["15 a 17 meses", 15, 17], ["18 a 23 meses", 18, 23],
  ["2 anos", 24, 35], ["3 anos", 36, 47], ["4 anos", 48, 59], ["5 anos", 60, 71],
  ["6 a 8 anos", 72, 107], ["9 a 11 anos", 108, 143],
  ["12 a 14 anos", 144, 179], ["15 a 17 anos", 180, 215], ["18 a 19 anos", 216, 239],
];

const dist = ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(dist, {
  port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator" }),
});
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({
    viewport: { width: 320, height: 740 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block",
  });
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route =>
    new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const writes = [];
  context.on("request", request => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/") && !pathname.startsWith("/api/auth/") &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method())) writes.push(pathname);
  });
  const page = await context.newPage();
  const errors = [];
  const dialogs = [];
  page.on("dialog", dialog => { dialogs.push(dialog.message()); return dialog.accept(); });
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(server.origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");

  const panel = page.getByTestId("amanda-workspace");
  const step = panel.getByTestId("amanda-step");
  const review = panel.getByTestId("amanda-review");
  const age = panel.getByLabel("Idade em meses completos");
  const clock = panel.getByRole("timer");
  const btn = name => panel.getByRole("button", { name, exact: true });
  const note = step.getByLabel("Resposta observada e apoio");
  const heading = step.getByRole("heading", { level: 2 });
  const storage = () => page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));
  await expect(age).toBeVisible();
  for (const invalid of ["", "-1", "a", "1.5", "240", "999", "0"]) {
    await age.fill(invalid);
    await expect(btn("Iniciar roteiro")).toBeDisabled();
  }

  await page.clock.install();
  for (const [band, min, max, neonatal] of bands) {
    for (const months of new Set([min, max])) {
      const label = band + " / " + months + "m";
      await age.fill(String(months));
      if (months === 0) await panel.getByLabel("Faixa nos primeiros dias").selectOption(neonatal);
      const bandPattern = new RegExp("^" + band + " ·");
      await expect(panel.getByRole("heading", { name: bandPattern })).toBeVisible();
      await btn("Iniciar roteiro").press("Enter");
      await expect(clock).toHaveText(bandPattern);
      await expect(heading).toBeFocused();

      const first = await heading.textContent();
      const sentinel = "AMANDA_FAIXA_FICTICIA " + label;
      if (months < 24) {
        await expect(btn("Mostrar estímulo à criança")).toHaveCount(0);
        await expect(btn("Abrir tarefa DIRECT-5")).toHaveCount(0);
      }
      await note.fill(sentinel);
      await btn("Próxima etapa").click();
      await expect(heading).not.toHaveText(first);
      await btn("Anterior").click();
      await expect(note).toHaveValue(sentinel);
      await btn("Pausar roteiro").click();
      await expect(step).toHaveCount(0);
      const stopped = await clock.textContent();
      await page.clock.fastForward(5000);
      await expect(clock).toHaveText(stopped);
      await btn("Retomar roteiro").press("Enter");
      await expect(note).toHaveValue(sentinel);

      await btn("Encerrar e revisar").click();
      const rows = review.locator("ul").first().locator(":scope > li");
      await expect(rows.nth(0).getByText(sentinel, { exact: true })).toBeVisible();
      await expect(rows.nth(0).getByText("Anotação parcial · desfecho não registrado", { exact: true })).toBeVisible();
      await expect(rows.nth(1).getByText("Sem registro nesta etapa", { exact: true })).toBeVisible();
      await expect(rows.nth(2).getByText("Etapa não alcançada", { exact: true })).toBeVisible();
      await btn("Voltar ao roteiro sem descartar").click();
      await expect(btn("Retomar roteiro")).toBeFocused();
      await btn("Retomar roteiro").press("Enter");
      await expect(note).toHaveValue(sentinel);
      await expect(panel).not.toContainText("Classificação global");
      await btn("Encerrar e revisar").click();
      assert.ok(!(await storage()).includes("AMANDA_FAIXA_FICTICIA"), label + ": anotação não pode ir para storage");
      await btn("Descartar e iniciar outro roteiro").click();
      await expect(age).toBeVisible();
      await expect(panel).not.toContainText(sentinel);
      console.log("OK", label);
    }
  }
  assert.equal(dialogs.length, bands.reduce((n, [, min, max]) => n + (min === max ? 1 : 2), 0));
  assert.ok(dialogs.every(text => text === "Descartar as anotações e iniciar outro roteiro?"));
  assert.deepEqual(writes, [], "Amanda não pode fazer escrita clínica");
  assert.deepEqual(errors, [], "Amanda não pode gerar erros de runtime");
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
