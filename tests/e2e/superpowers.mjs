/**
 * Prova no Chromium do Superpowers (/superpowers), com sessão sintética e cabeçalhos
 * do _headers emulados. Verifica: dez abas que montam a moldura; rascunho que sobrevive
 * à troca de aba; moldura sem acesso à origem do app (storage, cookies, DOM); nenhuma
 * escrita em /api e nenhuma requisição para fora da origem; cabeçalhos da moldura;
 * ausência de violação de CSP; e acesso negado aos papéis operator e reader.
 *
 * Execução: npm run test:e2e:superpowers
 * Capturas opcionais: SUPERPOWERS_E2E_SHOTS=<pasta> npm run test:e2e:superpowers
 */
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const repo = process.cwd();
const dist = ensureClientBuild(repo, "authenticated");
const expectedIds = readdirSync(join(repo, "shared", "superpowers", "content"))
  .filter((name) => name.endsWith(".html"))
  .map((name) => name.slice(0, -".html".length).toLowerCase())
  .sort();
const shotsDir = process.env.SUPERPOWERS_E2E_SHOTS ?? "";
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function open(role) {
  const server = await startStaticServer(dist, {
    port: 0,
    emulateHeaders: true,
    apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: role, multiTenant: true }),
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript((storage) => {
    // Só a aplicação principal grava o aceite inicial; molduras opacas não têm acesso a storage.
    if (window.top !== window) return;
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", (route) =>
    new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  const requests = [];
  const consoleErrors = [];
  page.on("request", (request) => requests.push({ method: request.method(), url: request.url() }));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${error.message}`));
  await page.goto(`${server.origin}/?next=%2Fsuperpowers#/login`);
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL((url) => url.hash === "#/superpowers");
  // O login é uma escrita em /api fora do fluxo de Superpowers; as verificações começam depois dele.
  requests.length = 0;
  return { server, context, page, requests, consoleErrors };
}

let main;
const extraSessions = [];
try {
  main = await open("professional");
  const { page, server, requests, consoleErrors } = main;
  await page.getByRole("heading", { name: "Superpowers", level: 1 }).waitFor();
  const tablist = page.getByRole("tablist", { name: "Roteiros Superpowers" });
  const tabs = tablist.getByRole("tab");

  // 1) Dez abas; cada uma monta a moldura e mostra conteúdo.
  assert.equal(await tabs.count(), expectedIds.length, "dez abas no catálogo");
  const tabIds = [];
  for (let index = 0; index < expectedIds.length; index += 1) {
    const tab = tabs.nth(index);
    await tab.click();
    const id = (await tab.getAttribute("id")).replace("superpowers-tab-", "");
    tabIds.push(id);
    const frame = page.frameLocator(`iframe[data-superpowers-id="${id}"]`);
    await frame.locator("h1, h2").first().waitFor({ state: "visible", timeout: 20000 });
  }
  assert.deepEqual([...tabIds].sort(), expectedIds, "abas correspondem aos arquivos-fonte");

  // 2) Rascunho sobrevive à troca de aba (a moldura permanece montada). O passo 1 deixou a última
  // aba ativa; a Edição 1 precisa ser selecionada antes de preencher, senão o campo está oculto.
  const trilhaId = "trilha-observacao-6-a-12";
  const trilhaTab = page.getByRole("tab", { name: /Edição 1/ });
  await trilhaTab.click();
  const note = page.frameLocator(`iframe[data-superpowers-id="${trilhaId}"]`).locator("textarea").first();
  await note.fill("rascunho sintético 1");
  await page.getByRole("tab", { name: /Circuito Visual/ }).click();
  await trilhaTab.click();
  assert.equal(await note.inputValue(), "rascunho sintético 1", "rascunho preservado ao voltar à aba");

  // 3) Isolamento: a moldura não alcança a origem do app.
  const shellFrames = page.frames().filter((frame) => frame.url().endsWith("/superpowers/frame.html"));
  assert.equal(shellFrames.length, expectedIds.length, "uma moldura por aba visitada");
  for (const frame of shellFrames) {
    const probe = await frame.evaluate(() => {
      const probeOf = (read) => {
        try {
          read();
          return "acessível";
        } catch (error) {
          return error.name;
        }
      };
      return {
        pai: probeOf(() => window.parent.document.title),
        armazenamento: probeOf(() => window.localStorage),
        cookies: probeOf(() => document.cookie),
      };
    });
    assert.deepEqual(probe, { pai: "SecurityError", armazenamento: "SecurityError", cookies: "SecurityError" }, frame.url());
  }

  // 4) Rede: nenhuma escrita em /api e nenhuma requisição para fora da origem.
  const writes = requests.filter((request) => new URL(request.url).pathname.startsWith("/api/") && request.method !== "GET");
  assert.deepEqual(writes, [], "nenhuma escrita em /api");
  const external = requests.filter((request) => !request.url.startsWith(server.origin) && !request.url.startsWith("data:"));
  assert.deepEqual(external.map((request) => request.url), [], "nenhuma requisição externa");
  const contentReads = requests.filter((request) => new URL(request.url).pathname.startsWith("/api/superpowers/"));
  assert.ok(contentReads.length >= expectedIds.length, `roteiros lidos da API: ${contentReads.length}`);

  // 5) Cabeçalhos efetivos: moldura enquadrável só pela própria origem; o app segue sem enquadramento.
  const shellHeaders = (await page.request.get(`${server.origin}/superpowers/frame.html`)).headers();
  assert.equal(shellHeaders["x-frame-options"], "SAMEORIGIN");
  assert.match(shellHeaders["content-security-policy"], /frame-ancestors 'self'/);
  assert.doesNotMatch(shellHeaders["content-security-policy"], /frame-ancestors 'none'/);
  const appHeaders = (await page.request.get(`${server.origin}/`)).headers();
  assert.equal(appHeaders["x-frame-options"], "DENY");
  assert.match(appHeaders["content-security-policy"], /frame-ancestors 'none'/);

  // 6) Atributos da moldura: sem allow-same-origin; cópia permitida só pela permissão clipboard-write.
  const trilhaFrameEl = page.locator(`iframe[data-superpowers-id="${trilhaId}"]`);
  const sandbox = await trilhaFrameEl.getAttribute("sandbox");
  assert.match(sandbox, /allow-scripts/);
  assert.doesNotMatch(sandbox, /allow-same-origin/);
  assert.equal(await trilhaFrameEl.getAttribute("allow"), "clipboard-write");

  // 7) Sem violação de CSP nem erro de script no fluxo.
  // Bloqueio de foco: o HTML original chama focus() sem gesto do usuário, e a moldura não recebe
  // focus-without-user-activation (allow="clipboard-write"). O navegador registra esse bloqueio como
  // aviso de política de permissões. Não é violação de CSP; o conteúdo não é reescrito para evitá-lo.
  const permissionNotes = consoleErrors.filter((text) => /Permissions policy violation/i.test(text));
  assert.deepEqual(
    permissionNotes.filter((text) => !/focus-without-user-activation/.test(text)),
    [],
    "só o bloqueio de foco conhecido na política de permissões",
  );
  assert.deepEqual(consoleErrors.filter((text) => /Content Security Policy|Refused to/i.test(text)), [], "sem violação de CSP");
  assert.deepEqual(consoleErrors.filter((text) => /pageerror|Uncaught/i.test(text)), [], "sem erro de script");
  console.log(`superpowers e2e · bloqueios de foco conhecidos: ${permissionNotes.length}`);

  if (shotsDir) await page.screenshot({ path: join(shotsDir, "superpowers-trilha.png") });
  console.log("superpowers e2e · profissional: ok");

  // 8) Operador e reader: rota negada e nenhuma moldura montada.
  for (const role of ["operator", "reader"]) {
    const denied = await open(role);
    extraSessions.push(denied);
    await denied.page.getByRole("heading", { name: "Acesso não autorizado" }).waitFor({ timeout: 15000 });
    assert.equal(await denied.page.locator("iframe[data-superpowers-id]").count(), 0, `${role} sem moldura`);
    console.log(`superpowers e2e · ${role}: negado`);
  }
  console.log("superpowers e2e: todas as verificações passaram");
} finally {
  for (const session of [main, ...extraSessions]) {
    if (!session) continue;
    await session.context.close();
    await session.server.close();
  }
  await browser.close();
}
