/**
 * Agenda da recepção — cadastro da marcação (nascimento, particular/convênio,
 * cidade), histórico da consulta e "atendidos sem próxima consulta".
 * Harness real (schema + todas as migrações, middleware e handler). Dados
 * 100% fictícios.
 *
 * Rodar: node --import tsx tests/unit/reception-agenda-cadastro.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { nowInProviderTimezone } from "../../functions/api/operations/_core";
import { parseRegistrationInput } from "../../functions/api/operations/_receptionAgenda";
import { addDaysToLocalDate } from "../../shared/operations";
import { daysBetween, historyActionLabel, normalizePersonKey } from "../../shared/receptionAgenda";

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
{
  const today = "2026-12-16";
  assert.deepEqual(parseRegistrationInput({}, today), { ok: true, birthDate: null, payerKind: null, payerName: null, city: null });
  assert.deepEqual(
    parseRegistrationInput({ birthDate: "2019-05-02", payerKind: "convenio", payerName: "  Plano  Fictício ", city: "Petrolina" }, today),
    { ok: true, birthDate: "2019-05-02", payerKind: "convenio", payerName: "Plano Fictício", city: "Petrolina" },
  );
  assert.deepEqual(
    parseRegistrationInput({ payerKind: "particular", payerName: "Ignorado" }, today),
    { ok: true, birthDate: null, payerKind: "particular", payerName: null, city: null },
    "particular não guarda nome de convênio",
  );
  assert.equal(parseRegistrationInput({ birthDate: "2026-12-17" }, today).ok, false, "nascimento no futuro");
  assert.equal(parseRegistrationInput({ birthDate: "2019-02-30" }, today).ok, false, "data inexistente");
  assert.equal(parseRegistrationInput({ birthDate: "02/05/2019" }, today).ok, false, "formato errado");
  assert.equal(parseRegistrationInput({ birthDate: "1899-12-31" }, today).ok, false);
  assert.equal(parseRegistrationInput({ payerKind: "convenio" }, today).ok, false, "convênio exige o nome");
  assert.equal(parseRegistrationInput({ payerKind: "sus" }, today).ok, false);
  assert.equal(parseRegistrationInput({ city: "x".repeat(81) }, today).ok, false, "texto longo é recusado, não cortado");
  assert.equal(parseRegistrationInput({ city: 5 }, today).ok, false);
}
assert.equal(normalizePersonKey("  Ána  CLARA ", "(87) 9 1234-5678"), "ana clara|12345678");
assert.equal(normalizePersonKey("Ana Clara", "+55 87 91234-5678"), "ana clara|12345678", "mesmo telefone com e sem DDI");
assert.equal(normalizePersonKey(null, null), "");
assert.equal(daysBetween("2026-10-17T09:00", "2026-12-16"), 60);
assert.equal(historyActionLabel({ action: "appointment_status", status: "no_show" }), "Marcou falta");
assert.equal(historyActionLabel({ action: "appointment_registration", status: null }), "Atualizou o cadastro");
assert.equal(historyActionLabel({ action: "desconhecida", status: null }), "Alterou a consulta");

// ── 2. Handler real ─────────────────────────────────────────────────────────
const NOW = nowInProviderTimezone("America/Recife");
const TODAY = NOW.slice(0, 10);
const sec = (body: Record<string, unknown>) => call("sec-a", "operator", { body, query: "provider=prof-a" });
const getAs = (userId: string, role: string, query: string) => call(userId, role, { query });
assert.equal((await prof({ action: "create_service", name: "Retorno", durationMinutes: 30, priceCents: 40000 })).status, 200);
assert.equal((await call("prof-b", "professional", { body: { action: "create_service", name: "Consulta", durationMinutes: 30 } })).status, 200);
const svcOf = (provider: string) =>
  (raw.prepare(`SELECT id FROM booking_services WHERE provider_user_id = ?`).get(provider) as Row).id as string;

let slot = 0;
async function book(userId: string, patientName: string, phone = "(87) 90000-0001") {
  slot += 1;
  const startsAtLocal = `${addDaysToLocalDate(TODAY, 20 + slot)}T09:00`;
  const created = await call(userId, "professional", {
    body: { action: "create_appointment", serviceId: svcOf(userId), startsAtLocal, patientName, guardianName: `Resp. ${patientName}`, guardianPhone: phone },
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  return (raw.prepare(`SELECT id FROM appointments WHERE provider_user_id = ? AND starts_at_local = ?`).get(userId, startsAtLocal) as Row).id as string;
}
/** Move a consulta para o passado como concluída (fixture; o fluxo real usa a recepção). */
function completeInPast(id: string, daysAgo: number) {
  const day = addDaysToLocalDate(TODAY, -daysAgo);
  raw.prepare(`DELETE FROM appointment_slot_locks WHERE appointment_id = ?`).run(id);
  raw.prepare(`UPDATE appointments SET status = 'completed', starts_at_local = ?, ends_at_local = ? WHERE id = ?`)
    .run(`${day}T09:00`, `${day}T09:30`, id);
}

const target = await book("prof-a", "Criança Cadastro");
const foreign = await book("prof-b", "Criança Outra Clínica");

// Chave desligada: tudo recusado no servidor.
{
  assert.equal((await sec({ action: "appointment_registration", id: target, city: "Petrolina" })).status, 403);
  assert.equal((await getAs("prof-a", "professional", `resource=appointment_history&id=${target}`)).status, 403);
  assert.equal((await getAs("prof-a", "professional", "resource=returns_due")).status, 403);
  const dashboard = await getAs("prof-a", "professional", "");
  assert.equal("registrations" in dashboard.body, false, "sem a chave o painel não traz cadastros");
}
raw.prepare(`INSERT INTO clinic_feature_flags (clinic_id, flag_key, enabled, updated_at) VALUES ('clinic-alfa', 'reception_agenda', 1, ?)`).run(new Date().toISOString());

