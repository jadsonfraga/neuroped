/** Browser + handlers reais, SQLite descartável; não conecta a banco ou app externo. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mock } from "node:test";
import { chromium, type Page, type Response as PwResponse } from "playwright";
import { ALFA, fixture } from "../unit/_multiclinic-fixture";
import { onRequest as middleware } from "../../functions/api/_middleware";
import { onRequest as operationsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as operationsGet, onRequestPost as operationsPost } from "../../functions/api/operations/index";
import { onRequestGet as publicGet, onRequestPost as publicPost } from "../../functions/api/public-booking";
import { onRequestPost as login } from "../../functions/api/auth/login";
import { onRequestGet as me } from "../../functions/api/auth/me";
import { onRequestGet as tenants } from "../../functions/api/tenants/index";
import { onRequestGet as tenant } from "../../functions/api/tenants/[id]/index";
import { hashPassword } from "../../functions/api/auth/_crypto";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const DAY = "2026-12-14", MORNING = `${DAY}T10:00:00.000Z`, AFTERNOON = `${DAY}T19:00:00.000Z`;
const synthetic = {
  converted: "Criança fictícia de auditoria",
  canceled: "Caso sintético Cancelamento",
  absent: "Caso sintético Falta",
};
// Ledger written before the first browser action; no expectation from the backend response.
const expected = [
  { name: synthetic.converted, time: "09:00", status: "completed" },
  { name: synthetic.canceled, time: "10:00", status: "cancelled" },
  { name: synthetic.absent, time: "11:00", status: "no_show" },
];
mock.timers.enable({ apis: ["Date"], now: new Date(MORNING) });
const f = await fixture();
const password = randomBytes(24).toString("base64url");
const env = { ...f.env, OPERATIONAL_DATA_KEY: randomBytes(48).toString("base64url") };
f.raw.prepare("UPDATE users SET password_hash=? WHERE id='sec-a'").run(await hashPassword(password));
async function config(body: Record<string, unknown>) {
  const response = await f.call("owner-a", (c: never) => {
    const context = c as unknown as Parameters<typeof operationsMiddleware>[0];
    return operationsMiddleware({ ...context, env, next: async () => operationsPost({ ...context, env } as never) } as never);
  }, "/api/operations", "POST", body, ALFA);
  assert.equal(response.status, 200, `fixture: ${body.action} ${response.status === 200 ? "" : await response.clone().text()}`);
  return response.json();
}
await config({ action: "upsert_profile", displayName: "Agenda Fictícia de Treino", specialty: "Neuropediatria", timezone: "America/Recife", bookingEnabled: true });
const details = await config({ action: "create_service", name: "Consulta sintética", durationMinutes: 30, priceCents: 0 });
const service = details.services.find((s: { name: string }) => s.name === "Consulta sintética").id as string;
await config({ action: "create_rule", weekday: 1, startMinute: 480, endMinute: 780, slotMinutes: 30 });
await config({ action: "staff_link", email: "sec-a@example.test" });
const slug = (f.raw.prepare("SELECT slug FROM booking_provider_profiles WHERE user_id='owner-a'").get() as { slug: string }).slug;

let cut: "before" | "after" | null = null;
let cutBefore = 0, cutAfter = 0;
const handlerErrors: string[] = [];
let external = 0;
const server = await startStaticServer("dist/public", {
  port: 0,
  async apiHandler(req, res) {
    const buffers: Buffer[] = [];
    for await (const chunk of req) buffers.push(Buffer.from(chunk));
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    headers.set("CF-Connecting-IP", "192.0.2.21");
    const bytes = Buffer.concat(buffers);
    const request = new Request(url, { method: req.method, headers, body: bytes.length ? new Uint8Array(bytes) : undefined });
    const isOps = url.pathname === "/api/operations";
    const isPost = req.method === "POST";
    const params = /^\/api\/tenants\/([^/]+)$/.exec(url.pathname);
    const route = isOps ? (isPost ? operationsPost : operationsGet) :
      url.pathname === "/api/public-booking" ? (isPost ? publicPost : publicGet) :
      url.pathname === "/api/auth/login" ? login :
      url.pathname === "/api/auth/me" ? me :
      url.pathname === "/api/tenants" ? tenants : params ? tenant : null;
    const promises: Promise<unknown>[] = [];
    const context = { request, env, params: { id: params?.[1] }, data: {}, waitUntil: (p: Promise<unknown>) => { promises.push(p); } };
    async function run() {
      if (!route) return new Response(JSON.stringify({ error: "Fora da fixture de recepção" }), { status: 404 });
      const next = async () => route(context as never);
      return isOps ? operationsMiddleware({ ...context, next } as never) : next();
    }
    try {
      const response = await middleware({ ...context, next: run } as never);
      const responseHeaders = Object.fromEntries(response.headers);
      delete responseHeaders["content-length"];
      res.writeHead(response.status, responseHeaders);
      res.end(Buffer.from(await response.arrayBuffer()));
      await Promise.allSettled(promises);
    } catch (e) {
      handlerErrors.push(String(e));
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
    return true;
  },
});
const browser = await chromium.launch(auditBrowserLaunchOptions());
const origin = server.origin;
async function open(instant = MORNING) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1200, height: 900 }, timezoneId: "America/Recife" });
  await context.addInitScript(storage => Object.entries(storage).forEach(([key, val]) => localStorage.setItem(key, val)), ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route => {
    if (route.request().url().startsWith(origin + "/")) return route.continue();
    external++;
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.setFixedTime(new Date(instant));
  return { context, page };
}
async function signIn(instant = MORNING) {
  const s = await open(instant);
  const p = s.page;
  await p.goto(origin + "/?next=%2Fagenda#/login");
  await p.locator("#login-email").fill("sec-a@example.test");
  await p.locator("#login-password").fill(password);
  const done = p.waitForResponse(r => r.url().endsWith("/api/auth/login") && r.request().method() === "POST");
  await p.getByTestId("login-form").locator('button[type="submit"]').click();
  const response = await done;
  assert.equal(response.status(), 200);
  const token = (await response.json()).accessToken as string;
  await p.getByTestId("agenda-shell").waitFor();
  return { ...s, token };
}
const count = () => Number((f.raw.prepare("SELECT COUNT(*) AS n FROM appointments").get() as { n: number }).n);
const isAction = (r: PwResponse, action: string) => new URL(r.url()).pathname === "/api/operations" &&
  r.request().method() === "POST" && r.request().postDataJSON()?.action === action;

try {
  const pub = await open();
  await pub.page.goto(origin + "/#/agendar?" + new URLSearchParams({ provider: slug, clinic: ALFA }));
  await pub.page.getByRole("heading", { name: "Agendamento exclusivamente pela recepção" }).waitFor();
  await pub.page.getByText(/não reserva horário/).first().waitFor();
  await pub.page.locator("#public-date").fill(DAY);
  await pub.page.getByLabel("Nome da criança").fill(synthetic.converted);
  await pub.page.getByLabel("Responsável").fill("Responsável fictício");
  await pub.page.locator("input[type=email]").fill("contato-ficticio@example.test");
  await pub.page.locator("input[type=checkbox]").check();
  await pub.page.getByRole("button", { name: "Pedir contato da recepção" }).click();
  await pub.page.getByText("Pedido enviado à recepção ✓").first().waitFor();
  assert.equal(count(), 0, "pedido público não reserva");
  await pub.context.close();

  const a = await signIn();
  const b = await signIn();
  assert.notEqual(a.token, b.token, "sessões autenticadas distintas");
  const p = a.page;
  // Ambos veem a entrada ainda aberta antes de disputar a mesma conversão.
  for (const page of [p,b.page]) {
    await page.getByRole("tab", { name: "Espera" }).click();
    await page.getByRole("button", { name: "Agendar encaixe" }).click();
    await page.getByTestId("waitlist-book-form").getByLabel("Data e horário do encaixe").fill(DAY + "T08:00");
  }
  const votes = [p,b.page].map(page => page.waitForResponse(r => isAction(r, "waitlist_book")));
  await Promise.all([p,b.page].map(page => page.getByTestId("waitlist-book-form").getByRole("button", { name: "Confirmar encaixe" }).click()));
  const statuses = (await Promise.all(votes)).map(r => r.status()).sort();
  assert.deepEqual(statuses, [200, 409], "só uma conversão concorrente pode ser aceita");
  assert.equal(count(), 1);
  await p.reload();
  await p.getByTestId("agenda-shell").waitFor();
  await b.page.reload();
  await b.page.getByTestId("agenda-shell").waitFor();
  const otherDashboard = await b.context.request.get(origin + "/api/operations?provider=owner-a", {
    headers: { Authorization: `Bearer ${b.token}` },
  });
  assert.ok(otherDashboard.ok(), "segunda sessão enxerga o mesmo balcão");
  assert.equal((await otherDashboard.json()).appointments.filter((a: { patientName: string }) => a.patientName === synthetic.converted).length, 1);

  await p.getByRole("tab", { name: "Agenda", exact: true }).click();
  const box = (page: Page, name: string) => page.getByText(name, { exact:true }).locator("../../../..").filter({ has: page.getByRole("button", { name: "Remarcar", exact: true }) }).first();
  await box(p, synthetic.converted).getByRole("button", { name: "Remarcar", exact: true }).click();
  const change = p.getByTestId("reschedule-form");
  await change.getByLabel("Nova data e horário").fill(DAY + "T09:00");
  const remarcada = p.waitForResponse(r => isAction(r, "appointment_reschedule"));
  await change.getByRole("button", { name: "Confirmar remarcação" }).click();
  assert.equal((await remarcada).status(), 200);

  const form = b.page.getByText("Novo agendamento manual", { exact:true }).locator("../..");
  await form.getByRole("combobox", { name: "Serviço" }).selectOption(service);
  const add = form.getByRole("button", { name: "Adicionar", exact:true });
  await b.page.route("**/api/operations**", async route => {
    const request = route.request();
    if (!cut || request.method() !== "POST" || request.postDataJSON()?.action !== "create_appointment") return route.fallback();
    const mode = cut;
    cut = null;
    if (mode === "before") cutBefore++;
    else {
      const committed = await route.fetch({ maxRetries: 0, maxRedirects: 0 });
      assert.equal(committed.status(), 200, "corte após confirmar escrita no handler");
      cutAfter++;
    }
    await route.abort("failed");
  });
  const input = form.getByLabel("Data e horário", { exact:true });
  const child = form.getByLabel("Criança", { exact:true });
  await input.fill(DAY + "T10:00"); await child.fill(synthetic.canceled);
  await form.getByLabel("Responsável", { exact:true }).fill("Pessoa responsável fictícia B");
  await form.getByLabel("Telefone", { exact:true }).fill("87999990031");
  cut = "before";
  assert.equal(await add.isEnabled(), true, await form.innerText());
  await add.click();
  await b.page.getByText("Não foi possível confirmar a gravação.", { exact:true }).waitFor({timeout:5000}).catch(async e => {
    console.error("Diagnóstico sintético:", { cutBefore, handlerErrors, bodyEnd: (await b.page.locator("body").innerText()).slice(-1500) });
    throw e;
  });
  assert.equal(count(), 1, "conexão antes de gravar não escreveu");
  assert.equal(await child.inputValue(), synthetic.canceled, "rascunho preservado antes de gravar");
  const retry = b.page.waitForResponse(r => isAction(r, "create_appointment"));
  await add.click();
  assert.equal((await retry).status(), 200);
  await b.page.getByText("Consulta adicionada à agenda.", { exact:true }).waitFor();

  await input.fill(DAY + "T11:00"); await child.fill(synthetic.absent);
  await form.getByLabel("Responsável", { exact:true }).fill("Pessoa responsável fictícia C");
  await form.getByLabel("Telefone", { exact:true }).fill("87999990032");
  cut = "after";
  await add.click();
  await b.page.getByText("Agenda atualizada. Confira o horário antes de tentar novamente.", { exact:true }).waitFor();
  assert.equal(count(), 3, "resposta perdida preservou gravação única");
  assert.equal(cutBefore, 1); assert.equal(cutAfter, 1);
  assert.equal(await child.inputValue(), synthetic.absent);
  assert.equal(await b.page.getByText("Consulta adicionada à agenda.", { exact:true }).count(), 0, "não anuncia sucesso sem confirmação");

  // Segunda sessão mantém uma leitura independente; atualize antes de agir.
  await p.reload();
  await p.getByTestId("agenda-shell").waitFor();
  const canceled = p.waitForResponse(r => isAction(r, "appointment_status"));
  await box(p, synthetic.canceled).getByRole("button", { name: "cancelada", exact:true }).click();
  assert.equal((await canceled).status(), 200);
  const tab = async (page: Page) => {
    await page.locator("#agenda-date").fill(DAY);
    await page.getByRole("tab", { name: "Recepção do dia" }).click();
    await page.getByTestId("reception-date").fill(DAY);
    return page.getByTestId("reception-day");
  };
  const board = await tab(p);
  const cards = (name: string) => board.getByTestId("reception-card").filter({ hasText: name });
  await cards(synthetic.converted).waitFor();
  const loseRead = async (route: import("playwright").Route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === "GET" && url.searchParams.get("resource") === "day") return route.abort("failed");
    return route.fallback();
  };
  await p.route("**/api/operations**", loseRead);
  await board.getByRole("button", { name: "Atualizar", exact:true }).click();
  await board.getByText(/última leitura bem-sucedida/).waitFor();
  const sheetPromise = a.context.waitForEvent("page");
  await board.getByRole("button", { name: "Imprimir lista do dia" }).click();
  const sheet = await sheetPromise;
  const paper = await sheet.locator("#report").innerText();
  assert.match(paper, /última leitura disponível, sem confirmação de atualização/i);
  const printedRows = paper.split("\n").map(line => line.trim()).filter(line => /^\d{2}:\d{2}\s/.test(line));
  assert.deepEqual(printedRows, [
    `09:00  ${synthetic.converted} · Consulta sintética · situação: confirmada`,
    `11:00  ${synthetic.absent} · Consulta sintética · situação: confirmada`,
    `10:00  ${synthetic.canceled} · Consulta sintética · situação: cancelada`,
  ], "folha antiga mantém três linhas exatas, com a cancelada em seção separada");
  assert.match(paper, /Canceladas \(não esperar\):/);
  assert.doesNotMatch(paper, /@example\.test|R\$|assinatura/i);
  await sheet.close();
  await p.unroute("**/api/operations**", loseRead);
  await board.getByRole("button", { name: "Tentar novamente", exact:true }).click();
  await board.getByText(/última leitura bem-sucedida/).waitFor({ state:"hidden" });

  // O salto do relógio encerra a sessão da manhã no teste. Entre novamente
  // pelos handlers reais em vez de estender artificialmente validade do token.
  await a.context.close();
  await b.context.close();
  mock.timers.setTime(new Date(AFTERNOON).valueOf());
  const lateA = await signIn(AFTERNOON);
  const lateB = await signIn(AFTERNOON);
  const lateBoard = await tab(lateA.page);
  const lateCard = (name: string) => lateBoard.getByTestId("reception-card").filter({ hasText: name });
  for (const status of ["Registrar chegada", "Chamar para atendimento", "Concluir"]) {
    const changeStatus = lateA.page.waitForResponse(r => isAction(r, "appointment_status"));
    await lateCard(synthetic.converted).getByRole("button", { name: status, exact:true }).click();
    const result = await changeStatus;
    assert.equal(result.status(), 200, status);
  }
  const absence = lateA.page.waitForResponse(r => isAction(r, "appointment_status"));
  await lateCard(synthetic.absent).getByRole("button", { name: "Faltou", exact:true }).click();
  assert.equal((await absence).status(), 200);
  await lateCard(synthetic.absent).and(lateBoard.locator('[data-status="no_show"]')).waitFor();
  const final = await lateB.context.request.get(origin + "/api/operations?resource=day&date=" + DAY + "&provider=owner-a", {
    headers: { Authorization: `Bearer ${lateB.token}` },
  });
  assert.ok(final.ok());
  const actual = (await final.json()).appointments.map((x: { patientName: string; startsAtLocal: string; status: string }) =>
    ({ name: x.patientName, time: x.startsAtLocal.slice(11,16), status: x.status })).sort((x: {time:string},y: {time:string})=>x.time.localeCompare(y.time));
  assert.deepEqual(actual, expected);
  assert.deepEqual(handlerErrors, []);
  assert.equal(external, 0);
  console.log("Recepção: pedido sem reserva, conversão, remarcação, cancelamento, dia fechado, duas sessões, dois cortes, folha e 3/3 registros conciliados.");
} finally {
  await browser.close();
  await server.close();
  f.raw.close();
  mock.timers.reset();
}
