// @ts-check
/**
 * Agenda & Gestão: uma resposta ruim fica na aba que a pediu.
 *
 * Para cada uma das 11 abas do dono da clínica, em 360, 390, 820 e 1440 px:
 *  A) recarregar a aba com resposta malformada, tempo esgotado, erro 500 e rede caída;
 *  B) abrir a aba pela primeira vez com resposta malformada.
 * Em todos os casos: alerta dentro da aba com "Tentar novamente", abas e
 * cabeçalho de pé, nada de tela de erro geral, falha nunca vira "vazio", a
 * recuperação mantém aba, data escolhida e rascunhos, e nenhuma escrita sai.
 * Extras (390 px): núcleo do painel malformado na carga, erro de exibição
 * contido pela aba e recarga limpa sem rascunho gravado no navegador. Em cada
 * largura: axe sem violação séria/crítica na Agenda saudável e com o aviso.
 *
 * Dados 100% sintéticos, servidor local; pedidos para fora são bloqueados e
 * registrados, e qualquer pedido não-GET reprova a execução.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import {
  createSyntheticClinicalApi,
  SYNTHETIC_CLINICS,
  SYNTHETIC_CREDENTIALS,
} from "../../scripts/lib/synthetic-clinical-api.mjs";

const VIEWPORTS = (process.env.AGENDA_ROBUSTEZ_VIEWPORTS ?? "360,390,820,1440").split(",").map(Number);
const ONLY_TABS = process.env.AGENDA_ROBUSTEZ_TABS ? new Set(process.env.AGENDA_ROBUSTEZ_TABS.split(",")) : null;
const MODES = ["malformado", "tempo-esgotado", "erro-500", "rede-caida"];
const PROVIDER = "usuario-sintetico-e2e";
const PROVIDER_NAME = "Profissional Sintético E2E";
const CLINIC = SYNTHETIC_CLINICS.primary.id;
const NOW_ISO = "2026-12-01T12:00:00.000Z";
const GLOBAL_FAILURE = "O NeuroPed encontrou uma falha";
// Maior que qualquer prazo razoável de leitura da agenda; o relógio é falso.
const TIMEOUT_JUMP_MS = 31_000;
const DRAFT_DATE = "2026-12-15";
const FINANCE_FROM = "2026-11-02";
const UI_WAIT = 8_000;

function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function appointment(date) {
  return {
    id: "consulta-sintetica-1",
    providerUserId: PROVIDER,
    serviceId: "servico-sintetico-1",
    patientId: null,
    startsAtLocal: `${date}T09:00`,
    endsAtLocal: `${date}T09:40`,
    timezone: "America/Recife",
    status: "confirmed",
    source: "professional",
    guardianName: "Responsável Sintético",
    guardianEmail: null,
    guardianPhone: null,
    patientName: "Paciente Sintético Agenda",
    amountCents: 25000,
    paymentStatus: "pending",
    paymentMethod: null,
    checkedInAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelReason: null,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    serviceName: "Consulta sintética",
    serviceModality: "in_person",
  };
}

function healthyDashboard() {
  return {
    profile: {
      userId: PROVIDER,
      slug: "clinica-sintetica-alfa",
      displayName: PROVIDER_NAME,
      specialty: "Neurologia pediátrica",
      locationLabel: "Consultório sintético",
      timezone: "America/Recife",
      bookingEnabled: false,
      updatedAt: NOW_ISO,
    },
    services: [{
      id: "servico-sintetico-1", providerUserId: PROVIDER, name: "Consulta sintética", durationMinutes: 40,
      priceCents: 25000, modality: "in_person", active: true, publicVisible: true, createdAt: NOW_ISO, updatedAt: NOW_ISO,
    }],
    rules: [{
      id: "regra-sintetica-1", providerUserId: PROVIDER, weekday: 2, startMinute: 480, endMinute: 720,
      slotMinutes: 40, active: true, createdAt: NOW_ISO,
    }],
    blocks: [{
      id: "bloqueio-sintetico-1", providerUserId: PROVIDER, startsAtLocal: "2026-12-25T00:00",
      endsAtLocal: "2026-12-26T00:00", reason: "Feriado sintético", createdAt: NOW_ISO,
    }],
    appointments: [appointment(localToday())],
    waitlist: [{
      id: "espera-sintetica-1", providerUserId: PROVIDER, serviceId: "servico-sintetico-1", preferredDate: null,
      status: "waiting", guardianName: "Responsável em espera", guardianEmail: null, guardianPhone: null,
      patientName: "Criança em espera sintética", createdAt: NOW_ISO, updatedAt: NOW_ISO, serviceName: "Consulta sintética",
    }],
    reviews: [{
      id: "avaliacao-sintetica-1", appointmentId: "consulta-sintetica-0", providerUserId: PROVIDER, rating: 5,
      comment: "Comentário sintético", approved: false, createdAt: NOW_ISO,
    }],
    notifications: [{
      id: "mensagem-sintetica-1", appointmentId: "consulta-sintetica-1", providerUserId: PROVIDER, channel: "manual",
      template: "appointment_created", recipient: null, message: "Mensagem sintética pendente", status: "pending_provider",
      attempts: 0, lastError: null, lastAttemptAt: null, emailEligible: false, createdAt: NOW_ISO, updatedAt: NOW_ISO,
    }],
    emailDelivery: { active: false, maxAttempts: 3 },
    metrics: {
      today: 1, upcoming: 1, requested: 0, waitlist: 1, pendingReviews: 1, pendingNotifications: 1,
      expectedCents: 25000, paidCents: 0, noShow30d: 0,
    },
    access: {
      clinicId: CLINIC, actorUserId: PROVIDER, actorRole: "admin", providerUserId: PROVIDER,
      providerName: PROVIDER_NAME, delegated: false, canConfigure: true,
    },
    staff: [{
      staffUserId: "recepcao-sintetica-1", staffName: "Recepção Sintética", staffEmail: "recepcao@exemplo.invalid",
      active: true, createdAt: NOW_ISO,
    }],
    audit: [{
      id: "auditoria-sintetica-1", actorUserId: PROVIDER, actorName: "Equipe sintética de auditoria",
      action: "create_appointment", targetType: "appointment", targetId: "consulta-sintetica-1", metadata: null, createdAt: NOW_ISO,
    }],
  };
}

/** Uma seção do painel com formato inesperado, por aba que depende dela. */
const MALFORMED_DASHBOARD = {
  agenda: (d) => ({ ...d, appointments: [{ id: 7, startsAtLocal: 900, status: "talvez" }, { id: 8, startsAtLocal: null }] }),
  espera: (d) => ({ ...d, waitlist: [{ id: null, status: 3 }] }),
  comunicacao: (d) => ({ ...d, notifications: [{ id: "n1", message: 42, status: "pending_provider" }] }),
  atividade: (d) => ({ ...d, audit: [{ id: "a1", actorName: null, action: 9, createdAt: false }] }),
  config: (d) => ({ ...d, rules: [{ id: "r1", weekday: "segunda", startMinute: "08:00" }] }),
  publico: (d) => ({ ...d, services: [{ id: "s1", name: 5, active: "sim" }] }),
  equipe: (d) => ({ ...d, staff: [{ staffUserId: 1, staffName: null, active: "talvez" }] }),
  reputacao: (d) => ({ ...d, reviews: [{ id: "rv1", rating: "cinco", approved: "talvez" }] }),
  nucleo: (d) => ({ ...d, access: undefined, metrics: "indisponível" }),
};

