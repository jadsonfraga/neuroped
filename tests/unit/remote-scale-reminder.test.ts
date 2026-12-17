/**
 * remote-scale-reminder.test.ts — lembrete por e-mail de questionário remoto
 * pendente (lacuna 7, migração 0050). Dados 100% sintéticos, banco em memória,
 * provedor de e-mail substituído por um fetch local (nenhum envio real).
 *
 * Provado:
 *  1. flag DESLIGADA: o campo de e-mail é ignorado (nada guardado), a lista não
 *     ganha campos novos e nenhum e-mail sai — o convite remoto segue igual;
 *  2. flag LIGADA: só respondente família; e-mail inválido recusado sem criar
 *     convite; o e-mail fica cifrado; vence na metade da validade;
 *  3. antes do vencimento nada sai; vencido, sai UM e-mail sem link, sem token,
 *     sem nome da escala, sem id/nome do paciente e sem resultado;
 *  4. sem reenvio: abrir a lista de novo não repete; recusa vira 'failed' e
 *     incerteza vira 'uncertain', ambos sem repetir;
 *  5. convite respondido, revogado ou vencido cancela o lembrete sem enviar;
 *  6. sem transporte de e-mail configurado nada é reservado nem gasto;
 *  7. a varredura de uma clínica nunca envia lembrete de outra.
 *
 * Rodar: node --import tsx tests/unit/remote-scale-reminder.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import {
  onRequestGet as listInvitations,
  onRequestPatch as patchInvitation,
  onRequestPost as createInvitation,
} from "../../functions/api/live/scale-invitations/index";
import { reminderDueAt, sweepDueScaleReminders } from "../../functions/api/scale/_reminders";

class Stmt {
  constructor(readonly db: Database.Database, readonly sql: string, readonly values: unknown[] = []) {}
  bind(...values: unknown[]) { return new Stmt(this.db, this.sql, values); }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.values) as T | undefined) ?? null; }
  async all<T>() { return { success: true, results: this.db.prepare(this.sql).all(...this.values) as T[], meta: {} }; }
  async run() { return { success: true, meta: { changes: this.db.prepare(this.sql).run(...this.values).changes } }; }
}
class Db {
  constructor(private readonly db: Database.Database) {}
  prepare(sql: string) { return new Stmt(this.db, sql); }
  async batch(statements: Stmt[]) {
    return this.db.transaction(() => statements.map((s) => ({ success: true, meta: { changes: s.db.prepare(s.sql).run(...s.values).changes } })))();
  }
}

const sqlite = new Database(":memory:");
sqlite.pragma("foreign_keys = ON");
sqlite.exec(`
  CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL);
  CREATE TABLE clinics (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', timezone TEXT);
  CREATE TABLE clinic_memberships (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
  CREATE TABLE billing_customers (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, status TEXT NOT NULL, trial_ends_at TEXT, grace_ends_at TEXT);
  CREATE TABLE billing_subscriptions (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL, plan_id TEXT, status TEXT NOT NULL, updated_at TEXT NOT NULL);
  CREATE TABLE live_patients (id TEXT PRIMARY KEY, clinic_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active');
  CREATE TABLE saas_audit_log (id TEXT PRIMARY KEY, clinic_id TEXT, actor_user_id TEXT NOT NULL, action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT, metadata_json TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
`);
sqlite.exec(readFileSync("db/migrations/0021_remote_scale_response.sql", "utf8"));
sqlite.exec(readFileSync("db/migrations/0023_public_submission_audit.sql", "utf8"));
sqlite.exec(readFileSync("db/migrations/0050_scale_invitation_reminders.sql", "utf8"));

const CLINIC_A = "clinic-a-synthetic";
const CLINIC_B = "clinic-b-synthetic";
const PATIENT_A = "patient-a-synthetic";
const PATIENT_B = "patient-b-synthetic";
const nowIso = new Date().toISOString();
const future = new Date(Date.now() + 7 * 86_400_000).toISOString();
for (const [clinic, patient, professional, tag] of [
  [CLINIC_A, PATIENT_A, "prof-a", "A"],
  [CLINIC_B, PATIENT_B, "prof-b", "B"],
] as const) {
  sqlite.prepare("INSERT INTO users VALUES (?, ?, ?, 'professional')").run(professional, `${professional}@example.test`, `Prof ${tag}`);
  sqlite.prepare("INSERT INTO clinics VALUES (?, ?, ?, 'active', 'America/Recife')").run(clinic, `Clínica Sintética ${tag}`, clinic);
  sqlite.prepare("INSERT INTO clinic_memberships VALUES (?, ?, ?, 'professional', 1, ?)").run(`m-${tag}`, clinic, professional, nowIso);
  sqlite.prepare("INSERT INTO billing_customers VALUES (?, ?, 'trial', ?, NULL)").run(`c-${tag}`, clinic, future);
  sqlite.prepare("INSERT INTO live_patients VALUES (?, ?, 'active')").run(patient, clinic);
}

const db = new Db(sqlite) as unknown as D1Database;
const baseEnv = {
  DB: db,
  CLINICAL_LIVE_ENABLED: "true",
  CLINICAL_DATA_KEY: "production-readiness-data-key-0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  CLINICAL_DATA_KEY_ID: "k-test-2026-12-16",
  CLINICAL_INDEX_KEY: "production-readiness-index-key-9876543210-ZYXWVUTSRQPONMLKJIHGFEDCBA",
  AUTH_PUBLIC_APP_URL: "https://neuroped.example",
  AUTH_RESEND_API_KEY: "re_test_sintetico",
  AUTH_EMAIL_FROM: "NeuroPed <no-reply@neuroped.example>",
};
let env: Record<string, unknown> = { ...baseEnv };

// Provedor de e-mail local: registra o que sairia; nenhuma rede.
const sent: Array<{ to: string[]; subject: string; text: string }> = [];
let providerMode: "ok" | "reject" | "throw" = "ok";
globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
  if (providerMode === "throw") throw new TypeError("rede sintética indisponível");
  sent.push(JSON.parse(String(init?.body)));
  return new Response("{}", { status: providerMode === "ok" ? 200 : 422 });
}) as typeof fetch;

function ctx(method: string, user: string, body?: unknown, query = "") {
  return {
    env,
    data: { authUser: { id: user, email: `${user}@example.test`, name: user, role: "professional", mustChangePassword: false } },
    params: {},
    request: new Request(`https://neuroped.example/api/live/scale-invitations${query}`, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }),
  } as never;
}
const listA = async () => {
  const res = await listInvitations(ctx("GET", "prof-a", undefined, `?clinicId=${CLINIC_A}&patientId=${PATIENT_A}`));
  assert.equal(res.status, 200);
  return JSON.parse(await res.text()) as { data: Array<Record<string, any>>; reminderEnabled?: boolean };
};
const create = async (extra: Record<string, unknown>, scaleId = "q-chat-10", respondentKind = "family") => {
  const res = await createInvitation(ctx("POST", "prof-a", { clinicId: CLINIC_A, patientId: PATIENT_A, respondentKind, scaleId, ...extra }));
  return { status: res.status, body: JSON.parse(await res.text()) as Record<string, any> };
};
const reminderRow = (id: string) =>
  sqlite.prepare("SELECT * FROM live_scale_invitation_reminders WHERE invitation_id = ?").get(id) as Record<string, any> | undefined;
const makeDue = (id: string) =>
  sqlite.prepare("UPDATE live_scale_invitation_reminders SET due_at = ? WHERE invitation_id = ?").run(new Date(Date.now() - 1000).toISOString(), id);
const EMAIL = "familia.sintetica@example.test";

// ── 1. Flag DESLIGADA: nada muda ─────────────────────────────────────────────
{
  const created = await create({ reminderEmail: EMAIL });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal("reminderScheduled" in created.body, false);
  assert.equal(reminderRow(created.body.id), undefined, "sem a flag nada é guardado");
  const list = await listA();
  assert.equal("reminderEnabled" in list, false);
  assert.equal(list.data.some((item) => "reminder" in item), false);
  assert.equal((await sweepDueScaleReminders(db, env as never, CLINIC_A)).sent, 0);
  assert.equal(sent.length, 0);
}

env = { ...baseEnv, SCALE_INVITE_REMINDER_ENABLED: "true" };

// ── 2. Flag LIGADA: validações e gravação cifrada ───────────────────────────
let familyInvite = "";
{
  const before = (sqlite.prepare("SELECT COUNT(*) AS n FROM live_scale_invitations").get() as { n: number }).n;
  const teen = await create({ reminderEmail: EMAIL }, "gad7ped", "patient");
  assert.equal(teen.status, 400);
  assert.equal(teen.body.code, "REMINDER_FAMILY_ONLY");
  const invalid = await create({ reminderEmail: "nao-e-email" });
  assert.equal(invalid.status, 400);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM live_scale_invitations").get() as { n: number }).n, before,
    "recusa não cria convite");
  const noEmail = await create({});
  assert.equal(noEmail.status, 201);
  assert.equal(reminderRow(noEmail.body.id), undefined, "sem e-mail digitado não há lembrete");

  const created = await create({ reminderEmail: EMAIL });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.reminderScheduled, true);
  familyInvite = created.body.id;
  const row = reminderRow(familyInvite)!;
  assert.equal(row.status, "scheduled");
  assert.equal(JSON.stringify(row).includes("familia.sintetica"), false, "e-mail nunca em claro no banco");
  const inv = sqlite.prepare("SELECT created_at, expires_at FROM live_scale_invitations WHERE id = ?").get(familyInvite) as Record<string, string>;
  assert.equal(row.due_at, reminderDueAt(new Date(inv.created_at), new Date(inv.expires_at)));
  assert.equal(Date.parse(row.due_at) - Date.parse(inv.created_at), 24 * 3_600_000, "vence na metade das 48 h");
  const list = await listA();
  assert.equal(list.reminderEnabled, true);
  assert.equal(list.data.find((i) => i.invitationId === familyInvite)?.reminder?.status, "scheduled");
  assert.equal(sent.length, 0, "antes do vencimento nada sai");
}

// ── 3. Vencido: UM e-mail mínimo; abrir de novo não repete ──────────────────
{
  makeDue(familyInvite);
  await listA();
  assert.equal(sent.length, 1);
  const mail = sent[0];
  assert.deepEqual(mail.to, [EMAIL]);
  assert.match(mail.subject, /Lembrete: questionário pendente — Clínica Sintética A/);
  for (const forbidden of ["Q-CHAT", "q-chat", PATIENT_A, familyInvite, "escala.html", "token", "http"]) {
    assert.equal(`${mail.subject}\n${mail.text}`.includes(forbidden), false, `e-mail não contém ${forbidden}`);
  }
  assert.match(mail.text, /não contém resultados/);
  assert.match(mail.text, /peça um novo à recepção/);
  assert.equal(reminderRow(familyInvite)!.status, "sent");
  await listA();
  await listA();
  assert.equal(sent.length, 1, "sem reenvio");
  assert.equal((await listA()).data.find((i) => i.invitationId === familyInvite)?.reminder?.status, "sent");
}

// ── 4. Recusa e incerteza não se repetem ────────────────────────────────────
{
  const rejected = (await create({ reminderEmail: EMAIL })).body.id as string;
  makeDue(rejected);
  providerMode = "reject";
  await listA();
  assert.equal(reminderRow(rejected)!.status, "failed");
  const unknown = (await create({ reminderEmail: EMAIL })).body.id as string;
  makeDue(unknown);
  providerMode = "throw";
  await listA();
  assert.equal(reminderRow(unknown)!.status, "uncertain");
  providerMode = "ok";
  const before = sent.length;
  await listA();
  assert.equal(sent.length, before, "falha/incerteza nunca reenviam");
}

// ── 5. Revogado, respondido ou vencido cancela sem enviar ───────────────────
{
  const revoked = (await create({ reminderEmail: EMAIL })).body.id as string;
  const res = await patchInvitation(ctx("PATCH", "prof-a", { clinicId: CLINIC_A, patientId: PATIENT_A, action: "revoke", invitationId: revoked }));
  assert.equal(res.status, 200);
  makeDue(revoked);
  const answered = (await create({ reminderEmail: EMAIL })).body.id as string;
  sqlite.prepare("UPDATE live_scale_invitations SET status = 'submitted' WHERE id = ?").run(answered);
  makeDue(answered);
  const expired = (await create({ reminderEmail: EMAIL })).body.id as string;
  sqlite.prepare("UPDATE live_scale_invitations SET expires_at = ? WHERE id = ?").run(new Date(Date.now() - 1000).toISOString(), expired);
  makeDue(expired);
  const before = sent.length;
  await listA();
  assert.equal(sent.length, before);
  for (const id of [revoked, answered, expired]) assert.equal(reminderRow(id)!.status, "cancelled", id);
}

// ── 6. Sem transporte de e-mail nada é reservado ────────────────────────────
{
  const id = (await create({ reminderEmail: EMAIL })).body.id as string;
  makeDue(id);
  env = { ...baseEnv, SCALE_INVITE_REMINDER_ENABLED: "true", AUTH_RESEND_API_KEY: "" };
  const before = sent.length;
  await listA();
  assert.equal(sent.length, before);
  assert.equal(reminderRow(id)!.status, "scheduled", "sem transporte o lembrete não é gasto");
  env = { ...baseEnv, SCALE_INVITE_REMINDER_ENABLED: "true" };
  sqlite.prepare("UPDATE live_scale_invitation_reminders SET status = 'cancelled' WHERE invitation_id = ?").run(id);
}

// ── 7. Uma clínica não envia lembrete de outra ──────────────────────────────
{
  const id = (await create({ reminderEmail: EMAIL })).body.id as string;
  makeDue(id);
  const before = sent.length;
  const outcome = await sweepDueScaleReminders(db, env as never, CLINIC_B);
  assert.equal(outcome.sent, 0);
  assert.equal(sent.length, before);
  assert.equal(reminderRow(id)!.status, "scheduled");
}

// Ligada em produção por decisão do titular (17/12/2026), só pelo wrangler.toml.
assert.match(readFileSync("wrangler.toml", "utf8"), /^SCALE_INVITE_REMINDER_ENABLED = "true"$/m);
console.log("remote-scale-reminder: OK");
