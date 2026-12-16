/**
 * Agenda da recepção (chave `reception_agenda`, substituição do BoaConsulta):
 * funções puras (semana, fila de confirmações 48 h/24 h, link do WhatsApp) e
 * o recurso GET /api/operations?resource=week com o handler real.
 *
 * Harness real: db/schema.d1.sql + todas as migrações, middleware e handler
 * reais. Dados 100% fictícios.
 *
 * Rodar: node --import tsx tests/unit/reception-agenda.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { nowInProviderTimezone } from "../../functions/api/operations/_core";
import { addDaysToLocalDate, type Appointment, type NotificationOutboxItem } from "../../shared/operations";
import {
  buildWeek,
  checkReceptionWeek,
  confirmationQueue,
  latestReminder,
  nowLocalMinute,
  receptionWeekUrl,
  weekStartOf,
  weekdayOf,
  whatsappLink,
  whatsappNumber,
} from "../../shared/receptionAgenda";

const OPERATIONAL_KEY = "chave-operacional-de-teste-com-32-caracteres!!";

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
  // O trial automático traz poucos assentos; este teste usa vários membros.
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

insertUser("prof-a", "Profissional Alfa", "professional");
insertUser("prof-c", "Profissional Gama", "professional");
insertUser("prof-b", "Profissional Beta", "professional");
insertUser("sec-a", "Secretária Alfa", "operator");
insertClinic("clinic-alfa", "clinica-alfa", "prof-a");
insertClinic("clinic-beta", "clinica-beta", "prof-b");
insertMembership("clinic-alfa", "prof-a", "owner");
insertMembership("clinic-alfa", "prof-c", "professional");
insertMembership("clinic-beta", "prof-b", "owner");
insertMembership("clinic-alfa", "sec-a", "assistant");
link("prof-a", "sec-a");
link("prof-c", "sec-a");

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
const prof = (body: Record<string, unknown>) => call("prof-a", "professional", { body });

type Row = Record<string, any>;

// ── 1. Funções puras ────────────────────────────────────────────────────────
assert.equal(weekdayOf("2026-12-16"), 3, "16/12/2026 é quarta");
assert.equal(weekStartOf("2026-12-16"), "2026-12-14");
assert.equal(weekStartOf("2026-12-14"), "2026-12-14", "segunda é o próprio início");
assert.equal(weekStartOf("2026-12-20"), "2026-12-14", "domingo fecha a semana iniciada na segunda");
assert.equal(weekStartOf("2027-01-01"), "2026-12-28", "virada de ano");
assert.equal(nowLocalMinute("America/Recife", new Date("2026-12-16T12:00:00Z")), "2026-12-16T09:00");
assert.equal(nowLocalMinute("Fuso/Inexistente", new Date("2026-12-16T12:00:00Z")), "2026-12-16T12:00", "fuso inválido cai em UTC");

function apt(id: string, startsAtLocal: string, status: Appointment["status"] = "confirmed"): Appointment {
  return {
    id, providerUserId: "p", serviceId: "s", patientId: null, startsAtLocal,
    endsAtLocal: startsAtLocal, timezone: "America/Recife", status, source: "professional",
    guardianName: "Resp. Fictício", guardianEmail: null, guardianPhone: "(87) 90000-0000",
    patientName: `Criança ${id}`, amountCents: null, paymentStatus: "pending", paymentMethod: null,
    checkedInAt: null, completedAt: null, cancelledAt: null, cancelReason: null,
    createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
  };
}
function note(id: string, appointmentId: string, status: NotificationOutboxItem["status"], createdAt: string): NotificationOutboxItem {
  return {
    id, appointmentId, providerUserId: "p", channel: "manual", template: "appointment_reminder",
    recipient: "(87) 90000-0000", message: "Lembrete: sua consulta é em 17/12.", status, createdAt, updatedAt: createdAt,
  };
}
{
  const week = buildWeek(
    "2026-12-14",
    [apt("a", "2026-12-15T10:00"), apt("b", "2026-12-15T08:00"), apt("c", "2026-12-16T09:00", "cancelled"), apt("d", "2026-12-21T08:00")],
    [{ id: "blk", providerUserId: "p", startsAtLocal: "2026-12-18T00:00", endsAtLocal: "2026-12-19T00:00", reason: "Feriado", createdAt: "x" }],
  );
  assert.deepEqual(week.map((day) => day.date), ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  assert.deepEqual(week[1].appointments.map((a) => a.id), ["b", "a"], "ordem por horário");
  assert.equal(week[2].appointments.length, 0, "cancelada fica fora por padrão");
  assert.equal(week.some((day) => day.appointments.some((a) => a.id === "d")), false, "consulta da semana seguinte fica fora");
  assert.deepEqual(week.map((day) => day.blocks.length), [0, 0, 0, 0, 1, 0, 0], "bloqueio do dia inteiro só no próprio dia");
  const withClosed = buildWeek("2026-12-14", [apt("c", "2026-12-16T09:00", "cancelled")], [], true);
  assert.equal(withClosed[2].appointments.length, 1, "canceladas aparecem quando pedidas");
}
{
  const nowLocal = "2026-12-16T09:00";
  const queue = confirmationQueue(
    nowLocal,
    [
      apt("passada", "2026-12-16T08:59"),
      apt("agora", "2026-12-16T09:00"),
      apt("em24", "2026-12-17T09:00", "requested"),
      apt("em48", "2026-12-18T09:00"),
      apt("depois", "2026-12-18T09:01"),
      apt("chegou", "2026-12-16T10:00", "checked_in"),
      apt("cancelada", "2026-12-16T11:00", "cancelled"),
      apt("em30h", "2026-12-17T15:00"),
    ],
    [note("n1", "em30h", "failed", "2026-12-16T08:00:00Z"), note("n2", "em30h", "pending_provider", "2026-12-16T08:30:00Z")],
  );
  assert.deepEqual(queue.map((item) => [item.appointment.id, item.window]), [
    ["em24", "next24h"],
    ["em30h", "next48h"],
    ["em48", "next48h"],
  ]);
  assert.equal(queue[1].reminder?.id, "n2", "lembrete que falhou não conta");
  assert.equal(queue[0].reminder, null);
  assert.equal(latestReminder("em30h", [note("n3", "em30h", "manual_sent", "2026-12-16T07:00:00Z"), note("n4", "em30h", "pending_provider", "2026-12-16T08:00:00Z")])?.id, "n4", "o mais recente vale");
}
assert.equal(whatsappNumber("(87) 90000-0000"), "5587900000000");
assert.equal(whatsappNumber("8790000000"), "558790000000");
assert.equal(whatsappNumber("+55 87 90000-0000"), "5587900000000");
assert.equal(whatsappNumber("90000-0000"), "", "sem DDD não é discável");
assert.equal(whatsappNumber(null), "");
assert.equal(whatsappLink("(87) 90000-0000", "Lembrete: consulta às 9h & retorno?"), "https://wa.me/5587900000000?text=Lembrete%3A%20consulta%20%C3%A0s%209h%20%26%20retorno%3F");
assert.equal(whatsappLink("", "texto"), null, "sem telefone, sem link");
assert.equal(whatsappLink("(87) 90000-0000", "   "), null, "sem texto, sem link");
assert.equal(whatsappLink("(87) 90000-0000", "x".repeat(1801)), null, "texto longo demais não vai para a URL");
assert.equal(receptionWeekUrl("2026-12-14", null), "/api/operations?resource=week&start=2026-12-14");
assert.equal(receptionWeekUrl("2026-12-14", "prof-a"), "/api/operations?resource=week&start=2026-12-14&provider=prof-a");
assert.equal(receptionWeekUrl("2026-12-14", "x y"), "/api/operations?resource=week&start=2026-12-14", "id inseguro não vai à URL");
assert.throws(() => checkReceptionWeek({ start: "2026-12-07", appointments: [], blocks: [], nowLocal: "x", truncated: false }, "2026-12-14"), /inesperado/);
assert.throws(() => checkReceptionWeek(null, "2026-12-14"), /inesperado/);

// ── 2. Handler real ─────────────────────────────────────────────────────────
const TODAY = nowInProviderTimezone("America/Recife").slice(0, 10);
const svcResult = await prof({ action: "create_service", name: "Retorno", durationMinutes: 30, priceCents: 40000 });
assert.equal(svcResult.status, 200, JSON.stringify(svcResult.body));
assert.equal((await call("prof-b", "professional", { body: { action: "create_service", name: "Consulta", durationMinutes: 30 } })).status, 200);
const svcOf = (provider: string) =>
  (raw.prepare(`SELECT id FROM booking_services WHERE provider_user_id = ?`).get(provider) as Row).id as string;

const weekStart = weekStartOf(addDaysToLocalDate(TODAY, 14));
async function book(userId: string, startsAtLocal: string, patientName: string) {
  const created = await call(userId, "professional", {
    body: { action: "create_appointment", serviceId: svcOf(userId), startsAtLocal, patientName, guardianName: `Resp. ${patientName}`, guardianPhone: "(87) 90000-0001" },
  });
  assert.equal(created.status, 200, `${startsAtLocal}: ${JSON.stringify(created.body)}`);
  return (raw.prepare(`SELECT id FROM appointments WHERE provider_user_id = ? AND starts_at_local = ?`).get(userId, startsAtLocal) as Row).id as string;
}
await book("prof-a", `${weekStart}T08:00`, "Criança Segunda");
await book("prof-a", `${addDaysToLocalDate(weekStart, 6)}T23:30`, "Criança Domingo");
await book("prof-a", `${addDaysToLocalDate(weekStart, 7)}T08:00`, "Criança Semana Seguinte");
await book("prof-a", `${addDaysToLocalDate(weekStart, -1)}T23:30`, "Criança Semana Anterior");
await book("prof-b", `${weekStart}T08:00`, "Criança Outra Clínica");
assert.equal((await prof({ action: "create_day_block", date: addDaysToLocalDate(weekStart, 3), reason: "Feriado" })).status, 200);

// Chave desligada por padrão: painel diz desligada e a semana é recusada.
{
  const dashboard = await call("prof-a", "professional");
  assert.equal(dashboard.status, 200, JSON.stringify(dashboard.body));
  assert.deepEqual(dashboard.body.features, { receptionAgenda: false });
  const week = await call("prof-a", "professional", { query: `resource=week&start=${weekStart}` });
  assert.equal(week.status, 403);
  assert.equal(week.body.code, "RECEPTION_AGENDA_DISABLED");
  const asSec = await call("sec-a", "operator", { query: `resource=week&start=${weekStart}&provider=prof-a` });
  assert.equal(asSec.status, 403, "recepção também não lê com a chave desligada");
}

// A clínica liga a chave (decisão gravada); a outra clínica continua desligada.
raw.prepare(`INSERT INTO clinic_feature_flags (clinic_id, flag_key, enabled, updated_at) VALUES ('clinic-alfa', 'reception_agenda', 1, ?)`).run(new Date().toISOString());
{
  const dashboard = await call("prof-a", "professional");
  assert.deepEqual(dashboard.body.features, { receptionAgenda: true });
  const other = await call("prof-b", "professional");
  assert.deepEqual(other.body.features, { receptionAgenda: false }, "chave é por clínica");
  assert.equal((await call("prof-b", "professional", { query: `resource=week&start=${weekStart}` })).status, 403);

  const week = await call("prof-a", "professional", { query: `resource=week&start=${weekStart}` });
  assert.equal(week.status, 200, JSON.stringify(week.body));
  assert.equal(week.body.start, weekStart);
  assert.equal(week.body.truncated, false);
  assert.deepEqual(week.body.appointments.map((a: Row) => a.patientName), ["Criança Segunda", "Criança Domingo"], "só os 7 dias pedidos, só desta clínica");
  assert.equal(week.body.appointments[0].amountCents, 40000, "profissional vê o valor");
  assert.equal(week.body.blocks.length, 1);
  assert.equal(week.body.blocks[0].reason, "Feriado");
  assert.doesNotThrow(() => checkReceptionWeek(week.body, weekStart));

  const asSec = await call("sec-a", "operator", { query: `resource=week&start=${weekStart}&provider=prof-a` });
  assert.equal(asSec.status, 200, JSON.stringify(asSec.body));
  assert.equal(asSec.body.appointments.length, 2);
  assert.equal(asSec.body.appointments[0].amountCents, null, "recepção recebe o financeiro redigido");

  assert.equal((await call("prof-a", "professional", { query: "resource=week&start=2026-13-40" })).status, 400);
  assert.equal((await call("prof-a", "professional", { query: "resource=week" })).status, 400);
}

// Fila de confirmação com o lembrete real do servidor e o link do WhatsApp.
{
  const soon = nowInProviderTimezone("America/Recife");
  const tomorrow = `${addDaysToLocalDate(soon.slice(0, 10), 1)}${soon.slice(10)}`;
  const id = await book("prof-a", tomorrow, "Criança Amanhã");
  const reminder = await call("sec-a", "operator", { body: { action: "appointment_reminder", id }, query: "provider=prof-a" });
  assert.equal(reminder.status, 200, JSON.stringify(reminder.body));
  const queue = confirmationQueue(soon, reminder.body.appointments, reminder.body.notifications);
  const item = queue.find((entry) => entry.appointment.id === id);
  assert.ok(item, "consulta de amanhã entra na fila");
  assert.equal(item.window, "next24h");
  assert.equal(item.reminder?.status, "pending_provider", "o sistema não envia: fica pendente para a recepção");
  const link = whatsappLink(item.reminder?.recipient ?? null, item.reminder?.message ?? "");
  assert.ok(link?.startsWith("https://wa.me/5587900000001?text=Lembrete"), String(link));
}

console.log("reception-agenda: semana, confirmações 48 h/24 h, WhatsApp com um clique e chave por clínica OK");
