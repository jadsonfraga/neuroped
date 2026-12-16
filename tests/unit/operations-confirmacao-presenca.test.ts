/**
 * Confirmação de presença pela família a partir do lembrete (lacuna 8).
 * Dados 100% sintéticos, banco descartável em memória, nenhum envio real.
 *
 * Contrato provado:
 * - flag DESLIGADA (padrão): o lembrete sai idêntico ao de antes, nada é
 *   gravado na tabela nova, a agenda não ganha campo e o endpoint público
 *   responde 404 — a recepção não percebe diferença;
 * - flag LIGADA: só consulta CONFIRMADA ganha o link; o token fica só como
 *   hash; a página pública só registra "confirmo que vou" (idempotente), não
 *   devolve nome de paciente/responsável e nunca muda o status da consulta;
 * - remarcar ou cancelar invalida o link; confirmação do horário antigo não
 *   aparece no novo; duplo clique no lembrete não cria segundo link;
 * - tenant: outra clínica não vê a confirmação.
 *
 * Rodar: node --import tsx tests/unit/operations-confirmacao-presenca.test.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { onRequestGet as publicGet, onRequestPost as publicPost } from "../../functions/api/public-attendance";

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

function insertUser(id: string, role: string) {
  raw.prepare(
    `INSERT INTO users (id, name, email, role, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`,
  ).run(id, id, `${id}@example.test`, role, now(), now());
}
function insertClinic(id: string, slug: string, createdBy: string) {
  raw.prepare(
    `INSERT INTO clinics (id, slug, name, status, created_by_user_id, created_at, updated_at)
     VALUES (?, ?, ?, 'active', ?, ?, ?)`,
  ).run(id, slug, `Clínica ${slug}`, createdBy, now(), now());
}
function insertMembership(clinicId: string, userId: string, role: string) {
  raw.prepare(
    `INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at)
     VALUES (?, ?, ?, 1, ?, ?)`,
  ).run(clinicId, userId, role, now(), now());
}

insertUser("prof-a", "professional");
insertUser("prof-b", "professional");
insertUser("sec-a", "operator");
insertClinic("clinic-alfa", "clinica-alfa", "prof-a");
insertClinic("clinic-beta", "clinica-beta", "prof-b");
raw.prepare(`UPDATE billing_subscriptions SET seats=2 WHERE customer_id=(SELECT id FROM billing_customers WHERE clinic_id='clinic-alfa')`).run();
insertMembership("clinic-alfa", "prof-a", "owner");
insertMembership("clinic-beta", "prof-b", "owner");
insertMembership("clinic-alfa", "sec-a", "assistant");
raw.prepare(
  `INSERT INTO booking_staff_links
     (provider_user_id, staff_user_id, active, created_by_user_id, created_at, updated_at)
   VALUES ('prof-a', 'sec-a', 1, 'prof-a', ?, ?)`,
).run(now(), now());

let flagOn = false;
async function call(userId: string, role: string, body?: Record<string, unknown>) {
  const method = body ? "POST" : "GET";
  const context = {
    request: new Request("https://neuroped.test/api/operations", {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY, ...(flagOn ? { ATTENDANCE_CONFIRMATION_ENABLED: "true" } : {}) },
    data: { authUser: { id: userId, email: `${userId}@example.test`, name: userId, role, mustChangePassword: false } },
  } as any;
  context.next = async () => (method === "GET" ? opsGet(context) : opsPost(context));
  const response = await opsMiddleware(context);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
const prof = (body?: Record<string, unknown>) => call("prof-a", "professional", body);
const sec = (body?: Record<string, unknown>) => call("sec-a", "operator", body);
const profB = (body?: Record<string, unknown>) => call("prof-b", "professional", body);

function dayOffset(days: number): string {
  return new Date(Date.now() + days * 24 * 3600 * 1000).toISOString().slice(0, 10);
}
const D1 = dayOffset(2);

type Row = Record<string, any>;
const appointmentsAt = (starts: string) =>
  raw.prepare(`SELECT * FROM appointments WHERE starts_at_local = ?`).all(starts) as Row[];
const remindersFor = (appointmentId: string) =>
  raw.prepare(
    `SELECT * FROM notification_outbox WHERE appointment_id = ? AND template = 'appointment_reminder' ORDER BY created_at, id`,
  ).all(appointmentId) as Row[];

// ── Preparação ───────────────────────────────────────────────────────────────

assert.equal((await prof({ action: "create_service", name: "Consulta", durationMinutes: 60, priceCents: 80000 })).status, 200);
assert.equal((await prof({
  action: "upsert_profile", displayName: "Dra. Alfa", specialty: "Neuropediatria",
  slug: "dra-alfa", timezone: "America/Recife", bookingEnabled: true,
})).status, 200);
const serviceId = (raw.prepare(`SELECT id FROM booking_services WHERE clinic_id = 'clinic-alfa'`).get() as Row).id as string;

async function createAppointment(startsAtLocal: string, patientName: string, confirm = true): Promise<string> {
  const res = await sec({
    action: "create_appointment", serviceId, startsAtLocal,
    guardianName: "Responsável Sintético", guardianPhone: "+5587999990000",
    guardianEmail: "familia.sintetica@example.test", patientName,
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const id = (raw.prepare(`SELECT id, status FROM appointments WHERE starts_at_local = ?`).get(startsAtLocal) as Row).id as string;
  const status = (raw.prepare(`SELECT status FROM appointments WHERE id = ?`).get(id) as Row).status;
  if (confirm && status !== "confirmed") {
    assert.equal((await sec({ action: "appointment_status", id, status: "confirmed" })).status, 200);
  }
  return id;
}
const reminderMessage = (body: Row, appointmentId: string) =>
  (body.notifications as Row[]).find((n) => n.template === "appointment_reminder" && n.appointmentId === appointmentId)?.message as string;
const confirmations = (appointmentId: string) =>
  raw.prepare(`SELECT * FROM appointment_attendance_confirmations WHERE appointment_id = ?`).all(appointmentId) as Row[];

async function publicCall(method: "GET" | "POST", token: string | null, enabled = true) {
  const context = {
    request: new Request("https://neuroped.test/api/public-attendance", {
      method,
      headers: token === null ? {} : { Authorization: `Presenca ${token}` },
    }),
    env: { DB: db, ...(enabled ? { ATTENDANCE_CONFIRMATION_ENABLED: "true" } : {}) },
  } as any;
  const response = method === "GET" ? await publicGet(context) : await publicPost(context);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, text };
}
const linkToken = (message: string) => /presenca\.html#([A-Za-z0-9_-]{43})/.exec(message)?.[1] ?? null;

// ── 1. Flag DESLIGADA: nada muda para a recepção ────────────────────────────
const offId = await createAppointment(`${D1}T08:00`, "Criança Sintética Off");
{
  const res = await sec({ action: "appointment_reminder", id: offId });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const message = reminderMessage(res.body, offId);
  assert.ok(message.startsWith("Lembrete: sua consulta"), message);
  assert.doesNotMatch(message, /presenca|Confirmo que vou/i, "sem link com a flag desligada");
  assert.match(message, /Se precisar remarcar ou cancelar, fale com a recepção\.$/);
  assert.equal(confirmations(offId).length, 0, "nada gravado na tabela nova");
  const listed = (res.body.appointments as Row[]).find((a) => a.id === offId)!;
  assert.equal("attendanceConfirmedAt" in listed, false, "agenda sem campo novo com a flag desligada");
  const day = await sec(undefined);
  assert.equal(day.status, 200);
  assert.equal((await publicCall("GET", "a".repeat(43), false)).status, 404, "endpoint público fechado sem a flag");
  assert.equal((await publicCall("POST", "a".repeat(43), false)).status, 404);
}

flagOn = true;

// ── 2. Flag LIGADA, consulta confirmada: link no lembrete, token só como hash ─
const aptId = await createAppointment(`${D1}T10:00`, "Criança Sintética Um");
let token = "";
{
  const res = await sec({ action: "appointment_reminder", id: aptId });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const message = reminderMessage(res.body, aptId);
  assert.match(message, /https:\/\/neuroped\.test\/presenca\.html#[A-Za-z0-9_-]{43}/);
  assert.match(message, /Confirmo que vou/);
  assert.match(message, /Se precisar remarcar ou cancelar, fale com a recepção\./);
  token = linkToken(message)!;
  assert.ok(token);
  const rows = confirmations(aptId);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].token_hash, createHash("sha256").update(token).digest("hex"));
  assert.equal(JSON.stringify(rows).includes(token), false, "token em claro nunca é gravado");
  assert.equal(rows[0].confirmed_at, null);
  const listed = (res.body.appointments as Row[]).find((a) => a.id === aptId)!;
  assert.equal(listed.attendanceConfirmedAt, null);
  // Duplo clique: conflita e não cria segundo link.
  assert.equal((await sec({ action: "appointment_reminder", id: aptId })).status, 409);
  assert.equal(confirmations(aptId).length, 1);
}

// ── 3. Pedido ainda não confirmado não ganha link ───────────────────────────
{
  const requestedId = await createAppointment(`${D1}T09:00`, "Criança Sintética Pedido", false);
  raw.prepare(`UPDATE appointments SET status = 'requested' WHERE id = ?`).run(requestedId);
  const res = await sec({ action: "appointment_reminder", id: requestedId });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.doesNotMatch(reminderMessage(res.body, requestedId), /presenca/);
  assert.equal(confirmations(requestedId).length, 0);
}

// ── 4. Página pública: ver, confirmar (idempotente), sem dados pessoais ─────
{
  const view = await publicCall("GET", token);
  assert.equal(view.status, 200, view.text);
  assert.equal(view.body.state, "pending");
  assert.equal(view.body.clinic, "Clínica clinica-alfa");
  assert.ok(view.body.when);
  for (const secret of ["Criança Sintética", "Responsável Sintético", "familia.sintetica", "99999", aptId]) {
    assert.equal(view.text.includes(secret), false, `resposta pública não expõe ${secret}`);
  }
  assert.deepEqual(Object.keys(view.body).sort(), ["clinic", "state", "when"]);
  const before = raw.prepare(`SELECT status, starts_at_local, updated_at FROM appointments WHERE id = ?`).get(aptId) as Row;
  const confirmed = await publicCall("POST", token);
  assert.equal(confirmed.status, 200, confirmed.text);
  assert.equal(confirmed.body.state, "confirmed");
  const again = await publicCall("POST", token);
  assert.equal(again.status, 200, "repetir é idempotente");
  assert.equal(again.body.state, "confirmed");
  const after = raw.prepare(`SELECT status, starts_at_local, updated_at FROM appointments WHERE id = ?`).get(aptId) as Row;
  assert.deepEqual(after, before, "confirmar presença nunca muda a consulta");
  const dash = await sec(undefined);
  const listed = (dash.body.appointments as Row[]).find((a) => a.id === aptId)!;
  assert.ok(listed.attendanceConfirmedAt, "recepção vê que a família confirmou");
  // Outra clínica não vê nada desta consulta.
  const other = await profB(undefined);
  assert.equal(((other.body.appointments ?? []) as Row[]).some((a) => a.id === aptId), false);
}

// ── 5. Credencial inválida ──────────────────────────────────────────────────
{
  assert.equal((await publicCall("GET", null)).status, 410);
  assert.equal((await publicCall("GET", "b".repeat(43))).status, 410);
  assert.equal((await publicCall("POST", "curto")).status, 410);
}

// ── 6. Remarcar invalida o link e a confirmação antiga ──────────────────────
{
  const id = await createAppointment(`${D1}T11:00`, "Criança Sintética Dois");
  const res = await sec({ action: "appointment_reminder", id });
  const t = linkToken(reminderMessage(res.body, id))!;
  assert.equal((await publicCall("POST", t)).status, 200);
  assert.equal((await sec({ action: "appointment_reschedule", id, startsAtLocal: `${D1}T16:00` })).status, 200);
  assert.equal((await publicCall("GET", t)).status, 410, "link do horário antigo expira");
  assert.equal((await publicCall("POST", t)).status, 410);
  const dash = await sec(undefined);
  const listed = (dash.body.appointments as Row[]).find((a) => a.id === id)!;
  assert.equal(listed.attendanceConfirmedAt ?? null, null, "confirmação antiga não vale para o novo horário");
}

// ── 7. Cancelar pela recepção invalida o link ───────────────────────────────
{
  const id = await createAppointment(`${D1}T13:00`, "Criança Sintética Três");
  const res = await sec({ action: "appointment_reminder", id });
  const t = linkToken(reminderMessage(res.body, id))!;
  assert.equal((await sec({ action: "appointment_status", id, status: "cancelled" })).status, 200);
  assert.equal((await publicCall("GET", t)).status, 410);
  assert.equal((await publicCall("POST", t)).status, 410);
  assert.equal(confirmations(id)[0].confirmed_at, null);
}

console.log("operations-confirmacao-presenca: OK");
