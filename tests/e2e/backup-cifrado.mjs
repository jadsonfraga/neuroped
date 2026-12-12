// E2E: o backup exportado da lista de pacientes sai cifrado por senha e volta
// pela importação só com a senha certa. Build local (VITE_AUTH_MODE=local),
// API simulada por rota; só dados fictícios, nenhuma rede externa.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";

const PASS = "senha-ficticia-do-teste";
const PATIENTS = [
  { id: "paciente-sintetico-alfa", name: "Paciente Sintético Alfa", birthDate: "2019-03-01", notes: "Nota sintética alfa" },
  { id: "paciente-sintetico-bravo", name: "Paciente Sintético Bravo", birthDate: "2018-07-15", notes: null },
];
const RESULTS = {
  "paciente-sintetico-alfa": [{ id: "res-alfa-1", scaleName: "Escala Sintética", responses: [1, 0, 2], patientAge: 84 }],
  "paciente-sintetico-bravo": [],
};

const server = await startStaticServer("dist/public", { port: 0 });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const pageErrors = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block", acceptDownloads: true });
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  // Diagnóstico: registra cada fetch do app e como ele terminou (só URLs fictícias).
  await context.addInitScript(() => {
    const log = [];
    Object.defineProperty(window, "__npFetchLog", { value: log });
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input?.url ?? String(input);
      try {
        const response = await original(input, init);
        log.push(`${url} -> ${response.status}`);
        return response;
      } catch (error) {
        log.push(`${url} -> erro ${String(error)}`);
        throw error;
      }
    };
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  page.on("requestfailed", (request) => pageErrors.push(`falhou ${request.url()} ${request.failure()?.errorText ?? ""}`));

  const created = [];
  const resultPosts = [];
  const sentBodies = [];
  page.on("request", (req) => sentBodies.push(req.url() + (req.postData() ?? "")));
  // Predicado em vez de glob: casa a rota pelo caminho, com ou sem query.
  await page.route((url) => url.pathname === "/api/patients" || url.pathname.startsWith("/api/patients/"), async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "POST" && url.pathname === "/api/patients") {
      const body = request.postDataJSON();
      created.push(body);
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: `importado-${created.length}`, ...body }) });
    }
    const resultsMatch = url.pathname.match(/^\/api\/patients\/([^/]+)\/results$/);
    if (resultsMatch) {
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(RESULTS[decodeURIComponent(resultsMatch[1])] ?? []) });
    }
    if (url.pathname === "/api/patients") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ data: PATIENTS, total: PATIENTS.length, pagination: { total: PATIENTS.length, hasMore: false } }),
      });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
  await page.route((url) => url.pathname === "/api/results" || url.pathname.startsWith("/api/results/"), async (route) => {
    resultPosts.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, contentType: "application/json", body: "{}" });
  });

  const consoleErrors = [];
  const apiResponses = [];
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (!url.pathname.startsWith("/api/")) return;
    const type = response.headers()["content-type"] ?? "";
    apiResponses.push(`${response.request().method()} ${url.pathname}${url.search} -> ${response.status()} ${type}`);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  await page.goto(`${server.origin}/#/pacientes`);
  try {
    await page.getByText("Paciente Sintético Alfa").first().waitFor({ timeout: 30_000 });
  } catch (error) {
    // Diagnóstico: o que a tela mostrou em vez da lista (só dados fictícios).
    const seen = await page.evaluate(() => ({
      href: location.href,
      fetches: window.__npFetchLog ?? null,
      text: document.body.innerText.slice(0, 2000),
    }));
    console.error("[backup-cifrado] lista não apareceu:", JSON.stringify(seen, null, 2));
    console.error("[backup-cifrado] API:", apiResponses);
    console.error("[backup-cifrado] requisições à API:", sentBodies.filter((entry) => entry.includes("/api/")).map((entry) => entry.slice(0, 160)));
    console.error("[backup-cifrado] erros:", pageErrors, consoleErrors.slice(0, 10));
    throw error;
  }

  // 1) Exportar: senha curta e senhas diferentes são recusadas antes de gerar o arquivo.
  await page.getByRole("button", { name: "Backup", exact: true }).click();
  const dialog = page.getByTestId("backup-passphrase-dialog");
  await dialog.waitFor();
  await dialog.getByLabel("Senha do backup").fill("curta");
  await dialog.getByLabel("Repita a senha").fill("curta");
  await dialog.getByRole("button", { name: "Exportar cifrado" }).click();
  await dialog.getByRole("alert").filter({ hasText: /pelo menos 10/ }).waitFor();
  await dialog.getByLabel("Senha do backup").fill(PASS);
  await dialog.getByLabel("Repita a senha").fill(PASS + "x");
  await dialog.getByRole("button", { name: "Exportar cifrado" }).click();
  await dialog.getByRole("alert").filter({ hasText: /não conferem/ }).waitFor();
  await dialog.getByLabel("Repita a senha").fill(PASS);
  const downloadPromise = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Exportar cifrado" }).click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(), /^neuroped-backup-\d{4}-\d{2}-\d{2}\.cifrado\.json$/);
  const filePath = await download.path();
  const fileText = await readFile(filePath, "utf8");
  const envelope = JSON.parse(fileText);
  assert.equal(envelope.format, "neuroped-backup-cifrado");
  assert.equal(envelope.cipher.name, "AES-GCM");
  assert.equal(envelope.kdf.name, "PBKDF2");
  assert.ok(envelope.kdf.iterations >= 600000);
  assert.doesNotMatch(fileText, /Sintético|Sint\\u00e9tico|paciente-sintetico|Escala|2019-03-01|Nota sint/i, "nada do paciente em claro no arquivo");
  assert.ok(!fileText.includes(PASS), "a senha não vai para o arquivo");
  await page.getByText(/Backup cifrado de 2 paciente\(s\) exportado\./).first().waitFor();
  console.log("Exportação: arquivo cifrado, sem dados em claro");

  // 2) Importar com senha errada: nada é criado.
  const fileInput = page.locator('input[type="file"][accept=".json"]');
  await fileInput.setInputFiles(filePath);
  await dialog.waitFor();
  await page.getByRole("heading", { name: "Abrir backup cifrado" }).waitFor();
  await dialog.getByLabel("Senha do backup").fill("senha-errada-do-teste");
  await dialog.getByRole("button", { name: "Abrir e importar" }).click();
  await dialog.getByRole("alert").filter({ hasText: /Senha incorreta/ }).waitFor();
  assert.equal(created.length, 0, "senha errada não importa nada");

  // 3) Senha certa: os dois pacientes e o resultado voltam.
  await dialog.getByLabel("Senha do backup").fill(PASS);
  await dialog.getByRole("button", { name: "Abrir e importar" }).click();
  await page.getByText(/2 paciente\(s\) integralmente importado\(s\)\./).first().waitFor();
  assert.deepEqual(created.map((p) => p.name), ["Paciente Sintético Alfa", "Paciente Sintético Bravo"]);
  assert.equal(created[0].birthDate, "2019-03-01");
  assert.equal(created[0].notes, "Nota sintética alfa");
  assert.equal(resultPosts.length, 1);
  assert.equal(resultPosts[0].scaleName, "Escala Sintética");
  assert.deepEqual(resultPosts[0].responses, [1, 0, 2]);
  console.log("Importação: senha errada barrada; senha certa restaura pacientes e resultados");

  // 4) Backup antigo em claro continua importável (compatibilidade de leitura).
  const legacy = { version: "1.0", app: "NeuroPed", exportedAt: "2026-01-01T00:00:00.000Z", patients: [{ id: "legado-1", name: "Paciente Sintético Legado" }], results: { "legado-1": [] } };
  await fileInput.setInputFiles({ name: "neuroped-backup-antigo.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(legacy)) });
  await page.getByText(/1 paciente\(s\) integralmente importado\(s\)\./).first().waitFor();
  assert.equal(created.at(-1).name, "Paciente Sintético Legado");
  console.log("Backup antigo em claro: ainda importa");

  // 5) A senha não sai da aba nem fica no armazenamento do navegador.
  assert.ok(!sentBodies.some((entry) => entry.includes(PASS)), "a senha não vai em nenhuma requisição");
  const stored = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
  assert.ok(!stored.includes(PASS), "a senha não fica no armazenamento do navegador");
  assert.deepEqual(pageErrors, [], `erros de página: ${pageErrors.join(" | ")}`);
  await context.close();
  console.log("Backup cifrado E2E: ok");
} finally {
  await browser.close();
  await server.close();
}
