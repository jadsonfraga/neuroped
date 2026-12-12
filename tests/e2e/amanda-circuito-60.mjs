// Circuito Amanda 60 — E2E com dados 100% sintéticos.
// Flag por clínica desligada: /amanda é a Amanda atual, sem escolha de roteiro.
// Flag ligada: faixas representativas (<24 m, 24–71 m, ≥72 m) montam a rota com os
// cinco domínios, a pausa congela o relógio, a tela da criança não mostra domínio nem
// registro, recusa e falta de recurso não travam, a revisão preserva toques e o mapa é
// descritivo. Em todas as rodadas: 320 px sem corte, axe WCAG 2.1 AA, sem erro de
// página e sem escrita em API ou armazenamento do navegador.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const SHOTS = "/tmp/amanda-circuito-60-e2e";
const DOMAINS = ["Linguagem", "Interação social", "Cognição e conhecimento", "Motricidade grossa", "Motricidade fina"];
const OUTCOME_WORDS = ["Demonstrou", "Recusou", "Não demonstrou", "Sem oportunidade", "Linguagem", "Interação social", "Cognição", "Motricidade", "aguardando decisão"];
const RUNS = [
  { month: 0, neonatal: "early", band: "Nascimento a 27 dias" },
  { month: 20, band: "18 a 23 meses" },
  { month: 30, band: "2 anos" },
  { month: 54, band: "4 anos" },
  { month: 90, band: "6 a 8 anos" },
  { month: 228, band: "18 a 19 anos" },
];
mkdirSync(SHOTS, { recursive: true });
const dist = ensureClientBuild(process.cwd(), "authenticated");
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function openSession(clinicFeatures) {
  const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true, clinicFeatures }) });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(storage => { for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value); }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const writes = [], featureReads = [];
  context.on("request", request => {
    const url = new URL(request.url());
    if (/\/api\/tenants\/[^/]+\/features$/.test(url.pathname)) featureReads.push(request.method());
    if (/\/api\//.test(url.pathname) && !["GET", "HEAD", "OPTIONS"].includes(request.method()) && !/\/api\/auth\//.test(url.pathname)) writes.push(`${request.method()} ${url.pathname}`);
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("dialog", dialog => { (dialog.type() === "beforeunload" ? dialog.dismiss() : dialog.accept()).catch(() => {}); });
  await page.goto(server.origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");
  await page.getByRole("heading", { name: "Amanda", exact: true }).waitFor();
  return { server, context, page, writes, featureReads, pageErrors };
}
const storageSnapshot = page => page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
async function noHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `${label}: corte horizontal de ${overflow}px`);
}
async function axeClean(page, label) {
  const violations = (await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations;
  assert.deepEqual(violations.map(v => `${v.id}: ${v.nodes.length}`), [], `${label}: axe WCAG 2.1 AA`);
}

// 1) Flag desligada (padrão do catálogo): Amanda atual, sem escolha de roteiro.
{
  const env = await openSession(undefined);
  const { page } = env;
  await page.waitForTimeout(800);
  assert.ok(env.featureReads.length >= 1, "a Amanda lê a flag da clínica");
  assert.equal(await page.getByRole("group", { name: "Escolher roteiro" }).count(), 0, "flag desligada: sem escolha de roteiro");
  assert.equal(await page.getByTestId("circuito60").count(), 0, "flag desligada: circuito ausente");
  await page.getByTestId("amanda-workspace").getByLabel("Idade em meses completos").fill("30");
  await page.getByRole("list", { name: "Sequência do roteiro" }).waitFor();
  assert.deepEqual(env.writes, [], "flag desligada: nenhuma escrita em API");
  assert.deepEqual(env.pageErrors, [], "flag desligada: sem erro de página");
  console.log("✓ flag desligada: Amanda atual sem mudança");
  await env.context.close(); await env.server.close();
}

// 2) Flag ligada só na clínica principal.
const env = await openSession({ amanda_circuito_60: true });
const { page } = env;
const storageBefore = await storageSnapshot(page);
const chooser = page.getByRole("group", { name: "Escolher roteiro" });
await chooser.waitFor();
// Anotação na Amanda atual sobrevive à troca de roteiro (as duas ficam montadas).
await page.getByTestId("amanda-workspace").getByLabel("Idade em meses completos").fill("42");
await chooser.getByRole("button", { name: "Circuito Amanda 60 (experimental)" }).click();
const circuit = page.getByTestId("circuito60");
await circuit.waitFor();
await chooser.getByRole("button", { name: "Amanda atual" }).click();
assert.equal(await page.getByTestId("amanda-workspace").getByLabel("Idade em meses completos").inputValue(), "42", "trocar de roteiro não descarta a Amanda");
await chooser.getByRole("button", { name: "Circuito Amanda 60 (experimental)" }).click();
await circuit.waitFor();
await axeClean(page, "circuito: tela inicial");

for (const run of RUNS) {
  const label = `${run.month} m`;
  const age = circuit.getByLabel("Idade em meses completos");
  const t0 = Date.now();
  await age.fill(String(run.month));
  if (run.neonatal) await circuit.getByLabel("Faixa nos primeiros dias").selectOption(run.neonatal);
  const routeList = circuit.getByRole("list", { name: "Rota do dia" });
  await routeList.waitFor();
  assert.ok(Date.now() - t0 < 60_000, `${label}: rota montada em menos de 1 minuto`);
  const routeText = await routeList.innerText();
  for (const domain of DOMAINS) assert.ok(routeText.includes(domain), `${label}: rota endereça ${domain}`);
  const heading = await circuit.getByRole("heading", { level: 2 }).first().innerText();
  assert.ok(heading.includes(run.band), `${label}: faixa ${run.band}`);
  const [active, transitions] = heading.match(/(\d+) min ativos \+ (\d+) min/).slice(1).map(Number);
  assert.ok(active + transitions <= 60, `${label}: teto de 60 min (${active}+${transitions})`);
  if (run.month < 24) assert.match(await circuit.innerText(), /somente observação mediada/i, `${label}: <24 m só mediada`);
  await circuit.getByRole("button", { name: "Iniciar circuito" }).click();
  const clock = circuit.getByRole("timer", { name: "Tempo ativo da sessão" });
  await clock.waitFor();
  await page.getByTestId("circuito60-clock").waitFor();
  await noHorizontalOverflow(page, `${label} sessão 390px`);

  // Pausa congela o relógio e retoma do mesmo ponto.
  await circuit.getByRole("button", { name: "Pausar", exact: true }).click();
  const frozen = await clock.innerText();
  await page.waitForTimeout(1600);
  assert.equal(await clock.innerText(), frozen, `${label}: pausa congela o relógio`);
  await circuit.getByRole("button", { name: "Retomar", exact: true }).click();

  // Tela da criança: só jornada; sem tela abaixo de 24 meses.
  if (run.month < 24) {
    await page.getByTestId("circuito60-no-child-screen").waitFor();
    assert.equal(await circuit.getByRole("button", { name: "Mostrar o mapa para a criança" }).count(), 0, `${label}: sem tela para o bebê`);
  } else {
    await circuit.getByRole("button", { name: "Mostrar o mapa para a criança" }).click();
    const child = page.getByRole("dialog", { name: "Mapa da jornada para a criança" });
    await child.waitFor();
    const childText = await child.innerText();
    for (const word of OUTCOME_WORDS) assert.ok(!childText.includes(word), `${label}: tela da criança mostra "${word}"`);
    await page.keyboard.press("Escape");
    assert.equal(await child.isVisible(), true, `${label}: Esc rápido não fecha a tela da criança`);
    const back = child.getByRole("button", { name: "Voltar à aplicadora", exact: true });
    const box = await back.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await page.waitForTimeout(1300); await page.mouse.up();
    await child.waitFor({ state: "hidden" });
  }

  // Percorre a rota: recusa na primeira estação ativa, desfechos nas demais, lacunas puladas.
  const outcomes = circuit.getByRole("group", { name: "Registrar desfecho" });
  let refused = false, recorded = 0, skippedGaps = 0;
  for (let guard = 0; guard < 20; guard++) {
    const panel = circuit.getByRole("article", { name: "Painel da assistente" });
    const text = await panel.innerText();
    if (await outcomes.count()) {
      const choice = refused ? "Demonstrou com apoio verbal" : "Recusou";
      await outcomes.getByRole("button", { name: choice, exact: true }).click();
      assert.equal(await outcomes.getByRole("button", { name: choice, exact: true }).getAttribute("aria-pressed"), "true", `${label}: registro em 1 toque`);
      if (!refused) assert.match(await panel.innerText(), /trocar-dominio-na-recusa/, `${label}: adaptação registrada com motivo`);
      refused = true; recorded++;
    } else {
      assert.match(text, /aguardando decisão clínica|sem oportunidade|Sem tablet|Sem cuidador/i, `${label}: estação sem registro declara o motivo`);
      skippedGaps++;
    }
    const next = panel.getByRole("button", { name: /^(Próxima estação|Pular estação)$/ });
    if (await next.count()) { await next.click(); continue; }
    await panel.getByRole("button", { name: "Revisar circuito" }).click();
    break;
  }
  const review = page.getByTestId("circuito60-review");
  await review.waitFor();
  assert.ok(recorded >= 1, `${label}: pelo menos uma estação ativa`);
  assert.ok(skippedGaps >= 1, `${label}: lacuna pulada sem travar`);
  const reviewText = await review.innerText();
  assert.match(reviewText, /toques registrados: 1/, `${label}: revisão preserva toques`);
  assert.match(reviewText, /Sem escore/i);
  for (const forbidden of [/percentil/i, /idade equivalente/i, /\batrasad/i, /\bnormal\b/i, /pontos?\b/i]) {
    assert.ok(!forbidden.test(reviewText.replace(/sem escore, sem classificação e sem conclusão automática/gi, "")), `${label}: mapa contém ${forbidden}`);
  }
  // Revisão reversível: corrigir o desfecho não apaga toques.
  const firstSelect = review.getByLabel("Desfecho").first();
  await firstSelect.selectOption({ label: "Demonstrou com modelo ou gesto" });
  assert.match(await review.innerText(), /toques registrados: 1/, `${label}: correção não apaga toques`);
  await axeClean(page, `${label}: revisão`);
  await page.setViewportSize({ width: 320, height: 720 });
  await noHorizontalOverflow(page, `${label} revisão 320px`);
  await page.screenshot({ path: `${SHOTS}/revisao-${run.month}m-320.png`, fullPage: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await review.getByRole("button", { name: "Descartar e iniciar outro" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Descartar", exact: true }).click();
  await circuit.getByRole("button", { name: "Iniciar circuito" }).waitFor();
  console.log(`✓ ${label} (${run.band}): ${recorded} registradas, ${skippedGaps} sem registro declarado`);
}

// Falta de recurso: sem tablet a rota declara "sem oportunidade" e não trava.
await circuit.getByLabel("Idade em meses completos").fill("42");
await circuit.getByLabel("Tablet disponível").uncheck();
assert.match(await circuit.getByRole("list", { name: "Rota do dia" }).innerText(), /Sem tablet disponível/);
await circuit.getByRole("button", { name: "Iniciar circuito" }).click();
await circuit.getByRole("timer", { name: "Tempo ativo da sessão" }).waitFor();

// Tablet 1024×768.
await page.setViewportSize({ width: 1024, height: 768 });
await noHorizontalOverflow(page, "tablet 1024");
await axeClean(page, "tablet: sessão");

assert.deepEqual(env.writes, [], "nenhuma escrita em API");
assert.equal(await storageSnapshot(page), storageBefore, "nada gravado em localStorage/sessionStorage");
assert.deepEqual(env.pageErrors, [], "sem erro de página");
await env.context.close(); await env.server.close();
await browser.close();
console.log("amanda-circuito-60: flag desligada e ligada, 6 faixas representativas OK");
