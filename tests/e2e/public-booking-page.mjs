// Página pública de agendamento (/agendar), no navegador, sobre a UI de produção
// (dist/public) e uma API sintética em localhost que reproduz o CONTRATO do
// backend (functions/api/public-booking.ts). Não toca produção nem conta real.
//
// Autoagendamento fechado (2026-12-11): a página é informativa — agendamento
// exclusivamente pela recepção, sem horários, formulário de marcação ou preço.
// Quem já tinha reserva pode consultar/cancelar:
//   - estado da reserva em português ("solicitada"), nunca `requested`;
//   - consulta: "não encontrada" SÓ com 404; falha do servidor ou de rede diz
//     que não foi possível consultar agora (a reserva não "sumiu");
//   - nenhum erro cru na tela; acessibilidade (axe).
//
// Pré-requisito: VITE_AUTH_MODE=remote VITE_API_URL="" npm run build:client
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const DIST = "dist/public";
const DAY = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
const TOKEN = "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT";
const appointment = (status = "requested") => ({
  id: "apt-1", serviceId: "svc-1", startsAtLocal: `${DAY}T09:00`, endsAtLocal: `${DAY}T10:00`, timezone: "America/Recife", status, source: "public",
  guardianName: "Resp Sintético", guardianEmail: null, guardianPhone: "11999998888", patientName: "Criança Sintética", paymentStatus: "pending",
  checkedInAt: null, completedAt: null, cancelledAt: null, cancelReason: null, createdAt: "2026-09-01T00:00:00Z", updatedAt: "2026-09-01T00:00:00Z",
  serviceName: "Consulta", serviceModality: "in_person",
});

let world = { manage: "ok" };
let calls = [];
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp" };
const send = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); };

const server = createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/api/public-booking" && req.method === "GET") {
    calls.push({ method: "GET", action: url.searchParams.get("action") });
    return send(res, 403, { error: "O agendamento é feito exclusivamente pela recepção.", code: "PUBLIC_SELF_BOOKING_DISABLED" });
  }
  if (url.pathname === "/api/public-booking" && req.method === "POST") {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : {};
      calls.push({ method: "POST", action: body.action });
      if (body.action === "manage") {
        if (world.manage === "ok") return send(res, 200, { appointment: appointment(world.status) });
        if (world.manage === "not_found") return send(res, 404, { error: "Reserva não encontrada.", code: "NOT_FOUND" });
        if (world.manage === "server") return send(res, 500, { error: "Não foi possível concluir a solicitação.", code: "BOOKING_WRITE_FAILED" });
        if (world.manage === "network") { req.socket.destroy(); return; }
      }
      if (body.action === "cancel") { world.status = "cancelled"; return send(res, 200, { ok: true, status: "cancelled" }); }
      return send(res, 403, { error: "O agendamento é feito exclusivamente pela recepção.", code: "PUBLIC_SELF_BOOKING_DISABLED" });
    });
    return;
  }
  if (req.method !== "GET") return send(res, 405, { error: "NO_WRITES_ALLOWED" });
  if (url.pathname === "/__seed__") { res.writeHead(200, { "Content-Type": "text/html" }); res.end("<!doctype html><title>synthetic seed</title>"); return; }
  if (url.pathname === "/api/health") return send(res, 200, { database: "ok", authentication: { required: true, configured: true } });
  if (url.pathname === "/api/auth/me") return send(res, 401, { error: "Sessão ausente.", code: "UNAUTHENTICATED" });
  if (url.pathname.startsWith("/api/")) return send(res, 404, { error: "SYNTHETIC_ENDPOINT_NOT_STUBBED" });
  let file = join(DIST, url.pathname);
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, "index.html");
  res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function open() {
  world = { manage: "ok", status: "requested" };
  calls = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/__seed__`);
  await page.evaluate(() => {
    for (const [key, value] of Object.entries({ "neuroped:aviso-educativo-aceito-v1": "synthetic", "neuroped:onboarding-seen": "1", np_tour_intro_v2: "done", np_tour_v2_done: "1" })) localStorage.setItem(key, value);
  });
  await page.goto(`${base}/#/agendar`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Agendamento exclusivamente pela recepção", exact: true }).waitFor();
  return { context, page, errors };
}
async function axeClean(page, selector, label) {
  const result = await new AxeBuilder({ page }).include(selector).analyze();
  assert.deepEqual(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })), [], `${label}: acessibilidade (axe)`);
}
const toastText = (page) => page.locator('[role="status"], [data-radix-toast-viewport] li, ol li').allInnerTexts().then((items) => items.join(" | "));

