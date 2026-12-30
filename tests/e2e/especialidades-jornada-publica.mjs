// Jornada pública de /especialidades (auditoria da #2132, 30/12/2026).
//
// Build com autenticação remota obrigatória, como a produção, e visitante
// anônimo no celular. A API de pedido de contato é o handler REAL
// (functions/api/public-booking.ts) sobre SQLite em memória com duas clínicas
// sintéticas: a institucional (scripts reais de provisionamento e ativação) e
// uma Beta com profissional público. Prova que:
//   - a página abre sem login, fora da tela de rota inexistente, com um <main>;
//   - cada um dos cinco cartões leva a uma tela que abre sem login, ou ao
//     contato da recepção;
//   - o pedido de contato pela vitrine só mostra o profissional do NeuroPed
//     SDG, grava na clínica institucional e não cria consulta;
//   - nenhuma ação de autoagendamento é chamada.
// Só dados fictícios. Rodar: node --import tsx tests/e2e/especialidades-jornada-publica.mjs
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { twoClinicFixture, OPERATIONAL_KEY } from "../fixtures/public-booking-two-clinics.ts";
import { onRequestGet, onRequestPost } from "../../functions/api/public-booking.ts";
import { PUBLIC_IDENTITY, RECEPTION_CONTACT_HREF } from "../../shared/public-identity.ts";

const repo = fileURLToPath(new URL("../..", import.meta.url));
const dist = ensureClientBuild(repo, "authenticated");
const fixture = await twoClinicFixture();
const env = { DB: fixture.d1, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY, PUBLIC_SELF_BOOKING: "on" };
const publicCalls = [];
const otherApiCalls = [];

function send(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
}

async function apiHandler(request, response, pathname) {
  if (pathname === "/api/health") {
    send(response, 200, { status: "ok", authentication: { required: true, configured: true } });
    return true;
  }
  if (pathname === "/api/public-booking") {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = chunks.length ? Buffer.concat(chunks).toString("utf8") : undefined;
    const url = new URL(request.url ?? "/", "https://neuroped.test");
    const action = request.method === "GET" ? url.searchParams.get("action") : JSON.parse(body ?? "{}").action;
    publicCalls.push({ method: request.method, action, clinic: request.method === "GET" ? url.searchParams.get("clinic") : JSON.parse(body ?? "{}").clinic });
    const webRequest = new Request(url, {
      method: request.method,
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.7" },
      body: request.method === "GET" ? undefined : body,
    });
    const handler = request.method === "GET" ? onRequestGet : onRequestPost;
    const result = await handler({ env, request: webRequest });
    response.writeHead(result.status, { "Content-Type": "application/json; charset=utf-8" });
    response.end(await result.text());
    return true;
  }
  // Tudo o mais é da equipe: sem sessão, 401 — igual à produção.
  otherApiCalls.push(`${request.method} ${pathname}`);
  send(response, 401, { error: "Sessão inválida." });
  return true;
}