// Cadastro pela recepção, cifrado, sem conteúdo na trilha.
{
  const saved = await sec({ action: "appointment_registration", id: target, birthDate: "2019-05-02", payerKind: "convenio", payerName: "Plano Fictício", city: "Petrolina" });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.deepEqual(
    { ...saved.body.registrations[target], updatedAt: "x" },
    { appointmentId: target, birthDate: "2019-05-02", payerKind: "convenio", payerName: "Plano Fictício", city: "Petrolina", updatedAt: "x" },
  );
  const stored = raw.prepare(`SELECT * FROM appointment_registrations WHERE appointment_id = ?`).get(target) as Row;
  assert.equal(stored.clinic_id, "clinic-alfa");
  for (const plain of ["2019-05-02", "Plano Fictício", "Petrolina"]) {
    assert.equal(JSON.stringify(stored).includes(plain), false, `${plain} não fica em texto claro`);
  }
  const audit = raw.prepare(`SELECT metadata_json, actor_user_id FROM operations_audit_log WHERE action = 'appointment_registration' AND target_id = ?`).get(target) as Row;
  assert.equal(audit.actor_user_id, "sec-a");
  assert.deepEqual(JSON.parse(audit.metadata_json), { count: 4 });

  const updated = await prof({ action: "appointment_registration", id: target, payerKind: "particular", city: "Juazeiro" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.registrations[target].payerKind, "particular");
  assert.equal(updated.body.registrations[target].birthDate, null, "salvar substitui o cadastro inteiro");
  assert.equal(raw.prepare(`SELECT COUNT(*) AS n FROM appointment_registrations`).get().n, 1, "um cadastro por consulta");

  assert.equal((await sec({ action: "appointment_registration", id: target, birthDate: addDaysToLocalDate(TODAY, 1) })).status, 400);
  assert.equal((await sec({ action: "appointment_registration", id: target, payerKind: "convenio" })).status, 400);
  assert.equal((await sec({ action: "appointment_registration", city: "X" })).status, 400);
  const cross = await sec({ action: "appointment_registration", id: foreign, city: "Invasão" });
  assert.equal(cross.status, 404, "consulta de outra clínica não é revelada");
  assert.equal(raw.prepare(`SELECT COUNT(*) AS n FROM appointment_registrations WHERE appointment_id = ?`).get(foreign).n, 0);
}

// Histórico: quem mudou e quando, só do próprio par.
{
  const cancelled = await sec({ action: "appointment_status", id: target, status: "cancelled" });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  const history = await getAs("sec-a", "operator", `resource=appointment_history&id=${target}&provider=prof-a`);
  assert.equal(history.status, 200, JSON.stringify(history.body));
  assert.deepEqual(history.body.entries.map((entry: Row) => [entry.action, historyActionLabel(entry)]), [
    ["create_appointment", "Marcou a consulta"],
    ["appointment_registration", "Atualizou o cadastro"],
    ["appointment_registration", "Atualizou o cadastro"],
    ["appointment_status", "Cancelou"],
  ]);
  assert.deepEqual(history.body.entries.map((entry: Row) => entry.actorName), ["Profissional Alfa", "Secretária Alfa", "Profissional Alfa", "Secretária Alfa"]);
  assert.equal((await getAs("prof-a", "professional", `resource=appointment_history&id=${foreign}`)).status, 404);
  assert.equal((await getAs("prof-a", "professional", "resource=appointment_history")).status, 400);
}

// Atendidos sem próxima consulta.
{
  const semRetorno = await book("prof-a", "Bia Sem Retorno", "(87) 90000-0101");
  completeInPast(semRetorno, 95);
  const antiga = await book("prof-a", "Bia Sem Retorno", "(87) 90000-0101");
  completeInPast(antiga, 200);
  const comRetorno = await book("prof-a", "Caio Com Retorno", "(87) 90000-0102");
  completeInPast(comRetorno, 40);
  await book("prof-a", "caio com retorno", "+55 87 90000-0102"); // futura, mesma criança, sem vínculo
  const muitoAntiga = await book("prof-a", "Davi Muito Antigo", "(87) 90000-0103");
  completeInPast(muitoAntiga, 500);
  const faltou = await book("prof-a", "Eva Faltou", "(87) 90000-0104");
  completeInPast(faltou, 30);
  raw.prepare(`UPDATE appointments SET status = 'no_show' WHERE id = ?`).run(faltou);
  const outraClinica = await book("prof-b", "Fábio Outra Clínica", "(87) 90000-0105");
  completeInPast(outraClinica, 60);

  const result = await getAs("sec-a", "operator", "resource=returns_due&provider=prof-a");
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.truncated, false);
  assert.deepEqual(
    result.body.items.map((item: Row) => [item.patientName, item.visits, daysBetween(item.lastVisitAt, TODAY)]),
    [["Bia Sem Retorno", 2, 95]],
    "só quem foi atendido nos últimos 400 dias, sem consulta futura, desta clínica",
  );
  assert.equal(result.body.items[0].guardianPhone, "(87) 90000-0101");
}

console.log("reception-agenda-cadastro: cadastro cifrado, histórico por consulta e retornos sem presumir intervalo OK");
