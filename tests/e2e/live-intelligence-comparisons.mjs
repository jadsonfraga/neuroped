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

const { INTELLIGENCE_TEST_MINIFLARE: miniflare, INTELLIGENCE_TEST_WORKER: workerPath } = process.env;
assert.ok(miniflare && workerPath, "Informe Miniflare e o Worker de Pages compilado localmente");
const { Miniflare, convertV4MiniflareOptions } = await import(pathToFileURL(miniflare));
const dir = mkdtempSync(join(tmpdir(), "np-intelligence-review-"));
const password = randomBytes(24).toString("base64url");
const dataKey = randomBytes(48).toString("base64url");
const syntheticDb = join(dir, "fixture.sqlite");
const clinicId = "clinica-alfa-sintetica";
const patientA = "audit-patient-000";
const patientB = "audit-patient-001";
const marker = "Despertar sintético";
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
    d1Databases: { DB: "intelligence-review-fictitious" },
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
  const urlFor = (patientId, clinic = clinicId, extra = {}) =>
    new URL("/api/live/intelligence?" + new URLSearchParams({ clinicId: clinic, patientId, view: "comparisons", ...extra }), base).href;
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
  const submit = async (valueNumber, day, provenanceSource, provenanceKind) => {
    const response = await context.request.post(new URL("/api/live/events", base).href, {
      headers, data: {
        clinicId, patientId: patientA, eventType: "outcome", provenanceSource, provenanceKind,
        occurredAt: "2026-09-" + day + "T10:00:00Z", encounterId: "synthetic-visit-" + day,
        payload: {
          domain: "sleep", measure: marker, goalId: "synthetic-goal", unit: "por noite", context: "home",
          valueNumber, valueText: "Nota sintética excluída da projeção.",
        },
      },
    });
    assert.equal(response.status(), 201, await response.text());
  };
  await submit(4, "19", "clinician", "observed");
  await submit(2, "20", "clinician", "observed");
  await submit(3, "20", "family", "reported");

  const requestModes = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/live/intelligence") requestModes.push(request.method());
  });
  let region = page.getByRole("region", { name: "Comparações com fontes" });
  await region.waitFor();
  assert.deepEqual(requestModes, [], "não busca antes de solicitação do clínico");
  const reviewReply = page.waitForResponse(res => new URL(res.url()).pathname === "/api/live/intelligence");
  await region.getByRole("button", { name: "Consultar comparações" }).click();
  const firstReply = await reviewReply;
  assert.equal(firstReply.status(), 200, await firstReply.text());
  const firstBody = await firstReply.json();
  assert.equal(firstBody.comparisons?.length, 2, JSON.stringify(firstBody));
  const difference = region.locator("summary").filter({ hasText: /Diferença numérica/ });
  await difference.click();
  await region.getByText("Diferença aritmética: -2 por noite.").waitFor();
  await region.getByText("synthetic-visit-19", { exact: true }).waitFor();
  await region.getByText("Observação · Clínico: 4 por noite", { exact: true }).waitFor();
  const otherSources = region.locator("summary").filter({ hasText: /Valores distintos entre fontes/ });
  await otherSources.click();
  await region.getByText("Relato · Família: 3 por noite", { exact: true }).waitFor();

  const wire = await context.request.get(urlFor(patientA), { headers });
  assert.equal(wire.status(), 200);
  assert.match(wire.headers()["cache-control"], /(?:^|,\s*)no-store(?:,|$)/);
  const serialized = await wire.text();
  assert.doesNotMatch(serialized, /Nota sintética excluída|draft|safetyAlerts|payload_encrypted/);
  assert.equal((await context.request.get(urlFor(patientA, "clinica-beta-sintetica"), { headers })).status(), 403);
  assert.equal((await context.request.get(urlFor("patient-missing"), { headers })).status(), 404);
  assert.equal((await context.request.get(urlFor(patientA, clinicId, { status: "active" }), { headers })).status(), 400);
  assert.equal((await context.request.get(urlFor(patientA))).status(), 401);

  await region.getByRole("button", { name: "Fechar comparações" }).click();
  assert.equal(await region.getByText(marker, { exact: false }).count(), 0);

  // Use a genuine, already computed reply. Hold it in transit while changing
  // scope; the browser may cancel it, or the UI must ignore delivery.
  async function changeWithReplyInFlight(change) {
    let started;
    let release;
    let finished;
    const ready = new Promise(resolve => { started = resolve; });
    const resume = new Promise(resolve => { release = resolve; });
    const done = new Promise(resolve => { finished = resolve; });
    const pattern = "**/api/live/intelligence?*";
    const hold = async route => {
      try {
        const reply = await route.fetch();
        started(reply.status());
        await resume;
        try { await route.fulfill({ response: reply }); }
        catch (error) {
          if (!/already handled|Target page|Request context|invalid interception|aborted/i.test(String(error))) throw error;
        }
      } finally { finished(); }
    };
    await page.route(pattern, hold, { times: 1 });
    try {
      await region.getByRole("button", { name: "Consultar comparações" }).click();
      assert.equal(await ready, 200);
      await change();
    } finally {
      release();
      await done;
      await page.unroute(pattern, hold);
    }
    assert.equal(await page.getByText(marker, { exact: false }).count(), 0, "resposta anterior não entra no novo escopo");
  }

  await changeWithReplyInFlight(async () => {
    await page.evaluate(id => { location.hash = "/paciente/" + id; }, patientB);
    await page.waitForURL(url => url.hash === "#/paciente/" + patientB);
    await region.getByRole("button", { name: "Consultar comparações" }).waitFor();
  });
  await region.getByRole("button", { name: "Consultar comparações" }).click();
  await region.getByText("Nenhuma comparação estruturada disponível nesta janela.").waitFor();
  assert.equal(await region.getByText(marker, { exact: false }).count(), 0);
  // Grant the fictitious owner a second active membership only after the
  // cross-tenant denial test. No writes ever touch real Cloudflare.
  console.log("[intelligence-review] ✓ contrato, fontes, escopo e troca de paciente");
  const beta = "clinica-beta-sintetica";
  await d1.prepare("INSERT INTO clinic_memberships (clinic_id,user_id,role) VALUES (?, 'owner-a', 'professional')").bind(beta).run();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.setExtraHTTPHeaders({ "CF-Connecting-IP": "203.0.113.52" });
  await page.goto(routeTo(patientA));
  await page.reload();
  const clinicSelect = page.getByTestId("select-active-clinic");
  await clinicSelect.locator('option[value="' + beta + '"]').waitFor({ state: "attached" });
  await changeWithReplyInFlight(async () => {
    await clinicSelect.selectOption(beta);
    await page.waitForFunction(id => sessionStorage.getItem("neuroped:active-clinic-id") === id, beta);
    await region.waitFor({ state: "hidden" });
  });
  console.log("[intelligence-review] ✓ troca de clínica durante leitura");

  // Isolate the relogin scenario from the previous tab's clinic selection.
  await page.close();
  page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  page.setDefaultTimeout(12_000);
  await page.setExtraHTTPHeaders({ "CF-Connecting-IP": "203.0.113.53" });
  region = page.getByRole("region", { name: "Comparações com fontes" });
  page.on("request", request => {
    if (new URL(request.url()).pathname === "/api/live/intelligence") requestModes.push(request.method());
  });
  await page.goto(new URL("/?next=" + encodeURIComponent("/paciente/" + patientA) + "#/login", base).href);
  await logIn();
  await region.waitFor();
  // The route guard shows the login before logout finishes clearing local
  // state. Wait for the final document reload before starting the new login.
  const logoutReload = page.waitForEvent("domcontentloaded");
  await changeWithReplyInFlight(async () => {
    await page.getByTestId("button-session-exit").click();
    await page.locator("#login-email").waitFor();
  });
  await logoutReload;
  await page.goto(new URL("/?next=" + encodeURIComponent("/paciente/" + patientA) + "#/login", base).href);
  await logIn();
  await region.waitFor();
  assert.equal(await region.locator("details").count(), 0, "novo login exige consulta explícita");
  const persistent = await page.evaluate(async token => {
    const inStorage = [localStorage, sessionStorage].some(storage =>
      Array.from({ length: storage.length }, (_, i) => storage.key(i)).some(key => storage.getItem(key).includes(token)),
    );
    const caches = await window.caches.keys();
    const urls = await Promise.all(caches.map(async key => (await (await window.caches.open(key)).keys()).map(r => r.url)));
    return inStorage || urls.flat().some(url => url.includes("/api/live/intelligence"));
  }, marker);
  assert.equal(persistent, false, "a comparação não fica em armazenamento Web ou CacheStorage");
  assert.ok(requestModes.length >= 5 && requestModes.every(method => method === "GET"));
  assert.equal(await d1.prepare("SELECT COUNT(*) AS n FROM live_clinical_events WHERE clinic_id=? AND patient_id=?")
    .bind(clinicId, patientA).first("n"), 3, "a leitura não cria registros");
  assert.equal(networkAttempt, false);
  console.log("[intelligence-review] ✓ celular, D1 real, fontes contextualizadas, carregamento voluntário, no-store, 401/403/404, troca de paciente/clínica/sessão, zero persistência no navegador e zero gravação clínica/saída externa");
} finally {
  await browser?.close();
  await server?.close();
  await mf?.dispose();
  rmSync(dir, { recursive: true, force: true });
}