function healthy(resource, query) {
  const date = query.get("date") ?? localToday();
  if (resource === "day") {
    return {
      date, timezone: "America/Recife", nowLocal: `${date}T08:30`, providerName: PROVIDER_NAME,
      appointments: [appointment(date)], truncated: false,
    };
  }
  if (resource === "clinic_day") {
    return {
      date, timezone: "America/Recife", nowLocal: `${date}T08:30`, clinicId: CLINIC, appointments: [appointment(date)],
      providers: [{ providerUserId: PROVIDER, providerName: PROVIDER_NAME, count: 1 }], truncated: false,
    };
  }
  if (resource === "financial_report") {
    const from = query.get("from") ?? localToday();
    const to = query.get("to") ?? localToday();
    return {
      period: { from, to, basis: "appointment_date" },
      summary: {
        appointments: 1, attended: 1, completed: 0, cancelled: 0, noShow: 0, expectedCents: 25000,
        paidCents: 0, pendingCents: 25000, refundedCents: 0, waivedCount: 0, noAmountCount: 0,
      },
      byPaymentMethod: [],
      byService: [{ key: "servico-sintetico-1", label: "Consulta sintética", count: 1, cents: 25000 }],
      rows: [{
        id: "consulta-sintetica-1", startsAtLocal: `${from}T09:00`, status: "confirmed", serviceName: "Consulta sintética",
        patientName: "Paciente Sintético Agenda", guardianName: "Responsável Sintético", amountCents: 25000,
        paymentStatus: "pending", paymentMethod: null,
      }],
      truncated: false,
    };
  }
  return healthyDashboard();
}

