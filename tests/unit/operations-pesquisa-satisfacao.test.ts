/**
 * Pesquisa curta pós-consulta (lacuna 21). Dados 100% sintéticos, banco
 * descartável em memória, nenhum envio real.
 *
 * Provado:
 * - flag DESLIGADA: a mensagem de conclusão sai idêntica, nada é gravado, o
 *   painel não ganha campo e o endpoint público responde 404;
 * - flag LIGADA: só a conclusão ganha o link; token só como hash; responde
 *   uma vez; comentário cifrado; nada vira avaliação pública;
 * - o resumo é só do profissional (recepção não recebe), sem índice calculado;
 * - link vencido responde 410; cancelamento não gera pesquisa.
 *
 * Rodar: node --import tsx tests/unit/operations-pesquisa-satisfacao.test.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { onRequestGet as publicGet, onRequestPost as publicPost } from "../../functions/api/public-satisfaction";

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

let flagOn = false;
async function call(userId: string, role: string, body?: Record<string, unknown>) {
  const method = body ? "POST" : "GET";
  const context = {
    request: new Request("https://neuroped.test/api/operations", {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY, ...(flagOn ? { SATISFACTION_SURVEY_ENABLED: "true" } : {}) },
    data: { authUser: { id: userId, email: `${userId}@example.test`, name: userId, role, mustChangePassword: false } },
  } as any;
  context.next = async () => (method === "GET" ? opsGet(context) : opsPost(context));
  const response = await opsMiddleware(context);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
const prof = (body?: Record<string, unknown>) => call("prof-a", "professional", body);
const sec = (body?: Record<string, unknown>) => call("sec-a", "operator", body);


type Row = Record<string, any>;

// ── Preparação ───────────────────────────────────────────────────────────────
const serviceRes = await prof({ action: "create_service", name: "Consulta", durationMinutes: 60, priceCents: 80000 });
assert.equal(serviceRes.status, 200);
assert.equal((await prof({
  action: "upsert_profile", displayName: "Dra. Alfa", specialty: "Neuropediatria",
  slug: "dra-alfa", timezone: "America/Recife", bookingEnabled: true,
})).status, 200);
const serviceId = (raw.prepare(`SELECT id FROM booking_services WHERE clinic_id = 'clinic-alfa'`).get() as Row).id as string;
const D0 = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);

async function completed(startsAtLocal: string): Promise<{ id: string; body: Row }> {
  const res = await sec({
    action: "create_appointment", serviceId, startsAtLocal,
    guardianName: "Responsável Sintético", guardianPhone: "+5587999990000",
    guardianEmail: "familia.sintetica@example.test", patientName: "Criança Sintética",
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const id = (raw.prepare(`SELECT id FROM appointments WHERE starts_at_local = ?`).get(startsAtLocal) as Row).id as string;
  // Atendimento só no dia da consulta: traz a consulta sintética para hoje
  // (fuso da clínica) já em atendimento, e conclui pela API real.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Recife" }).format(new Date());
  raw.prepare(`UPDATE appointments SET starts_at_local = ?, ends_at_local = ?, status = 'in_care' WHERE id = ?`)
    .run(`${today}T${startsAtLocal.slice(11)}`, `${today}T${String(Number(startsAtLocal.slice(11, 13)) + 1).padStart(2, "0")}:00`, id);
  const step = await sec({ action: "appointment_status", id, status: "completed" });
  assert.equal(step.status, 200, JSON.stringify(step.body));
  return { id, body: step.body };
}
const completionMessage = (body: Row, id: string) =>
  (body.notifications as Row[]).find((n) => n.template === "appointment_completed" && n.appointmentId === id)?.message as string;
const surveys = (id: string) => raw.prepare(`SELECT * FROM appointment_satisfaction_surveys WHERE appointment_id = ?`).all(id) as Row[];
const linkToken = (message: string) => /pesquisa\.html#([A-Za-z0-9_-]{43})/.exec(message)?.[1] ?? null;
async function publicCall(method: "GET" | "POST", token: string | null, body?: unknown, enabled = true) {
  const context = {
    request: new Request("https://neuroped.test/api/public-satisfaction", {
      method,
      headers: { ...(token === null ? {} : { Authorization: `Pesquisa ${token}` }), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY, ...(enabled ? { SATISFACTION_SURVEY_ENABLED: "true" } : {}) },
  } as any;
  const response = method === "GET" ? await publicGet(context) : await publicPost(context);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, text };
}
const answer = { receptionRating: 5, clarityRating: 4, recommendScore: 9, comment: "Comentário sintético sobre a espera." };

// ── 1. Flag DESLIGADA ────────────────────────────────────────────────────────
{
  const { id, body } = await completed(`${D0}T08:00`);
  const message = completionMessage(body, id);
  assert.match(message, /^Atualização da consulta .*: status completed\.$/, message);
  assert.equal(surveys(id).length, 0);
  assert.equal("satisfaction" in (await prof(undefined)).body, false);
  assert.equal((await publicCall("GET", "a".repeat(43), undefined, false)).status, 404);
  assert.equal((await publicCall("POST", "a".repeat(43), answer, false)).status, 404);
}

flagOn = true;

// ── 2. Flag LIGADA: link na conclusão, token só como hash ───────────────────
let token: string;
let aptId: string;
{
  const { id, body } = await completed(`${D0}T10:00`);
  aptId = id;
  const message = completionMessage(body, id);
  assert.match(message, /https:\/\/neuroped\.test\/pesquisa\.html#[A-Za-z0-9_-]{43}/);
  assert.match(message, /opcional e não muda nada no acompanhamento/);
  token = linkToken(message)!;
  const rows = surveys(id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].token_hash, createHash("sha256").update(token).digest("hex"));
  assert.equal(JSON.stringify(rows).includes(token), false);
  const profDash = await prof(undefined);
  assert.equal(profDash.body.satisfaction.sent >= 1, true);
  assert.equal(profDash.body.satisfaction.answered, 0);
  assert.equal("satisfaction" in (await sec(undefined)).body, false, "recepção não recebe o resumo");
}

// ── 3. Página pública: responde uma vez, valida, cifra, não vira avaliação ──
{
  const view = await publicCall("GET", token);
  assert.equal(view.status, 200, view.text);
  assert.deepEqual(view.body, { state: "open", clinic: "Clínica clinica-alfa" });
  for (const bad of [{}, { ...answer, receptionRating: 6 }, { ...answer, recommendScore: 11 }, { ...answer, clarityRating: 0 }, { ...answer, comment: "x".repeat(601) }]) {
    assert.equal((await publicCall("POST", token, bad)).status, 400, JSON.stringify(bad).slice(0, 60));
  }
  const saved = await publicCall("POST", token, answer);
  assert.equal(saved.status, 201, saved.text);
  assert.equal((await publicCall("POST", token, answer)).status, 409, "responde uma única vez");
  assert.equal((await publicCall("GET", token)).body.state, "answered");
  const row = surveys(aptId)[0];
  assert.equal(row.reception_rating, 5);
  assert.equal(row.recommend_score, 9);
  assert.equal(String(row.comment_encrypted).includes("Comentário sintético"), false, "comentário cifrado");
  assert.equal((raw.prepare(`SELECT COUNT(*) AS n FROM appointment_reviews`).get() as Row).n, 0, "nada vira avaliação pública");
  const dash = await prof(undefined);
  assert.equal(dash.body.satisfaction.answered, 1);
  assert.equal(dash.body.satisfaction.receptionAverage, 5);
  assert.equal(dash.body.satisfaction.clarityAverage, 4);
  assert.equal(dash.body.satisfaction.recommendCounts[9], 1);
  assert.equal(dash.body.satisfaction.recommendCounts.length, 11);
  assert.equal(dash.body.satisfaction.recentComments[0].comment, answer.comment);
}

// ── 4. Credencial inválida, link vencido, cancelamento ──────────────────────
{
  assert.equal((await publicCall("GET", null)).status, 410);
  assert.equal((await publicCall("GET", "b".repeat(43))).status, 410);
  const { id, body } = await completed(`${D0}T13:00`);
  const t = linkToken(completionMessage(body, id))!;
  raw.prepare(`UPDATE appointment_satisfaction_surveys SET expires_at = ? WHERE appointment_id = ?`).run(new Date(Date.now() - 1000).toISOString(), id);
  assert.equal((await publicCall("GET", t)).status, 410);
  assert.equal((await publicCall("POST", t, answer)).status, 410);
  const cancelRes = await sec({
    action: "create_appointment", serviceId, startsAtLocal: `${D0}T15:00`,
    guardianName: "Responsável Sintético", guardianPhone: "+5587999990000", patientName: "Criança Sintética",
  });
  assert.equal(cancelRes.status, 200);
  const cancelId = (raw.prepare(`SELECT id FROM appointments WHERE starts_at_local = ?`).get(`${D0}T15:00`) as Row).id as string;
  assert.equal((await sec({ action: "appointment_status", id: cancelId, status: "cancelled" })).status, 200);
  assert.equal(surveys(cancelId).length, 0, "cancelamento não gera pesquisa");
}

// ── 5. Travas estáticas ──────────────────────────────────────────────────────
{
  // Ligada em produção por decisão do titular (17/12/2026): só pelo wrangler.toml,
  // com valor exato "true"; o workflow de deploy não injeta a flag por fora.
  const deploy = readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8");
  assert.doesNotMatch(deploy, /SATISFACTION_SURVEY_ENABLED\s*[:=]/, "flag não é injetada pelo workflow");
  assert.match(readFileSync("wrangler.toml", "utf8"), /^SATISFACTION_SURVEY_ENABLED = "true"$/m);
}

console.log("operations-pesquisa-satisfacao: OK");
