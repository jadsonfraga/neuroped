/**
 * Ciclo 2: envio por e-mail da caixa de saída operacional (notification_outbox)
 * pelo transporte Resend existente (functions/api/auth/_mailTransport.ts).
 *
 * Harness real: db/schema.d1.sql + todas as migrações (inclui 0031), middleware
 * e handlers reais de /api/operations e /api/public-booking. Só o `fetch` do
 * Resend é substituído, para provar os três estados:
 *   - não configurado → manual/pending_provider intacto, nenhuma chamada;
 *   - enviado        → delivered/email, 1 tentativa;
 *   - falha          → tentativas contadas, `failed` no limite, sem laço.
 * Também prova texto pt-BR em America/Sao_Paulo, nome da clínica/profissional,
 * link público sem token e que nenhum destinatário aparece em log.
 *
 * Rodar: node --import tsx tests/unit/operations-notification-email.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { onRequestPost as publicPost } from "../../functions/api/public-booking";
import { nowInProviderTimezone, sha256 } from "../../functions/api/operations/_core";
import {
  EMAIL_RECIPIENT_MAX_PER_HOUR,
  MAX_EMAIL_ATTEMPTS,
  formatPatientDateTime as fmt,
} from "../../functions/api/operations/_notificationDelivery";

// ── Captura de logs: nenhum destinatário pode aparecer ────────────────────
const logged: string[] = [];
for (const level of ["log", "info", "warn", "error", "debug"] as const) {
  const original = console[level].bind(console);
  console[level] = (...args: unknown[]) => {
    logged.push(args.map((item) => (item instanceof Error ? `${item.name}: ${item.message}` : typeof item === "string" ? item : JSON.stringify(item))).join(" "));
    if (level !== "error") original(...args);
  };
}

// ── 0. Formatação de data para a família ─────────────────────────────────
assert.equal(fmt("2026-10-02T14:00"), "sexta-feira, 02/10 às 14h00");
assert.equal(fmt("2026-10-03T09:05", "America/Recife"), "sábado, 03/10 às 09h05");
assert.equal(fmt("2026-10-02T13:00", "America/Manaus"), "sexta-feira, 02/10 às 14h00", "agenda em Manaus é mostrada no horário de Brasília");
assert.equal(fmt("2026-12-31T23:30", "America/Manaus"), "sexta-feira, 01/01 às 00h30");
assert.equal(fmt("inválido"), "inválido", "entrada inválida não some da mensagem");

// ── Banco real ────────────────────────────────────────────────────────────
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
const columns = (raw.prepare(`SELECT name FROM pragma_table_info('notification_outbox')`).all() as Array<{ name: string }>).map((row) => row.name);
for (const column of ["attempts", "last_attempt_at", "last_error"]) assert.ok(columns.includes(column), `0031 adiciona ${column}`);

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

const MAIL_ENV = {
  AUTH_PUBLIC_APP_URL: "https://app.neuroped.test/",
  AUTH_RESEND_API_KEY: "re_teste_sintetico",
  AUTH_EMAIL_FROM: "NeuroPed <agenda@neuroped.test>",
};
let mailEnv: Record<string, string> = {};
// Ambiente hostil: PUBLIC_SELF_BOOKING="on" não reabre autoagendamento.
const env = () => ({ DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY, PUBLIC_SELF_BOOKING: "on", ...mailEnv });

// ── Fetch do Resend simulado ──────────────────────────────────────────────
type Sent = { url: string; headers: Record<string, string>; body: any };
const sent: Sent[] = [];
let resendMode: "ok" | "fail" | "throw" = "ok";
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith("https://api.resend.com/")) return realFetch(input as never, init);
  sent.push({ url, headers: Object.fromEntries(new Headers(init?.headers).entries()), body: JSON.parse(String(init?.body)) });
  if (resendMode === "throw") throw new TypeError("network down");
  if (resendMode === "fail") return new Response(JSON.stringify({ message: "rejeitado" }), { status: 422 });
  return new Response(JSON.stringify({ id: "re_msg_1" }), { status: 200 });
}) as typeof fetch;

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
const sec = (body?: Record<string, unknown>) => call("sec-a", "operator", body);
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
const outboxFor = (appointmentId: string) =>
  raw.prepare(`SELECT * FROM notification_outbox WHERE appointment_id = ? ORDER BY created_at, rowid`).all(appointmentId) as Row[];
const lastOutbox = () => raw.prepare(`SELECT * FROM notification_outbox ORDER BY created_at DESC, rowid DESC LIMIT 1`).get() as Row;
const appointmentAt = (local: string) => (raw.prepare(`SELECT id FROM appointments WHERE starts_at_local = ?`).get(local) as Row).id as string;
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

// ── 1. NÃO CONFIGURADO: comportamento manual exatamente como antes ───────
{
  mailEnv = {};
  const created = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D}T09:00`,
    guardianName: "Resp Manual", guardianEmail: "manual.familia@example.test", guardianPhone: "+5511999990001", patientName: "Criança Manual",
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  const [row] = outboxFor(appointmentAt(`${D}T09:00`));
  assert.equal(row.channel, "manual");
  assert.equal(row.status, "pending_provider");
  assert.equal(row.attempts, 0, "sem transporte nenhuma tentativa é registrada");
  assert.equal(row.last_attempt_at, null);
  assert.equal(row.last_error, null);
  assert.equal(sent.length, 0, "sem transporte nenhuma chamada ao Resend");
  assert.equal(created.body.emailDelivery.active, false, "a Comunicação mostra envio manual");
  const note = created.body.notifications.find((item: any) => item.id === row.id);
  assert.equal(note.message, `Clínica Alfa agendou uma consulta com Dra. Alfa para ${fmt(`${D}T09:00`)}.`);
  assert.equal(note.recipient, "+5511999990001", "destinatário manual continua visível para a equipe");
  assert.equal(note.attempts, 0);
  const retry = await sec({ action: "notification_retry_email", id: row.id });
  assert.equal(retry.status, 409);
  assert.equal(retry.body.code, "EMAIL_NOT_CONFIGURED");
  // Chave sem remetente ou URL não liga o envio (fail-closed do transporte).
  mailEnv = { AUTH_RESEND_API_KEY: "re_x" };
  assert.equal((await sec()).body.emailDelivery.active, false);
}

// ── 2. CONFIGURADO + Resend OK: equipe cria → enviado ────────────────────
let sentApptId: string;
{
  mailEnv = { ...MAIL_ENV };
  resendMode = "ok";
  const before = sent.length;
  const created = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D}T10:00`,
    guardianName: "Resp Email", guardianEmail: "familia.email@example.test", guardianPhone: "+5511999990002", patientName: "Criança Email",
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  sentApptId = appointmentAt(`${D}T10:00`);
  const [row] = outboxFor(sentApptId);
  assert.equal(row.status, "delivered");
  assert.equal(row.channel, "email");
  assert.equal(row.attempts, 1);
  assert.equal(row.last_error, null);
  assert.ok(row.last_attempt_at);
  assert.equal(sent.length, before + 1);
  const mail = sent.at(-1)!;
  assert.equal(mail.url, "https://api.resend.com/emails");
  assert.equal(mail.headers.authorization, "Bearer re_teste_sintetico");
  assert.deepEqual(mail.body.to, ["familia.email@example.test"], "vai para o e-mail do responsável, não para o telefone");
  assert.equal(mail.body.from, "NeuroPed <agenda@neuroped.test>");
  assert.equal(mail.body.subject, "Consulta agendada — Clínica Alfa");
  assert.ok(mail.body.text.startsWith(`Clínica Alfa agendou uma consulta com Dra. Alfa para ${fmt(`${D}T10:00`)}.`), mail.body.text);
  assert.doesNotMatch(mail.body.text, /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, "sem ISO cru no texto");
  assert.equal(created.body.emailDelivery.active, true);
  const note = created.body.notifications.find((item: any) => item.id === row.id);
  assert.equal(note.status, "delivered");
  assert.equal(note.attempts, 1);
  assert.equal(note.emailEligible, true);
  assert.ok(!String(row.recipient_encrypted).includes("familia.email"), "destinatário continua cifrado em repouso");
  const again = await sec({ action: "notification_retry_email", id: row.id });
  assert.equal(again.status, 409, "mensagem já entregue não é reenviada");
  assert.equal(sent.length, before + 1);
}

// Remarcação e cancelamento pela equipe; confirmação; status fora do escopo.
{
  const before = sent.length;
  const moved = await sec({ action: "appointment_reschedule", id: sentApptId, startsAtLocal: `${D}T15:00` });
  assert.equal(moved.status, 200, JSON.stringify(moved.body));
  const reschedule = outboxFor(sentApptId).find((row) => row.template === "appointment_rescheduled")!;
  assert.equal(reschedule.status, "delivered");
  assert.equal(sent.at(-1)!.body.subject, "Consulta remarcada — Clínica Alfa");
  assert.ok(sent.at(-1)!.body.text.includes(`de ${fmt(`${D}T10:00`)} para ${fmt(`${D}T15:00`)}`));

  // Check-in só existe no dia da consulta: traz a consulta para hoje (fuso do
  // perfil) antes de registrar a chegada; o foco aqui é a notificação.
  const todayLocal = nowInProviderTimezone("America/Sao_Paulo").slice(0, 10);
  raw.prepare(`UPDATE appointments SET starts_at_local = ?, ends_at_local = ? WHERE id = ?`)
    .run(`${todayLocal}T15:00`, `${todayLocal}T16:00`, sentApptId);
  const checkin = await sec({ action: "appointment_status", id: sentApptId, status: "checked_in" });
  assert.equal(checkin.status, 200);
  const checkinRow = outboxFor(sentApptId).find((row) => row.template === "appointment_checked_in")!;
  assert.equal(checkinRow.status, "pending_provider", "check-in não vai por e-mail");
  assert.equal(checkinRow.attempts, 0);
  assert.equal(sent.length, before + 1);

  const cancelled = await sec({ action: "appointment_status", id: sentApptId, status: "cancelled" });
  assert.equal(cancelled.status, 200);
  const cancelRow = outboxFor(sentApptId).find((row) => row.template === "appointment_cancelled")!;
  assert.equal(cancelRow.status, "delivered");
  assert.equal(sent.at(-1)!.body.subject, "Consulta cancelada — Clínica Alfa");
  assert.ok(sent.at(-1)!.body.text.includes(`Clínica Alfa cancelou a consulta com Dra. Alfa de ${fmt(`${todayLocal}T15:00`)}.`));
}

// ── 3. Paciente: autoagendamento fechado; reserva histórica consulta/cancela ─
{
  const before = sent.length;
  const booked = await pub({
    action: "book", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, startsAtLocal: `${D}T11:00`,
    guardianName: "Resp Público", guardianEmail: "publico@example.test", guardianPhone: "11999998888",
    patientName: "Criança Pública", privacyAccepted: true,
  });
  assert.equal(booked.status, 403, JSON.stringify(booked.body));
  assert.equal(booked.body.code, "PUBLIC_SELF_BOOKING_DISABLED");
  assert.equal(sent.length, before, "pedido público fechado não envia e-mail");

  // Reserva já existente (criada pela recepção, com código da família):
  // consultar e cancelar seguem abertos e notificam; remarcar é fechado.
  const created = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D}T11:00`,
    guardianName: "Resp Público", guardianEmail: "publico@example.test", guardianPhone: "11999998888",
    patientName: "Criança Pública",
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  const apptId = appointmentAt(`${D}T11:00`);
  const token = "codigo-sintetico-da-reserva-historica-123456";
  raw.prepare(`UPDATE appointments SET booking_token_hash = ?, status = 'requested' WHERE id = ?`)
    .run(await sha256(token), apptId);

  const rescheduled = await pub({ action: "reschedule", token, startsAtLocal: `${D}T16:00` });
  assert.equal(rescheduled.status, 403, "remarcação pública fechada: só pela recepção");
  assert.equal(rescheduled.body.code, "PUBLIC_SELF_BOOKING_DISABLED");

  const managed = await pub({ action: "manage", token });
  assert.equal(managed.status, 200, "consultar reserva existente segue aberto");
  assert.equal(managed.body.appointment.startsAtLocal, `${D}T11:00`);

  const confirmed = await prof({ action: "appointment_status", id: apptId, status: "confirmed" });
  assert.equal(confirmed.status, 200);
  assert.equal(outboxFor(apptId).find((row) => row.template === "appointment_confirmed")!.status, "delivered");
  assert.equal(sent.at(-1)!.body.subject, "Consulta confirmada — Clínica Alfa");
  assert.ok(sent.at(-1)!.body.text.startsWith(`Sua consulta com Dra. Alfa (Clínica Alfa) de ${fmt(`${D}T11:00`)} está confirmada.`));
  assert.ok(!sent.at(-1)!.body.text.includes(token), "o código da reserva nunca vai no e-mail");

  const cancelled = await pub({ action: "cancel", token });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  assert.equal(outboxFor(apptId).find((row) => row.template === "booking_cancelled")!.status, "delivered");
  assert.equal(sent.at(-1)!.body.subject, "Reserva cancelada — Clínica Alfa");
}

// ── 4. Sem e-mail do responsável: continua manual ─────────────────────────
{
  const before = sent.length;
  const created = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D}T12:00`,
    guardianName: "Só Telefone", guardianPhone: "+5511999990003", patientName: "Criança Telefone",
  });
  assert.equal(created.status, 200);
  const [row] = outboxFor(appointmentAt(`${D}T12:00`));
  assert.equal(row.status, "pending_provider");
  assert.equal(row.channel, "manual");
  assert.equal(row.attempts, 0);
  assert.equal(sent.length, before);
  assert.equal(created.body.notifications.find((item: any) => item.id === row.id).emailEligible, false, "sem e-mail a UI não oferece envio por e-mail");
  const retry = await sec({ action: "notification_retry_email", id: row.id });
  assert.equal(retry.status, 409);
  assert.equal(retry.body.code, "NO_EMAIL");
  assert.equal((raw.prepare(`SELECT attempts FROM notification_outbox WHERE id = ?`).get(row.id) as Row).attempts, 0);
}

// ── 5. FALHA do Resend: tentativas contadas, limite, sem laço ─────────────
{
  resendMode = "fail";
  const before = sent.length;
  const created = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D}T13:00`,
    guardianName: "Resp Falha", guardianEmail: "falha.familia@example.test", patientName: "Criança Falha",
  });
  assert.equal(created.status, 200, "falha de e-mail não derruba o agendamento");
  const id = outboxFor(appointmentAt(`${D}T13:00`))[0].id as string;
  const state = () => raw.prepare(`SELECT status, channel, attempts, last_error FROM notification_outbox WHERE id = ?`).get(id) as Row;
  assert.deepEqual({ ...state() }, { status: "pending_provider", channel: "manual", attempts: 1, last_error: "provider_rejected" });
  assert.equal(sent.length, before + 1);

  const tooSoon = await sec({ action: "notification_retry_email", id });
  assert.equal(tooSoon.status, 409, "reenvio imediato é barrado pela janela de 1 minuto");
  assert.equal(tooSoon.body.code, "NOT_ELIGIBLE");
  assert.equal(sent.length, before + 1);

  const age = () => raw.prepare(`UPDATE notification_outbox SET last_attempt_at = ? WHERE id = ?`).run(new Date(Date.now() - 120_000).toISOString(), id);
  age();
  const second = await sec({ action: "notification_retry_email", id });
  assert.equal(second.status, 200);
  assert.deepEqual({ ...state() }, { status: "pending_provider", channel: "manual", attempts: 2, last_error: "provider_rejected" }, "recusa confirmada também conta tentativa");
  const note = second.body.notifications.find((item: any) => item.id === id);
  assert.equal(note.attempts, 2);
  assert.equal(note.lastError, "provider_rejected");

  resendMode = "fail";
  age();
  const third = await sec({ action: "notification_retry_email", id });
  assert.equal(third.status, 200);
  assert.equal(MAX_EMAIL_ATTEMPTS, 3);
  assert.deepEqual({ ...state() }, { status: "failed", channel: "manual", attempts: 3, last_error: "provider_rejected" }, "na última tentativa vira failed");

  age();
  const fourth = await sec({ action: "notification_retry_email", id });
  assert.equal(fourth.status, 409, "não tenta para sempre");
  assert.equal(sent.length, before + 3);

  const audit = raw.prepare(`SELECT metadata_json FROM operations_audit_log WHERE action = 'notification_retry_email' ORDER BY created_at, rowid`).all() as Row[];
  assert.deepEqual(audit.map((row) => JSON.parse(row.metadata_json).status), ["retry_pending", "failed"], "reenvio auditado com o resultado");

  // Depois da falha, a equipe ainda pode enviar manualmente.
  const manual = await sec({ action: "notification_status", id, status: "manual_sent" });
  assert.equal(manual.status, 200);
  assert.equal(state().status, "manual_sent");

  // Recuperação: falhou na criação, reenvio com Resend de volta entrega.
  resendMode = "fail";
  await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D}T14:00`,
    guardianName: "Resp Recupera", guardianEmail: "recupera.familia@example.test", patientName: "Criança Recupera",
  });
  const recoverId = outboxFor(appointmentAt(`${D}T14:00`))[0].id as string;
  raw.prepare(`UPDATE notification_outbox SET last_attempt_at = ? WHERE id = ?`).run(new Date(Date.now() - 120_000).toISOString(), recoverId);
  resendMode = "ok";
  const recovered = await sec({ action: "notification_retry_email", id: recoverId });
  assert.equal(recovered.status, 200);
  const recoveredRow = raw.prepare(`SELECT status, channel, attempts, last_error FROM notification_outbox WHERE id = ?`).get(recoverId) as Row;
  assert.deepEqual({ ...recoveredRow }, { status: "delivered", channel: "email", attempts: 2, last_error: null });

  // Estados terminais não regridem: mensagem já entregue por e-mail (ou já
  // marcada manualmente) não volta a `manual_sent`/`failed` por aba desatualizada.
  const regress = await sec({ action: "notification_status", id: recoverId, status: "manual_sent" });
  assert.equal(regress.status, 409);
  assert.equal(regress.body.code, "INVALID_TRANSITION");
  const failDelivered = await sec({ action: "notification_status", id: recoverId, status: "failed" });
  assert.equal(failDelivered.status, 409);
  assert.deepEqual(
    { ...(raw.prepare(`SELECT status, channel, attempts, last_error FROM notification_outbox WHERE id = ?`).get(recoverId) as Row) },
    { status: "delivered", channel: "email", attempts: 2, last_error: null },
    "linha entregue permanece intacta",
  );
  const again = await sec({ action: "notification_status", id, status: "failed" });
  assert.equal(again.status, 409, "manual_sent é terminal");
  assert.equal(state().status, "manual_sent");
  const unknown = await sec({ action: "notification_status", id: "ntf-inexistente", status: "manual_sent" });
  assert.equal(unknown.status, 404, "id inexistente continua 404");
}

// Se o provedor aceitou mas o recibo não foi gravado, a trava continua em D1.
for (const [mode, time, failReceipt] of [
  ["throw", "18:00", false],
  ["ok", "19:00", true],
] as const) {
  resendMode = mode;
  if (failReceipt) raw.exec(`CREATE TRIGGER fixture_fail_email_receipt BEFORE UPDATE OF status ON notification_outbox
    WHEN new.status = 'delivered' BEGIN SELECT RAISE(ABORT, 'synthetic receipt failure'); END;`);
  const before = sent.length;
  try {
    const created = await sec({
      action: "create_appointment", serviceId, startsAtLocal: `${D}T${time}`,
      guardianName: "Responsável sintético", guardianEmail: `incerto-${mode}@example.test`, patientName: "Criança teste de recibo",
    });
    assert.equal(created.status, 200);
    const id = outboxFor(appointmentAt(`${D}T${time}`))[0].id as string;
    const state = () => raw.prepare(`SELECT status, attempts, last_error FROM notification_outbox WHERE id = ?`).get(id) as Row;
    assert.deepEqual({ ...state() }, { status: "pending_provider", attempts: 1, last_error: "provider_outcome_unknown" });
    raw.prepare(`UPDATE notification_outbox SET last_attempt_at = ? WHERE id = ?`).run(new Date(Date.now() - 120_000).toISOString(), id);
    const attempts = await Promise.all([
      sec({ action: "notification_retry_email", id }),
      sec({ action: "notification_retry_email", id }),
      sec({ action: "notification_status", id, status: "manual_sent" }),
    ]);
    for (const retry of attempts) {
      assert.equal(retry.status, 409);
      assert.equal(retry.body.code, "EMAIL_OUTCOME_UNKNOWN");
    }
    assert.equal(sent.length, before + 1);
    // O código legado não distingue recusa de timeout: não deve voltar
    // a enviar só porque foi produzido por uma versão anterior.
    raw.prepare(`UPDATE notification_outbox SET last_error = 'provider_error' WHERE id = ?`).run(id);
    const legacy = await sec({ action: "notification_retry_email", id });
    assert.equal(legacy.status, 409);
    assert.equal(legacy.body.code, "EMAIL_OUTCOME_UNKNOWN");
    const configuredMail = mailEnv;
    mailEnv = {};
    try {
      const disabled = await sec({ action: "notification_retry_email", id });
      assert.equal(disabled.status, 409);
      assert.equal(disabled.body.code, "EMAIL_OUTCOME_UNKNOWN", "desativar o provedor não autoriza envio manual da mensagem incerta");
    } finally {
      mailEnv = configuredMail;
    }
    assert.equal(sent.length, before + 1);
  } finally {
    if (failReceipt) raw.exec("DROP TRIGGER fixture_fail_email_receipt");
    resendMode = "ok";
  }
}

// ── 5b. Teto por destinatário: o e-mail não sai, a reserva e a mensagem ficam ─
{
  resendMode = "ok";
  mailEnv = { ...MAIL_ENV };
  const D2 = day(16);
  const quotaRows = () => raw.prepare(`SELECT recipient_hash FROM notification_email_quota ORDER BY rowid`).all() as Row[];
  // Enche a janela da hora para o MESMO hash do primeiro envio (10 por hora).
  const fillHour = () => {
    const hash = quotaRows().at(-1)!.recipient_hash as string;
    const recent = new Date(Date.now() - 60_000).toISOString();
    const have = (raw.prepare(`SELECT COUNT(*) AS n FROM notification_email_quota WHERE recipient_hash = ?`).get(hash) as Row).n as number;
    for (let i = have; i < EMAIL_RECIPIENT_MAX_PER_HOUR; i += 1) {
      raw.prepare(`INSERT INTO notification_email_quota (recipient_hash, sent_at) VALUES (?, ?)`).run(hash, recent);
    }
  };

  // Agenda interna: criar/cancelar seguem funcionando, só o e-mail é contido.
  const first = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D2}T09:00`,
    guardianName: "Resp Teto", guardianEmail: "Bomba+1@Example.test", guardianPhone: "11999997777",
    patientName: "Criança Teto",
  });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  fillHour();
  const beforeSends = sent.length;
  const blockedBook = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D2}T10:00`,
    guardianName: "Resp Teto", guardianEmail: "bomba@example.test", guardianPhone: "11999997777",
    patientName: "Criança Teto",
  });
  assert.equal(blockedBook.status, 200, "o teto de e-mail nunca derruba o agendamento");
  assert.equal(sent.length, beforeSends, "variação do mesmo endereço (+etiqueta, caixa) divide o teto e não envia");
  const blockedRow = outboxFor(appointmentAt(`${D2}T10:00`))[0];
  assert.deepEqual(
    { status: blockedRow.status, channel: blockedRow.channel, attempts: blockedRow.attempts, last_error: blockedRow.last_error },
    { status: "pending_provider", channel: "manual", attempts: 0, last_error: "rate_limited" },
    "a mensagem fica na caixa de saída para envio manual, sem gastar tentativa",
  );
  const cancelled = await sec({ action: "appointment_status", id: appointmentAt(`${D2}T09:00`), status: "cancelled" });
  assert.equal(cancelled.status, 200, "cancelar segue funcionando com o teto estourado");
  assert.equal(sent.length, beforeSends, "e o e-mail de cancelamento também é contido");

  // Equipe: o reenvio manual NÃO pode parecer sucesso quando o e-mail não saiu.
  const retry = await sec({ action: "notification_retry_email", id: blockedRow.id });
  assert.equal(retry.status, 429, JSON.stringify(retry.body));
  assert.equal(retry.body.code, "EMAIL_RECIPIENT_LIMIT");
  assert.equal(sent.length, beforeSends);
  assert.equal(
    raw.prepare(`SELECT COUNT(*) AS n FROM operations_audit_log WHERE action = 'notification_retry_email' AND target_id = ?`).get(blockedRow.id)?.n,
    0,
    "reenvio recusado não é auditado como enviado",
  );
  const listed = await sec();
  assert.equal(listed.body.notifications.find((n: Row) => n.id === blockedRow.id).lastError, "rate_limited", "a equipe vê o motivo");

  // Janela livre: o mesmo reenvio manual passa e entrega.
  raw.exec(`DELETE FROM notification_email_quota`);
  const resent = await sec({ action: "notification_retry_email", id: blockedRow.id });
  assert.equal(resent.status, 200, JSON.stringify(resent.body));
  assert.equal(sent.length, beforeSends + 1);
  assert.equal((raw.prepare(`SELECT status FROM notification_outbox WHERE id = ?`).get(blockedRow.id) as Row).status, "delivered");
}

// ── 6. Isolamento: outra clínica não reenvia mensagem alheia ──────────────
{
  raw.prepare(`INSERT INTO users (id,name,email,role,is_active,created_at,updated_at) VALUES ('prof-b','Profissional Beta','prof-b@example.test','professional',1,?,?)`).run(now(), now());
  raw.prepare(`INSERT INTO clinics (id,slug,name,status,created_by_user_id,created_at,updated_at) VALUES ('clinic-beta','clinica-beta','Clínica Beta','active','prof-b',?,?)`).run(now(), now());
  raw.prepare(`INSERT INTO clinic_memberships (clinic_id,user_id,role,active,created_at,updated_at) VALUES ('clinic-beta','prof-b','owner',1,?,?)`).run(now(), now());
  const foreign = lastOutbox().id as string;
  const attempt = await call("prof-b", "professional", { action: "notification_retry_email", id: foreign });
  assert.equal(attempt.status, 404);
}


// ── 8. Aviso não gravado nunca vira sucesso silencioso (frente 3) ────────
// Se a caixa de saída falhar ao gravar, a ação da agenda NÃO pode concluir
// como se o aviso existisse: ou grava os dois, ou nenhum (sem duplicar na
// repetição depois da recuperação).
{
  mailEnv = {};
  const D3 = day(20);
  const base = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D3}T09:00`,
    guardianName: "Resp Atomico", guardianPhone: "+5511999990010", patientName: "Criança Atomica",
  });
  assert.equal(base.status, 200, JSON.stringify(base.body));
  const baseId = appointmentAt(`${D3}T09:00`);
  assert.equal(outboxFor(baseId).length, 1);
  // Check-in só existe no dia da consulta: a consulta-base vai para hoje (fuso do
  // perfil), para que a falha abaixo venha da caixa de saída, não da trava de data.
  const baseTodayLocal = `${nowInProviderTimezone("America/Sao_Paulo").slice(0, 10)}T09:00`;
  raw.prepare(`UPDATE appointments SET starts_at_local = ?, ends_at_local = ? WHERE id = ?`)
    .run(baseTodayLocal, baseTodayLocal.replace("T09:00", "T10:00"), baseId);

  raw.exec(`CREATE TRIGGER fail_outbox_insert BEFORE INSERT ON notification_outbox
            BEGIN SELECT RAISE(ABORT, 'caixa de saida indisponivel (ficticio)'); END`);
  try {
    const created = await sec({
      action: "create_appointment", serviceId, startsAtLocal: `${D3}T10:00`,
      guardianName: "Resp Sem Aviso", guardianPhone: "+5511999990011", patientName: "Criança Sem Aviso",
    });
    assert.notEqual(created.status, 200, "criar sem gravar o aviso não pode parecer sucesso");
    assert.equal(
      raw.prepare(`SELECT COUNT(*) AS n FROM appointments WHERE starts_at_local = ?`).get(`${D3}T10:00`)?.n,
      0, "consulta sem aviso persistido não fica gravada pela metade",
    );

    const status = await sec({ action: "appointment_status", id: baseId, status: "checked_in" });
    assert.notEqual(status.status, 200, "mudar status sem gravar o aviso não pode parecer sucesso");
    assert.notEqual((status.body as { code?: string }).code, "FUTURE_APPOINTMENT", "a recusa vem do aviso não gravado, não da data");
    assert.equal(
      (raw.prepare(`SELECT status FROM appointments WHERE id = ?`).get(baseId) as Row).status,
      "confirmed", "status não muda se o aviso não foi gravado",
    );

    const moved = await sec({ action: "appointment_reschedule", id: baseId, startsAtLocal: `${D3}T11:00` });
    assert.notEqual(moved.status, 200, "remarcar sem gravar o aviso não pode parecer sucesso");
    assert.equal(
      (raw.prepare(`SELECT starts_at_local FROM appointments WHERE id = ?`).get(baseId) as Row).starts_at_local,
      baseTodayLocal, "horário não muda se o aviso não foi gravado",
    );
  } finally {
    raw.exec(`DROP TRIGGER fail_outbox_insert`);
  }

  // Recuperação: repetir a ação grava uma vez só, com um único aviso.
  const created = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D3}T10:00`,
    guardianName: "Resp Sem Aviso", guardianPhone: "+5511999990011", patientName: "Criança Sem Aviso",
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  assert.equal(outboxFor(appointmentAt(`${D3}T10:00`)).length, 1, "um aviso, sem duplicidade");

  const status = await sec({ action: "appointment_status", id: baseId, status: "checked_in" });
  assert.equal(status.status, 200, JSON.stringify(status.body));
  const repeat = await sec({ action: "appointment_status", id: baseId, status: "checked_in" });
  assert.equal(repeat.status, 409, "repetir a transição não duplica o aviso");
  assert.equal(
    outboxFor(baseId).filter((row) => row.template === "appointment_checked_in").length, 1,
  );
}

// UI honesta também para o erro legado: `provider_error` antigo pode ter sido
// aceito pelo provedor; a tela não pode oferecer reenvio/marcar enviada como
// se fosse pendente comum (o servidor já bloqueia com 409).
{
  const agenda = readFileSync("client/src/pages/agenda.tsx", "utf8");
  assert.match(agenda, /provider_error/, "tela reconhece o resultado incerto legado");
}

// ── 7. Nenhum destinatário em log ─────────────────────────────────────────
{
  const joined = logged.join("\n");
  for (const secret of ["manual.familia@", "familia.email@", "publico@example", "falha.familia@", "recupera.familia@", "bomba@", "Bomba+1@", "5511999990", "11999998888", "11999997777"]) {
    assert.ok(!joined.includes(secret), `log não pode conter destinatário (${secret})`);
  }
  assert.ok(joined.includes("[mail] delivery failed"), "a falha é logada só com status");
}

globalThis.fetch = realFetch;
console.log(`operations-notification-email: não configurado manual, enviado, falha com limite de ${MAX_EMAIL_ATTEMPTS} tentativas, autoagendamento fechado, reserva histórica e equipe, pt-BR/Brasília e logs sem destinatário OK`);
