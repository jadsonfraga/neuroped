import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// One complete, reversible operator journey for each of the 17 age bands.
// The neonatal screen is deliberately never shown to the child.
const bands = [
  ["nascimento–27 dias", 0, "early"], ["28 dias–2 meses", 1],
  ["3–5 meses", 3], ["6–8 meses", 6], ["9–11 meses", 9],
  ["12–14 meses", 12], ["15–17 meses", 15], ["18–23 meses", 18],
  ["2 anos", 24], ["3 anos", 36], ["4 anos", 48], ["5 anos", 60],
  ["6–8 anos", 72], ["9–11 anos", 108], ["12–14 anos", 144],
  ["15–17 anos", 180], ["18–19 anos", 216],
];

const dist = ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
try {
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.on("dialog", dialog => dialog.accept());
  await page.goto(server.origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");
  await page.clock.install();
  const panel = page.getByTestId("amanda-workspace");
  const step = page.getByTestId("amanda-step");
  const age = panel.getByLabel("Idade em meses completos");
  const button = name => panel.getByRole("button", { name, exact: true });
  const outcome = step.getByRole("radiogroup", { name: "O que aconteceu", exact: true });
  const timer = panel.getByRole("timer");

  for (const invalid of ["", "-1", "240", "999", "abc"]) {
    await age.fill(invalid);
    assert.equal(await button("Iniciar roteiro").isDisabled(), true, `idade inválida: ${invalid}`);
  }

  await age.fill("0");
  await panel.getByLabel("Faixa nos primeiros dias").selectOption("early");
  const bandHeading = panel.getByRole("heading", { level: 2 }).filter({ hasText: /· até \d+ min$/ });
  const earlyHeading = await bandHeading.innerText();
  await panel.getByLabel("Faixa nos primeiros dias").selectOption("later");
  assert.notEqual(await bandHeading.innerText(), earlyHeading, "limite neonatal por dias");
  for (const [last, first] of [[2, 3], [5, 6], [8, 9], [11, 12], [14, 15], [17, 18],
    [23, 24], [35, 36], [47, 48], [59, 60], [71, 72], [107, 108],
    [143, 144], [179, 180], [215, 216], [239, 240]]) {
    await age.fill(String(last));
    const before = await bandHeading.innerText();
    await age.fill(String(first));
    if (first === 240) {
      assert.equal(await button("Iniciar roteiro").isDisabled(), true);
    } else {
      assert.notEqual(await bandHeading.innerText(), before, `limite ${last}/${first}`);
      assert.equal(await button("Iniciar roteiro").isDisabled(), false);
    }
  }

  for (const [label, months, neonatal] of bands) {
    await age.fill(String(months));
    if (neonatal) await panel.getByLabel("Faixa nos primeiros dias").selectOption(neonatal);
    const preview = panel.getByRole("heading", { level: 2 }).filter({ hasText: /· até \d+ min$/ });
    const bandName = await preview.innerText();
    await button("Iniciar roteiro").click();
    await step.waitFor();
    const heading = await step.getByRole("heading", { level: 2 }).innerText();
    const marker = `SINTETICO_FAIXA_${months}_${neonatal ?? "meses"}`;
    await step.getByLabel("Resposta observada e apoio").fill(marker);
    assert.match(await step.getByRole("group", { name: "Navegar pelo roteiro" }).innerText(), /Anotação parcial, sem desfecho/, label);
    await button("Próxima etapa").click();
    await button("Anterior").click();
    assert.equal(await step.getByRole("heading", { level: 2 }).innerText(), heading, label);
    assert.equal(await step.getByLabel("Resposta observada e apoio").inputValue(), marker, label);
    await button("Pausar roteiro").click();
    const frozen = await timer.innerText();
    await page.clock.fastForward(6000);
    assert.equal(await timer.innerText(), frozen, `timer em pausa: ${label}`);
    await button("Retomar roteiro").click();
    assert.equal(await step.getByLabel("Resposta observada e apoio").inputValue(), marker, label);
    await button("Encerrar e revisar").click();
    const review = page.getByTestId("amanda-review");
    await review.waitFor();
    assert.match(await review.innerText(), new RegExp(marker), `revisão parcial: ${label}`);
    await button("Voltar ao roteiro sem descartar").click();
    await button("Retomar roteiro").click();
    assert.equal(await step.getByLabel("Resposta observada e apoio").inputValue(), marker, label);
    let childPresented = false;
    for (let position = 0; position < 12; position++) {
      const showChild = step.getByRole("button", { name: "Mostrar estímulo à criança", exact: true });
      if (await showChild.count()) {
        assert.ok(months >= 24, `sem tela infantil abaixo de 24 meses: ${label}`);
        await showChild.click();
        const child = page.getByRole("dialog", { name: "Tela da criança" });
        await child.waitFor();
        const presented = await child.innerText();
        assert.ok(presented.length > 0, `estímulo apresentado: ${label}`);
        await child.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
        await showChild.click();
        assert.equal(await child.innerText(), presented, `estímulo preservado ao reabrir: ${label}`);
        await child.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
        childPresented = true;
        break;
      }
      const next = button("Próxima etapa");
      if (!(await next.count())) break;
      await next.click();
    }
    if (months >= 24) assert.equal(childPresented, true, `tela infantil encontrada: ${label}`);
    await button("Encerrar e revisar").click();
    await button("Descartar e iniciar outro roteiro").click();
    assert.equal(await panel.getByText(marker).count(), 0, `descarte: ${label}`);
    assert.equal(await page.evaluate(value => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes(value), marker), false, `sem storage: ${label}`);
    assert.ok(bandName.length > 0);
  }
  console.log(`Amanda: jornadas reversíveis e sem persistência em ${bands.length} faixas.`);
} finally {
  await context.close();
  await browser.close();
  await server.close();
}
