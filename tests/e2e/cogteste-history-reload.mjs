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

const { COGTESTE_TEST_MINIFLARE: miniflare, COGTESTE_TEST_WORKER: workerPath } = process.env;
assert.ok(miniflare && workerPath, "Informe Miniflare e o Worker de Pages compilado localmente");
const { Miniflare, convertV4MiniflareOptions } = await import(pathToFileURL(miniflare));
const dir = mkdtempSync(join(tmpdir(), "np-cogteste-"));
const password = randomBytes(24).toString("base64url");
const dataKey = randomBytes(48).toString("base64url");
const syntheticDb = join(dir, "fixture.sqlite");
const clinicId = "clinica-alfa-sintetica";
const patientA = "audit-patient-155";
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
    d1Databases: { DB: "cogteste-fictitious" },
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

  await logIn();
  const lab = page.getByRole("tab", { name: "Cogteste", exact: true });
  const noHistory = page.getByText("Nenhuma sessão recuperada do laboratório.", { exact: true });
  await lab.click();
  await noHistory.waitFor();

  await page.getByLabel("Idade cronológica em meses").fill("12");
  await page.getByLabel("Quem acompanhou (papel, sem nome)").fill("Responsável sintético");
  await page.getByRole("button", { name: "Preparar atividade selecionada" }).click();
  await page.getByRole("button", { name: "Iniciar", exact: true }).click();
  await page.getByRole("button", { name: "Pausar agora", exact: true }).click();

  let writes = 0;
  let retrievalUnavailable = true;
  await page.route("**/api/live/events**", async route => {
    if (route.request().method() === "POST") writes++;
    if (route.request().method() === "GET" && retrievalUnavailable &&
        new URL(route.request().url()).searchParams.get("status") === "active") {
      return route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
    }
    return route.fallback();
  });
  const confirmed = page.waitForResponse(r => new URL(r.url()).pathname === "/api/live/events" && r.request().method() === "POST");
  await page.getByRole("button", { name: "Salvar no prontuário" }).click();
  assert.equal((await confirmed).status(), 201);
  await page.getByText(/Gravação confirmada no prontuário/).waitFor();
  await page.getByText(/Histórico indisponível/).waitFor();
  assert.equal(await page.getByText(/Histórico atualizado/).count(), 0, "confirmar a gravação não comprova releitura");
  assert.equal(await page.getByText(/Domínios sem sessão recuperada/).count(), 0, "falha de leitura não equivale à ausência de avaliação");
  assert.equal(await noHistory.count(), 0);
  retrievalUnavailable = false;
  await page.getByRole("button", { name: "Recarregar histórico" }).click();
  await page.getByRole("button", { name: "Recuperar para retomada", exact: true }).waitFor();
  assert.equal(await page.getByText(/Domínios sem sessão recuperada/).count(), 1);
  assert.equal(writes, 1, "recarregar não repete gravação");
  assert.equal(await d1.prepare("SELECT COUNT(*) AS count FROM live_clinical_events WHERE patient_id=? AND clinic_id=? AND event_type='observation'").bind(patientA, clinicId).first("count"), 1);
  assert.equal(networkAttempt, false);
  console.log("[cogteste] gravação 201, histórico 503 sem falsa confirmação e recuperação sem regravar.");
} catch (error) {
  console.error(error);
  throw error;
} finally {
  await browser?.close();
  await server?.close();
  await mf?.dispose();
  rmSync(dir, { recursive: true, force: true });
}
