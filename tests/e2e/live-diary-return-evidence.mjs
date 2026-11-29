// Chromium → compiled Pages Worker → isolated D1. No production traffic or credentials.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const { DIARY_RETURN_TEST_MINIFLARE: miniflare, DIARY_RETURN_TEST_WORKER: workerPath } = process.env;
assert.ok(miniflare && workerPath, "Informe Miniflare e o Worker de Pages compilado localmente");
const { Miniflare, convertV4MiniflareOptions } = await import(pathToFileURL(miniflare));
const dir = mkdtempSync(join(tmpdir(), "np-diary-return-"));
const password = randomBytes(24).toString("base64url");
const dataKey = randomBytes(48).toString("base64url");
const syntheticDb = join(dir, "fixture.sqlite");
const clinicId = "clinica-alfa-sintetica";
const patientA = "audit-patient-000";
const patientB = "audit-patient-001";
const marker = "Pediu uma pausa antes de sair da sala (registro sintético).";
let mf;
let server;
let browser;
let networkAttempt = false;
try {
  const fixture = spawnSync(process.execPath, ["--import", "tsx", "tests/e2e/fixtures/live-patient-discovery.mts", syntheticDb], {
    env: { ...process.env, LIVE_DISCOVERY_PASSWORD: password, LIVE_DISCOVERY_FIXTURE_DATA_KEY: dataKey },
    stdio: "inherit",
  });
  assert.equal(fixture.status, 0);
  const options = {
    modules: true,
    compatibilityDate: "2024-11-01",
    compatibilityFlags: ["nodejs_compat"],
    script: readFileSync(workerPath, "utf8"),
    d1Databases: { DB: "diary-return-fictitious" },
    outboundService: async () => { networkAttempt = true; return new Response(null, { status: 418 }); },
    bindings: {
      ENVIRONMENT: "production", CLINICAL_LIVE_ENABLED: "true",
      NEUROPED_JWT_SECRET: randomBytes(48).toString("base64url"), CLINICAL_DATA_KEY: dataKey,
      CLINICAL_DATA_KEY_ID: "k-mc-1", CLINICAL_INDEX_KEY: randomBytes(48).toString("base64url"),
    },
  };
  mf = new Miniflare(convertV4MiniflareOptions ? convertV4MiniflareOptions(options) : options);
  const d1 = await mf.getD1Database("DB");
  const raw = new DatabaseSync(syntheticDb, { readOnly: true });
  try {
    const tableTypes = new Map(raw.prepare("PRAGMA table_list").all().map(row => [row.name, row.type]));
    const schema = raw.prepare("SELECT * FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all();
    const isTable = name => tableTypes.get(name) === "table";
    const tables = schema.filter(row => row.type === "table" && isTable(row.name));
    const quote = value => '"' + value.replaceAll('"', '""') + '"';
    const inserts = tables.flatMap(({ name }) => {
      const cols = raw.prepare("PRAGMA table_info(" + quote(name) + ")").all().map(row => quote(row.name));
      return raw.prepare("SELECT " + cols.map(col => "quote(" + col + ")").join("||','||") + " AS vals FROM " + quote(name)).all()
        .map(({ vals }) => "INSERT INTO " + quote(name) + " (" + cols.join(",") + ") VALUES (" + vals + ")");
    });
    const extra = schema.filter(row => ["index", "trigger"].includes(row.type) && isTable(row.tbl_name)
      && !/notifications_fts|clinical_notes_fts|memory_fts/.test(row.sql));
    const compositeParentKeys = extra.filter(row => row.name === "ux_live_patients_clinic_patient_scope");
    for (const statements of [
      [...tables, ...compositeParentKeys].map(row => row.sql),
      ["PRAGMA defer_foreign_keys=ON", ...inserts],
      extra.filter(row => !compositeParentKeys.includes(row)).map(row => row.sql),
    ]) {
      if (statements.length) await d1.batch(statements.map(sql => d1.prepare(sql)));
    }
  } finally {
    raw.close();
  }

  server = await startStaticServer("dist/public", { port: 0, async apiHandler(req, res) {
    const body = [];
    for await (const chunk of req) body.push(chunk);
    const response = await mf.dispatchFetch(new URL(req.url, server.origin).href, {
      method: req.method, headers: req.headers, body: /^(GET|HEAD)$/.test(req.method) ? undefined : Buffer.concat(body),
    });
    const headers = Object.fromEntries(response.headers);
    delete headers["content-length"];
    delete headers["content-encoding"];
    res.writeHead(response.status, headers);
    res.end(Buffer.from(await response.arrayBuffer()));
    return true;
  }});
  const base = new URL(server.origin);
  assert.equal(base.hostname, "127.0.0.1");
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  await context.route("**/*", route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  await context.addInitScript(items => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  let page = await context.newPage();
  page.setDefaultTimeout(12_000);
  // The disposable Worker simulates the edge with documentation-only IPs,
  // so separate client scenarios do not exhaust the same local rate limit.
  await page.setExtraHTTPHeaders({ "CF-Connecting-IP": "203.0.113.51" });
  const routeTo = id => new URL("/#/paciente/" + id, base).href;
  const diaryUrl = (patientId, clinic = clinicId) =>
    new URL("/api/live/diaries?" + new URLSearchParams({ clinicId: clinic, patientId, view: "return-evidence" }), base).href;
  await page.goto(new URL("/?next=" + encodeURIComponent("/paciente/" + patientA) + "#/login", base).href);
  async function logIn() {
    await page.locator("#login-email").fill("owner-a@example.test");
    await page.locator("#login-password").fill(password);
    const login = page.waitForResponse(r => new URL(r.url()).pathname === "/api/auth/login" && r.request().method() === "POST");
    await page.getByTestId("login-form").locator('button[type="submit"]').click();
    const logged = await login;
    assert.equal(logged.status(), 200);
    return (await logged.json()).accessToken;
  }

  const accessToken = await logIn();
  const headers = { Authorization: "Bearer " + accessToken };
  const region = page.getByRole("region", { name: "Diários para revisar no retorno" });
  await region.waitFor();

  // The school entry is written using the actual form the clinic already uses.
  // Our feature never writes. The registry is persisted by the existing Worker.
  await page.goto(new URL("/#/diario-escola?patientId=" + patientA, base).href);
  await page.getByRole("button", { name: "Novo registro" }).click();
  assert.equal(await page.getByTestId("diario-live-paciente").inputValue(), patientA);
  await page.getByLabel("Relatado por", { exact: true }).selectOption("school");
  await page.getByLabel("Data").fill("2026-09-20");
  await page.getByLabel("Ocorrências").fill(marker);
  await page.getByLabel("Intervenção da escola").fill("A professora ofereceu o cartão de pausa.");
  const saved = page.waitForResponse(res => new URL(res.url()).pathname === "/api/live/diaries" && res.request().method() === "POST");
  await page.getByRole("button", { name: "Salvar no prontuário" }).click();
  assert.equal((await saved).status(), 201);
  await page.getByText(marker, { exact: true }).waitFor();

  for (const [day, fields] of [
    ["21", { combinado: "Testar rotina visual", cumprimento: "não observado" }],
    ["22", { combinado: "Nova tentativa, ainda sem desfecho.", unrelatedField: "Não retornar este texto." }],
  ]) {
    const created = await context.request.post(new URL("/api/live/diaries", base).href, {
      headers,
      data: { clinicId, patientId: patientA, diaryId: "diario-aderencia", entryDate: "2026-09-" + day, reportedBy: "family", fields },
    });
    assert.equal(created.status(), 201, await created.text());
  }
  const use = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/live/diaries") use.push(request.method());
  });
  await page.goto(routeTo(patientA));
  await region.waitFor();
  assert.deepEqual(use, [], "a ficha não consulta diários até o clique");
  const reviewResponse = page.waitForResponse(res => res.url() === diaryUrl(patientA));
  const open = () => region.getByRole("button", { name: "Consultar registros dos diários" }).click();
  await open();
  const wire = await reviewResponse;
  assert.equal(wire.status(), 200, await wire.text());
  assert.match(wire.headers()["cache-control"], /no-store/);
  assert.doesNotMatch(await wire.text(), /Não retornar este texto|unrelatedField|payload_encrypted/);
  await region.getByText(marker, { exact: true }).waitFor();
  await region.getByText(/Desfecho não informado/).waitFor();
  await region.getByText(/Marcado como não observado/).waitFor();
  await region.getByText(/Diário Escolar · Observação registrada/).waitFor();
  const school = region.getByTestId("diary-return-entry").filter({ hasText: marker });
  assert.match(await school.textContent(), /20\/09\/2026.*Lançado em:.*Escola.*cartão de pausa/);
  await school.locator("summary").click();
  await school.getByText(/Sua conta clínica/).waitFor();
  assert.equal((await context.request.get(diaryUrl(patientA, "clinica-beta-sintetica"), { headers })).status(), 403);
  assert.equal((await context.request.get(diaryUrl("patient-missing"), { headers })).status(), 404);
  assert.equal((await context.request.get(diaryUrl(patientA))).status(), 401);
  assert.deepEqual(use, ["GET"], "o painel tem uma única leitura e não escreve");

  // Real source link keeps the patient selected and shows the original report.
  await school.getByRole("link", { name: "Abrir diário de origem" }).click();
  await page.getByRole("heading", { name: "Diário Escolar" }).waitFor();
  assert.equal(await page.getByTestId("diario-live-paciente").inputValue(), patientA);
  await page.getByRole("button", { name: "Histórico" }).click();
  await page.getByText(marker, { exact: true }).waitFor();
  await page.goto(routeTo(patientA));
  await region.waitFor();

  // A verified old GET in transit must not populate a different chart.
  const oldRoute = "**/api/live/diaries?*view=return-evidence*";
  let release, started, completed;
  const waiting = new Promise(resolve => { started = resolve; });
  const go = new Promise(resolve => { release = resolve; });
  const done = new Promise(resolve => { completed = resolve; });
  const hold = async route => {
    try {
      const reply = await route.fetch();
      started(reply.status());
      await go;
      try { await route.fulfill({ response: reply }); }
      catch (error) { if (!/already handled|Target page|Request context|invalid interception|aborted/i.test(String(error))) throw error; }
    } finally { completed(); }
  };
  await page.route(oldRoute, hold, { times: 1 });
  try {
    await open();
    assert.equal(await waiting, 200);
    await page.goto(routeTo(patientB));
    await region.getByRole("button", { name: "Consultar registros dos diários" }).waitFor();
  } finally {
    release();
    await done;
    await page.unroute(oldRoute, hold);
  }
  await open();
  await region.getByText("Nenhum registro ativo encontrado nesses dois diários.").waitFor();
  assert.equal(await region.getByText(marker, { exact: true }).count(), 0);
  await page.goto(routeTo(patientA));
  await region.getByRole("button", { name: "Consultar registros dos diários" }).waitFor();

  const fail = route => route.abort("failed");
  await page.route(oldRoute, fail, { times: 1 });
  await open();
  await region.getByRole("alert").getByText("Não foi possível confirmar os registros dos diários.").waitFor();
  assert.equal(await region.getByText("Nenhum registro ativo encontrado nesses dois diários.").count(), 0);
  await region.getByRole("button", { name: "Tentar consultar novamente" }).click();
  await region.getByText(marker, { exact: true }).waitFor();
  assert.equal(await page.evaluate(needle => [localStorage, sessionStorage].some(store => Object.values(store).some(v => v.includes(needle))), marker), false);
  const count = await d1.prepare("SELECT COUNT(*) AS total FROM live_diary_entries").first("total");
  assert.equal(count, 3, "o cockpit não adicionou registros ao banco");
  assert.equal(networkAttempt, false);
  console.log("[diários-retorno] Chromium → Pages → D1: registro pela tela original, retorno em outra sessão de página, três estados, abertura da fonte, leitura perdida, escopo, sem escrita clínica.");
} finally {
  await browser?.close();
  await server?.close();
  await mf?.dispose();
  rmSync(dir, { recursive: true, force: true });
}
