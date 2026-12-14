/**
 * Jornada inteira da recepção (dados 100% sintéticos, banco descartável):
 * marcar → repetir sem duplicar → encaixe da lista de espera → confirmar/
 * chegada/encaminhar/concluir → cancelar/falta liberando o horário.
 *
 * Lacuna provada em 2026-12-11: a lista de espera do servidor (pedido de
 * contato) não tinha caminho de conversão em consulta — a aba só oferecia
 * "Oferecer"/"Encerrar" e nenhuma ação criava a consulta a partir da entrada
 * nem marcava `booked`. A conversão manual (criar consulta + encerrar a
 * entrada em chamadas separadas) duplicava em duplo clique/recarga e deixava
 * a entrada aberta quando a criação falhava. `waitlist_book` faz as duas
 * escritas no mesmo batch atômico, com os locks de horário.
 *
 * Rodar: node --import tsx tests/unit/operations-jornada-recepcao.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { encryptText } from "../../functions/api/operations/_core";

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
const D1 = dayOffset(20);
const D2 = dayOffset(21);

type Row = Record<string, any>;
const appointmentsAt = (starts: string) =>
  raw.prepare(`SELECT * FROM appointments WHERE starts_at_local = ?`).all(starts) as Row[];
const outboxFor = (appointmentId: string, template?: string) =>
  (raw.prepare(`SELECT * FROM notification_outbox WHERE appointment_id = ?`).all(appointmentId) as Row[])
    .filter((row) => !template || row.template === template);
const waitlistRow = (id: string) => raw.prepare(`SELECT * FROM waitlist_entries WHERE id = ?`).get(id) as Row;

// ── Preparação ───────────────────────────────────────────────────────────────
{
  assert.equal((await prof({ action: "create_service", name: "Consulta", durationMinutes: 60, priceCents: 80000 })).status, 200);
  assert.equal((await prof({
    action: "upsert_profile", displayName: "Dra. Alfa", specialty: "Neuropediatria",
    slug: "dra-alfa", timezone: "America/Recife", bookingEnabled: true,
  })).status, 200);
}
const serviceId = (raw.prepare(`SELECT id FROM booking_services WHERE clinic_id = 'clinic-alfa'`).get() as Row).id as string;

async function insertWaitlist(id: string, patientName: string) {
  // Entrada sintética como a do pedido de contato: campos cifrados pelo
  // mesmo caminho do servidor; a conversão copia o cifrado sem redigitar.
  const env = { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY } as any;
  raw.prepare(
    `INSERT INTO waitlist_entries
       (id, provider_user_id, clinic_id, service_id, preferred_date, status, access_token_hash,
        guardian_name_encrypted, guardian_phone_encrypted, patient_name_encrypted, created_at, updated_at)
     VALUES (?, 'prof-a', 'clinic-alfa', ?, ?, 'waiting', ?, ?, ?, ?, ?, ?)`,
  ).run(
    id, serviceId, D1, `hash-${id}`,
    await encryptText(env, `Responsável ${id}`, "guardian_name"),
    await encryptText(env, "+5587999993333", "guardian_phone"),
    await encryptText(env, `Criança ${patientName}`, "patient_name"),
    now(), now(),
  );
}

// ── 1. Recepção marca; repetir o mesmo pedido não duplica ───────────────────
let firstId = "";
{
  const payload = {
    action: "create_appointment", serviceId, startsAtLocal: `${D1}T10:00`,
    guardianName: "Responsável Sintético", guardianPhone: "+5587999990000",
    patientName: "Criança Sintética",
  };
  assert.equal((await sec(payload)).status, 200);
  firstId = appointmentsAt(`${D1}T10:00`)[0].id;
  const retry = await sec(payload);
  assert.equal(retry.status, 409, `duplo clique/recarga deve conflitar, não duplicar: ${JSON.stringify(retry.body)}`);
  assert.equal(appointmentsAt(`${D1}T10:00`).length, 1, "uma única consulta no horário");
  assert.equal(outboxFor(firstId, "appointment_created").length, 1, "uma única notificação de criação");
}

// ── 2. Encaixe: lista de espera vira consulta em uma ação atômica ───────────
let encaixeId: string;
{
  await insertWaitlist("wait-1", "encaixe");
  const booked = await sec({ action: "waitlist_book", id: "wait-1", startsAtLocal: `${D1}T14:00` });
  assert.equal(booked.status, 200, `recepção agenda o encaixe: ${JSON.stringify(booked.body)}`);
  assert.equal(waitlistRow("wait-1").status, "booked", "entrada marcada como agendada");
  const created = appointmentsAt(`${D1}T14:00`);
  assert.equal(created.length, 1, "consulta do encaixe criada");
  encaixeId = created[0].id;
  assert.equal(created[0].status, "confirmed");
  assert.equal(created[0].ends_at_local, `${D1}T15:00`, "duração do serviço da entrada");
  assert.equal(created[0].patient_name_encrypted, waitlistRow("wait-1").patient_name_encrypted, "dados copiados da entrada, sem redigitar");
  assert.equal(created[0].guardian_phone_encrypted, waitlistRow("wait-1").guardian_phone_encrypted);
  assert.equal(outboxFor(encaixeId, "appointment_created").length, 1, "notificação do encaixe na caixa de saída");
  const entry = (raw.prepare(
    `SELECT * FROM operations_audit_log WHERE action = 'waitlist_book' AND target_id = 'wait-1'`,
  ).all() as Row[])[0];
  assert.ok(entry, "conversão auditada");
  assert.equal(entry.actor_user_id, "sec-a");

  // Duplo clique / recarga: nada duplica, mensagem clara.
  const again = await sec({ action: "waitlist_book", id: "wait-1", startsAtLocal: `${D1}T16:00` });
  assert.equal(again.status, 409, JSON.stringify(again.body));
  assert.equal(appointmentsAt(`${D1}T16:00`).length, 0, "segunda chamada não cria outra consulta");
  assert.equal(outboxFor(encaixeId).length, 1, "sem notificação duplicada");
}

// ── 3. Encaixe em horário ocupado/bloqueado/passado: entrada intacta ────────
{
  await insertWaitlist("wait-2", "conflito");
  const clash = await sec({ action: "waitlist_book", id: "wait-2", startsAtLocal: `${D1}T10:30` });
  assert.equal(clash.status, 409, `conflito com consulta existente: ${JSON.stringify(clash.body)}`);
  assert.equal(waitlistRow("wait-2").status, "waiting", "falha não consome a entrada");
  assert.equal(appointmentsAt(`${D1}T10:30`).length, 0);

  const past = await sec({ action: "waitlist_book", id: "wait-2", startsAtLocal: "2020-01-01T10:00" });
  assert.equal(past.status, 400, "horário no passado recusado");
  assert.equal(waitlistRow("wait-2").status, "waiting");

  const invalid = await sec({ action: "waitlist_book", id: "wait-2", startsAtLocal: "amanhã" });
  assert.equal(invalid.status, 400);
  assert.equal(waitlistRow("wait-2").status, "waiting");

  // Depois das recusas, o encaixe em horário livre funciona (recuperação).
  const ok = await sec({ action: "waitlist_book", id: "wait-2", startsAtLocal: `${D2}T09:00` });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(waitlistRow("wait-2").status, "booked");
}

// ── 4. Fronteiras: outra clínica, entrada encerrada, inexistente ────────────
{
  await insertWaitlist("wait-3", "fronteira");
  assert.equal((await profB({ action: "waitlist_book", id: "wait-3", startsAtLocal: `${D2}T11:00` })).status, 404,
    "outra clínica não converte a entrada");
  assert.equal(waitlistRow("wait-3").status, "waiting");
  assert.equal((await sec({ action: "waitlist_status", id: "wait-3", status: "closed" })).status, 200);
  const closed = await sec({ action: "waitlist_book", id: "wait-3", startsAtLocal: `${D2}T11:00` });
  assert.equal(closed.status, 409, "entrada encerrada não vira consulta");
  assert.equal(appointmentsAt(`${D2}T11:00`).length, 0);
  assert.equal((await sec({ action: "waitlist_book", id: "wait-inexistente", startsAtLocal: `${D2}T11:00` })).status, 404);
}

// ── 5. Dia da consulta: chegada → encaminhar → concluir, sem duplicar ───────
{
  // O dia chegou: a consulta das 14:00 passa a ser de hoje (America/Recife).
  const todayRecife = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Recife" }).format(new Date());
  raw.prepare(`UPDATE appointments SET starts_at_local = ?, ends_at_local = ? WHERE id = ?`)
    .run(`${todayRecife}T14:00`, `${todayRecife}T15:00`, encaixeId);
  for (const status of ["checked_in", "in_care", "completed"]) {
    assert.equal((await sec({ action: "appointment_status", id: encaixeId, status })).status, 200, status);
    const repeat = await sec({ action: "appointment_status", id: encaixeId, status });
    assert.equal(repeat.status, 409, `repetir ${status} não duplica`);
    assert.equal(outboxFor(encaixeId, `appointment_${status}`).length, 1, `uma notificação de ${status}`);
  }
  const row = raw.prepare(`SELECT * FROM appointments WHERE id = ?`).get(encaixeId) as Row;
  assert.equal(row.status, "completed");
  assert.ok(row.checked_in_at && row.completed_at, "carimbos de chegada e conclusão gravados");
}

// ── 6. Falta e cancelamento liberam o horário para nova marcação ────────────
{
  // Falta só existe a partir do dia da consulta: registra-se depois da data (ontem) e a
  // linha volta ao horário original, para provar que a falta solta o horário e a trava dele.
  const futureFirst = await sec({ action: "appointment_status", id: firstId, status: "no_show" });
  assert.equal(futureFirst.status, 409, "falta em consulta futura é recusada");
  assert.equal((futureFirst.body as { code?: string }).code, "FUTURE_APPOINTMENT");
  const original = raw.prepare(`SELECT starts_at_local, ends_at_local FROM appointments WHERE id = ?`).get(firstId) as Row;
  const yesterdayRecife = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Recife" }).format(new Date(Date.now() - 24 * 3600 * 1000));
  raw.prepare(`UPDATE appointments SET starts_at_local = ?, ends_at_local = ? WHERE id = ?`)
    .run(`${yesterdayRecife}T10:00`, `${yesterdayRecife}T11:00`, firstId);
  const noShow = await sec({ action: "appointment_status", id: firstId, status: "no_show" });
  assert.equal(noShow.status, 200, JSON.stringify(noShow.body));
  raw.prepare(`UPDATE appointments SET starts_at_local = ?, ends_at_local = ? WHERE id = ?`)
    .run(original.starts_at_local, original.ends_at_local, firstId);
  const rebooked = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D1}T10:00`,
    guardianName: "Outro Responsável", guardianPhone: "+5587999991111", patientName: "Outra Criança",
  });
  assert.equal(rebooked.status, 200, "horário da falta volta a aceitar marcação");
  const secondId = appointmentsAt(`${D1}T10:00`).find((row) => row.id !== firstId)!.id;
  assert.equal((await sec({ action: "appointment_status", id: secondId, status: "cancelled" })).status, 200);
  const again = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D1}T10:00`,
    guardianName: "Terceiro Responsável", guardianPhone: "+5587999992222", patientName: "Terceira Criança",
  });
  assert.equal(again.status, 200, "horário cancelado volta a aceitar marcação");
}

// ── 7. Bloqueio: duplicar não cria dois; remover duas vezes não quebra ──────
{
  const block = { action: "create_block", startsAtLocal: `${D2}T18:00`, endsAtLocal: `${D2}T19:00`, reason: "Reunião" };
  assert.equal((await prof(block)).status, 200);
  const duplicate = await prof(block);
  const blocks = raw.prepare(`SELECT * FROM booking_blocks WHERE starts_at_local = ?`).all(`${D2}T18:00`) as Row[];
  assert.ok(duplicate.status === 409 || blocks.length === 1,
    `bloqueio duplicado não pode virar dois registros (status ${duplicate.status}, registros ${blocks.length})`);
  assert.equal((await prof({ action: "delete_block", id: blocks[0].id })).status, 200);
  assert.equal((await prof({ action: "delete_block", id: blocks[0].id })).status, 404,
    "segunda remoção responde 404 sem efeito");
}

raw.close();
console.log("✓ jornada da recepção: marcação sem duplicar, encaixe atômico da lista de espera (conflito/passado/outra clínica sem consumir a entrada), chegada→encaminhar→concluir, falta/cancelamento liberando horário e bloqueio sem duplicar");
