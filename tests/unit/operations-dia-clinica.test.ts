/**
 * Dia de clínica ponta a ponta (etapas B/C), 100% sintético, handler real:
 * recepção marca → conflito recusado → confirma solicitação → remarca →
 * check-in → em atendimento → concluída; falta e cancelamento no mesmo dia;
 * recarga do dia (GET resource=day) reflete tudo no fuso America/Recife;
 * auditoria registra quem/quando em cada passo.
 *
 * Defeitos que este teste expõe (vermelho antes da correção):
 * 1. `appointment_status` aceitava check-in/falta de consulta de dia FUTURO:
 *    um clique na agenda de amanhã encerrava a consulta e liberava o horário
 *    antes de a família ter chance de comparecer.
 * 2. `appointment_link_patient` sobrescrevia silenciosamente o prontuário já
 *    vinculado, sem registrar o vínculo anterior na auditoria.
 *
 * Rodar: node --import tsx tests/unit/operations-dia-clinica.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { nowInProviderTimezone } from "../../functions/api/operations/_core";
import { shiftLocalDate } from "../../client/src/lib/agendaReception";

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
type Row = Record<string, any>;

raw.prepare(`INSERT INTO users (id, name, email, role, is_active, created_at, updated_at) VALUES ('prof-a','Profissional Alfa','prof-a@example.test','professional',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO users (id, name, email, role, is_active, created_at, updated_at) VALUES ('sec-a','Recepção Alfa','sec-a@example.test','operator',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO clinics (id, slug, name, status, created_by_user_id, created_at, updated_at) VALUES ('clinic-alfa','clinica-alfa','Clínica Alfa','active','prof-a',?,?)`).run(now(), now());
raw.prepare(`UPDATE billing_subscriptions SET seats = 10 WHERE customer_id IN (SELECT id FROM billing_customers WHERE clinic_id = 'clinic-alfa')`).run();
raw.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at) VALUES ('clinic-alfa','prof-a','owner',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at) VALUES ('clinic-alfa','sec-a','assistant',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO booking_staff_links (provider_user_id, staff_user_id, active, created_by_user_id, created_at, updated_at) VALUES ('prof-a','sec-a',1,'prof-a',?,?)`).run(now(), now());
for (const id of ["paciente-sintetico-1", "paciente-sintetico-2"]) {
  raw.prepare(`INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted, status) VALUES (?, 'clinic-alfa', 'prof-a', 'cifrado-ficticio', 'active')`).run(id);
}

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
const sec = (body: Record<string, unknown>) => call("sec-a", "operator", { body, query: "provider=prof-a" });
const day = (date: string) => call("sec-a", "operator", { query: `resource=day&date=${date}&provider=prof-a` });

const TODAY = nowInProviderTimezone("America/Recife").slice(0, 10);
const TOMORROW = shiftLocalDate(TODAY, 1);
const AFTER = shiftLocalDate(TODAY, 2);

assert.equal((await prof({ action: "create_service", name: "Consulta", durationMinutes: 30, priceCents: 50000 })).status, 200);
const svc = (raw.prepare(`SELECT id FROM booking_services WHERE provider_user_id = 'prof-a'`).get() as Row).id as string;

// Agendamento só no futuro: consulta "de hoje" nasce daqui a 30 dias no mesmo
// horário e é trazida para hoje no banco sintético, com a trava do horário.
const FAR = shiftLocalDate(TODAY, 30);
async function book(startsAtLocal: string, patientName: string) {
  const today = startsAtLocal.startsWith(TODAY);
  const requested = today ? startsAtLocal.replace(TODAY, FAR) : startsAtLocal;
  const created = await sec({ action: "create_appointment", serviceId: svc, startsAtLocal: requested, patientName, guardianName: `Resp. ${patientName}`, guardianPhone: "+55 (81) 99000-0001" });
  assert.equal(created.status, 200, `${requested}: ${JSON.stringify(created.body)}`);
  const id = (raw.prepare(`SELECT id FROM appointments WHERE starts_at_local = ?`).get(requested) as Row).id as string;
  if (today) {
    raw.prepare(`UPDATE appointments SET starts_at_local = replace(starts_at_local, ?, ?), ends_at_local = replace(ends_at_local, ?, ?) WHERE id = ?`).run(FAR, TODAY, FAR, TODAY, id);
    raw.prepare(`UPDATE appointment_slot_locks SET slot_key = replace(slot_key, ?, ?) WHERE appointment_id = ?`).run(FAR, TODAY, id);
  }
  return id;
}
const statusOf = (id: string) => (raw.prepare(`SELECT status, patient_id FROM appointments WHERE id = ?`).get(id) as Row);
const auditsOf = (id: string) =>
  raw.prepare(`SELECT actor_user_id, action, metadata_json, created_at FROM operations_audit_log WHERE target_id = ? ORDER BY rowid`).all(id) as Row[];

// ── Marcar (recepção) + conflito no mesmo horário ───────────────────────────
const atendida = await book(`${TODAY}T08:00`, "Ana Sintética");
const faltou = await book(`${TODAY}T09:00`, "Bruno Sintético");
const canceladaHoje = await book(`${TODAY}T10:00`, "Clara Sintética");
const amanha = await book(`${TOMORROW}T08:00`, "Davi Sintético");
const solicitada = await book(`${TOMORROW}T09:00`, "Elisa Sintética");
const remarcada = await book(`${TOMORROW}T10:00`, "Fábio Sintético");
// Solicitação legada aguardando confirmação da recepção.
raw.prepare(`UPDATE appointments SET status = 'requested' WHERE id = ?`).run(solicitada);

const clash = await sec({ action: "create_appointment", serviceId: svc, startsAtLocal: `${TOMORROW}T08:15`, patientName: "Conflito Sintético", guardianName: "Resp. Conflito", guardianPhone: "+55 (81) 99000-0001" });
assert.equal(clash.status, 409, `sobreposição precisa ser recusada: ${JSON.stringify(clash.body)}`);
const past = await sec({ action: "create_appointment", serviceId: svc, startsAtLocal: `${TODAY}T00:00`, patientName: "Passado Sintético", guardianName: "Resp. Passado", guardianPhone: "+55 (81) 99000-0001" });
assert.equal(past.status, 400, `horário que já passou hoje é recusado: ${JSON.stringify(past.body)}`);
assert.equal((raw.prepare(`SELECT COUNT(*) AS n FROM appointments`).get() as Row).n, 6, "conflito não cria consulta");

// ── Confirmar (futuro pode) + remarcar + cancelar ───────────────────────────
assert.equal((await sec({ action: "appointment_status", id: solicitada, status: "confirmed" })).status, 200, "confirmar consulta futura é o trabalho da recepção");
assert.equal((await sec({ action: "appointment_reschedule", id: remarcada, startsAtLocal: `${AFTER}T11:00` })).status, 200);
assert.equal((await sec({ action: "appointment_status", id: remarcada, status: "cancelled" })).status, 200);
assert.equal((await sec({ action: "appointment_status", id: canceladaHoje, status: "cancelled" })).status, 200);

// ── Atender e faltar no dia ─────────────────────────────────────────────────
for (const status of ["checked_in", "in_care", "completed"]) {
  assert.equal((await sec({ action: "appointment_status", id: atendida, status })).status, 200, status);
}
assert.equal((await sec({ action: "appointment_status", id: faltou, status: "no_show" })).status, 200);

// ── DEFEITO 1: dia futuro não aceita check-in nem falta ─────────────────────
for (const status of ["checked_in", "no_show"]) {
  const early = await sec({ action: "appointment_status", id: amanha, status });
  assert.equal(early.status, 409, `${status} em consulta de amanhã precisa ser recusado: ${JSON.stringify(early.body)}`);
  assert.equal(early.body.code, "FUTURE_APPOINTMENT");
}
assert.equal(statusOf(amanha).status, "confirmed", "consulta de amanhã intacta");
assert.equal(auditsOf(amanha).filter((a) => a.action === "appointment_status").length, 0, "recusa não gera auditoria de sucesso");
const stillBusy = await sec({ action: "create_appointment", serviceId: svc, startsAtLocal: `${TOMORROW}T08:15`, patientName: "Outro Sintético", guardianName: "Resp. Outro", guardianPhone: "+55 (81) 99000-0001" });
assert.equal(stillBusy.status, 409, "horário de amanhã continua ocupado");

// ── DEFEITO 2: vínculo com prontuário não é sobrescrito em silêncio ─────────
assert.equal((await prof({ action: "appointment_link_patient", id: atendida, patientId: "paciente-sintetico-1" })).status, 200);
const overwrite = await prof({ action: "appointment_link_patient", id: atendida, patientId: "paciente-sintetico-2" });
assert.equal(overwrite.status, 409, `trocar o prontuário vinculado precisa ser recusado: ${JSON.stringify(overwrite.body)}`);
assert.equal(overwrite.body.code, "PATIENT_ALREADY_LINKED");
assert.equal(statusOf(atendida).patient_id, "paciente-sintetico-1", "vínculo original preservado");
assert.equal((await prof({ action: "appointment_link_patient", id: atendida, patientId: "paciente-sintetico-1" })).status, 200, "revincular o mesmo paciente é idempotente");

// ── Recarga: o dia reflete tudo, no fuso da clínica ─────────────────────────
const reloaded = await day(TODAY);
assert.equal(reloaded.status, 200, JSON.stringify(reloaded.body));
assert.equal(reloaded.body.timezone, "America/Recife");
assert.match(reloaded.body.nowLocal, new RegExp(`^${TODAY}T\\d{2}:\\d{2}$`), "agora no fuso America/Recife");
assert.deepEqual(
  reloaded.body.appointments.map((a: any) => [a.patientName, a.status]),
  [
    ["Ana Sintética", "completed"],
    ["Bruno Sintético", "no_show"],
    ["Clara Sintética", "cancelled"],
  ],
);
const tomorrow = await day(TOMORROW);
assert.deepEqual(
  tomorrow.body.appointments.map((a: any) => [a.patientName, a.status]),
  [
    ["Davi Sintético", "confirmed"],
    ["Elisa Sintética", "confirmed"],
  ],
  "remarcada saiu de amanhã; as demais seguem confirmadas",
);

// ── Auditoria: quem e quando em cada passo ──────────────────────────────────
const trail = auditsOf(atendida);
assert.deepEqual(
  trail.map((a) => [a.actor_user_id, a.action]),
  [
    ["sec-a", "create_appointment"],
    ["sec-a", "appointment_status"],
    ["sec-a", "appointment_status"],
    ["sec-a", "appointment_status"],
    ["prof-a", "appointment_link_patient"],
    ["prof-a", "appointment_link_patient"],
  ],
  "trilha completa, sem a tentativa de sobrescrita",
);
assert.ok(trail.every((a) => a.created_at), "toda auditoria tem quando");
const transitions = trail.filter((a) => a.action === "appointment_status").map((a) => JSON.parse(a.metadata_json));
assert.deepEqual(
  transitions.map((m) => [m.previousStatus, m.status]),
  [
    ["confirmed", "checked_in"],
    ["checked_in", "in_care"],
    ["in_care", "completed"],
  ],
);

raw.close();
console.log("✓ dia de clínica: recepção marca/confirma/remarca/atende/falta/cancela, conflito recusado, futuro protegido de check-in/falta, vínculo de prontuário sem sobrescrita, recarga no fuso America/Recife e auditoria quem/quando");
