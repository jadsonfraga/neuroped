/**
 * Regra inegociável: o paciente não se autoagenda; só a recepção marca.
 *
 * Por padrão (sem PUBLIC_SELF_BOOKING="on") o servidor fecha marcar e remarcar
 * pelo link público, mesmo com o perfil `booking_enabled`: sem horários
 * oferecidos, `book`/`prepare_booking`/`reschedule` recusados com
 * RECEPTION_ONLY e nenhuma consulta criada. Continuam: ver o perfil, pedir
 * contato da recepção (lista de espera, que não reserva horário), consultar e
 * cancelar a própria reserva. Com a flag ligada, o caminho online antigo segue
 * igual (caracterização).
 *
 * Rodar: node --import tsx tests/unit/public-booking-reception-only.test.ts
 * Só dados fictícios.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { onRequestGet as publicGet, onRequestPost as publicPost } from "../../functions/api/public-booking";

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

const receptionEnv = () => ({ DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY });
const onlineEnv = () => ({ ...receptionEnv(), PUBLIC_SELF_BOOKING: "on" });

const now = () => new Date().toISOString();
raw.prepare(`INSERT INTO users (id,name,email,role,is_active,created_at,updated_at) VALUES ('prof-a','Profissional Alfa','prof-a@example.test','professional',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO clinics (id,slug,name,status,created_by_user_id,created_at,updated_at) VALUES ('clinic-alfa','clinica-alfa','Clínica Alfa','active','prof-a',?,?)`).run(now(), now());
raw.prepare(`INSERT INTO clinic_memberships (clinic_id,user_id,role,active,created_at,updated_at) VALUES ('clinic-alfa','prof-a','owner',1,?,?)`).run(now(), now());

async function prof(body: Record<string, unknown>) {
  const context = {
    request: new Request("https://neuroped.test/api/operations", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }),
    env: receptionEnv(),
    data: { authUser: { id: "prof-a", email: "prof-a@example.test", name: "prof-a", role: "professional", mustChangePassword: false } },
  } as any;
  context.next = async () => opsPost(context);
  const response = await opsMiddleware(context);
  return { status: response.status, body: await response.json() as any };
}
void opsGet;
async function pub(env: Record<string, unknown>, body: Record<string, unknown>) {
  const response = await publicPost({
    request: new Request("https://neuroped.test/api/public-booking", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }),
    env,
  } as never);
  return { status: response.status, body: await response.json() as any };
}
async function pubGet(env: Record<string, unknown>, query: string) {
  const response = await publicGet({ request: new Request(`https://neuroped.test/api/public-booking?${query}`), env } as never);
  return { status: response.status, body: await response.json() as any };
}

// Perfil público ATIVO (booking_enabled), serviço e regras 8h–18h.
assert.equal((await prof({ action: "upsert_profile", displayName: "Dra. Alfa", specialty: "Neuropediatria", slug: "dra-alfa", timezone: "America/Recife", bookingEnabled: true })).status, 200);
assert.equal((await prof({ action: "create_service", name: "Consulta", durationMinutes: 60, priceCents: 0 })).status, 200);
for (let weekday = 0; weekday <= 6; weekday += 1) {
  assert.equal((await prof({ action: "create_rule", weekday, startMinute: 480, endMinute: 1080, slotMinutes: 60 })).status, 200);
}
const serviceId = (raw.prepare(`SELECT id FROM booking_services`).get() as { id: string }).id;
const D = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
const count = (table: string) => (raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const contact = { guardianName: "Resp Sintético", guardianEmail: "resp@example.test", guardianPhone: "11999998888", patientName: "Criança Sintética", privacyAccepted: true };
const bookAt = (env: Record<string, unknown>, hour: string) => pub(env, { action: "book", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, startsAtLocal: `${D}T${hour}`, ...contact });

// Padrão: só a recepção marca.
{
  const profile = await pubGet(receptionEnv(), "action=profile&provider=dra-alfa&clinic=clinica-alfa");
  assert.equal(profile.status, 200);
  assert.equal(profile.body.bookingEnabled, true, "o perfil continua público");
  assert.equal(profile.body.receptionOnly, true, "o cliente sabe que a marcação é pela recepção");

  const slots = await pubGet(receptionEnv(), `action=slots&provider=dra-alfa&clinic=clinica-alfa&service=${serviceId}&date=${D}`);
  assert.equal(slots.status, 200);
  assert.deepEqual(slots.body.slots, [], "nenhum horário oferecido ao público");
  assert.equal(slots.body.receptionOnly, true);

  const before = count("appointments");
  const booked = await bookAt(receptionEnv(), "09:00");
  assert.equal(booked.status, 409);
  assert.equal(booked.body.code, "RECEPTION_ONLY");
  assert.match(booked.body.error, /somente pela recepção/);
  const prepared = await pub(receptionEnv(), { action: "prepare_booking", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, startsAtLocal: `${D}T09:00` });
  assert.equal(prepared.status, 409);
  assert.equal(prepared.body.code, "RECEPTION_ONLY");
  assert.equal(count("appointments"), before, "nenhuma consulta criada pelo público");

  // Pedir contato da recepção continua (não reserva horário).
  const waitBefore = count("waitlist_entries");
  const waited = await pub(receptionEnv(), { action: "waitlist", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, preferredDate: D, ...contact });
  assert.equal(waited.status, 201, JSON.stringify(waited.body));
  assert.equal(count("waitlist_entries"), waitBefore + 1);
  assert.equal(count("appointments"), before, "pedido de contato não ocupa horário");
}

// Caracterização: com a flag ligada, o caminho online antigo segue igual.
let token: string;
{
  const profile = await pubGet(onlineEnv(), "action=profile&provider=dra-alfa&clinic=clinica-alfa");
  assert.equal(profile.body.receptionOnly, false);
  const slots = await pubGet(onlineEnv(), `action=slots&provider=dra-alfa&clinic=clinica-alfa&service=${serviceId}&date=${D}`);
  assert.ok(slots.body.slots.length > 0, "horários oferecidos com a flag ligada");
  const booked = await bookAt(onlineEnv(), "10:00");
  assert.equal(booked.status, 201, JSON.stringify(booked.body));
  token = booked.body.bookingToken ?? "";
  assert.ok(token, "reserva online devolve o código");
}

// Reserva já existente: remarcar pelo público fecha; consultar e cancelar seguem.
{
  const rescheduled = await pub(receptionEnv(), { action: "reschedule", token, startsAtLocal: `${D}T11:00` });
  assert.equal(rescheduled.status, 409);
  assert.equal(rescheduled.body.code, "RECEPTION_ONLY");
  const managed = await pub(receptionEnv(), { action: "manage", token });
  assert.equal(managed.status, 200);
  assert.equal(managed.body.appointment.startsAtLocal, `${D}T10:00`, "remarcação recusada não mexe na reserva");
  const cancelled = await pub(receptionEnv(), { action: "cancel", token });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
}

console.log("public-booking-reception-only: só a recepção marca por padrão; contato, consulta e cancelamento seguem; flag liga o caminho online antigo OK");
