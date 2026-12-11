/**
 * Contrato de execução das leituras da Agenda (evolução OMEGA, lote 2).
 *
 * client/src/lib/agendaResponses.ts confere com zod cada resposta antes de
 * ela chegar à tela. O risco oposto ao que ele corrige é um esquema estreito
 * demais: uma resposta VÁLIDA do servidor seria tratada como "formato
 * inesperado" e a aba mostraria aviso em vez da agenda. Aqui o handler real
 * (db/schema.d1.sql + todas as migrações, middleware e handler reais, SQLite
 * em memória, dados 100% sintéticos, nenhuma rede) produz cada leitura com
 * todas as seções preenchidas e com as variações que o servidor realmente
 * devolve (valores nulos, recepção sem financeiro, vínculo inativo, avaliação
 * sem comentário, mensagem sem destinatário) e cada resposta precisa passar no
 * contrato sem nenhuma seção inválida.
 *
 * Depois, os casos negativos: cada seção corrompida sozinha (e só ela marcada),
 * núcleo corrompido, dia trocado, e as falhas de transporte de readAgendaJson
 * (prazo, rede, JSON ilegível, 5xx, recusa, cancelamento) com fetch simulado.
 *
 * Rodar: node --import tsx tests/unit/agenda-responses-contract.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { encryptText, nowInProviderTimezone } from "../../functions/api/operations/_core";
import { shiftLocalDate } from "../../client/src/lib/agendaReception";
import {
  AgendaReadError,
  agendaFailureReason,
  checkClinicDay,
  checkFinancialReport,
  checkOperationsDashboard,
  checkPatientOptions,
  checkReceptionDay,
  isTransientAgendaFailure,
  readAgendaJson,
  type DashboardSection,
} from "../../client/src/lib/agendaResponses";

const OPERATIONAL_KEY = "chave-operacional-de-teste-com-32-caracteres!!";
const env = { OPERATIONAL_DATA_KEY: OPERATIONAL_KEY } as any;

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = OFF;");
raw.exec(readFileSync("db/schema.d1.sql", "utf8"));
for (const nome of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
  try {
    raw.exec(readFileSync(`db/migrations/${nome}`, "utf8"));
  } catch (erro) {
    assert.match(String(erro), /duplicate column name/i, `migração ${nome}: ${String(erro)}`);
  }
}
raw.exec("PRAGMA foreign_keys = ON;");

function makeDb(database: DatabaseSync): D1Database {
  const prepare = (sql: string) => {
    const make = (args: unknown[]) => ({
      async first<T>() {
        return (database.prepare(sql).get(...(args as never[])) as T | undefined) ?? null;
      },
      async run() {
        const info = database.prepare(sql).run(...(args as never[]));
        return { meta: { changes: Number(info.changes) } };
      },
      async all<T>() {
        return { results: database.prepare(sql).all(...(args as never[])) as T[] };
      },
    });
    return { bind: (...args: unknown[]) => make(args), ...make([]) };
  };
  return {
    prepare,
    async batch(statements: Array<{ run(): Promise<unknown> }>) {
      database.exec("SAVEPOINT d1_test_batch");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        database.exec("RELEASE d1_test_batch");
        return results;
      } catch (error) {
        database.exec("ROLLBACK TO d1_test_batch; RELEASE d1_test_batch");
        throw error;
      }
    },
  } as unknown as D1Database;
}
const db = makeDb(raw);
const now = () => new Date().toISOString();

function insertUser(id: string, name: string, role: string) {
  raw.prepare(
    `INSERT INTO users (id, name, email, role, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)`,
  ).run(id, name, `${id}@example.test`, role, now(), now());
}
function insertClinic(id: string, slug: string, createdBy: string) {
  raw.prepare(
    `INSERT INTO clinics (id, slug, name, status, created_by_user_id, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?, ?)`,
  ).run(id, slug, `Clínica ${slug}`, createdBy, now(), now());
  raw.prepare(
    `UPDATE billing_subscriptions SET seats = 10 WHERE customer_id IN (SELECT id FROM billing_customers WHERE clinic_id = ?)`,
  ).run(id);
}
function insertMembership(clinicId: string, userId: string, role: string) {
  raw.prepare(
    `INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)`,
  ).run(clinicId, userId, role, now(), now());
}
function link(providerId: string, staffId: string) {
  raw.prepare(
    `INSERT INTO booking_staff_links (provider_user_id, staff_user_id, active, created_by_user_id, created_at, updated_at)
     VALUES (?, ?, 1, ?, ?, ?)`,
  ).run(providerId, staffId, providerId, now(), now());
}

insertUser("prof-a", "Profissional Sintético Alfa", "professional");
insertUser("prof-c", "Profissional Sintético Gama", "professional");
insertUser("sec-a", "Recepção Sintética Ativa", "operator");
insertUser("sec-b", "Recepção Sintética Inativa", "operator");
insertClinic("clinic-alfa", "clinica-sintetica-alfa", "prof-a");
insertMembership("clinic-alfa", "prof-a", "owner");
insertMembership("clinic-alfa", "prof-c", "professional");
insertMembership("clinic-alfa", "sec-a", "assistant");
insertMembership("clinic-alfa", "sec-b", "assistant");
link("prof-a", "sec-a");
link("prof-c", "sec-a");
link("prof-a", "sec-b");

async function call(userId: string, role: string, opts: { body?: Record<string, unknown>; query?: string } = {}) {
  const method = opts.body ? "POST" : "GET";
  const context = {
    request: new Request(`https://neuroped.test/api/operations${opts.query ? `?${opts.query}` : ""}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    }),
    env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY },
    data: { authUser: { id: userId, email: `${userId}@example.test`, name: userId, role, mustChangePassword: false } },
  } as any;
  context.next = async () => (method === "GET" ? opsGet(context) : opsPost(context));
  const response = await opsMiddleware(context);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
async function ok(userId: string, role: string, opts: { body?: Record<string, unknown>; query?: string } = {}) {
  const result = await call(userId, role, opts);
  assert.equal(result.status, 200, `${JSON.stringify(opts.body ?? opts.query)}: ${JSON.stringify(result.body)}`);
  return result.body;
}
const asProf = (body: Record<string, unknown>) => ok("prof-a", "professional", { body });

type Row = Record<string, any>;
const TODAY = nowInProviderTimezone("America/Recife").slice(0, 10);
const YESTERDAY = shiftLocalDate(TODAY, -1);
const TOMORROW = shiftLocalDate(TODAY, 1);
const NEXT_WEEK = shiftLocalDate(TODAY, 7);

// ── Dados sintéticos pelo caminho real ───────────────────────────────────────
await ok("prof-a", "professional"); // primeira leitura cria o perfil público
await ok("prof-c", "professional");
await asProf({
  action: "upsert_profile",
  displayName: "Profissional Sintético Alfa",
  specialty: "Especialidade sintética",
  locationLabel: "Sala de teste",
  timezone: "America/Recife",
  bookingEnabled: true,
});
await asProf({ action: "create_service", name: "Consulta sintética", durationMinutes: 30, priceCents: 50000 });
await asProf({ action: "create_service", name: "Retorno remoto sintético", durationMinutes: 45, modality: "remote" });
await ok("prof-c", "professional", {
  body: { action: "create_service", name: "Consulta Gama sintética", durationMinutes: 30, priceCents: 40000 },
});
const serviceOf = (provider: string, name: string) =>
  (raw.prepare(`SELECT id FROM booking_services WHERE provider_user_id = ? AND name = ?`).get(provider, name) as Row).id as string;
const consulta = serviceOf("prof-a", "Consulta sintética");
const remoto = serviceOf("prof-a", "Retorno remoto sintético");
const consultaGama = serviceOf("prof-c", "Consulta Gama sintética");
await asProf({ action: "update_service", id: remoto, publicVisible: false });
await asProf({ action: "create_rule", weekday: 1, startMinute: 480, endMinute: 720, slotMinutes: 30 });
await asProf({ action: "create_rule", weekday: 3, startMinute: 780, endMinute: 1020, slotMinutes: 45 });
await asProf({ action: "create_block", startsAtLocal: `${NEXT_WEEK}T08:00`, endsAtLocal: `${NEXT_WEEK}T09:00` });
await asProf({ action: "create_day_block", date: shiftLocalDate(TODAY, 8), reason: "Feriado sintético" });

// create_appointment recusa horário passado e exige criança, responsável e contato.
// Cria a linha no futuro com dados sintéticos e a reposiciona no dia pedido; sem
// dados pessoais, apaga os campos cifrados para provar o formato de linha vazia.
async function book(provider: string, serviceId: string, startsAtLocal: string, extra: Record<string, unknown>) {
  const seedStarts = `${shiftLocalDate(startsAtLocal.slice(0, 10), 30)}${startsAtLocal.slice(10)}`;
  const anonymous = !("patientName" in extra);
  const body = anonymous ? { ...extra, patientName: "Semente", guardianName: "Semente", guardianPhone: "+55 (81) 99000-0099" } : extra;
  await ok(provider, "professional", { body: { action: "create_appointment", serviceId, startsAtLocal: seedStarts, ...body } });
  const id = (raw.prepare(`SELECT id FROM appointments WHERE provider_user_id = ? AND starts_at_local = ?`).get(provider, seedStarts) as Row).id as string;
  const seeded = raw.prepare(`SELECT starts_at_local, ends_at_local FROM appointments WHERE id = ?`).get(id) as Row;
  const minutes = (Date.parse(`${seeded.ends_at_local}:00Z`) - Date.parse(`${seeded.starts_at_local}:00Z`)) / 60_000;
  const ends = new Date(`${startsAtLocal}:00Z`);
  ends.setUTCMinutes(ends.getUTCMinutes() + minutes);
  raw.prepare(`UPDATE appointments SET starts_at_local = ?, ends_at_local = ? WHERE id = ?`).run(startsAtLocal, ends.toISOString().slice(0, 16), id);
  if (anonymous) {
    raw.prepare(`UPDATE appointments SET patient_name_encrypted = NULL, guardian_name_encrypted = NULL,
      guardian_phone_encrypted = NULL, guardian_email_encrypted = NULL WHERE id = ?`).run(id);
    raw.prepare(`UPDATE notification_outbox SET recipient_encrypted = NULL WHERE appointment_id = ?`).run(id);
  }
  return id;
}
const guardian = (n: number) => ({
  patientName: `Criança Sintética ${n}`,
  guardianName: `Responsável Sintético ${n}`,
  guardianPhone: `+55 (81) 99000-00${String(n).padStart(2, "0")}`,
});
const completedA = await book("prof-a", consulta, `${YESTERDAY}T08:00`, guardian(1));
const completedB = await book("prof-a", consulta, `${YESTERDAY}T09:00`, { ...guardian(2), guardianEmail: "responsavel2@example.invalid" });
const noShow = await book("prof-a", consulta, `${YESTERDAY}T10:00`, guardian(3));
const arrived = await book("prof-a", consulta, `${TODAY}T08:00`, guardian(4));
const inCare = await book("prof-a", consulta, `${TODAY}T09:00`, guardian(5));
const cancelled = await book("prof-a", remoto, `${TODAY}T10:00`, guardian(6));
await book("prof-a", consulta, `${TODAY}T11:00`, {}); // sem nome, sem responsável, sem contato
await book("prof-a", remoto, `${TOMORROW}T08:00`, guardian(7));
await book("prof-c", consultaGama, `${TODAY}T08:30`, guardian(8));

for (const [id, steps] of [
  [completedA, ["checked_in", "in_care", "completed"]],
  [completedB, ["checked_in", "in_care", "completed"]],
  [noShow, ["no_show"]],
  [arrived, ["checked_in"]],
  [inCare, ["checked_in", "in_care"]],
  [cancelled, ["cancelled"]],
] as const) {
  for (const status of steps) await asProf({ action: "appointment_status", id, status });
}
await asProf({ action: "appointment_payment", id: completedA, paymentStatus: "paid", amountCents: 50000, paymentMethod: "pix" });
await asProf({ action: "appointment_payment", id: completedB, paymentStatus: "waived" });
await asProf({ action: "appointment_payment", id: noShow, paymentStatus: "refunded", amountCents: 0 });

// Lista de espera e avaliações entram pelo fluxo público; aqui, as linhas com
// a mesma cifra que o servidor usa, inclusive uma sem nenhum dado pessoal.
async function waitlist(id: string, status: string, n: number | null) {
  const person = n === null ? null : guardian(n);
  raw.prepare(
    `INSERT INTO waitlist_entries
       (id, provider_user_id, clinic_id, service_id, preferred_date, status, access_token_hash,
        guardian_name_encrypted, guardian_email_encrypted, guardian_phone_encrypted, patient_name_encrypted, created_at, updated_at)
     VALUES (?, 'prof-a', 'clinic-alfa', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id, consulta, n === null ? null : NEXT_WEEK, status, `hash-${id}`,
    await encryptText(env, person?.guardianName ?? null, "guardian_name"),
    await encryptText(env, null, "guardian_email"),
    await encryptText(env, person?.guardianPhone ?? null, "guardian_phone"),
    await encryptText(env, person?.patientName ?? null, "patient_name"),
    now(), now(),
  );
}
await waitlist("wl-espera", "waiting", 9);
await waitlist("wl-oferta", "offered", 10);
await waitlist("wl-vazia", "closed", null);
async function review(id: string, appointmentId: string, rating: number, comment: string | null, approved: 0 | 1) {
  raw.prepare(
    `INSERT INTO appointment_reviews (id, appointment_id, provider_user_id, clinic_id, rating, comment_encrypted, approved, created_at, updated_at)
     VALUES (?, ?, 'prof-a', 'clinic-alfa', ?, ?, ?, ?, ?)`,
  ).run(id, appointmentId, rating, await encryptText(env, comment, "comment"), approved, now(), now());
}
await review("rev-comentada", completedA, 5, "Comentário sintético.", 0);
await review("rev-sem-texto", completedB, 3, null, 1);
await asProf({ action: "review_moderate", id: "rev-comentada", approved: true });

const firstNotification = (raw.prepare(
  `SELECT id FROM notification_outbox WHERE provider_user_id = 'prof-a' AND status = 'pending_provider' ORDER BY created_at LIMIT 1`,
).get() as Row).id as string;
await asProf({ action: "notification_status", id: firstNotification, status: "manual_sent" });
await asProf({ action: "staff_active", staffUserId: "sec-b", active: false });

// ── 1. Painel do profissional: tudo preenchido, nenhuma seção inválida ───────
const SECTIONS = ["services", "rules", "blocks", "appointments", "waitlist", "reviews", "notifications", "staff", "audit"] as const;
const ownerBody = await ok("prof-a", "professional");
{
  const checked = checkOperationsDashboard(ownerBody);
  assert.deepEqual(checked.invalidSections, [], "resposta real do painel passa inteira no contrato");
  for (const section of SECTIONS) {
    assert.ok((checked[section] as unknown[]).length > 0, `seção ${section} preenchida no teste (senão o contrato não foi exercitado)`);
    assert.equal((checked[section] as unknown[]).length, ownerBody[section].length, `${section}: nada descartado`);
  }
  assert.equal(checked.access.delegated, false);
  assert.equal(checked.access.canConfigure, true);
  assert.equal(checked.profile.bookingEnabled, true);
  assert.ok(checked.services.some((s) => s.priceCents === null), "serviço sem preço (nulo real) aceito");
  assert.ok(checked.services.some((s) => s.publicVisible === false), "serviço oculto aceito");
  assert.ok(checked.blocks.some((b) => b.reason === null), "bloqueio sem motivo aceito");
  assert.ok(checked.appointments.some((a) => a.patientName === null && a.guardianPhone === null), "consulta sem nome nem contato aceita");
  assert.ok(checked.appointments.some((a) => a.checkedInAt), "chegada registrada aceita");
  assert.ok(checked.waitlist.some((w) => w.patientName === null && w.guardianName === null), "espera sem dados pessoais aceita");
  assert.ok(checked.reviews.some((r) => r.comment === null), "avaliação sem comentário aceita");
  assert.ok(checked.reviews.some((r) => r.approved === true), "avaliação aprovada aceita");
  assert.ok(checked.notifications.some((n) => n.recipient === null), "mensagem sem destinatário aceita");
  assert.ok(checked.notifications.some((n) => n.status === "manual_sent"), "mensagem concluída aceita");
  assert.ok(checked.staff.some((s) => s.active === false), "vínculo inativo aceito");
  if (ownerBody.emailDelivery !== undefined) {
    assert.deepEqual(checked.emailDelivery, ownerBody.emailDelivery, "configuração de envio preservada");
  }
  assert.deepEqual(
    checked.appointments.map((a) => a.id),
    ownerBody.appointments.map((a: Row) => a.id),
    "ordem do servidor preservada",
  );
}

// ── 2. Painel da recepção delegada (financeiro redigido, troca de agenda) ────
{
  const body = await ok("sec-a", "operator", { query: "provider=prof-a" });
  const checked = checkOperationsDashboard(body);
  assert.deepEqual(checked.invalidSections, [], "resposta real da recepção passa inteira no contrato");
  assert.equal(checked.access.delegated, true);
  assert.equal(checked.access.canConfigure, false);
  assert.ok(checked.services.every((s) => s.priceCents === null), "preço redigido para a recepção continua aceito");
  assert.ok((checked.access.availableProviders ?? []).length >= 2, "lista de agendas da recepção aceita");
}

// ── 3. Recepção do dia, agenda da clínica e relatório financeiro reais ───────
{
  const own = checkReceptionDay(await ok("prof-a", "professional", { query: `resource=day&date=${TODAY}` }), TODAY);
  assert.ok(own.appointments.length >= 4, "recepção do dia do profissional");
  const reception = checkReceptionDay(
    await ok("sec-a", "operator", { query: `resource=day&date=${TODAY}&provider=prof-a` }),
    TODAY,
  );
  assert.ok(reception.appointments.length >= 4, "recepção do dia da recepção delegada");
  assert.ok(reception.appointments.some((a) => a.patientName === null), "consulta sem nome no dia aceita");

  const clinic = checkClinicDay(await ok("prof-a", "professional", { query: `resource=clinic_day&date=${TODAY}` }), TODAY);
  assert.ok(clinic.providers.length >= 2, "agenda da clínica com mais de um profissional");
  assert.ok(clinic.appointments.length >= 5);

  const report = checkFinancialReport(
    await ok("prof-a", "professional", { query: `resource=financial_report&from=${YESTERDAY}&to=${TOMORROW}` }),
  );
  assert.ok(report.rows.length >= 3, "relatório com linhas");
  const statuses = new Set(report.rows.map((r) => r.paymentStatus));
  for (const status of ["paid", "waived", "refunded", "pending"]) assert.ok(statuses.has(status as never), `pagamento ${status} aceito`);
  assert.ok(report.rows.some((r) => r.amountCents === null) || report.rows.some((r) => r.amountCents === 0), "valor nulo/zero aceito");
}

// ── 4. Cada seção corrompida sozinha: só ela é marcada, o resto intacto ─────
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const CORRUPT_ITEM: Record<(typeof SECTIONS)[number], (item: Row) => void> = {
  services: (item) => { item.durationMinutes = "30"; },
  rules: (item) => { item.weekday = 9; },
  blocks: (item) => { item.startsAtLocal = null; },
  appointments: (item) => { item.status = "status-inventado"; },
  waitlist: (item) => { item.status = 3; },
  reviews: (item) => { item.rating = "cinco"; },
  notifications: (item) => { item.message = null; },
  staff: (item) => { item.active = "sim"; },
  audit: (item) => { item.createdAt = 0; },
};
for (const section of SECTIONS) {
  for (const variant of ["item", "lista", "ausente"] as const) {
    const body = clone(ownerBody);
    if (variant === "item") CORRUPT_ITEM[section](body[section][0]);
    if (variant === "lista") body[section] = "nenhum";
    if (variant === "ausente") delete body[section];
    const checked = checkOperationsDashboard(body);
    assert.deepEqual(checked.invalidSections, [section as DashboardSection], `${section}/${variant}: só a seção corrompida`);
    assert.deepEqual(checked[section], [], `${section}/${variant}: seção inválida não chega à tela`);
    for (const other of SECTIONS.filter((s) => s !== section)) {
      assert.equal((checked[other] as unknown[]).length, ownerBody[other].length, `${section}/${variant}: ${other} intacta`);
    }
  }
}
{
  const withoutEmail = clone(ownerBody);
  delete withoutEmail.emailDelivery;
  const checked = checkOperationsDashboard(withoutEmail);
  assert.deepEqual(checked.invalidSections, [], "servidor antigo sem emailDelivery = envio manual, não erro");
  assert.equal(checked.emailDelivery, undefined);
  const brokenEmail = clone(ownerBody);
  brokenEmail.emailDelivery = { active: "sim", maxAttempts: 3 };
  assert.deepEqual(checkOperationsDashboard(brokenEmail).invalidSections, ["emailDelivery"]);
  const extra = clone(ownerBody);
  extra.campoNovoDoServidor = { qualquer: true };
  extra.services[0].campoNovo = 1;
  const kept = checkOperationsDashboard(extra) as Row;
  assert.deepEqual(kept.invalidSections, [], "campo novo do servidor não quebra a tela");
  assert.equal(kept.services[0].campoNovo, 1, "campos extras preservados");
}

// ── 5. Núcleo corrompido: a leitura inteira é recusada como formato ──────────
function assertFormat(run: () => unknown, label: string) {
  assert.throws(run, (error: unknown) => error instanceof AgendaReadError && error.kind === "format", label);
}
for (const [label, mutate] of [
  ["sem access", (b: Row) => { delete b.access; }],
  ["metrics texto", (b: Row) => { b.metrics = "3"; }],
  ["métrica texto", (b: Row) => { b.metrics.today = "3"; }],
  ["fuso nulo", (b: Row) => { b.profile.timezone = null; }],
  ["clinicId numérico", (b: Row) => { b.access.clinicId = 1; }],
  ["agendas da recepção tortas", (b: Row) => { b.access.availableProviders = [{ id: 1 }]; }],
] as const) {
  const body = clone(ownerBody);
  mutate(body);
  assertFormat(() => checkOperationsDashboard(body), `núcleo: ${label}`);
}
for (const value of [null, undefined, [], "texto", 42, {}]) {
  assertFormat(() => checkOperationsDashboard(value), `núcleo: ${JSON.stringify(value)}`);
}

// ── 6. Dia, clínica e relatório: dia trocado e formato torto recusados ──────
{
  const day = await ok("prof-a", "professional", { query: `resource=day&date=${TODAY}` });
  assertFormat(() => checkReceptionDay(day, TOMORROW), "recepção: dia devolvido diferente do pedido");
  for (const mutate of [
    (b: Row) => { b.appointments = null; },
    (b: Row) => { b.appointments[0].status = "status-inventado"; },
    (b: Row) => { b.truncated = "não"; },
    (b: Row) => { b.nowLocal = undefined; },
  ]) {
    const body = clone(day);
    mutate(body);
    assertFormat(() => checkReceptionDay(body, TODAY), "recepção: formato torto");
  }
  const clinic = await ok("prof-a", "professional", { query: `resource=clinic_day&date=${TODAY}` });
  assertFormat(() => checkClinicDay(clinic, YESTERDAY), "clínica: dia devolvido diferente do pedido");
  for (const mutate of [
    (b: Row) => { b.providers = "todos"; },
    (b: Row) => { b.appointments[0].providerUserId = null; },
    (b: Row) => { b.providers[0].count = "2"; },
  ]) {
    const body = clone(clinic);
    mutate(body);
    assertFormat(() => checkClinicDay(body, TODAY), "clínica: formato torto");
  }
  const report = await ok("prof-a", "professional", { query: `resource=financial_report&from=${YESTERDAY}&to=${TOMORROW}` });
  for (const mutate of [
    (b: Row) => { b.rows = "nenhuma"; },
    (b: Row) => { b.summary = null; },
    (b: Row) => { b.rows[0].paymentStatus = "talvez"; },
    (b: Row) => { b.byService = [{ key: "x" }]; },
    (b: Row) => { b.period = {}; },
  ]) {
    const body = clone(report);
    mutate(body);
    assertFormat(() => checkFinancialReport(body), "relatório: formato torto");
  }
}

// ── 7. Pacientes para vínculo (forma de /api/live/patients) ─────────────────
{
  const list = {
    data: [
      { id: "pac-1", clinicId: "clinic-alfa", profile: { name: "Paciente Sintético", birthDate: "2019-01-01" }, status: "active" },
      { id: "pac-2", profile: { name: "   ", birthDate: null } },
      { id: "pac-3", profile: null },
    ],
    total: 3,
    filtered: false,
    nextCursor: null,
  };
  assert.deepEqual(checkPatientOptions(list), [
    { id: "pac-1", name: "Paciente Sintético", birthDate: "2019-01-01" },
    { id: "pac-2", name: "Paciente", birthDate: null },
    { id: "pac-3", name: "Paciente", birthDate: null },
  ]);
  assert.deepEqual(checkPatientOptions({ data: [] }), [], "lista vazia legítima continua vazia");
  for (const value of [{}, { data: "x" }, { data: [{ id: 1 }] }, null, "texto"]) {
    assert.equal(checkPatientOptions(value), null, `lista ilegível não vira "nenhum paciente": ${JSON.stringify(value)}`);
  }
}

// ── 8. Transporte: prazo, rede, JSON ilegível, 5xx, recusa, cancelamento ─────
const realFetch = globalThis.fetch;
const requests: Array<{ url: string; signal: AbortSignal | null }> = [];
function stubFetch(answer: (signal: AbortSignal | null) => Promise<Response>) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const signal = (init?.signal as AbortSignal | undefined) ?? null;
    requests.push({ url: String(input), signal });
    return answer(signal);
  }) as typeof fetch;
}
// Como o fetch real: sinal já cancelado rejeita na hora; senão, só no cancelamento.
const hang = (signal: AbortSignal | null) =>
  new Promise<Response>((_, reject) => {
    const abort = () => reject(new DOMException("This operation was aborted", "AbortError"));
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
const json = (status: number, value: unknown) =>
  new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const accept = (value: unknown) => value;

async function readFailure(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  assert.fail("a leitura deveria falhar");
}

try {
  stubFetch(async () => json(200, ownerBody));
  const okRead = await readAgendaJson("/api/operations", checkOperationsDashboard);
  assert.deepEqual(okRead.invalidSections, []);
  assert.ok(requests.at(-1)?.signal instanceof AbortSignal, "toda leitura sai com sinal de prazo");

  stubFetch(hang);
  const started = Date.now();
  const timeout = await readFailure(readAgendaJson("/api/operations", accept, undefined, 50));
  assert.ok(timeout instanceof AgendaReadError && timeout.kind === "timeout", "sem resposta → prazo esgotado");
  assert.ok(Date.now() - started < 5_000, "o prazo encerra a leitura");
  assert.equal(agendaFailureReason(timeout), "o servidor demorou demais para responder");
  assert.equal(isTransientAgendaFailure(timeout), true);

  stubFetch(async () => { throw new TypeError("Failed to fetch"); });
  const offline = await readFailure(readAgendaJson("/api/operations", accept));
  assert.ok(offline instanceof AgendaReadError && offline.kind === "offline", "rede caída");
  assert.equal(agendaFailureReason(offline), "sem conexão com o servidor");
  assert.equal(isTransientAgendaFailure(offline), true);

  stubFetch(async () => new Response("<html>proxy</html>", { status: 200, headers: { "Content-Type": "text/html" } }));
  const garbled = await readFailure(readAgendaJson("/api/operations", accept));
  assert.ok(garbled instanceof AgendaReadError && garbled.kind === "format", "HTML no lugar de JSON");
  assert.equal(agendaFailureReason(garbled), "a resposta veio em formato inesperado");

  stubFetch(async () => json(200, { profile: {} }));
  const shape = await readFailure(readAgendaJson("/api/operations", checkOperationsDashboard));
  assert.ok(shape instanceof AgendaReadError && shape.kind === "format", "JSON válido de formato inesperado");

  for (const status of [500, 502, 503]) {
    stubFetch(async () => json(status, { error: "Falha sintética", code: "OPERATIONS_LOAD_FAILED" }));
    const failure = await readFailure(readAgendaJson("/api/operations", accept)) as { status?: number };
    assert.ok(!(failure instanceof AgendaReadError), `${status} segue como erro HTTP`);
    assert.equal(failure.status, status);
    assert.equal(isTransientAgendaFailure(failure), true, `${status} é transitório`);
    assert.equal(agendaFailureReason(failure), "o servidor está temporariamente indisponível");
  }
  for (const status of [401, 403, 409]) {
    stubFetch(async () => json(status, { error: "Recusa sintética", code: "FORBIDDEN" }));
    const refusal = await readFailure(readAgendaJson("/api/operations", accept)) as { status?: number; code?: string };
    assert.equal(refusal.status, status);
    assert.equal(refusal.code, "FORBIDDEN", "código do servidor preservado para a tela pedir acesso");
    assert.equal(isTransientAgendaFailure(refusal), false, `${status} não mantém dados antigos na tela`);
    assert.equal(agendaFailureReason(refusal), "a leitura foi recusada");
  }

  stubFetch(hang);
  const caller = new AbortController();
  const pending = readFailure(readAgendaJson("/api/operations", accept, caller.signal, 60_000));
  caller.abort();
  const cancelled = await pending as Error;
  assert.ok(!(cancelled instanceof AgendaReadError), "cancelamento do react-query não vira aviso de falha");
  assert.equal(cancelled.name, "AbortError");
  const already = new AbortController();
  already.abort();
  const early = await readFailure(readAgendaJson("/api/operations", accept, already.signal, 60_000)) as Error;
  assert.equal(early.name, "AbortError", "sinal já cancelado não dispara leitura");
} finally {
  globalThis.fetch = realFetch;
}

console.log("agenda-responses-contract: OK — respostas reais aceitas, seções corrompidas isoladas, transporte classificado");
