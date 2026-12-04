/** EON Digital: four complete tablet journeys; synthetic account and no clinical writes. */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dist = ensureClientBuild(process.cwd(), "authenticated");
const browser = await chromium.launch(auditBrowserLaunchOptions());
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({
  patients: "empty", userRole: "operator", primaryRole: "assistant",
}) });
const target = "/eon-digital";
const context = await browser.newContext({ viewport: { width: 768, height: 1024 }, hasTouch: true, serviceWorkers: "block" });
await context.addInitScript(storage => {
  for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
}, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
page.setDefaultTimeout(12_000);
const writes = [];
const errors = [];
try {
  await page.route("**/*", route => route.request().url().startsWith(server.origin + "/") ? route.continue() : route.abort());
  await page.goto(server.origin + "/#" + target);
  await page.waitForURL(url => url.hash.startsWith("#/login"));
  assert.equal(await page.getByTestId("eon-digital").count(), 0);
  await page.goto(server.origin + "/?next=" + encodeURIComponent(target) + "#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  const auth = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
  await page.getByTestId("login-form").locator("button[type=submit]").click();
  assert.equal((await auth).status(), 200);
  await page.waitForURL(url => url.hash === "#" + target);
  const root = page.getByTestId("eon-digital");
  await root.waitFor();
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    const url = new URL(request.url());
    if (/^\/api\/(?:live\/|clinical-core\/|patients(?:\/|$)|prontuario)/.test(url.pathname)) writes.push(url.pathname + " " + request.method());
  });
  const button = name => root.getByRole("button", { name, exact: true });
  const tiles = () => root.getByTestId("eon-child-stage").locator("button.eon-tile");
  await root.getByLabel("Idade em meses completos (24–71)").fill("23");
  assert.ok(await button("Iniciar jornada de oito missões").isDisabled());
  await root.getByLabel(/A participação foi explicada/).check();

  for (const age of [2, 3, 4, 5]) {
    await root.getByLabel("Idade em meses completos (24–71)").fill(String(age * 12));
    assert.ok(await button("Iniciar jornada de oito missões").isEnabled());
    await button("Iniciar jornada de oito missões").click();
    for (let station = 0; station < 8; station++) {
      await button("Abrir atividade infantil").click();
      const child = root.getByTestId("eon-child-stage");
      await child.waitFor();
      assert.ok(await root.evaluate(el => el.scrollWidth <= el.clientWidth + 2));
      if (station === 0) {
        await tiles().first().click();
        await button("Pausar · controles da assistente").click();
        await root.locator(".eon-adult-turn button.eon-tile").first().click();
        await tiles().first().click();
        assert.equal(await child.locator(".eon-assembly span").count(), 3);
      } else if (station === 1) {
        await button("Pausar · controles da assistente").click();
        await button("Revelar / corrigir agora").click();
        await child.locator(".eon-reveal").waitFor();
      } else if (station === 2) {
        await tiles().first().click();
        if (age === 2) await button("Abrir baú agora").click();
        else if (age === 3) await button("Corrigir entrega agora").click();
        else {
          await button("Pausar · controles da assistente").click();
          await button("Ocultar figura escolhida").click();
          await child.locator(".eon-hidden").waitFor();
          if (age === 5) await tiles().first().click();
          await button("Pausar · controles da assistente").click();
          await button("Revelar / corrigir agora").click();
        }
      } else if (station === 5 || (station === 3 && age === 2)) {
        await tiles().first().click();
        await button("Pausar · controles da assistente").click();
        await button("Apresentar a segunda situação").click();
        await tiles().first().click();
      } else if (station === 6) {
        const board = child.locator("svg.eon-trace");
        const rect = await board.boundingBox();
        assert.ok(rect);
        await page.mouse.move(rect.x + 35, rect.y + 60);
        await page.mouse.down();
        await page.mouse.move(rect.x + 95, rect.y + 75, { steps: 8 });
        await page.mouse.up();
        assert.ok(await board.locator('path[stroke="#234e86"]').count() > 0);
      } else {
        await tiles().first().click();
        if (await tiles().count() > 1) await tiles().nth(1).click();
      }
      await button("Registrar observação").click();
      const selects = root.locator(".eon-field select");
      assert.equal(await selects.count(), 3);
      for (let i = 0; i < 3; i++) await selects.nth(i).selectOption("Observado após solicitação");
      await button(station === 7 ? "Revisar jornada" : "Próxima missão").click();
    }
    await root.getByText("8 de 8 missões iniciadas · 8 de 8 registros completos. Não é escore de desempenho da criança.", { exact: true }).waitFor();
    await root.getByText("Visualizar íntegra do registro", { exact: true }).click();
    const report = await root.locator(".eon-report").innerText();
    assert.ok(report.includes("tela compartilhada"));
    assert.ok(report.includes("Idade cronológica: " + age * 12 + " meses completos."));
    assert.ok(report.includes("Traço digital registrado"));
    assert.ok(!report.split("\n").some(line => line.endsWith(": Não registrado")), "nenhum indicador sem resposta na jornada integral");
    const download = page.waitForEvent("download");
    await button("Baixar registro").click();
    assert.equal((await download).suggestedFilename(), "eon-digital-registro.txt");
    page.once("dialog", dialog => dialog.accept());
    await button("Nova sessão (descartar registro atual)").click();
    if (age !== 5) await root.getByLabel(/A participação foi explicada/).check();
  }
  await root.getByLabel("Idade em meses completos (24–71)").fill("24");
  await root.getByLabel(/A participação foi explicada/).check();
  await button("Iniciar jornada de oito missões").click();
  await button("Abrir atividade infantil").click();
  await button("Parar atividade").click();
  await root.locator(".eon-field select").first().selectOption("Preferiu parar");
  await root.locator("#eon-notes").fill("Recusa sintética; atividade interrompida.");
  await button("Encerrar sessão e revisar").click();
  await root.getByText("Visualizar íntegra do registro", { exact: true }).click();
  const partial = await root.locator(".eon-report").innerText();
  assert.ok(partial.includes("Preferiu parar"));
  assert.ok(partial.includes("Não iniciada"));
  assert.ok(partial.includes("Não registrado"));
  assert.deepEqual(writes, [], "o modo assistente não deve acessar prontuário");
  assert.deepEqual(errors, [], "sem erros de runtime");
  console.log("EON Digital: 32 estações, quatro módulos, acesso e encerramento parcial OK");
} finally {
  await context.close();
  await browser.close();
  await server.close();
}
