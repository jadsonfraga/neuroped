// E2E: evolução de escalas (gráfico, alertas, pendentes). Dados fictícios.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { ensureClientBuild, startStaticServer, auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dir = process.env.EVOLUCAO_ARTIFACT_DIR || "/tmp/escalas-evolucao";
await mkdir(dir, { recursive: true });
const PATIENT = "paciente-sintetico-alfa";
const live = process.env.EVOLUCAO_TEST_PROFILE === "live";
ensureClientBuild(fileURLToPath(new URL("../../", import.meta.url)), live ? "authenticated" : "open");
const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "populated" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, reducedMotion: "reduce", serviceWorkers: "block" });
await context.addInitScript((st) => { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); }, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const outbound = [];
page.on("request", (r) => { if (!r.url().startsWith(server.origin + "/") && !r.url().startsWith("data:")) outbound.push(r.url()); });
await page.route("**/*", route => route.request().url().startsWith(server.origin + "/") ? route.continue() : route.abort());
if (!live) await page.route("**/api/health", (route) => route.fulfill({ json: { authentication: { required: false, configured: false } } }));

let resultados = [
    { id: "a1", scaleName: "PHQ-A", totalScore: 4, createdAt: "2026-03-01T12:00:00.000Z" },
    { id: "a2", scaleName: "PHQ-A", totalScore: 8, createdAt: "2026-05-01T12:00:00.000Z" },
    { id: "a3", scaleName: "PHQ-A", totalScore: 16, createdAt: "2026-07-01T12:00:00.000Z" },
    { id: "b1", scaleName: "M-CHAT-R/F", totalScore: 9, createdAt: "2026-04-01T12:00:00.000Z" },
    { id: "c1", scaleName: "SNAP-IV", totalScore: 20, createdAt: "2026-04-01T12:00:00.000Z" },
    { id: "c2", scaleName: "SNAP-IV", totalScore: 40, createdAt: "2026-06-01T12:00:00.000Z" },
  ];
// A rota clínica local usa a leitura legada. O shell e a página são reais;
// a ficha e os resultados históricos abaixo são exclusivamente sintéticos.
await page.route(`**/api/patients/${PATIENT}`, (route) => route.fulfill({
  status: 200, contentType: "application/json",
  body: JSON.stringify({ patient: { id: PATIENT, name: "Paciente Sintético Alfa" } }),
}));
await page.route(`**/api/patients/${PATIENT}/results**`, (route) => route.fulfill({
  status: 200, contentType: "application/json",
  body: JSON.stringify({ data: resultados, total: resultados.length, page: 1, limit: 200, hasMore: false }),
}));

if (live) {
  await page.route(/\/api\/live\/assessments(?:\?|$)/, (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ data: [
      { id: "live-a", instrumentId: "phq-a", instrumentVersion: "sintetica-v1", provenanceSource: "school", appliedAt: "2026-03-01T12:00:00.000Z", status: "active", payload: { title: "PHQ-A" }, responses: [{ itemId: "sintetico" }] },
      { id: "live-b", instrumentId: "phq-a", instrumentVersion: "sintetica-v2", provenanceSource: "family", appliedAt: "2026-06-01T12:00:00.000Z", status: "active", payload: { title: "PHQ-A" }, responses: [{ itemId: "sintetico" }] },
    ] }),
  }));
}

