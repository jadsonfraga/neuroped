/**
 * Lembrete de consulta próxima gerado pela recepção (dados 100% sintéticos,
 * banco descartável, nenhum envio real).
 *
 * Lacuna provada em 2026-12-12: a caixa de saída só tinha avisos de criação/
 * mudança de status. Para lembrar a família da consulta de amanhã, a recepção
 * improvisava fora do sistema, sem registro honesto de pendente/enviado/falha
 * e sem trava contra lembrar duas vezes no mesmo dia.
 *
 * Contrato de `appointment_reminder`:
 * - só equipe autenticada (recepção delegada ou profissional), tenant-scoped;
 * - só consulta futura `requested`/`confirmed`;
 * - nasce `pending_provider`/`manual` na caixa de saída: NADA é enviado pelo
 *   sistema (template fora do e-mail automático); "enviada" só quando a
 *   recepção marca `manual_sent`, "falhou" só quando marca `failed`;
 * - um lembrete ativo por consulta por dia (fuso da clínica) e por horário:
 *   repetir no mesmo dia conflita sem duplicar; após `failed` pode gerar de
 *   novo; remarcar libera lembrete do novo horário;
 * - geração auditada (quem/quando).
 *
 * Rodar: node --import tsx tests/unit/operations-lembrete-recepcao.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import {
  EMAIL_NOTIFICATION_TEMPLATES,
  buildPatientMessage,
} from "../../functions/api/operations/_notificationDelivery";
import { notificationTemplateLabel } from "../../shared/operations";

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

async function call(userId: string, role: string, body?: Record<string, unknown>) {
  const method = body ? "POST" : "GET";
  const context = {
    request: new Request("https://neuroped.test/api/operations", {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY },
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
{
  assert.equal((await prof({ action: "create_service", name: "Consulta", durationMinutes: 60, priceCents: 80000 })).status, 200);
  assert.equal((await prof({
    action: "upsert_profile", displayName: "Dra. Alfa", specialty: "Neuropediatria",
    slug: "dra-alfa", timezone: "America/Recife", bookingEnabled: true,
  })).status, 200);
}
const serviceId = (raw.prepare(`SELECT id FROM booking_services WHERE clinic_id = 'clinic-alfa'`).get() as Row).id as string;

async function createAppointment(startsAtLocal: string, patientName: string): Promise<string> {
  const res = await sec({
    action: "create_appointment", serviceId, startsAtLocal,
    guardianName: "Responsável Sintético", guardianPhone: "+5587999990000",
    guardianEmail: "familia.sintetica@example.test", patientName,
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return appointmentsAt(startsAtLocal)[0].id as string;
}

// ── 1. Recepção gera o lembrete: nasce pendente/manual, nada é enviado ──────
const aptId = await createAppointment(`${D1}T10:00`, "Criança Sintética Um");
{
  const res = await sec({ action: "appointment_reminder", id: aptId });
  assert.equal(res.status, 200, `recepção gera lembrete: ${JSON.stringify(res.body)}`);
  const rows = remindersFor(aptId);
  assert.equal(rows.length, 1, "um lembrete na caixa de saída");
  assert.equal(rows[0].status, "pending_provider", "pendente até a recepção enviar e marcar");
  assert.equal(rows[0].channel, "manual", "canal manual: o sistema não envia sozinho");
  assert.equal(rows[0].attempts ?? 0, 0, "nenhuma tentativa de envio registrada");
  const audit = raw.prepare(
    `SELECT * FROM operations_audit_log WHERE action = 'appointment_reminder' AND target_id = ?`,
  ).all(aptId) as Row[];
  assert.equal(audit.length, 1, "geração auditada");
  assert.equal(audit[0].actor_user_id, "sec-a", "auditoria diz quem gerou");
  // O painel devolve o lembrete com rótulo legível e sem elegibilidade de e-mail.
  const listed = (res.body.notifications as Row[]).find((n) => n.template === "appointment_reminder");
  assert.ok(listed, "lembrete aparece na caixa de saída do painel");
  assert.equal(listed.emailEligible, false, "lembrete não sai por e-mail automático");
  assert.match(listed.message, /Lembrete/i);
  assert.equal(notificationTemplateLabel("appointment_reminder"), "Lembrete de consulta");
  assert.equal(EMAIL_NOTIFICATION_TEMPLATES.has("appointment_reminder"), false);
}

// ── 2. Repetir no mesmo dia não duplica (pendente ou já enviado) ────────────
{
  const again = await sec({ action: "appointment_reminder", id: aptId });
  assert.equal(again.status, 409, `duplo clique deve conflitar: ${JSON.stringify(again.body)}`);
  assert.equal(remindersFor(aptId).length, 1, "sem segundo lembrete");
  const reminderId = remindersFor(aptId)[0].id;
  assert.equal((await sec({ action: "notification_status", id: reminderId, status: "manual_sent" })).status, 200);
  const afterSent = await sec({ action: "appointment_reminder", id: aptId });
  assert.equal(afterSent.status, 409, "já enviado hoje: não gera outro");
  assert.equal(remindersFor(aptId).length, 1);
  assert.equal(remindersFor(aptId)[0].status, "manual_sent", "estado honesto preservado");
}

// ── 3. Falha marcada libera gerar de novo ────────────────────────────────────
const apt2Id = await createAppointment(`${D1}T11:00`, "Criança Sintética Dois");
{
  assert.equal((await sec({ action: "appointment_reminder", id: apt2Id })).status, 200);
  const first = remindersFor(apt2Id)[0];
  assert.equal((await sec({ action: "notification_status", id: first.id, status: "failed" })).status, 200);
  const retry = await sec({ action: "appointment_reminder", id: apt2Id });
  assert.equal(retry.status, 200, `após falha pode gerar de novo: ${JSON.stringify(retry.body)}`);
  const rows = remindersFor(apt2Id);
  assert.equal(rows.length, 2, "histórico da falha preservado + novo pendente");
  assert.equal(rows.filter((r) => r.status === "pending_provider").length, 1);
  assert.equal(rows.filter((r) => r.status === "failed").length, 1);
}

// ── 4. Remarcar libera lembrete do novo horário no mesmo dia ────────────────
{
  assert.equal((await sec({ action: "appointment_reschedule", id: apt2Id, startsAtLocal: `${D1}T15:00` })).status, 200);
  const res = await sec({ action: "appointment_reminder", id: apt2Id });
  assert.equal(res.status, 200, `lembrete do novo horário: ${JSON.stringify(res.body)}`);
  const pending = remindersFor(apt2Id).filter((r) => r.status === "pending_provider");
  assert.equal(pending.length, 2, "pendente do horário antigo + pendente do novo (recepção descarta o antigo)");
}

// ── 5. Recusas: cancelada, passada, outra clínica, inexistente ──────────────
{
  const cancelledId = await createAppointment(`${D1}T16:00`, "Criança Sintética Três");
  assert.equal((await sec({ action: "appointment_status", id: cancelledId, status: "cancelled" })).status, 200);
  const cancelled = await sec({ action: "appointment_reminder", id: cancelledId });
  assert.equal(cancelled.status, 409, "consulta cancelada não recebe lembrete");
  assert.equal(remindersFor(cancelledId).length, 0);

  // Consulta passada inserida direto (a API recusa criar no passado).
  const past = `${dayOffset(-1)}T10:00`;
  raw.prepare(
    `INSERT INTO appointments
       (id, provider_user_id, clinic_id, service_id, patient_id, starts_at_local, ends_at_local,
        timezone, status, source, booking_token_hash, amount_cents, payment_status, created_at, updated_at)
     VALUES ('apt-passada', 'prof-a', 'clinic-alfa', ?, NULL, ?, ?, 'America/Recife',
             'confirmed', 'professional', 'hash-sintetico-passada', 80000, 'pending', ?, ?)`,
  ).run(serviceId, past, `${dayOffset(-1)}T11:00`, now(), now());
  const pastRes = await sec({ action: "appointment_reminder", id: "apt-passada" });
  assert.equal(pastRes.status, 409, "consulta passada não recebe lembrete");
  assert.equal(remindersFor("apt-passada").length, 0);

  assert.equal((await profB({ action: "appointment_reminder", id: aptId })).status, 404,
    "outra clínica não enxerga a consulta");
  assert.equal((await sec({ action: "appointment_reminder", id: "apt-inexistente" })).status, 404);
  assert.equal(remindersFor(aptId).length, 1, "recusas não gravam nada");
}

// ── 6. Texto do lembrete não promete confirmação que não houve ──────────────
{
  const context = { professionalName: "Dra. Alfa", clinicName: "Clínica Alfa", providerSlug: null, clinicSlug: null };
  const confirmed = buildPatientMessage("appointment_reminder", {
    startsAtLocal: `${D1}T10:00`, timezone: "America/Recife", status: "confirmed", context,
  });
  assert.match(confirmed, /Lembrete/i);
  assert.match(confirmed, /recepção/i, "remarcar/cancelar é com a recepção, sem autoagendamento");
  const requested = buildPatientMessage("appointment_reminder", {
    startsAtLocal: `${D1}T10:00`, timezone: "America/Recife", status: "requested", context,
  });
  assert.match(requested, /aguarda confirmação|ainda precisa confirmar/i,
    "solicitada não é anunciada como confirmada");
}

console.log("✓ lembrete da recepção: pendente/manual sem envio automático, sem duplicar no dia, falha libera novo, remarcação libera novo horário, cancelada/passada/outra clínica recusadas, geração auditada");