try {
  // ── 1. Informativa: identidade correta, sem autoagendamento ─────────────
  {
    const { context, page, errors } = await open();
    await page.getByText("CRM-PE 25227 · RQE 17756").first().waitFor();
    await page.getByText("NeuroPed SDG").first().waitFor();
    assert.equal(await page.getByRole("button", { name: "Consultar horários", exact: true }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Solicitar este horário", exact: true }).count(), 0);
    assert.equal(await page.locator("#public-date").count(), 0);
    assert.equal(await page.locator("input[type='checkbox']").count(), 0);
    const whatsapp = page.getByRole("link", { name: /WhatsApp da recepção/ }).first();
    assert.match(await whatsapp.getAttribute("href"), /wa\.me\/5587991097371/);
    assert.equal(calls.length, 0, "página informativa não chama a API de agendamento ao abrir");
    await axeClean(page, "main, #root", "página informativa de agendamento");

    // Consultar reserva existente: estado em português; cancelar funciona.
    await page.getByLabel("Código da reserva", { exact: true }).fill(TOKEN);
    await page.getByRole("button", { name: "Consultar", exact: true }).click();
    await page.getByText("solicitada", { exact: true }).waitFor();
    assert.equal(await page.getByText("requested", { exact: true }).count(), 0);
    await page.getByRole("button", { name: "Cancelar reserva", exact: true }).click();
    await page.getByText("cancelada", { exact: true }).waitFor();
    assert.deepEqual(calls.map((c) => c.action), ["manage", "cancel", "manage"]);
    await axeClean(page, "main, #root", "resultado da consulta da reserva");
    assert.deepEqual(errors, [], "nenhum erro de página");
    await context.close();
  }

  // ── 2. Consultar: 404 ≠ falha do servidor ≠ falha de rede ────────────────
  {
    const { context, page, errors } = await open();
    const consult = async (code) => {
      await page.getByLabel("Código da reserva", { exact: true }).fill(code);
      await page.getByRole("button", { name: "Consultar", exact: true }).click();
    };

    world.manage = "not_found";
    await consult("codigo-que-nao-existe");
    await page.getByText("Reserva não encontrada.", { exact: true }).waitFor();
    assert.ok(await page.getByText("Confira o código da reserva e tente de novo.").count() > 0, "orienta a conferir o código");

    world.manage = "server";
    await consult(TOKEN);
    await page.getByText("Não foi possível consultar a reserva agora.", { exact: true }).waitFor();
    await page.getByText("Não foi possível concluir a solicitação.", { exact: true }).waitFor();
    assert.equal(await page.getByText("Reserva não encontrada.", { exact: true }).count(), 0, "falha do servidor não diz que a reserva não existe");

    world.manage = "network";
    await consult(TOKEN);
    await page.getByText(/Sem conexão com o servidor/).first().waitFor();
    const shown = await toastText(page);
    assert.ok(!/Error:|TypeError|Failed to fetch|\{/.test(shown), `falha de rede também não aparece crua: ${shown}`);
    assert.deepEqual(errors, [], "nenhum erro de página");
    await context.close();
  }

  console.log("[public-booking-page-e2e] ✓ página informativa sem autoagendamento, identidade correta, consultar/cancelar reserva, 404 ≠ servidor ≠ rede, nenhum erro cru e axe");
} finally {
  await browser.close();
  server.close();
}
