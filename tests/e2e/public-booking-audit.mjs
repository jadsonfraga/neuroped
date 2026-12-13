import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";
// Auditoria da página pública de agendamento: autoagendamento fechado
// (2026-12-11/12) — só a recepção agenda, sem horários/reserva/preço.
// Contato/lista de espera abertos (sem promessa de reserva) quando há
// perfil publicado; consultar/cancelar reserva existente sempre.
const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.equal(base.hostname, "127.0.0.1");
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" });
  await ctx.addInitScript((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)), ACCEPTED_FIRST_VISIT_STORAGE);
  await ctx.route("**/*", (r) => (new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  const q = new URLSearchParams();
  if (process.env.AUDIT_SLUG) q.set("provider", process.env.AUDIT_SLUG);
  if (process.env.AUDIT_CLINIC) q.set("clinic", process.env.AUDIT_CLINIC);
  await page.goto(new URL("/#/agendar" + (q.size ? "?" + q : ""), base).href);
  await page.getByRole("heading", { name: "Agendamento exclusivamente pela recepção", exact: true }).waitFor();
  await page.getByText("CRM-PE 25227 · RQE 17756").first().waitFor();
  // Data, quando presente, é só preferência do pedido de contato.
  if (await page.locator("#public-date").count()) {
    await page.getByRole("button", { name: "Pedir contato da recepção", exact: true }).waitFor();
    await page.getByText(/não reserva horário/).first().waitFor();
    if (process.env.AUDIT_DAY) await page.locator("#public-date").fill(process.env.AUDIT_DAY);
    await page.getByLabel("Nome da criança").fill("Criança fictícia de auditoria");
    await page.getByLabel("Responsável").fill("Responsável fictício");
    await page.locator("input[type=email]").fill("responsavel@example.test");
    await page.locator("input[type='checkbox']").check();
    await page.getByRole("button", { name: "Pedir contato da recepção", exact: true }).click();
    if (process.env.LOSE_RESPONSE === "1") {
      // A fixture trunca o corpo do 201: a página não pode afirmar sucesso
      // nem reenviar sozinha (a entrada gravada é conferida na fixture).
      await page.getByText(/Não foi possível enviar o pedido de contato/).first().waitFor();
    } else {
      await page.getByText("Pedido enviado à recepção ✓").first().waitFor();
    }
  }
  assert.equal(await page.getByRole("button", { name: "Consultar horários", exact: true }).count(), 0, "sem horários públicos");
  assert.equal(await page.getByRole("button", { name: "Solicitar este horário", exact: true }).count(), 0, "sem formulário de marcação");
  const whatsapp = page.getByRole("link", { name: /WhatsApp da recepção/ }).first();
  assert.match(await whatsapp.getAttribute("href"), /wa\.me\/5587991097371/);
  await page.getByLabel("Código da reserva", { exact: true }).waitFor();
  console.log("Chromium: página pública sem autoagendamento; contato/lista de espera sem reserva, recepção pelo WhatsApp e consulta de reserva existente disponíveis.");
} finally { await browser.close(); }