function malformed(resource, query, tabId) {
  if (resource === "day") return { profile: {}, services: [] };
  if (resource === "clinic_day") return { date: query.get("date"), providers: "todos", appointments: null, truncated: "não" };
  if (resource === "financial_report") return { period: {}, summary: null, rows: "nenhuma" };
  return MALFORMED_DASHBOARD[tabId](healthyDashboard());
}

/** Estado da API sintética, por recurso: { mode, tab }. */
const failures = new Map();
const reads = new Map();
const writes = [];
const hanging = new Set();

function heal() {
  failures.clear();
  for (const response of hanging) if (!response.writableEnded) response.destroy();
  hanging.clear();
}

function sendJson(response, status, body) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(JSON.stringify(body));
}

const clinicalApi = createSyntheticClinicalApi();
const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), {
  port: 4693,
  apiHandler(request, response, pathname, query) {
    if (pathname !== "/api/operations") return clinicalApi(request, response, pathname, query);
    if (request.method !== "GET") {
      writes.push(`${request.method} ${request.url}`);
      sendJson(response, 409, { error: "Escrita recusada pelo teste de robustez" });
      return true;
    }
    const resource = query.get("resource") ?? "dashboard";
    reads.set(resource, (reads.get(resource) ?? 0) + 1);
    const failure = failures.get(resource);
    if (failure?.mode === "tempo-esgotado") {
      hanging.add(response);
      return true;
    }
    if (failure?.mode === "erro-500") {
      sendJson(response, 500, { error: "Falha sintética do servidor" });
      return true;
    }
    sendJson(response, 200, failure?.mode === "malformado" ? malformed(resource, query, failure.tab) : healthy(resource, query));
    return true;
  },
});

/**
 * @typedef {import("playwright").Page} Page
 * @typedef {import("playwright").BrowserContext} BrowserContext
 * @typedef {import("playwright").Locator} Locator
 * @typedef {{ id: string, name: string, source: string, ready: (panel: Locator) => Locator,
 *   empty?: string[], emptyTestId?: string, draft?: (panel: Locator, width: number) => Promise<void>,
 *   verify?: (panel: Locator, width: number) => Promise<void> }} TabSpec
 */

