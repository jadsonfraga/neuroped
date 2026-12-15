/**
 * Prova no Chromium do Superpowers, com sessão sintética e cabeçalhos do _headers emulados.
 * Verifica: hub com dez abas que montam a moldura; rascunho que sobrevive à troca de aba;
 * moldura sem acesso à origem do app; cada roteiro com rota própria (nome do catálogo no
 * cabeçalho e moldura da aba correspondente, sem allow-same-origin); nenhuma escrita em /api e
 * nenhuma requisição para fora da origem; cabeçalhos da moldura e do app; sem violação de CSP;
 * operator liberado; reader negado no hub e nas rotas próprias.
 *
 * Execução: npm run test:e2e:superpowers
 * Capturas opcionais: SUPERPOWERS_E2E_SHOTS=<pasta> npm run test:e2e:superpowers
 */
import assert from "node:assert/strict";
import { assertSuperpowersReport } from "./superpowers-report-checks.mjs";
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
const FIRST_TAB_ID = "trilha-observacao-6-a-12";
// Mesmos pares rota, aba e nome de shared/superpowers/catalog.ts (tests/unit/superpowers-tools.test.ts confere).
const TOOL_ROUTES = [
  { route: "/superpowers-trilha-6-12-ed1", id: "trilha-observacao-6-a-12", name: "Trilha 6–12 · Edição 1 · Superpowers" },
  { route: "/superpowers-trilha-6-12-ed2", id: "trilha-observacao-6-a-12-v2", name: "Trilha 6–12 · Edição 2 · Superpowers" },
  { route: "/superpowers-trilha-6-12-ed3", id: "trilha-observacao-6-a-12-v3", name: "Trilha 6–12 · Edição 3 · Superpowers" },
  { route: "/superpowers-trilha-6-12-ed4", id: "trilha-observacao-6-a-12-v4", name: "Trilha 6–12 · Edição 4 · Superpowers" },
  { route: "/superpowers-trilha-6-12-ed5", id: "trilha-observacao-6-a-12-v5", name: "Trilha 6–12 · Edição 5 · Superpowers" },
  { route: "/superpowers-circuito-visual-2-6", id: "circuito-visual-2-a-6", name: "Circuito Visual 2–6 · Superpowers" },
  { route: "/superpowers-circuito-habilidades-2-6", id: "circuito-de-habilidades-2-a-6", name: "Circuito de Habilidades 2–6 · Superpowers" },
  { route: "/superpowers-circuito-habilidades-6-13", id: "circuito-de-habilidades-6-a-13", name: "Circuito de Habilidades 6–13 · Superpowers" },
  { route: "/superpowers-oficina-descobertas-2-6", id: "oficina-de-descobertas-2-a-6", name: "Oficina de Descobertas 2–6 · Superpowers" },
  { route: "/superpowers-oficina-descobertas-6-17", id: "oficina-de-descobertas-6-a-17", name: "Oficina de Descobertas 6–17 · Superpowers" },
];
assert.deepEqual(TOOL_ROUTES.map((tool) => tool.id).sort(), expectedIds, "uma rota por aba");
const shotsDir = process.env.SUPERPOWERS_E2E_SHOTS ?? "";
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function open(role, isFrameUnavailable = () => false) {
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
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== server.origin) return route.abort();
    if (url.pathname === "/superpowers/frame.html" && isFrameUnavailable()) {
      return route.fulfill({ status: 503, contentType: "text/html", body: "<p>Indisponível</p>" });
    }
    return route.continue();
  });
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

