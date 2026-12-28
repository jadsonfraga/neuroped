/**
 * Regra inegociável (2026-12-11/12): o paciente não se autoagenda; só a
 * recepção autenticada converte pedido em consulta.
 *
 * NENHUMA flag reabre: mesmo com PUBLIC_SELF_BOOKING="on" no ambiente e
 * perfil `booking_enabled`, `slots`/`book`/`prepare_booking`/
 * `recover_booking`/`reschedule`/`review` respondem 403
 * PUBLIC_SELF_BOOKING_DISABLED e nenhuma consulta é criada. Continuam
 * abertos: ver profissionais/perfil, pedir contato da recepção (lista de
 * espera com consentimento, que não reserva horário), consultar e
 * cancelar a própria reserva.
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

const receptionEnv = () => ({ DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY });
// Ambiente hostil: a flag antiga ligada não pode reabrir nada.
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

// Só a recepção marca — sem flag e com a flag antiga ligada, igual.
for (const [label, env] of [["sem flag", receptionEnv()], ["flag=on", onlineEnv()]] as const) {
  const profile = await pubGet(env, "action=profile&provider=dra-alfa&clinic=clinica-alfa");
  assert.equal(profile.status, 200, label);
  assert.equal(profile.body.bookingEnabled, true, `${label}: o perfil continua público`);
  assert.equal(profile.body.receptionOnly, true, `${label}: marcação é pela recepção`);
  assert.equal(profile.body.userId, undefined, `${label}: perfil público sem id interno`);
  assert.ok(profile.body.services.length > 0, `${label}: serviços para o pedido de contato`);
  for (const service of profile.body.services) {
    assert.equal(service.priceCents, undefined, `${label}: vitrine pública sem preço`);
    assert.equal(service.providerUserId, undefined, `${label}: vitrine pública sem id interno`);
  }

  const providers = await pubGet(env, "action=providers&clinic=clinica-alfa");
  assert.equal(providers.status, 200, label);
  assert.deepEqual(providers.body.providers.map((item: any) => item.slug), ["dra-alfa"], `${label}: diretório para pedir contato`);

  const slots = await pubGet(env, `action=slots&provider=dra-alfa&clinic=clinica-alfa&service=${serviceId}&date=${D}`);
  assert.equal(slots.status, 403, `${label}: nenhum horário oferecido ao público`);
  assert.equal(slots.body.code, "PUBLIC_SELF_BOOKING_DISABLED");
  assert.equal(slots.body.slots, undefined);

  const before = count("appointments");
  for (const [action, body] of [
    ["book", { action: "book", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, startsAtLocal: `${D}T09:00`, ...contact }],
    ["prepare_booking", { action: "prepare_booking", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, startsAtLocal: `${D}T09:00` }],
    ["recover_booking", { action: "recover_booking", provider: "dra-alfa", clinic: "clinica-alfa", attemptProof: "sintetico" }],
    ["reschedule", { action: "reschedule", token: "sintetico", startsAtLocal: `${D}T11:00` }],
    ["review", { action: "review", token: "sintetico", rating: 5, comment: "sintetico" }],
  ] as const) {
    const attempt = await pub(env, body);
    assert.equal(attempt.status, 403, `${label}/${action}: ${JSON.stringify(attempt.body)}`);
    assert.equal(attempt.body.code, "PUBLIC_SELF_BOOKING_DISABLED", `${label}/${action}`);
    assert.match(attempt.body.error, /exclusivamente pela recepção/, `${label}/${action}`);
  }
  assert.equal(count("appointments"), before, `${label}: nenhuma consulta criada pelo público`);

  // Pedir contato da recepção continua (não reserva horário), com consentimento.
  // A flag antiga deve ser observada com outro pedido sintético: reenviar o
  // mesmo pedido aberto agora é idempotente e não cria uma segunda linha.
  const scenarioContact = { ...contact, patientName: `${contact.patientName} ${label}` };
  const waitBefore = count("waitlist_entries");
  const noConsent = await pub(env, { action: "waitlist", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, preferredDate: D, ...scenarioContact, privacyAccepted: false });
  assert.equal(noConsent.status, 400, `${label}: sem consentimento não entra`);
  assert.equal(noConsent.body.code, "CONSENT_REQUIRED");
  assert.equal(count("waitlist_entries"), waitBefore, `${label}: sem consentimento nada grava`);
  const waited = await pub(env, { action: "waitlist", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, preferredDate: D, ...scenarioContact });
  assert.equal(waited.status, 201, `${label}: ${JSON.stringify(waited.body)}`);
  assert.equal(waited.body.status, "waiting");
  assert.equal(count("waitlist_entries"), waitBefore + 1);
  assert.equal(count("appointments"), before, `${label}: pedido de contato não ocupa horário`);
  const evidence = raw.prepare(`SELECT COUNT(*) AS n FROM public_booking_consent_evidence WHERE waitlist_entry_id = ?`).get((raw.prepare(`SELECT id FROM waitlist_entries ORDER BY rowid DESC LIMIT 1`).get() as { id: string }).id) as { n: number };
  assert.equal(evidence.n, 1, `${label}: evidência de consentimento gravada com a entrada`);
}

// Reserva já existente (histórica, com código da família): remarcar pelo
// público fecha mesmo com flag; consultar e cancelar seguem.
const token = "codigo-sintetico-reserva-historica-recepcao-1";
{
  const nowIso = new Date().toISOString();
  raw.prepare(
    `INSERT INTO appointments
      (id, provider_user_id, clinic_id, service_id, starts_at_local, ends_at_local, timezone,
       status, source, booking_token_hash, guardian_name_encrypted, guardian_email_encrypted,
       guardian_phone_encrypted, patient_name_encrypted, amount_cents, payment_status, created_at, updated_at)
     VALUES ('apt-historica-recepcao', 'prof-a', 'clinic-alfa', ?, ?, ?, 'America/Recife',
       'confirmed', 'public', ?, ?, ?, ?, ?, 0, 'pending', ?, ?)`,
  ).run(
    serviceId, `${D}T10:00`, `${D}T11:00`, await sha256(token),
    await encryptText(receptionEnv() as never, contact.guardianName, "guardian_name"),
    await encryptText(receptionEnv() as never, contact.guardianEmail, "guardian_email"),
    await encryptText(receptionEnv() as never, contact.guardianPhone, "guardian_phone"),
    await encryptText(receptionEnv() as never, contact.patientName, "patient_name"),
    nowIso, nowIso,
  );
  const rescheduled = await pub(onlineEnv(), { action: "reschedule", token, startsAtLocal: `${D}T11:00` });
  assert.equal(rescheduled.status, 403);
  assert.equal(rescheduled.body.code, "PUBLIC_SELF_BOOKING_DISABLED");
  const managed = await pub(onlineEnv(), { action: "manage", token });
  assert.equal(managed.status, 200);
  assert.equal(managed.body.appointment.startsAtLocal, `${D}T10:00`, "remarcação recusada não mexe na reserva");
  const cancelled = await pub(onlineEnv(), { action: "cancel", token });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
}

console.log("public-booking-reception-only: só a recepção marca, nenhuma flag reabre; contato/lista de espera com consentimento, consulta e cancelamento seguem OK");