/** @type {TabSpec[]} */
const TABS = [
  {
    id: "agenda", name: "Agenda", source: "dashboard",
    ready: (panel) => panel.getByText("Grade horária da agenda", { exact: true }),
    empty: ["Nenhuma consulta futura nesta agenda.", "Horário livre · selecionar para marcar"],
  },
  {
    id: "recepcao", name: "Recepção do dia", source: "day",
    ready: (panel) => panel.getByTestId("reception-counts"), emptyTestId: "reception-empty",
    async draft(panel) {
      await panel.getByTestId("reception-date").fill(DRAFT_DATE);
      await panel.getByTestId("reception-counts").waitFor({ timeout: UI_WAIT });
    },
    async verify(panel) {
      assert.equal(await panel.getByTestId("reception-date").inputValue(), DRAFT_DATE, "data escolhida mantida");
    },
  },
  {
    id: "clinica", name: "Clínica", source: "clinic_day",
    ready: (panel) => panel.getByTestId("clinic-day-counts"), emptyTestId: "clinic-day-empty",
    async draft(panel) {
      await panel.getByTestId("clinic-day-date").fill(DRAFT_DATE);
      await panel.getByTestId("clinic-day-counts").waitFor({ timeout: UI_WAIT });
    },
    async verify(panel) {
      assert.equal(await panel.getByTestId("clinic-day-date").inputValue(), DRAFT_DATE, "data escolhida mantida");
    },
  },
  {
    id: "espera", name: "Espera", source: "dashboard",
    ready: (panel) => panel.getByText("Criança em espera sintética", { exact: true }),
    empty: ["Ninguém na lista de espera."],
  },
  {
    id: "comunicacao", name: "Comunicação", source: "dashboard",
    ready: (panel) => panel.getByTestId("notification-item"),
    empty: ["Nenhuma mensagem pendente."],
  },
  {
    id: "atividade", name: "Atividade", source: "dashboard",
    ready: (panel) => panel.getByText("Equipe sintética de auditoria", { exact: true }),
    empty: ["Nenhuma alteração operacional auditada ainda."],
  },
  {
    id: "config", name: "Disponibilidade", source: "dashboard",
    ready: (panel) => panel.getByText("Disponibilidade semanal", { exact: true }),
    async draft(panel) { await panel.getByLabel("Nome", { exact: true }).fill("Serviço em rascunho"); },
    async verify(panel) {
      assert.equal(await panel.getByLabel("Nome", { exact: true }).inputValue(), "Serviço em rascunho", "rascunho do serviço mantido");
    },
  },
  {
    id: "publico", name: "Página pública", source: "dashboard",
    ready: (panel) => panel.getByText("Perfil e página pública de marcação", { exact: true }),
    async draft(panel) { await panel.getByLabel("Nome público", { exact: true }).fill("Nome público em rascunho"); },
    async verify(panel) {
      assert.equal(await panel.getByLabel("Nome público", { exact: true }).inputValue(), "Nome público em rascunho", "perfil em edição mantido");
    },
  },
  {
    id: "equipe", name: "Equipe", source: "dashboard",
    ready: (panel) => panel.getByText("Recepção Sintética", { exact: true }),
    empty: ["Nenhuma conta de recepção vinculada."],
    async draft(panel) { await panel.getByPlaceholder("email.da.recepcao@exemplo.com").fill("rascunho@exemplo.invalid"); },
    async verify(panel) {
      assert.equal(await panel.getByPlaceholder("email.da.recepcao@exemplo.com").inputValue(), "rascunho@exemplo.invalid", "e-mail em digitação mantido");
    },
  },
  {
    id: "reputacao", name: "Avaliações", source: "dashboard",
    ready: (panel) => panel.getByText("Avaliações verificadas", { exact: true }),
    empty: ["Nenhuma avaliação recebida."],
  },
  {
    id: "financeiro", name: "Financeiro", source: "financial_report",
    ready: (panel) => panel.getByTestId("financial-summary"),
    empty: ["Nenhuma consulta neste período."],
    async draft(panel) {
      await panel.getByTestId("financial-from").fill(FINANCE_FROM);
      await panel.getByTestId("financial-summary").waitFor({ timeout: UI_WAIT });
    },
    async verify(panel) {
      assert.equal(await panel.getByTestId("financial-from").inputValue(), FINANCE_FROM, "período escolhido mantido");
    },
  },
].filter((tab) => !ONLY_TABS || ONLY_TABS.has(tab.id));

const shellOf = (page) => page.getByTestId("agenda-shell");
const tablistOf = (page) => shellOf(page).getByRole("tablist");
const triggerOf = (page, tab) => tablistOf(page).getByRole("tab", { name: tab.name, exact: true });
const panelOf = (page) => page.getByRole("tabpanel");

