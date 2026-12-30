/**
 * public-booking-manage-redaction.test.ts — OPS-19 (ciclo 4 da espiral
 * SaaS, 2026-09-26 — docs/audits/SAAS_TENANCY_AUDIT_2026-09-26.md).
 *
 * `POST /api/public-booking` `action=manage` devolvia o DTO completo de
 * `appointmentToApi` (o mesmo usado no painel PRIVADO do profissional) a
 * qualquer pessoa que só tivesse o token opaco da reserva — incluindo
 * `providerUserId`/`patientId` (identificadores internos sem uso
 * legítimo para a família) e `amountCents`/`paymentMethod` (detalhe
 * financeiro granular que nem a recepção delegada enxerga em
 * `operations/index.ts`, que redige exatamente esses dois campos para
 * quem não é `canConfigure`).
 *
 * Este teste roda sobre o schema real (db/schema.d1.sql + todas as
 * migrações) e o handler real de `POST /api/public-booking`: prova que a
 * resposta de `action=manage` não contém mais esses quatro campos, mas
 * continua trazendo o que a família precisa para o autoatendimento
 * (nome, telefone, horário, status, status de pagamento). Também prova que
 * `action=cancel` recusa consulta que já passou e cancela a futura com a
 * clínica no predicado final.
 *
 * Nenhum dado real: tudo aqui é sintético.
 *
 * Rodar: node --import tsx tests/unit/public-booking-manage-redaction.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequestPost as publicBookingPost, MANAGE_LINK_GRACE_DAYS, manageLinkCutoff } from "../../functions/api/public-booking";
import { encryptText, sha256, nowInProviderTimezone } from "../../functions/api/operations/_core";

const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = OFF;");
raw.exec(readFileSync("db/schema.d1.sql", "utf8"));
const superadas: string[] = [];
for (const nome of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
  try {
    raw.exec(readFileSync(`db/migrations/${nome}`, "utf8"));
  } catch (erro) {
    assert.match(String(erro), /duplicate column name/i, `migração ${nome}: ${String(erro)}`);
    superadas.push(nome);
  }
}
assert.deepEqual(superadas, ["0001_users_auth.sql", "0002_patient_ownership.sql"]);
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
      database.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        database.exec("COMMIT");
        return results;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}
const db = makeDb(raw);

const OPERATIONAL_KEY = "chave-operacional-de-teste-com-32-caracteres!!";
const env = { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY };

const now = new Date().toISOString();
raw.prepare(`INSERT INTO users (id, name, email, role) VALUES ('pro-red', 'Profissional', 'pro-red@example.test', 'professional')`).run();
// trg_public_appointment_billing_guard (migração 0013) exige billing válido
// para qualquer INSERT de agendamento com source='public' — a criação da
// clínica já dispara trg_clinic_create_billing_trial (migração 0015), que
// nasce em trial válido por 14 dias.
raw.prepare(`INSERT INTO clinics (id, slug, name, status, created_by_user_id, created_at, updated_at) VALUES ('clinica-red', 'clinica-red', 'Clínica Red', 'active', 'pro-red', ?, ?)`).run(now, now);
raw.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at) VALUES ('clinica-red', 'pro-red', 'professional', 1, ?, ?)`).run(now, now);
raw.prepare(
  `INSERT INTO booking_services (id, provider_user_id, name, duration_minutes, price_cents, modality, active, public_visible, created_at, updated_at)
   VALUES ('svc-1', 'pro-red', 'Consulta', 50, 30000, 'in_person', 1, 1, ?, ?)`,
).run(now, now);

const token = "token-sintetico-de-teste-com-mais-de-vinte-caracteres";
const tokenHash = await sha256(token);
const guardianNameEnc = await encryptText(env, "Responsável Sintético", "guardian_name");
const guardianPhoneEnc = await encryptText(env, "+5581999998888", "guardian_phone");
const patientNameEnc = await encryptText(env, "Paciente Sintético", "patient_name");

raw.prepare(
  `INSERT INTO appointments
    (id, provider_user_id, clinic_id, service_id, patient_id, starts_at_local, ends_at_local, timezone,
     status, source, booking_token_hash, guardian_name_encrypted, guardian_phone_encrypted, patient_name_encrypted,
     amount_cents, payment_status, payment_method, created_at, updated_at)
   VALUES ('apt-1', 'pro-red', 'clinica-red', 'svc-1', 'live-patient-opaco-123', '2099-01-10T10:00', '2099-01-10T10:50', 'America/Recife',
     'confirmed', 'public', ?, ?, ?, ?, 30000, 'paid', 'pix', ?, ?)`,
).run(tokenHash, guardianNameEnc, guardianPhoneEnc, patientNameEnc, now, now);

const response = await publicBookingPost({
  env,
  request: new Request("https://neuroped.test/api/public-booking", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "manage", token }),
  }),
} as never);

assert.equal(response.status, 200, `manage deveria responder 200, veio ${await response.clone().text()}`);
const body = await response.json() as { appointment: Record<string, unknown> };
const appointment = body.appointment;

for (const campoInterno of ["providerUserId", "patientId", "amountCents", "paymentMethod"]) {
  assert.equal(
    Object.prototype.hasOwnProperty.call(appointment, campoInterno),
    false,
    `campo interno "${campoInterno}" não pode ser exposto a quem só tem o token (OPS-19)`,
  );
}
assert.ok(
  !JSON.stringify(appointment).includes("live-patient-opaco-123"),
  "o identificador clínico interno do paciente não pode vazar no corpo da resposta",
);

assert.equal(appointment.guardianName, "Responsável Sintético");
assert.equal(appointment.guardianPhone, "+5581999998888");
assert.equal(appointment.patientName, "Paciente Sintético");
assert.equal(appointment.status, "confirmed");
assert.equal(appointment.paymentStatus, "paid", "status de pagamento continua, a família precisa dele para o autoatendimento");
assert.equal(appointment.serviceName, "Consulta");
assert.equal(appointment.startsAtLocal, "2099-01-10T10:00");

// ── Cancelar pelo link: consulta passada não; futura sim, com clínica no predicado ──
async function cancel(tok: string) {
  return publicBookingPost({
    env,
    request: new Request("https://neuroped.test/api/public-booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel", token: tok }),
    }),
  } as never);
}
function insertAppointment(id: string, tokenHashValue: string, startsAt: string, status = "confirmed") {
  const endsAt = startsAt.slice(0, 11) + "23:59";
  raw.prepare(
    `INSERT INTO appointments
      (id, provider_user_id, clinic_id, service_id, patient_id, starts_at_local, ends_at_local, timezone,
       status, source, booking_token_hash, guardian_name_encrypted, guardian_phone_encrypted, patient_name_encrypted,
       amount_cents, payment_status, payment_method, created_at, updated_at)
     VALUES (?, 'pro-red', 'clinica-red', 'svc-1', NULL, ?, ?, 'America/Recife',
       ?, 'public', ?, ?, ?, ?, 30000, 'pending', NULL, ?, ?)`,
  ).run(id, startsAt, endsAt, status, tokenHashValue, guardianNameEnc, guardianPhoneEnc, patientNameEnc, now, now);
}
async function manage(tok: string) {
  return publicBookingPost({
    env,
    request: new Request("https://neuroped.test/api/public-booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "manage", token: tok }),
    }),
  } as never);
}
function localDaysAgo(days: number): string {
  const nowLocal = nowInProviderTimezone("America/Recife");
  const base = new Date(`${nowLocal}:00Z`);
  base.setUTCDate(base.getUTCDate() - days);
  // Hora fixa: com a hora atual, um teste rodado às 23:59 de Recife criava
  // início igual ao fim (23:59) e a tabela recusava a consulta.
  return `${base.toISOString().slice(0, 10)}T10:00`;
}

// ── Código da reserva perde a validade 30 dias depois do horário ──
const tokenAntigo = "token-sintetico-antigo-com-mais-de-vinte-caracteres";
insertAppointment("apt-antiga", await sha256(tokenAntigo), "2026-10-01T10:00");
const antiga = await manage(tokenAntigo);
assert.equal(antiga.status, 404, "reserva de mais de 30 dias atrás responde como código inexistente");
assert.deepEqual(await antiga.json(), { error: "Reserva não encontrada.", code: "NOT_FOUND" }, "mesma resposta de código inexistente");
const inexistente = await manage("token-sintetico-que-nao-existe-com-vinte-caracteres");
assert.equal(inexistente.status, 404);
assert.equal(MANAGE_LINK_GRACE_DAYS, 30);
assert.equal(manageLinkCutoff("2026-03-15T09:30"), "2026-02-13T09:30");

// ── Consulta que já passou (dentro do prazo): abre, mas sem nome e contato ──
const tokenRecente = "token-sintetico-recente-com-mais-de-vinte-caracteres";
insertAppointment("apt-recente", await sha256(tokenRecente), localDaysAgo(3));
const recente = await manage(tokenRecente);
assert.equal(recente.status, 200, `consulta de 3 dias atrás ainda abre: ${await recente.clone().text()}`);
const recenteBody = (await recente.json() as { appointment: Record<string, unknown> }).appointment;
for (const campo of ["guardianName", "guardianEmail", "guardianPhone", "patientName"]) {
  assert.equal(recenteBody[campo], null, `consulta que já passou não devolve ${campo}`);
}
assert.ok(!JSON.stringify(recenteBody).includes("Sintético"), "nenhum nome sintético na resposta de consulta passada");
assert.equal(recenteBody.status, "confirmed");

// ── Reserva futura cancelada: também sem nome e contato ──
const tokenCancelada = "token-sintetico-cancelada-com-mais-de-vinte-caracteres";
insertAppointment("apt-cancelada", await sha256(tokenCancelada), "2099-05-05T10:00", "cancelled");
const cancelada = (await (await manage(tokenCancelada)).json() as { appointment: Record<string, unknown> }).appointment;
assert.equal(cancelada.status, "cancelled");
assert.equal(cancelada.guardianName, null);
assert.equal(cancelada.patientName, null);

const tokenPassado = "token-sintetico-passado-com-mais-de-vinte-caracteres";
insertAppointment("apt-passada", await sha256(tokenPassado), "2026-10-02T10:00");
const passada = await cancel(tokenPassado);
assert.equal(passada.status, 409, "consulta de 02/10/2026 já passou: não se cancela pelo link");
assert.equal(
  (raw.prepare("SELECT status FROM appointments WHERE id = 'apt-passada'").get() as { status: string }).status,
  "confirmed",
  "a consulta passada continua como estava",
);
const tokenFuturo = "token-sintetico-futuro-com-mais-de-vinte-caracteres";
raw.prepare(
  `INSERT INTO appointments
    (id, provider_user_id, clinic_id, service_id, patient_id, starts_at_local, ends_at_local, timezone,
     status, source, booking_token_hash, guardian_name_encrypted, guardian_phone_encrypted, patient_name_encrypted,
     amount_cents, payment_status, payment_method, created_at, updated_at)
   VALUES ('apt-2', 'pro-red', 'clinica-red', 'svc-1', NULL, '2099-03-02T10:00', '2099-03-02T10:50', 'America/Recife',
     'confirmed', 'public', ?, ?, ?, ?, 30000, 'pending', NULL, ?, ?)`,
).run(await sha256(tokenFuturo), guardianNameEnc, guardianPhoneEnc, patientNameEnc, now, now);
const futura = await cancel(tokenFuturo);
assert.equal(futura.status, 200, `cancelar consulta futura deveria funcionar: ${await futura.clone().text()}`);
assert.equal(
  (raw.prepare("SELECT status FROM appointments WHERE id = 'apt-2'").get() as { status: string }).status,
  "cancelled",
);
const source = readFileSync("functions/api/public-booking.ts", "utf8");
assert.match(source, /WHERE id = \? AND clinic_id IS \? AND status = \? AND starts_at_local = \? AND ends_at_local = \?\s+AND starts_at_local > \?`/, "cancelamento repete a clínica e o horário futuro no predicado final");

console.log("✓ código da reserva vale até 30 dias depois do horário; consulta passada ou cancelada não devolve nome nem contato");
console.log("✓ POST /api/public-booking action=manage: identificadores internos e detalhe financeiro granular não são mais expostos a quem só tem o token (OPS-19)");