/** A moldura não alcança o pai, o armazenamento nem os cookies do app. */
async function assertFrameIsolated(frame) {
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
  const copies = [];
  for (let index = 0; index < expectedIds.length; index += 1) {
    const tab = tabs.nth(index);
    await tab.click();
    const id = (await tab.getAttribute("id")).replace("superpowers-tab-", "");
    tabIds.push(id);
    const frame = page.frameLocator(`iframe[data-superpowers-id="${id}"]`);
    await frame.locator("h1, h2").first().waitFor({ state: "visible", timeout: 20000 });
    copies.push(await assertSuperpowersReport({ page, frame, id, origin: server.origin }));
  }
  assert.deepEqual([...tabIds].sort(), expectedIds, "abas correspondem aos arquivos-fonte");
  console.log(`superpowers e2e · ${copies.length} resumos verificados: ${copies.filter((mode) => mode === "clipboard").length} cópias automáticas, ${copies.filter((mode) => mode === "selection").length} seleções manuais`);

  // 2) Rascunho sobrevive à troca de aba (a moldura permanece montada). O passo 1 deixou a última
  // aba ativa; a Edição 1 precisa ser selecionada antes de preencher, senão o campo está oculto.
  const trilhaId = FIRST_TAB_ID;
  const trilhaTab = page.getByRole("tab", { name: /Edição 1/ });
  await trilhaTab.click();
  const note = page.frameLocator(`iframe[data-superpowers-id="${trilhaId}"]`).locator("textarea").first();
  await note.fill("rascunho sintético 1");
  await page.getByRole("tab", { name: /Circuito Visual/ }).click();
  await trilhaTab.click();
  assert.equal(await note.inputValue(), "rascunho sintético 1", "rascunho preservado ao voltar à aba");

  // A primeira edição não pode atribuir um rascunho a outra faixa ou modo de resposta.
  const trilha = page.frameLocator(`iframe[data-superpowers-id="${trilhaId}"]`);
  const faixa = trilha.getByLabel("Faixa do cenário");
  const modo = trilha.getByLabel("Modo de resposta");
  await trilha.getByLabel("Oportunidade ou apoio").selectOption({ label: "Convite inicial" });
  await trilha.getByLabel("Desfecho").selectOption({ label: "Ocorreu" });
  const registro = trilha.getByRole("button", { name: "Registrar tentativa", exact: true });
  await faixa.selectOption("1");
  await registro.click();
  assert.equal(await trilha.locator("#attempts fieldset").count(), 0, "mudança de faixa não reatribui o rascunho");
  assert.match(await trilha.locator("#warn").innerText(), /configuração original/);
  assert.equal(await note.inputValue(), "rascunho sintético 1", "o bloqueio não descarta o rascunho");
  await faixa.selectOption("0");
  await modo.selectOption({ label: "Gestos, figuras ou CAA" });
  await registro.click();
  assert.equal(await trilha.locator("#attempts fieldset").count(), 0, "mudança de modo não reatribui o rascunho");
  await modo.selectOption({ label: "Sem preferência registrada" });
  await registro.click();
  assert.equal(await trilha.locator("#attempts fieldset").count(), 1, "restaurar contexto permite registrar");
  assert.match(await trilha.locator("#preview").inputValue(), /6–7 anos · Sem preferência registrada[^\n]*rascunho sintético 1/);

  // 3) Isolamento: nenhuma moldura do hub alcança a origem do app.
  const shellFrames = page.frames().filter((frame) => frame.url().endsWith("/superpowers/frame.html"));
  assert.equal(shellFrames.length, expectedIds.length, "uma moldura por aba visitada");
  for (const frame of shellFrames) await assertFrameIsolated(frame);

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

  // 7) Cada roteiro tem rota própria: nome do catálogo no cabeçalho e moldura da aba correspondente.
  for (const { route, id, name } of TOOL_ROUTES) {
    await page.evaluate((path) => {
      window.location.hash = path;
    }, route);
    await page.getByRole("heading", { name, level: 1, exact: true }).waitFor({ timeout: 15000 });
    await page.frameLocator(`iframe[data-superpowers-id="${id}"]`).locator("h1, h2").first().waitFor({ state: "visible", timeout: 20000 });
    const frameEl = page.locator(`iframe[data-superpowers-id="${id}"]`);
    assert.equal(await page.locator("iframe[data-superpowers-id]").count(), 1, `${route} monta uma única moldura`);
    assert.doesNotMatch(await frameEl.getAttribute("sandbox"), /allow-same-origin/, route);
    const handle = await frameEl.elementHandle();
    await assertFrameIsolated(await handle.contentFrame());
  }
  const toolWrites = requests.filter((request) => new URL(request.url).pathname.startsWith("/api/") && request.method !== "GET");
  assert.deepEqual(toolWrites, [], "roteiros por rota não escrevem em /api");

  // 8) Sem violação de CSP nem erro de script no fluxo.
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
  // 8b) Menu enxuto (por último: trocar de rota desmonta as molduras do hub): só a Edição 1 da Trilha 6–12 aparece no menu lateral;
  // as Edições 2 a 5 saem do menu e continuam abrindo por link direto.
  const sidebar = page.locator(".np-app-sidebar");
  assert.ok(await sidebar.locator('a[href="/superpowers-trilha-6-12-ed1"]').count() >= 1, "Edição 1 segue no menu");
  for (const edition of [2, 3, 4, 5]) {
    assert.equal(await sidebar.locator(`a[href="/superpowers-trilha-6-12-ed${edition}"]`).count(), 0, `Edição ${edition} fora do menu`);
  }
  await page.evaluate(() => { window.location.hash = "/superpowers-trilha-6-12-ed3"; });
  await page.getByRole("heading", { name: "Trilha 6–12 · Edição 3 · Superpowers", level: 1, exact: true }).waitFor({ timeout: 15000 });
  assert.equal(await sidebar.locator('a[href="/superpowers-trilha-6-12-ed3"]').count(), 0, "abrir por link não recoloca a edição no menu");

  console.log("superpowers e2e · profissional: ok");

  // 9) Operador: liberado por decisão do responsável. Hub, primeira aba e uma rota própria.
  const operator = await open("operator");
  extraSessions.push(operator);
  await operator.page.getByRole("heading", { name: "Superpowers", level: 1 }).waitFor({ timeout: 15000 });
  await operator.page
    .frameLocator(`iframe[data-superpowers-id="${FIRST_TAB_ID}"]`)
    .locator("h1, h2").first().waitFor({ timeout: 20000 });
  await operator.page.evaluate(() => {
    window.location.hash = "/superpowers-circuito-visual-2-6";
  });
  await operator.page.getByRole("heading", { name: "Circuito Visual 2–6 · Superpowers", level: 1, exact: true }).waitFor({ timeout: 15000 });
  await operator.page
    .frameLocator('iframe[data-superpowers-id="circuito-visual-2-a-6"]')
    .locator("h1, h2").first().waitFor({ timeout: 20000 });
  console.log("superpowers e2e · operator: liberado no hub e em rota própria");

  // Moldura indisponível: onLoad sozinho não prova que o roteiro abriu.
  // A API continua funcionando; a equipe precisa poder recuperar a aba sem recarregar o hub.
  let frameUnavailable = true;
  const interrupted = await open("professional", () => frameUnavailable);
  extraSessions.push(interrupted);
  const recovery = interrupted.page.getByRole("alert").filter({ hasText: "Não foi possível abrir o roteiro na tela." });
  await recovery.waitFor({ timeout: 15000 });
  frameUnavailable = false;
  await recovery.getByRole("button", { name: "Tentar novamente" }).click();
  await interrupted.page.frameLocator(`iframe[data-superpowers-id="${FIRST_TAB_ID}"]`)
    .locator("h1, h2").first().waitFor();
  assert.equal(await recovery.count(), 0, "repetir abre o roteiro sem recarregar o hub");

  // 10) Reader: negado no hub e em rota própria, sem moldura montada.
  const denied = await open("reader");
  extraSessions.push(denied);
  await denied.page.getByRole("heading", { name: "Acesso não autorizado" }).waitFor({ timeout: 15000 });
  assert.equal(await denied.page.locator("iframe[data-superpowers-id]").count(), 0, "reader sem moldura no hub");
  await denied.page.evaluate(() => {
    window.location.hash = "/superpowers-trilha-6-12-ed1";
  });
  await denied.page.getByRole("heading", { name: "Acesso não autorizado" }).waitFor({ timeout: 15000 });
  assert.equal(await denied.page.locator("iframe[data-superpowers-id]").count(), 0, "reader sem moldura em rota própria");
  console.log("superpowers e2e · reader: negado no hub e em rota própria");
} finally {
  for (const session of [main, ...extraSessions]) {
    if (!session) continue;
    await session.context.close();
    await session.server.close();
  }
  await browser.close();
}

const { verifyCircuitAge } = await import("./superpowers-circuitos-idade.mjs");
await verifyCircuitAge();
await import("./superpowers-oficinas.mjs");
console.log("superpowers e2e: todas as verificações passaram");
