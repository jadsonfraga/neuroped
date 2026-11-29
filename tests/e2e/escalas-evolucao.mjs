// E2E: evolução de escalas (gráfico, alertas e pendentes). Dados fictícios.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startStaticServer, auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE, ensureClientBuild } from "../../scripts/lib/browser-audit-runtime.mjs";

const dir = process.env.EVOLUCAO_ARTIFACT_DIR || "/tmp/escalas-evolucao";
await mkdir(dir, { recursive: true });
const PATIENT = "paciente-sintetico-alfa";
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const dist = ensureClientBuild(repoRoot, "open");
const server = await startStaticServer(dist, { port: 0 });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: "reduce" });
await context.addInitScript((st) => { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); }, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
await page.route(`**/api/patients/${PATIENT}`, (route) => route.fulfill({
  status: 200, contentType: "application/json",
  body: JSON.stringify({ id: PATIENT, name: "Paciente Sintético Alfa" }),
}));
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const outbound = [];
page.on("request", (r) => { if (!r.url().startsWith(server.origin) && !r.url().startsWith("data:")) outbound.push(r.url()); });

let includeLastVersion = true;
await page.route(`**/api/patients/${PATIENT}/results**`, (route) => route.fulfill({
  status: 200, contentType: "application/json",
  body: JSON.stringify({ data: [
    { id: "a1", scaleName: "PHQ-A", totalScore: 4, instrumentVersion: "client-v1", createdAt: "2026-03-01T12:00:00.000Z" },
    { id: "a2", scaleName: "PHQ-A", totalScore: 8, instrumentVersion: "client-v1", createdAt: "2026-05-01T12:00:00.000Z" },
    { id: "a3", scaleName: "PHQ-A", totalScore: 16, instrumentVersion: includeLastVersion ? "client-v1" : undefined, createdAt: "2026-07-01T12:00:00.000Z" },
    { id: "b1", scaleName: "M-CHAT-R/F", totalScore: 9, createdAt: "2026-04-01T12:00:00.000Z" },
    { id: "c1", scaleName: "SNAP-IV", totalScore: 20, createdAt: "2026-04-01T12:00:00.000Z" },
    { id: "c2", scaleName: "SNAP-IV", totalScore: 40, createdAt: "2026-06-01T12:00:00.000Z" },
  ], total: 6, page: 1, limit: 200, hasMore: false }),
}));

try {
  await page.goto(`${server.origin}/#/evolucao-escalas?patientId=${PATIENT}`);
  await page.waitForLoadState("networkidle");
  await page.getByTestId("evolucao-panel").waitFor({ timeout: 20000 });

  assert.match(await page.getByTestId("evolucao-aviso-apoio").innerText(), /Não substituem o julgamento do médico/);
  assert.match(await page.getByTestId("evolucao-paciente").innerText(), /Paciente Sintético Alfa/);

  // PHQ-A: gráfico, tabela e alertas de mudança de faixa entre versões identificadas.
  await page.getByTestId("evolucao-grafico-phqa").waitFor();
  assert.ok(await page.locator('[data-testid="evolucao-grafico-phqa"] svg.recharts-surface').count() > 0, "gráfico renderizado");
  const linhas = page.getByTestId("evolucao-tabela-phqa").locator("tbody tr");
  assert.equal(await linhas.count(), 3);
  assert.match(await linhas.nth(2).innerText(), /01\/07\/2026\s+16\s+Moderada-Grave\s+\+8/);
  const alertas = page.getByTestId("evolucao-alertas-phqa");
  assert.ok(await alertas.locator('[data-codigo="piora-de-faixa"]').count() >= 2);
  assert.equal(await alertas.locator('[data-codigo="variacao-expressiva"]').count(), 0);

  // SNAP-IV não tem regra validada e o M-CHAT-R/F saiu do app (17/10/2026, licenciado):
  // os dois ficam pendentes, sem gráfico nem alerta inventado.
  const pend = page.getByTestId("evolucao-pendente");
  assert.equal(await pend.count(), 2);
  const pendentesTexto = (await pend.allInnerTexts()).join(" ");
  assert.match(pendentesTexto, /SNAP-IV/);
  assert.match(pendentesTexto, /M-CHAT/);
  assert.equal(await page.getByTestId("evolucao-serie-mchat").count(), 0);
  assert.match(await page.getByTestId("evolucao-pendentes").innerText(), /sem gráfico nem alerta/);
  assert.equal(await page.getByTestId("evolucao-serie-snap").count(), 0);

  // O limiar percentual arbitrário foi retirado da interface.
  assert.equal(await page.getByTestId("evolucao-limiar").count(), 0);
  assert.ok(await alertas.locator('[data-codigo="piora-de-faixa"]').count() >= 2);
  await page.screenshot({ path: `${dir}/evolucao.png`, fullPage: true });

  includeLastVersion = false;
  await page.reload();
  await page.getByTestId("evolucao-tabela-phqa").waitFor();
  assert.equal(await page.getByTestId("evolucao-grafico-phqa").count(), 0);
  assert.match(await page.getByTestId("evolucao-sem-grafico-phqa").innerText(), /versão identificada/);
  assert.match(await page.getByTestId("evolucao-tabela-phqa").locator("tbody tr").nth(2).innerText(), /não registrada/);
  assert.ok(await page.getByTestId("evolucao-alertas-phqa").locator('[data-codigo="versao-diferente"]').count() > 0);

  assert.deepEqual(outbound, [], "nenhuma chamada externa");
  assert.deepEqual(errors, [], "sem erros de página");
  console.log("Evolução de escalas: gráfico, tabela, alertas e pendentes verificados.");
} finally {
  await browser.close();
  await server.close();
}