async function waitUntil(predicate, timeout, message) {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeout) throw new Error(message);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

async function assertNoGlobalFailure(page) {
  assert.equal(await page.getByText(GLOBAL_FAILURE).count(), 0, "a falha não pode derrubar o app para a tela de erro geral");
}

/** Recarrega de verdade: ir para o mesmo endereço só com hash não recarrega o app. @param {Page} page */
async function loadAgenda(page) {
  await page.goto("about:blank");
  await page.goto(`${server.origin}/#/agenda`);
}

/** @param {Page} page */
async function openAgenda(page) {
  await loadAgenda(page);
  await tablistOf(page).waitFor({ timeout: 15_000 });
}

/** @param {Page} page @param {BrowserContext} context */
async function ensureHealthyAgenda(page, context) {
  heal();
  await context.setOffline(false);
  const broken = (await page.getByText(GLOBAL_FAILURE).count()) > 0 || !(await tablistOf(page).isVisible().catch(() => false));
  if (broken) await openAgenda(page);
}

/** @param {Page} page @param {TabSpec} tab */
async function selectTab(page, tab) {
  const trigger = triggerOf(page, tab);
  await trigger.click({ timeout: UI_WAIT });
  await trigger.and(page.getByRole("tab", { selected: true })).waitFor({ timeout: UI_WAIT });
}

/** @param {Page} page @param {TabSpec} tab @param {string} mode */
async function assertContainedFailure(page, tab, mode) {
  const panel = panelOf(page);
  const alert = panel.getByRole("alert").filter({ hasText: /não foi possível/i });
  const wholePage = page.getByRole("heading", { name: "Agenda temporariamente indisponível" });
  try {
    await alert.or(page.getByText(GLOBAL_FAILURE)).or(wholePage).first().waitFor({ timeout: UI_WAIT });
  } catch {
    throw new Error("nenhum alerta na aba: a falha ficou invisível (carregamento sem fim ou dado omitido)");
  }
  await assertNoGlobalFailure(page);
  assert.equal(await wholePage.count(), 0, "a falha de uma aba não pode substituir a Agenda inteira");
  assert.equal(await tablistOf(page).isVisible(), true, "as abas continuam disponíveis");
  assert.equal(await triggerOf(page, tab).getAttribute("aria-selected"), "true", "a aba em uso continua selecionada");
  assert.equal(await alert.first().getByRole("button", { name: "Tentar novamente" }).isVisible(), true, "a aba oferece Tentar novamente");
  if (mode === "malformado") {
    for (const text of tab.empty ?? []) {
      assert.equal(await panel.getByText(text, { exact: true }).count(), 0, `falha não pode virar "${text}"`);
    }
    if (tab.emptyTestId) assert.equal(await panel.getByTestId(tab.emptyTestId).count(), 0, "falha não pode virar dia vazio");
    if (tab.id === "recepcao") assert.equal(await panel.getByTestId("reception-print").isDisabled(), true, "leitura inválida não permite imprimir a lista do dia");
  }
  return alert.first();
}

/** @param {Page} page @param {BrowserContext} context @param {TabSpec} tab @param {import("playwright").Locator} alert */
async function recover(page, context, tab, alert, { verifyDraft = true } = {}) {
  heal();
  await context.setOffline(false);
  const retry = alert.getByRole("button", { name: "Tentar novamente" });
  // Ao voltar a rede, a própria aba pode se recuperar antes do clique.
  if (await retry.isVisible().catch(() => false)) await retry.click({ timeout: UI_WAIT }).catch(() => {});
  const panel = panelOf(page);
  await panel.getByRole("alert").filter({ hasText: /não foi possível/i }).first().waitFor({ state: "detached", timeout: UI_WAIT });
  await tab.ready(panel).first().waitFor({ timeout: UI_WAIT });
  assert.equal(await triggerOf(page, tab).getAttribute("aria-selected"), "true", "a recuperação não troca de aba");
  if (tab.id === "recepcao") assert.equal(await panel.getByTestId("reception-print").isEnabled(), true, "leitura válida volta a permitir impressão");
  if (verifyDraft) await tab.verify?.(panel, 0);
}

