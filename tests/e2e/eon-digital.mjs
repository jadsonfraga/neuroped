/** EON Digital: four complete tablet journeys; synthetic account and no clinical writes. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
  assert.ok(await button("Iniciar jornada de oito missões").isDisabled(), "23 meses fica fora mesmo com aceite");
  await root.getByLabel("Idade em meses completos (24–71)").fill("72");
  assert.ok(await button("Iniciar jornada de oito missões").isDisabled(), "72 meses fica fora mesmo com aceite");
  const touch = await context.newCDPSession(page);

  for (const age of [2, 3, 4, 5]) {
    await root.getByLabel("Idade em meses completos (24–71)").fill(String(age * 12));
    assert.ok(await button("Iniciar jornada de oito missões").isEnabled());
    await button("Iniciar jornada de oito missões").click();
    for (let station = 0; station < 8; station++) {
      await button("Abrir atividade infantil").click();
      const child = root.getByTestId("eon-child-stage");
      await child.waitFor();
      const instruction = child.getByTestId("eon-next-action");
      assert.ok((await instruction.innerText()).trim(), "cada missão mostra a próxima ação");
      assert.ok(await root.evaluate(el => el.scrollWidth <= el.clientWidth + 2));
      if (station === 0) {
        await tiles().first().click();
        assert.equal(await instruction.innerText(), "Agora é a vez da assistente.");
        await button("Pausar · controles da assistente").press("Enter");
        await root.locator(".eon-adult-turn button.eon-tile").first().click();
        await tiles().first().click();
        assert.equal(await child.locator(".eon-assembly span").count(), 3);
      } else if (station === 1) {
        await button("Pausar · controles da assistente").press("Enter");
        await button("Revelar / corrigir agora").click();
        await child.locator(".eon-reveal").waitFor();
      } else if (station === 2) {
        await tiles().first().click();
        if (age === 2) await button("Abrir baú agora").press("Enter");
        else if (age === 3) await button("Corrigir entrega agora").press("Enter");
        else {
          await button("Pausar · controles da assistente").press("Enter");
          await button("Ocultar figura escolhida").click();
          await child.locator(".eon-hidden").waitFor();
          if (age === 5) await tiles().first().click();
          await button("Pausar · controles da assistente").press("Enter");
          await button("Revelar / corrigir agora").click();
        }
      } else if (station === 5 || (station === 3 && age === 2)) {
        if (station === 5 && age === 4) assert.equal(await instruction.innerText(), "Escolha as figuras azuis.");
        await tiles().first().click();
        await button("Pausar · controles da assistente").press("Enter");
        await button("Apresentar a segunda situação").click();
        if (station === 5 && age === 4) assert.equal(await instruction.innerText(), "Agora escolha os círculos.");
        await tiles().first().click();
      } else if (station === 6) {
        const board = child.locator("svg.eon-trace");
        await board.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
        const rect = await board.boundingBox();
        assert.ok(rect);
        const x = Math.round(rect.x + rect.width / 3);
        const y = Math.round(rect.y + rect.height / 2);
        assert.ok(await board.evaluate((el, point) => el.contains(document.elementFromPoint(point.x, point.y)), { x, y }),
          "o toque começa na área de traçado, não no cabeçalho fixo");
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 55, y: y + 14 }] });
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        const trace = board.locator('path[stroke-width="8"]');
        await trace.first().waitFor();
        assert.equal(await trace.first().evaluate(el => {
          const stroke = getComputedStyle(el).stroke;
          return stroke !== "none" && CSS.supports("color", stroke);
        }), true, "o traço do participante tem uma cor resolvida e visível");
      } else {
        await tiles().first().click();
        if (await tiles().count() > 1) await tiles().nth(1).click();
      }
      await button("Registrar observação").press("Enter");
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
    if (age === 2) {
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: server.origin });
      await button("Copiar registro").click();
      await root.getByText("Registro copiado. Cole somente em ambiente clínico autorizado.", { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()),
        (await root.locator(".eon-report").textContent()).trim(), "o clipboard deve receber o texto integral");
      await page.evaluate(() => navigator.clipboard.writeText(""));
      await page.evaluate(() => {
        const originalWrite = navigator.clipboard.writeText;
        const originalCommand = document.execCommand;
        navigator.clipboard.writeText = async () => { throw new DOMException("Permissão indisponível", "NotAllowedError"); };
        document.execCommand = command => command === "copy" ? false : originalCommand.call(document, command);
        window.restoreEonClipboardTest = () => {
          navigator.clipboard.writeText = originalWrite;
          document.execCommand = originalCommand;
        };
      });
      await button("Copiar registro").click();
      await root.getByText("Não foi possível copiar. Use Baixar registro.", { exact: true }).waitFor();
      await page.evaluate(() => window.restoreEonClipboardTest());
    }
    const download = page.waitForEvent("download");
    await button("Baixar registro").click();
    const file = await download;
    assert.equal(file.suggestedFilename(), "eon-digital-registro.txt");
    const exported = await readFile(await file.path(), "utf8");
    assert.equal(exported, await root.locator(".eon-report").textContent(), "o arquivo deve reproduzir o registro exibido");
    page.once("dialog", dialog => dialog.accept());
    await button("Nova sessão (descartar registro atual)").click();
    if (age !== 5) await root.getByLabel(/A participação foi explicada/).check();
  }
  await root.getByLabel("Idade em meses completos (24–71)").fill("24");
  await root.getByLabel(/A participação foi explicada/).check();
  await button("Iniciar jornada de oito missões").click();
  await button("Pular e registrar motivo").click();
  const skipped = root.locator(".eon-field select").first();
  assert.deepEqual(await skipped.locator("option").allTextContents(),
    ["Não registrado", "Sem oportunidade adequada", "Preferiu parar"],
    "missão não aplicada não aceita achados observados ou não observados com oportunidade");
  await skipped.selectOption("Sem oportunidade adequada");
  await root.locator("#eon-notes").fill("Sem ocasião de aplicar a primeira missão.");
  await button("Próxima missão").click();
  await button("Abrir atividade infantil").click();
  await button("Parar atividade").press("Enter");
  await root.locator(".eon-field select").first().selectOption("Preferiu parar");
  await root.locator("#eon-notes").fill("Recusa sintética; atividade interrompida.");
  await button("Encerrar sessão e revisar").click();
  await root.getByText("Visualizar íntegra do registro", { exact: true }).click();
  const partial = await root.locator(".eon-report").innerText();
  assert.ok(partial.includes("Preferiu parar"));
  assert.ok(partial.includes("Estado: Não aplicada"), "a missão pulada tem estado próprio");
  assert.ok(partial.includes("Estado: Interrompida"), "interrupção depois de iniciar é separada da missão pulada");
  assert.equal(await page.evaluate(() => [localStorage, sessionStorage].some(store =>
    Object.values(store).some(value => value.includes("Recusa sintética; atividade interrompida.")))), false);
  const beforeReset = page.waitForEvent("dialog");
  const discard = button("Nova sessão (descartar registro atual)").click();
  await (await beforeReset).dismiss();
  await discard;
  assert.ok((await root.locator(".eon-report").innerText()).includes("Recusa sintética; atividade interrompida."));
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
