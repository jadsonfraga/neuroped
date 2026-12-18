/**
 * Agenda da recepção — importação dos agendamentos do BoaConsulta (CSV) e
 * relatório mensal. Harness real (schema + todas as migrações, middleware e
 * handler). CSV e pessoas 100% fictícios.
 *
 * Rodar: node --import tsx tests/unit/reception-agenda-importacao.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { nowInProviderTimezone } from "../../functions/api/operations/_core";
import { addDaysToLocalDate } from "../../shared/operations";
import { parseBoaConsultaAppointments, parseCsv, parseDate, parseStatus, parseTime } from "../../shared/receptionImport";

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

// ── 1. Leitura do CSV ───────────────────────────────────────────────────────
assert.deepEqual(parseCsv('a;b\r\n"x; y";"aspas ""duplas"""\n\n'), [["a", "b"], ["x; y", 'aspas "duplas"']]);
assert.deepEqual(parseCsv("a,b\n1,2"), [["a", "b"], ["1", "2"]], "vírgula quando é o separador do cabeçalho");
assert.equal(parseDate("02/05/2019"), "2019-05-02");
assert.equal(parseDate("2019-05-02 10:00"), "2019-05-02");
assert.equal(parseDate("31/02/2019"), "", "data inexistente");
assert.equal(parseDate("2/5/19"), "", "ano sem século é recusado");
assert.equal(parseTime("14h30"), "14:30");
assert.equal(parseTime("9:05:00"), "09:05");
assert.equal(parseTime("14h"), "14:00");
assert.equal(parseTime("25:00"), "");
assert.equal(parseStatus("Não compareceu"), "no_show");
assert.equal(parseStatus("Atendido"), "completed");
assert.equal(parseStatus("CONFIRMADA"), "confirmed");
assert.equal(parseStatus("Agendado"), "requested");
assert.equal(parseStatus("Desmarcado pelo paciente"), "cancelled");
assert.equal(parseStatus(""), null);
assert.equal(parseStatus("em análise"), "unknown");

const NOW = nowInProviderTimezone("America/Recife");
const TODAY = NOW.slice(0, 10);
const br = (date: string) => date.split("-").reverse().join("/");
const FUT1 = addDaysToLocalDate(TODAY, 10);
const FUT2 = addDaysToLocalDate(TODAY, 11);
const PAST = addDaysToLocalDate(TODAY, -10);
const csv = [
  "Data;Hora;Paciente;Responsável;Celular;Situação;Tipo de consulta;Data de nascimento;Convênio;Cidade;Observação",
  `${br(FUT1)};09:00;Ana Fictícia;Resp. Ana;(87) 90000-0201;;Retorno;02/05/2019;Plano Fictício;Petrolina;não usar`,
  `${br(FUT1)};10:00;Bruno Fictício;Resp. Bruno;(87) 90000-0202;Confirmado;Primeira consulta;;Particular;;`,
  `${br(PAST)};09:00;Carla Fictícia;Resp. Carla;(87) 90000-0203;Atendido;Retorno;;;Juazeiro;`,
  `${br(PAST)};10:00;Davi Fictício;Resp. Davi;(87) 90000-0204;;Retorno;;;;`,
  `${br(FUT2)};09:00;Eva Fictícia;Resp. Eva;(87) 90000-0205;Atendido;Retorno;;;;`,
  `${br(FUT1)};09:00;ana  fictícia;Resp. Ana;(87) 90000-0201;;Retorno;;;;`,
  `${br(FUT2)};10:00;Fábio Fictício;Resp. Fábio;(87) 90000-0206;;Tipo Desconhecido;;;;`,
  `${br(FUT2)};11:00;Gil Fictício;Resp. Gil;123;;Retorno;;;;`,
  `${br(FUT2)};12:00;Hugo Fictício;Resp. Hugo;(87) 90000-0208;Em análise;Retorno;;;;`,
  `;13:00;Íris Fictícia;Resp. Íris;(87) 90000-0209;;Retorno;;;;`,
  `${br(FUT2)};14:00;;Resp. Sem Nome;(87) 90000-0210;;Retorno;;;;`,
  `${br(FUT2)};15:00;Júlia Fictícia;Resp. Júlia;(87) 90000-0211;;Retorno;31/02/2019;;;`,
].join("\r\n");
const parsed = parseBoaConsultaAppointments(csv);
assert.deepEqual(parsed.recognized.sort(), ["birthDate", "city", "date", "guardianName", "guardianPhone", "patientName", "payer", "serviceName", "status", "time"].sort());
assert.deepEqual(parsed.ignored, ["Observação"]);
assert.deepEqual(parsed.rejected, [
  { ref: 10, reason: 'situação não reconhecida: "Em análise"' },
  { ref: 11, reason: "data da consulta ausente ou inválida" },
  { ref: 12, reason: "nome da criança ausente" },
  { ref: 13, reason: "data de nascimento inválida" },
]);
assert.equal(parsed.rows.length, 8);
assert.deepEqual(
  { ...parsed.rows[0] },
  { ref: 2, startsAtLocal: `${FUT1}T09:00`, patientName: "Ana Fictícia", guardianName: "Resp. Ana", guardianPhone: "(87) 90000-0201", guardianEmail: "", status: null, serviceName: "Retorno", birthDate: "2019-05-02", payerKind: "convenio", payerName: "Plano Fictício", city: "Petrolina" },
);
assert.equal(parsed.rows[1].payerKind, "particular");
assert.equal(parsed.rows[1].payerName, "");

// ── 2. Handler real ─────────────────────────────────────────────────────────
const sec = (body: Record<string, unknown>) => call("sec-a", "operator", { body, query: "provider=prof-a" });
const getAs = (userId: string, role: string, query: string) => call(userId, role, { query });
assert.equal((await prof({ action: "create_service", name: "Retorno", durationMinutes: 30, priceCents: 40000 })).status, 200);
assert.equal((await prof({ action: "create_service", name: "Primeira consulta", durationMinutes: 60 })).status, 200);
assert.equal((await call("prof-b", "professional", { body: { action: "create_service", name: "Retorno", durationMinutes: 30 } })).status, 200);
const svcNamed = (provider: string, name: string) =>
  (raw.prepare(`SELECT id FROM booking_services WHERE provider_user_id = ? AND name = ?`).get(provider, name) as Row).id as string;
// Horário já ocupado por consulta marcada no NeuroPed.
assert.equal((await prof({ action: "create_appointment", serviceId: svcNamed("prof-a", "Retorno"), startsAtLocal: `${FUT2}T09:00`, patientName: "Ocupante Fictício", guardianName: "Resp. Ocupante", guardianPhone: "(87) 90000-0299" })).status, 200);
const outboxBefore = (raw.prepare(`SELECT COUNT(*) AS n FROM notification_outbox`).get() as Row).n;

const importBody = { action: "appointment_import", rows: parsed.rows };
{
  const off = await prof(importBody);
  assert.equal(off.status, 403);
  assert.equal(off.body.code, "RECEPTION_AGENDA_DISABLED");
  assert.equal((await getAs("prof-a", "professional", `resource=monthly_report&month=${TODAY.slice(0, 7)}`)).status, 403);
}
raw.prepare(`INSERT INTO clinic_feature_flags (clinic_id, flag_key, enabled, updated_at) VALUES ('clinic-alfa', 'reception_agenda', 1, ?)`).run(new Date().toISOString());
{
  const asSec = await sec(importBody);
  assert.equal(asSec.status, 403, "importação é do profissional responsável");
  assert.equal(asSec.body.code, "FORBIDDEN");
  assert.equal((await prof({ action: "appointment_import", rows: [] })).status, 400);
  assert.equal((await prof({ action: "appointment_import", rows: Array.from({ length: 101 }, (_, i) => ({ ref: i })) })).status, 400);
}

// Importação: futura sem situação = solicitada; passada atendida entra; o resto recusado com motivo.
{
  const result = await prof(importBody);
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.imported, 3, JSON.stringify(result.body));
  assert.equal(result.body.duplicates, 1, "mesma criança e horário no próprio arquivo");
  assert.deepEqual(result.body.rejected, [
    { ref: 5, reason: "consulta passada sem situação (atendida, faltou ou cancelada)" },
    { ref: 6, reason: "consulta futura marcada como atendida ou falta" },
    { ref: 8, reason: 'tipo de consulta sem serviço correspondente: "Tipo Desconhecido"' },
    { ref: 9, reason: "telefone inválido" },
  ]);
  const rows = raw.prepare(`SELECT id, starts_at_local, status, service_id, source, clinic_id FROM appointments WHERE provider_user_id = 'prof-a' ORDER BY starts_at_local, status`).all() as Row[];
  const imported = rows.filter((row) => row.starts_at_local !== `${FUT2}T09:00`);
  assert.deepEqual(imported.map((row) => [row.starts_at_local, row.status]), [
    [`${PAST}T09:00`, "completed"],
    [`${FUT1}T09:00`, "requested"],
    [`${FUT1}T10:00`, "confirmed"],
  ]);
  assert.equal(imported[2].service_id, svcNamed("prof-a", "Primeira consulta"), "tipo casado pelo nome do serviço");
  assert.ok(imported.every((row) => row.clinic_id === "clinic-alfa" && row.source === "professional"));
  const locks = raw.prepare(`SELECT appointment_id FROM appointment_slot_locks WHERE appointment_id IN (?, ?, ?)`).all(imported[0].id, imported[1].id, imported[2].id) as Row[];
  assert.ok(locks.some((lock) => lock.appointment_id === imported[1].id), "futura ativa ocupa o horário");
  assert.equal(locks.some((lock) => lock.appointment_id === imported[0].id), false, "passada concluída não ocupa horário");
  assert.equal((raw.prepare(`SELECT COUNT(*) AS n FROM notification_outbox`).get() as Row).n, outboxBefore, "nenhuma mensagem para as famílias");
  const regs = raw.prepare(`SELECT appointment_id, payer_kind FROM appointment_registrations`).all() as Row[];
  assert.equal(regs.length, 3, "cadastro de Ana (convênio), Bruno (particular) e Carla (cidade)");
  const dashboard = await getAs("prof-a", "professional", "");
  assert.deepEqual(
    { ...dashboard.body.registrations[imported[1].id], updatedAt: "x" },
    { appointmentId: imported[1].id, birthDate: "2019-05-02", payerKind: "convenio", payerName: "Plano Fictício", city: "Petrolina", updatedAt: "x" },
  );
  const audits = raw.prepare(`SELECT metadata_json FROM operations_audit_log WHERE action = 'appointment_import'`).all() as Row[];
  assert.equal(audits.length, 3);
  assert.deepEqual(JSON.parse(audits[0].metadata_json).source, "boaconsulta");
  assert.ok(audits.every((row) => !String(row.metadata_json).includes("Fictíci")), "trilha sem nome de paciente");
}

// Conflito de horário e reimportação.
{
  const conflict = await prof({ action: "appointment_import", rows: [{ ref: 2, startsAtLocal: `${FUT2}T09:00`, patientName: "Outra Criança", serviceName: "Retorno", status: "confirmed" }] });
  assert.equal(conflict.status, 200);
  assert.deepEqual(conflict.body.rejected, [{ ref: 2, reason: "horário já ocupado nesta agenda" }]);
  const again = await prof(importBody);
  assert.equal(again.body.imported, 0, "reimportar não duplica");
  assert.equal(again.body.duplicates, 4);
  const withDefault = await prof({ action: "appointment_import", defaultServiceId: svcNamed("prof-a", "Retorno"), rows: [parsed.rows.find((row) => row.ref === 8)] });
  assert.equal(withDefault.body.imported, 1, "serviço padrão cobre tipo desconhecido");
  const foreignService = await prof({ action: "appointment_import", defaultServiceId: svcNamed("prof-b", "Retorno"), rows: [{ ref: 3, startsAtLocal: `${FUT2}T16:00`, patientName: "Kaio Fictício" }] });
  assert.deepEqual(foreignService.body.rejected, [{ ref: 3, reason: "sem tipo de consulta e sem serviço padrão" }], "serviço de outra clínica não vale");
}

// Relatório mensal: sem valores, recepção pode ler, só desta clínica.
{
  const month = PAST.slice(0, 7);
  const extra = await prof({ action: "appointment_import", rows: [
    { ref: 2, startsAtLocal: `${PAST}T11:00`, patientName: "Lia Fictícia", serviceName: "Retorno", status: "no_show" },
    { ref: 3, startsAtLocal: `${PAST}T12:00`, patientName: "Mia Fictícia", serviceName: "Primeira consulta", status: "cancelled" },
  ] });
  assert.equal(extra.body.imported, 2, JSON.stringify(extra.body));
  const report = await getAs("sec-a", "operator", `resource=monthly_report&month=${month}&provider=prof-a`);
  assert.equal(report.status, 200, JSON.stringify(report.body));
  const pastInMonth = (raw.prepare(`SELECT COUNT(*) AS n FROM appointments WHERE provider_user_id = 'prof-a' AND starts_at_local LIKE ?`).get(`${month}%`) as Row).n;
  assert.equal(report.body.total, pastInMonth);
  assert.equal(report.body.byStatus.completed >= 1, true);
  assert.equal(report.body.byStatus.no_show, 1);
  assert.equal(report.body.byStatus.cancelled, 1);
  assert.equal(report.body.attendanceRate, report.body.byStatus.completed / (report.body.byStatus.completed + 1));
  assert.equal(JSON.stringify(report.body).includes("amount") || JSON.stringify(report.body).includes("Cents"), false, "sem valores");
  assert.ok(report.body.byService.some((row: Row) => row.serviceName === "Retorno"));
  assert.equal((await getAs("prof-a", "professional", "resource=monthly_report&month=2026-13")).status, 400);
  assert.equal((await getAs("prof-b", "professional", `resource=monthly_report&month=${month}`)).status, 403, "outra clínica com a chave desligada");
}

console.log("reception-agenda-importacao: CSV do BoaConsulta com relatório de importadas/duplicadas/recusadas e relatório mensal OK");