/** Violações sérias/críticas do axe na página (mesmo critério do lote 1). @param {Page} page */
async function axeBlocking(page) {
  const { violations } = await new AxeBuilder({ page }).exclude("iframe").analyze();
  return violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(" ")).slice(0, 3).join(" | ")}`);
}

const results = [];
async function scenario(record, body) {
  const started = Date.now();
  try {
    await body();
    results.push({ ...record, ok: true, ms: Date.now() - started });
  } catch (error) {
    results.push({ ...record, ok: false, ms: Date.now() - started, error: String(error?.message ?? error).replace(/\u001b\[\d+m/g, "").split("\n").filter(Boolean).slice(0, 3).join(" | ").slice(0, 400) });
  }
}

const loginResponse = await fetch(`${server.origin}/api/auth/login`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(SYNTHETIC_CREDENTIALS),
});
assert.equal(loginResponse.status, 200, "login sintético");
const session = await loginResponse.json();

const browser = await chromium.launch(auditBrowserLaunchOptions());
const pageErrors = [];
// Prova de que nada saiu: todo pedido não-GET do navegador (qualquer rota) e
// todo pedido para fora do servidor local (bloqueado antes de sair).
const nonGetRequests = [];
const externalBlocked = [];
const isLocal = (url) => url.hostname === "127.0.0.1" || url.hostname === "localhost";
try {
  for (const width of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width, height: 850 }, hasTouch: width < 1024, reducedMotion: "reduce" });
    await context.route((url) => (url.protocol === "http:" || url.protocol === "https:") && !isLocal(url), (route) => {
      externalBlocked.push(`${width}px ${route.request().method()} ${new URL(route.request().url()).host}`);
      return route.abort("blockedbyclient");
    });
    context.on("request", (request) => {
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
        nonGetRequests.push(`${width}px ${request.method()} ${new URL(request.url()).pathname}`);
      }
    });
    await context.clock.install();
    await context.addInitScript(({ storage, session, clinic }) => {
      if (!location.protocol.startsWith("http")) return;
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      sessionStorage.setItem("neuroped:access", session.accessToken);
      sessionStorage.setItem("neuroped:refresh", session.refreshToken);
      sessionStorage.setItem("neuroped:user", JSON.stringify(session.user));
      sessionStorage.setItem("neuroped:active-clinic-id", clinic);
    }, { storage: ACCEPTED_FIRST_VISIT_STORAGE, session, clinic: CLINIC });
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(`${width}px: ${error.message}`));
    try {
      heal();
      await openAgenda(page);
      const agendaTab = TABS.find((tab) => tab.id === "agenda") ?? { id: "agenda", name: "Agenda" };

      // B) primeira abertura de cada aba com resposta malformada.
      for (const tab of [...TABS.filter((t) => t.source !== "dashboard"), ...TABS.filter((t) => t.source === "dashboard")]) {
        await scenario({ viewport: width, tab: tab.id, mode: "malformado", flow: "primeira-abertura" }, async () => {
          await ensureHealthyAgenda(page, context);
          failures.set(tab.source, { mode: "malformado", tab: tab.id });
          if (tab.source === "dashboard") {
            await openAgenda(page);
          }
          await selectTab(page, tab);
          const alert = await assertContainedFailure(page, tab, "malformado");
          await recover(page, context, tab, alert, { verifyDraft: false });
        });
      }

      // A) recarregar cada aba sob as quatro falhas.
      await ensureHealthyAgenda(page, context);
      await openAgenda(page);
      await selectTab(page, agendaTab);
      await panelOf(page).getByLabel("Criança", { exact: true }).fill(`Rascunho sintético ${width}`);
      for (const tab of TABS) {
        await scenario({ viewport: width, tab: tab.id, mode: "preparo", flow: "recarga" }, async () => {
          await ensureHealthyAgenda(page, context);
          await selectTab(page, tab);
          await tab.ready(panelOf(page)).first().waitFor({ timeout: UI_WAIT });
          await tab.draft?.(panelOf(page), width);
        });
        for (const mode of MODES) {
          await scenario({ viewport: width, tab: tab.id, mode, flow: "recarga" }, async () => {
            await ensureHealthyAgenda(page, context);
            await selectTab(page, tab);
            const panel = panelOf(page);
            await tab.ready(panel).first().waitFor({ timeout: UI_WAIT });
            const before = reads.get(tab.source) ?? 0;
            if (mode === "rede-caida") await context.setOffline(true);
            else failures.set(tab.source, { mode, tab: tab.id });
            const refresh = panel.getByRole("button", { name: "Atualizar", exact: true });
            assert.equal(await refresh.count(), 1, "a aba oferece Atualizar");
            await refresh.click({ timeout: 4_000 });
            if (mode === "tempo-esgotado") {
              await waitUntil(() => (reads.get(tab.source) ?? 0) > before, UI_WAIT, "a recarga não chegou ao servidor");
              await context.clock.fastForward(TIMEOUT_JUMP_MS);
            }
            const alert = await assertContainedFailure(page, tab, mode);
            if (mode === "malformado") {
              // Formato inesperado: nada da leitura que não fecha chega à tela.
              assert.equal(await tab.ready(panel).count(), 0, "conteúdo de leitura malformada não é exibido");
            } else {
              // Transporte: a última leitura válida fica na tela, marcada como tal.
              assert.equal(await tab.ready(panel).first().isVisible(), true, "a última leitura válida continua na tela");
              assert.match(await alert.innerText(), /última leitura bem-sucedida/i, "o aviso diz que é a última leitura");
            }
            const verifyPrint = async (expectedStale) => {
              const popupPromise = page.waitForEvent("popup");
              await panel.getByTestId("reception-print").click();
              const popup = await popupPromise;
              try {
                const report = popup.locator("#report");
                await report.waitFor({ state: "attached" });
                const body = await report.innerText();
                assert.equal(/última leitura disponível, sem confirmação de atualização/i.test(body), expectedStale);
              } finally {
                await popup.close();
              }
            };
            if (tab.id === "recepcao" && mode === "erro-500") await verifyPrint(true);
            await recover(page, context, tab, alert);
            if (tab.id === "recepcao" && mode === "erro-500") await verifyPrint(false);
          });
        }
        await scenario({ viewport: width, tab: tab.id, mode: "rascunho-geral", flow: "recarga" }, async () => {
          await ensureHealthyAgenda(page, context);
          await selectTab(page, agendaTab);
          assert.equal(await panelOf(page).getByLabel("Criança", { exact: true }).inputValue(), `Rascunho sintético ${width}`, "rascunho do agendamento manual mantido");
        });
      }

      // Os avisos e botões novos não podem piorar a acessibilidade da Agenda.
      await scenario({ viewport: width, tab: "agenda", mode: "axe", flow: "saudavel-e-aviso" }, async () => {
        await ensureHealthyAgenda(page, context);
        await selectTab(page, agendaTab);
        const panel = panelOf(page);
        await agendaTab.ready(panel).first().waitFor({ timeout: UI_WAIT });
        assert.deepEqual(await axeBlocking(page), [], "axe na Agenda saudável");
        failures.set("dashboard", { mode: "erro-500", tab: "agenda" });
        await panel.getByRole("button", { name: "Atualizar", exact: true }).click({ timeout: 4_000 });
        const alert = await assertContainedFailure(page, agendaTab, "erro-500");
        assert.deepEqual(await axeBlocking(page), [], "axe na Agenda com o aviso de falha");
        await recover(page, context, agendaTab, alert, { verifyDraft: false });
      });

      if (width === 390) {
        // Núcleo do painel (acesso e indicadores) malformado na carga: aviso da
        // própria Agenda com "Tentar novamente", nunca a tela de erro geral.
        await scenario({ viewport: width, tab: "-", mode: "malformado", flow: "nucleo-na-carga" }, async () => {
          await ensureHealthyAgenda(page, context);
          failures.set("dashboard", { mode: "malformado", tab: "nucleo" });
          await loadAgenda(page);
          const unavailable = page.getByRole("heading", { name: "Agenda temporariamente indisponível" });
          await unavailable.waitFor({ timeout: UI_WAIT });
          await assertNoGlobalFailure(page);
          heal();
          await page.getByRole("button", { name: "Tentar novamente" }).click();
          await tablistOf(page).waitFor({ timeout: UI_WAIT });
        });

        // Erro de exibição (não de dados) dentro de uma aba: a aba o contém.
        await scenario({ viewport: width, tab: "atividade", mode: "erro-de-exibicao", flow: "limite-da-aba" }, async () => {
          await ensureHealthyAgenda(page, context);
          const tab = TABS.find((item) => item.id === "atividade");
          assert.ok(tab, "aba Atividade no escopo");
          await selectTab(page, agendaTab);
          // O relógio falso do Playwright substitui Intl.DateTimeFormat: troca-se o
          // construtor em uso, e só durante a abertura da aba.
          await page.evaluate(() => {
            Object.defineProperty(window, "__neuropedFormatoOriginal", { value: Intl.DateTimeFormat, configurable: true });
            Intl.DateTimeFormat = /** @type {any} */ (function falhaSintetica() { throw new Error("falha sintética de exibição"); });
          });
          await selectTab(page, tab);
          const alert = await assertContainedFailure(page, tab, "erro-de-exibicao");
          await page.evaluate(() => {
            Intl.DateTimeFormat = /** @type {any} */ (window).__neuropedFormatoOriginal;
          });
          await recover(page, context, tab, alert);
        });

        // Recarregar depois das falhas: agenda limpa e nenhum rascunho no navegador.
        await scenario({ viewport: width, tab: "-", mode: "recarregar", flow: "estado-apos-recarga" }, async () => {
          await ensureHealthyAgenda(page, context);
          await page.reload();
          await tablistOf(page).waitFor({ timeout: 15_000 });
          await assertNoGlobalFailure(page);
          assert.equal(await panelOf(page).getByRole("alert").count(), 0, "nenhum alerta residual após recarregar");
          const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
          for (const draft of ["Rascunho sintético", "Serviço em rascunho", "Nome público em rascunho", "rascunho@exemplo.invalid"]) {
            assert.equal(stored.includes(draft), false, `rascunho "${draft}" não pode ser gravado no navegador`);
          }
        });
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  heal();
  await server.close();
  mkdirSync("test-results", { recursive: true });
  const partial = results.filter((item) => !item.ok).length;
  writeFileSync("test-results/agenda-robustez-abas.json", `${JSON.stringify({ viewports: VIEWPORTS, total: results.length, failed: partial, writes, nonGetRequests, externalBlocked, pageErrors, results }, null, 2)}\n`);
}

const failed = results.filter((item) => !item.ok);
for (const item of failed) console.log(`✗ ${item.viewport}px · ${item.tab} · ${item.mode} · ${item.flow}: ${item.error}`);
console.log(`Agenda robustez: ${results.length - failed.length}/${results.length} cenários ok · escritas=${writes.length} · pedidos não-GET=${nonGetRequests.length} · saídas bloqueadas=${externalBlocked.length} · erros de página=${pageErrors.length}`);
assert.deepEqual(writes, [], "nenhuma escrita na Agenda durante falhas e recuperações");
assert.deepEqual(nonGetRequests, [], "nenhum pedido de escrita, envio ou reserva saiu do navegador");
assert.deepEqual(pageErrors, [], "nenhum erro escapa das abas");
assert.deepEqual(failed.map((item) => `${item.viewport}px ${item.tab} ${item.mode} ${item.flow}`), [], "todos os cenários de robustez passam");
