import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";
// Auditoria da página pública de agendamento: autoagendamento fechado
// (2026-12-11). A página é informativa — só a recepção agenda — sem
// horários, formulário de marcação ou preço; consultar/cancelar reserva
// já existente continua disponível.
const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.equal(base.hostname, "127.0.0.1");
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" });
  await ctx.addInitScript((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)), ACCEPTED_FIRST_VISIT_STORAGE);
  await ctx.route("**/*", (r) => (new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(new URL("/#/agendar", base).href);
  await page.getByRole("heading", { name: "Agendamento exclusivamente pela recepção", exact: true }).waitFor();
  await page.getByText("CRM-PE 25227 · RQE 17756").first().waitFor();
  assert.equal(await page.locator("#public-date").count(), 0, "sem seletor de data");
  assert.equal(await page.getByRole("button", { name: "Consultar horários", exact: true }).count(), 0, "sem horários públicos");
  assert.equal(await page.getByRole("button", { name: "Solicitar este horário", exact: true }).count(), 0, "sem formulário de marcação");
  const whatsapp = page.getByRole("link", { name: /WhatsApp da recepção/ }).first();
  assert.match(await whatsapp.getAttribute("href"), /wa\.me\/5587991097371/);
  await page.getByLabel("Código da reserva", { exact: true }).waitFor();
  console.log("Chromium: página de agendamento informativa, sem autoagendamento; recepção pelo WhatsApp e consulta de reserva existente disponíveis.");
} finally { await browser.close(); }