try {
  await page.goto(`${server.origin}/#/evolucao-escalas?patientId=${PATIENT}`);
  await page.waitForLoadState("networkidle");
  const login = page.locator("#login-email");
  if (await login.count()) {
    await login.fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  }
  await page.getByTestId("evolucao-panel").waitFor({ timeout: 20000 });

  assert.match(await page.getByTestId("evolucao-aviso-apoio").innerText(), /Não substituem o julgamento do médico/);
  assert.match(await page.getByTestId("evolucao-paciente").innerText(), /Paciente Sintético Alfa/);

  if (live) {
    const pendente = page.getByTestId("evolucao-pendente");
    await pendente.getByText(/PHQ-A/).waitFor();
    assert.match(await pendente.innerText(), /Nenhuma aplicação com escore salvo/);
    assert.match(await pendente.innerText(), /01\/03\/2026 sem escore \(versão: sintetica-v1; fonte: Escola\)/);
    assert.match(await pendente.innerText(), /01\/06\/2026 sem escore \(versão: sintetica-v2; fonte: Família\)/);
    assert.equal(await page.getByTestId("evolucao-grafico-phqa").count(), 0);
    assert.equal(await page.getByTestId("evolucao-alertas-phqa").count(), 0);
    assert.deepEqual(outbound, [], "nenhuma chamada externa");
    assert.deepEqual(errors, [], "sem erros de página");
    console.log("Evolução LIVE: proveniência/versionamento de aplicações sem escore não geram gráfico nem alerta.");
  } else {
    const tabela = page.getByTestId("evolucao-tabela-phqa");
    const grafico = page.getByTestId("evolucao-grafico-phqa");
    await tabela.waitFor();
    assert.equal(await grafico.count(), 0, "não ligar pontos sem versão");
    assert.equal(await tabela.locator("tbody tr").count(), 3, "manter os escores sem comparação");
    assert.match(await tabela.innerText(), /4[\s\S]*8[\s\S]*16/);
    assert.deepEqual(await tabela.locator("tbody tr").first().locator("td").allTextContents(),
      ["01/03/2026", "4", "Não atribuída", "Não registrada", "Não informada", "—"]);
    assert.equal(await page.locator('[data-codigo="versao-ausente"]').count(), 2);
    assert.equal(await page.locator('[data-codigo="piora-de-faixa"], [data-codigo="variacao-expressiva"]').count(), 0);
    assert.match(await page.getByTestId("evolucao-sem-grafico-phqa").innerText(), /nenhum par comparável/i);

    resultados = resultados.map(row => row.scaleName === "PHQ-A"
      ? { ...row, scaleVersion: "sintetica-v1", ...(row.id === "a1" ? {} : { provenanceSource: "instrument" }) }
      : row);
    await page.reload();
    await tabela.waitFor();
    assert.equal(await grafico.count(), 0, "um instrumento técnico não identifica a categoria de quem respondeu");
    assert.equal(await tabela.locator("tbody tr").count(), 3);
    assert.deepEqual(await tabela.locator("tbody tr td:last-child").allTextContents(), ["—", "—", "—"]);
    assert.equal(await page.locator('[data-codigo="fonte-indeterminada"]').count(), 2);
    assert.equal(await page.locator('[data-codigo="piora-de-faixa"]').count(), 0);

    resultados = resultados.map(row => row.scaleName === "PHQ-A" ? { ...row, provenanceSource: "patient" } : row).concat([
      { id: "a4", scaleName: "PHQ-A", totalScore: 5, scaleVersion: "sintetica-v2", provenanceSource: "family", createdAt: "2026-08-01T12:00:00.000Z" },
      { id: "a5", scaleName: "PHQ-A", totalScore: 6, scaleVersion: "sintetica-v2", provenanceSource: "family", createdAt: "2026-09-01T12:00:00.000Z" },
      { id: "a6", scaleName: "PHQ-A", totalScore: 12, scaleVersion: "sintetica-v2", provenanceSource: "school", createdAt: "2026-10-01T12:00:00.000Z" },
    ]);
    await page.reload();
    await page.getByTestId("evolucao-panel").waitFor();

    // PHQ-A: gráfico com dois trechos, tabela e diferença aritmética.

    await page.getByTestId("evolucao-grafico-phqa").waitFor();
    assert.ok(await page.locator('[data-testid="evolucao-grafico-phqa"] svg.recharts-surface').count() > 0, "gráfico renderizado");
    const linhas = page.getByTestId("evolucao-tabela-phqa").locator("tbody tr");
    assert.equal(await linhas.count(), 6);
    assert.deepEqual(await linhas.nth(2).locator("td").allTextContents(), ["01/07/2026", "16", "Moderada-Grave", "sintetica-v1", "Paciente", "+8"]);
    assert.deepEqual(await linhas.nth(3).locator("td").allTextContents(), ["01/08/2026", "5", "Leve", "sintetica-v2", "Família", "—"]);
    assert.equal(await grafico.locator(".recharts-line-curve").count(), 2, "não ligar as duas versões");
    assert.match(await grafico.getAttribute("aria-label"), /2 trechos sem ligação/);
    const alertas = page.getByTestId("evolucao-alertas-phqa");
    assert.ok(await alertas.locator('[data-codigo="piora-de-faixa"]').count() >= 2);
    assert.equal(await alertas.locator('[data-codigo="versao-diferente"]').count(), 1);
    assert.equal(await alertas.locator('[data-codigo="fontes-diferentes"]').count(), 1);
    assert.deepEqual(await linhas.nth(5).locator("td").allTextContents(), ["01/10/2026", "12", "Moderada", "sintetica-v2", "Escola", "—"]);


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

    // Mantém as mudanças entre faixas; remove o controle e o alerta percentual.
    assert.equal(await page.getByTestId("evolucao-limiar").count(), 0);
    assert.equal(await alertas.locator('[data-codigo="variacao-expressiva"]').count(), 0);
    assert.ok(await alertas.locator('[data-codigo="piora-de-faixa"]').count() >= 2);
    await page.screenshot({ path: `${dir}/evolucao.png`, fullPage: true });

    // +6 em amplitude 0–27 (mais de 20%) entre dois escores da mesma faixa.
    resultados = [
      { id: "a7", scaleName: "PHQ-A", totalScore: 20, scaleVersion: "sintetica-v1", provenanceSource: "family", createdAt: "2026-05-01T12:00:00.000Z" },
      { id: "a8", scaleName: "PHQ-A", totalScore: 26, scaleVersion: "sintetica-v1", provenanceSource: "family", createdAt: "2026-06-01T12:00:00.000Z" },
    ];
    await page.reload();
    await grafico.waitFor();
    assert.deepEqual(await linhas.nth(1).locator("td").allTextContents(),
      ["01/06/2026", "26", "Grave", "sintetica-v1", "Família", "+6"]);
    assert.equal(await alertas.count(), 0, "diferença aritmética não gera alerta na mesma faixa");

    assert.deepEqual(outbound, [], "nenhuma chamada externa");
    assert.deepEqual(errors, [], "sem erros de página");
    console.log("Evolução de escalas: trechos isolados, histórico, proveniência e diferença aritmética sem limiar verificadas.");
  }
} catch (reason) {
  console.error("[escalas-evolucao] rota local em falha:", new URL(page.url()).hash);
  throw reason;
} finally {
  await browser.close();
  await server.close();
}
