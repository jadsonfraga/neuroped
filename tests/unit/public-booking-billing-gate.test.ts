/**
 * Autoagendamento público fechado (2026-12-11/12) em qualquer estado de
 * cobrança e mesmo com PUBLIC_SELF_BOOKING="on": book/reschedule
 * respondem 403 PUBLIC_SELF_BOOKING_DISABLED sem criar consulta. A lista
 * de espera/pedido de contato (aberta) respeita o status de cobrança da
 * clínica, com a mesma decisão da agenda interna
 * (billing/_guard.requireBillingEntitlement): avaliação e assinatura
 * ativa entram; vencida/suspensa recebem mensagem amigável e nenhum
 * pedido é criado. Consultar e cancelar reserva já existente seguem
 * liberados mesmo com a clínica bloqueada.
 *
 * Rodar: node --import tsx tests/unit/public-booking-billing-gate.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { onRequestPost as publicPost } from "../../functions/api/public-booking";
import { encryptText, sha256 } from "../../functions/api/operations/_core";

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
const db = {
  prepare(sql: string) {
    const make = (args: unknown[]) => ({
      async first<T>() { return (raw.prepare(sql).get(...(args as never[])) as T | undefined) ?? null; },
      async run() { const info = raw.prepare(sql).run(...(args as never[])); return { meta: { changes: Number(info.changes) } }; },
      async all<T>() { return { results: raw.prepare(sql).all(...(args as never[])) as T[] }; },
    });
    return { bind: (...args: unknown[]) => make(args), ...make([]) };
  },
  async batch(statements: Array<{ run(): Promise<unknown> }>) {
    raw.exec("SAVEPOINT b");
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      raw.exec("RELEASE b");
      return results;
    } catch (error) {
      raw.exec("ROLLBACK TO b; RELEASE b");
      throw error;
    }
  },
} as unknown as D1Database;

// Ambiente hostil: PUBLIC_SELF_BOOKING="on" não reabre autoagendamento.
const env = () => ({ DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY, PUBLIC_SELF_BOOKING: "on" });

const now = () => new Date().toISOString();
raw.prepare(`INSERT INTO users (id,name,email,role,is_active,created_at,updated_at) VALUES ('prof-a','Profissional Alfa','prof-a@example.test','professional',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO users (id,name,email,role,is_active,created_at,updated_at) VALUES ('sec-a','Secretária Alfa','sec-a@example.test','operator',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO clinics (id,slug,name,status,created_by_user_id,created_at,updated_at) VALUES ('clinic-alfa','clinica-alfa','Clínica Alfa','active','prof-a',?,?)`).run(now(), now());
raw.prepare(`UPDATE billing_subscriptions SET seats=2 WHERE customer_id=(SELECT id FROM billing_customers WHERE clinic_id='clinic-alfa')`).run();
raw.prepare(`INSERT INTO clinic_memberships (clinic_id,user_id,role,active,created_at,updated_at) VALUES ('clinic-alfa','prof-a','owner',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO clinic_memberships (clinic_id,user_id,role,active,created_at,updated_at) VALUES ('clinic-alfa','sec-a','assistant',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO booking_staff_links (provider_user_id,staff_user_id,active,created_by_user_id,created_at,updated_at) VALUES ('prof-a','sec-a',1,'prof-a',?,?)`).run(now(), now());

async function call(userId: string, role: string, body?: Record<string, unknown>) {
  const method = body ? "POST" : "GET";
  const context = {
    request: new Request("https://neuroped.test/api/operations", {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env: env(),
    data: { authUser: { id: userId, email: `${userId}@example.test`, name: userId, role, mustChangePassword: false } },
  } as any;
  context.next = async () => (method === "GET" ? opsGet(context) : opsPost(context));
  const response = await opsMiddleware(context);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
const prof = (body?: Record<string, unknown>) => call("prof-a", "professional", body);
async function pub(body: Record<string, unknown>) {
  const response = await publicPost({
    request: new Request("https://neuroped.test/api/public-booking", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }),
    env: env(),
  } as never);
  return { status: response.status, body: await response.json() as any };
}

type Row = Record<string, any>;
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

// Preparação: perfil público, serviço e regras (8h–18h todos os dias).
{
  assert.equal((await prof({ action: "upsert_profile", displayName: "Dra. Alfa", specialty: "Neuropediatria", slug: "dra-alfa", timezone: "America/Sao_Paulo", bookingEnabled: true })).status, 200);
  assert.equal((await prof({ action: "create_service", name: "Consulta", durationMinutes: 60, priceCents: 0 })).status, 200);
  for (let weekday = 0; weekday <= 6; weekday += 1) {
    assert.equal((await prof({ action: "create_rule", weekday, startMinute: 480, endMinute: 1080, slotMinutes: 60 })).status, 200);
  }
}
const serviceId = (raw.prepare(`SELECT id FROM booking_services`).get() as Row).id as string;
const D = day(15);


const count = (table: string) => (raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as Row).n as number;
const book = (hour: string) => pub({
  action: "book", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, startsAtLocal: `${D}T${hour}`,
  guardianName: "Resp Sintético", guardianEmail: "resp@example.test", guardianPhone: "11999998888",
  patientName: "Criança Sintética", privacyAccepted: true,
});
const waitlist = (patientName = "Criança Sintética") => pub({
  action: "waitlist", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, preferredDate: D,
  guardianName: "Resp Sintético", guardianEmail: "resp@example.test", guardianPhone: "11999998888",
  patientName, privacyAccepted: true,
});
let bookingToken = "";
const reschedule = (hour: string) => pub({ action: "reschedule", token: bookingToken, startsAtLocal: `${D}T${hour}` });
const appointmentState = () => ({ ...(raw.prepare(`SELECT starts_at_local, ends_at_local, status FROM appointments WHERE booking_token_hash IS NOT NULL ORDER BY created_at, id LIMIT 1`).get() as Row) });
// book/reschedule: fechados sempre (403), sem gravar consulta nem mover a histórica.
async function assertSelfBookingClosed(label: string) {
  const before = { appointments: count("appointments"), outbox: count("notification_outbox") };
  const appointmentBefore = appointmentState();
  for (const [name, attempt] of [
    ["book", await book("15:00")],
    ["reschedule", await reschedule("12:00")],
  ] as const) {
    assert.equal(attempt.status, 403, `${label}/${name}: ${JSON.stringify(attempt.body)}`);
    assert.equal(attempt.body.code, "PUBLIC_SELF_BOOKING_DISABLED");
    assert.match(attempt.body.error, /exclusivamente pela recepção/);
  }
  assert.deepEqual(appointmentState(), appointmentBefore, `${label}: a reserva histórica não foi remarcada`);
  assert.deepEqual(
    { appointments: count("appointments"), outbox: count("notification_outbox") },
    before,
    `${label}: nenhuma consulta criada`,
  );
}

// waitlist: aberta, mas clínica sem entitlement não recebe pedido.
async function assertWaitlistBlockedByBilling(label: string) {
  const before = { waitlist: count("waitlist_entries"), appointments: count("appointments") };
  const queued = await waitlist();
  assert.equal(queued.status, 409, `${label} (espera): ${JSON.stringify(queued.body)}`);
  assert.equal(queued.body.code, "CLINIC_BOOKING_UNAVAILABLE");
  assert.match(queued.body.error, /temporariamente indisponível.*contato diretamente com a clínica/);
  assert.deepEqual(
    { waitlist: count("waitlist_entries"), appointments: count("appointments") },
    before,
    `${label}: nenhum pedido criado`,
  );
}

async function assertWaitlistOpen(label: string) {
  const before = { waitlist: count("waitlist_entries"), appointments: count("appointments") };
  // Cada estado de cobrança usa um pedido novo. O contrato de reenvio da
  // lista de espera responde igual a um pedido novo (sem revelar que o
  // pedido já existia) e não grava segunda linha.
  const patientName = `Criança Sintética ${label}`;
  const queued = await waitlist(patientName);
  assert.equal(queued.status, 201, `${label} (espera): ${JSON.stringify(queued.body)}`);
  assert.equal(queued.body.status, "waiting");
  assert.equal(count("waitlist_entries"), before.waitlist + 1, `${label}: pedido registrado`);
  assert.equal(count("appointments"), before.appointments, `${label}: lista de espera não cria consulta`);
  const repeated = await waitlist(patientName);
  assert.equal(repeated.status, 201, `${label}: reenvio idempotente`);
  assert.deepEqual(repeated.body, queued.body, `${label}: reenvio responde igual ao pedido novo`);
  assert.equal(count("waitlist_entries"), before.waitlist + 1, `${label}: reenvio sem segunda linha`);
}

// Reserva histórica (já existia antes do fechamento), com código da família.
bookingToken = "codigo-sintetico-reserva-historica-billing-123";
raw.prepare(
  `INSERT INTO appointments
    (id, provider_user_id, clinic_id, service_id, starts_at_local, ends_at_local, timezone,
     status, source, booking_token_hash, guardian_name_encrypted, guardian_email_encrypted,
     guardian_phone_encrypted, patient_name_encrypted, amount_cents, payment_status, created_at, updated_at)
   VALUES ('apt-historica', 'prof-a', 'clinic-alfa', ?, ?, ?, 'America/Sao_Paulo',
     'confirmed', 'public', ?, ?, ?, ?, ?, 0, 'pending', ?, ?)`,
).run(
  serviceId, `${D}T09:00`, `${D}T10:00`, await sha256(bookingToken),
  await encryptText(env() as never, "Resp Sintético", "guardian_name"),
  await encryptText(env() as never, "resp@example.test", "guardian_email"),
  await encryptText(env() as never, "11999998888", "guardian_phone"),
  await encryptText(env() as never, "Criança Sintética", "patient_name"),
  now(), now(),
);

// 1. Avaliação: espera aberta; autoagendamento fechado do mesmo jeito.
const customer = raw.prepare(`SELECT id, status FROM billing_customers WHERE clinic_id = 'clinic-alfa'`).get() as Row;
assert.equal(customer?.status, "trial", "clínica nasce em avaliação");
await assertWaitlistOpen("avaliação");
await assertSelfBookingClosed("avaliação");

// 2. Avaliação vencida sem assinatura: espera bloqueada pela cobrança.
raw.prepare(`UPDATE billing_customers SET trial_ends_at = ? WHERE id = ?`).run(new Date(Date.now() - 864e5).toISOString(), customer.id);
raw.prepare(`UPDATE billing_subscriptions SET status = 'expired' WHERE customer_id = ?`).run(customer.id);
await assertWaitlistBlockedByBilling("avaliação vencida");
await assertSelfBookingClosed("avaliação vencida");

// 3. Assinatura ativa: espera aberta; autoagendamento continua fechado.
raw.prepare(`UPDATE billing_customers SET status = 'active' WHERE id = ?`).run(customer.id);
raw.prepare(`UPDATE billing_subscriptions SET status = 'active' WHERE customer_id = ?`).run(customer.id);
await assertWaitlistOpen("assinatura ativa");
await assertSelfBookingClosed("assinatura ativa");

// 4. Cobrança suspensa: espera bloqueada; consultar/cancelar segue liberado.
raw.prepare(`UPDATE billing_customers SET status = 'suspended' WHERE id = ?`).run(customer.id);
raw.prepare(`UPDATE billing_subscriptions SET status = 'past_due' WHERE customer_id = ?`).run(customer.id);
await assertWaitlistBlockedByBilling("cobrança suspensa");
await assertSelfBookingClosed("cobrança suspensa");
{
  const managed = await pub({ action: "manage", token: bookingToken });
  assert.equal(managed.status, 200, "consultar a reserva segue liberado");
  assert.equal(managed.body.appointment.startsAtLocal, `${D}T09:00`);
  const cancelled = await pub({ action: "cancel", token: bookingToken });
  assert.equal(cancelled.status, 200, `cancelar segue liberado: ${JSON.stringify(cancelled.body)}`);
  assert.equal(appointmentState().status, "cancelled");
}

// 5. Clínica encerrada: book segue 403 e a espera é recusada na resolução
//    da clínica pública (409), sem pedido criado.
raw.prepare(`UPDATE billing_customers SET status = 'active' WHERE id = ?`).run(customer.id);
raw.prepare(`UPDATE billing_subscriptions SET status = 'active' WHERE customer_id = ?`).run(customer.id);
raw.prepare(`UPDATE clinics SET status = 'closed' WHERE id = 'clinic-alfa'`).run();
{
  const before = { appointments: count("appointments"), waitlist: count("waitlist_entries") };
  const attempt = await book("16:00");
  assert.equal(attempt.status, 403, "clínica encerrada não recebe autoagendamento");
  const queued = await waitlist();
  assert.equal(queued.status, 409, `clínica encerrada não recebe pedido de contato: ${JSON.stringify(queued.body)}`);
  assert.deepEqual(
    { appointments: count("appointments"), waitlist: count("waitlist_entries") },
    before,
    "clínica encerrada: nada criado",
  );
}

console.log("public-booking-billing-gate: autoagendamento fechado (403) mesmo com flag; espera aberta em avaliação/ativa e bloqueada em vencida/suspensa/encerrada sem criar pedido; consultar/cancelar seguem liberados OK");