const server = await startStaticServer(dist, { port: 0, apiHandler });
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  const runtimeErrors = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  const especialidades = `${server.origin}/#/especialidades`;

  async function openEspecialidades(label) {
    await page.goto(especialidades, { waitUntil: "networkidle" });
    await page.getByTestId("splash-screen").waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
    await page.getByTestId("especialidades-premium-surface").waitFor({ state: "visible", timeout: 15_000 }).catch((cause) => {
      throw new Error(`${label}: vitrine não abriu sem login; URL ${page.url()}`, { cause });
    });
  }

  // 1. A página abre sem login, fora da 404, com um único <main>.
  await openEspecialidades("abertura");
  await page.getByRole("heading", { level: 1, name: /Especialidades em Neurologia Infantil/i }).waitFor();
  assert.equal(new URL(page.url()).hash, "#/especialidades", "visitante anônimo não é levado ao login");
  assert.equal(await page.getByTestId("not-found-page").count(), 0);
  assert.equal(await page.locator("main").count(), 1, "um único landmark principal");
  assert.equal(await page.getByTestId("especialidades-nav-celular").isVisible(), true, "navegação própria no celular");
  const headerCta = page.getByRole("link", { name: "Recepção", exact: true });
  assert.equal(await headerCta.isVisible(), true, "rótulo do botão principal visível no celular");
  assert.equal(await headerCta.getAttribute("href"), RECEPTION_CONTACT_HREF);
  const whatsapp = await page.locator('a[href^="https://wa.me/"]').evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute("href")))]);
  assert.deepEqual(whatsapp, [PUBLIC_IDENTITY.whatsappConsultaHref], "WhatsApp único, o da recepção");

  // 2. Cada um dos cinco cartões abre uma tela sem login ou o contato da recepção.
  const cards = page.getByTestId("especialidade-saiba-mais");
  assert.equal(await cards.count(), 5);
  for (let index = 0; index < 5; index += 1) {
    if (index > 0) await openEspecialidades(`cartão ${index + 1}`);
    const card = page.getByTestId("especialidade-saiba-mais").nth(index);
    const href = await card.getAttribute("href");
    await card.scrollIntoViewIfNeeded();
    await card.tap();
    await page.waitForFunction((expected) => location.hash === expected, href, { timeout: 10_000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(600);
    const hash = new URL(page.url()).hash;
    assert.equal(hash, href, `cartão ${index + 1} não pode desviar para ${hash}`);
    assert.doesNotMatch(hash, /^#\/login/, `cartão ${index + 1} exigiu login`);
    assert.equal(await page.getByTestId("not-found-page").count(), 0, `cartão ${index + 1} caiu em rota inexistente`);
    assert.equal(await page.getByTestId("signature-login").count(), 0, `cartão ${index + 1} mostrou login`);
  }

  // 3. Pedido de contato completo pela vitrine, com dados fictícios.
  await openEspecialidades("contato");
  await headerCta.tap();
  await page.waitForFunction((expected) => location.hash === expected, RECEPTION_CONTACT_HREF);
  const form = page.getByTestId("public-reception-only");
  await form.waitFor({ state: "visible", timeout: 15_000 });
  assert.equal(await page.getByText("Escolha o profissional").count(), 0, "vitrine não oferece lista de profissionais");
  assert.equal(await page.getByText("Dra. Beta").count(), 0, "profissional de outra clínica nunca aparece");
  await form.getByLabel("Nome da criança").fill("Criança Sintética");
  await form.getByLabel("Responsável").fill("Responsável Sintético");
  await form.getByLabel("Telefone").fill("11999998888");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Pedir contato da recepção" }).tap();
  await page.getByText("Pedido enviado. A recepção vai entrar em contato para combinar o horário.").waitFor({ timeout: 10_000 });

  const rows = fixture.raw.prepare("SELECT clinic_id, provider_user_id FROM waitlist_entries").all();
  assert.equal(rows.length, 1, "um pedido de contato gravado");
  assert.match(String(rows[0].clinic_id), /^institutional-/, "pedido na clínica institucional");
  assert.equal(rows[0].provider_user_id, "u-owner");
  assert.equal(Number(fixture.raw.prepare("SELECT COUNT(*) AS n FROM appointments").get().n), 0, "nenhuma consulta criada");

  // 4. Só chamadas de contato, sempre presas à clínica; nada da equipe.
  const allowed = new Set(["providers", "profile", "waitlist"]);
  for (const call of publicCalls) {
    assert.ok(allowed.has(call.action), `ação pública inesperada: ${call.action}`);
    assert.equal(call.clinic, PUBLIC_IDENTITY.receptionClinicRef, `chamada ${call.action} sem a clínica institucional`);
  }
  assert.ok(publicCalls.some((call) => call.action === "waitlist"));
  const clinicalCalls = otherApiCalls.filter((call) => !/^(GET|POST) \/api\/auth\//.test(call));
  assert.deepEqual(clinicalCalls, [], "vitrine e contato não chamam API da equipe");
  assert.deepEqual(runtimeErrors, [], "sem erro de execução");

  console.log(`especialidades-jornada-publica: OK — anônimo no celular, 5 cartões, pedido de contato só para o NeuroPed SDG (${publicCalls.length} chamadas públicas)`);
} finally {
  await browser?.close();
  await server.close();
}
