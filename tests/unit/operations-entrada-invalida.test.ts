/**
 * Entrada inválida na Agenda: valor monetário, modalidade e duração que não
 * fazem sentido não podem ser aceitos em silêncio.
 *
 * Antes, `moneyCents` devolvia `null` para valor negativo ou não numérico, e o
 * servidor gravava "sem preço" com HTTP 200; `parseModality(...) ?? padrão`
 * trocava modalidade inválida por presencial; `update_service` ignorava duração
 * inválida e mantinha a antiga. Agora a entrada inválida recebe 400 e nada é
 * gravado; ausência (vazio/nulo) continua significando "não informado".
 *
 * Harness real: db/schema.d1.sql + todas as migrações, middleware e handler
 * reais, SQLite em memória, dados sintéticos.
 *
 * Rodar: node --import tsx tests/unit/operations-entrada-invalida.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestPost as opsPost } from "../../functions/api/operations/index";
import { nowInProviderTimezone } from "../../functions/api/operations/_core";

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

raw.prepare(`INSERT INTO users (id, name, email, role, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)`)
  .run("prof-a", "Profissional Sintético", "prof-a@example.test", "professional", now(), now());
raw.prepare(`INSERT INTO clinics (id, slug, name, status, created_by_user_id, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?, ?)`)
  .run("clinic-alfa", "clinica-sintetica-entrada", "Clínica sintética", "prof-a", now(), now());
raw.prepare(`UPDATE billing_subscriptions SET seats = 10 WHERE customer_id IN (SELECT id FROM billing_customers WHERE clinic_id = ?)`)
  .run("clinic-alfa");
raw.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)`)
  .run("clinic-alfa", "prof-a", "owner", now(), now());

type Row = Record<string, any>;
type Result = { status: number; body: any };

async function call(body: Record<string, unknown>): Promise<Result> {
  const context = {
    request: new Request("https://neuroped.test/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY },
    data: { authUser: { id: "prof-a", email: "prof-a@example.test", name: "prof-a", role: "professional", mustChangePassword: false } },
  } as any;
  context.next = async () => opsPost(context);
  const response = await opsMiddleware(context);
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
const ok = async (body: Record<string, unknown>) => {
  const result = await call(body);
  assert.equal(result.status, 200, `${JSON.stringify(body)} → ${JSON.stringify(result.body)}`);
  return result.body;
};
const rejected = async (body: Record<string, unknown>, label: string) => {
  const result = await call(body);
  assert.equal(result.status, 400, `${label}: deveria recusar, respondeu ${result.status} ${JSON.stringify(result.body)}`);
  assert.equal(result.body?.code, "VALIDATION_ERROR", `${label}: código`);
};
const serviceRow = (name: string) =>
  raw.prepare(`SELECT * FROM booking_services WHERE provider_user_id = 'prof-a' AND name = ?`).get(name) as Row | undefined;

// ── Criação de serviço ───────────────────────────────────────────────────────
await rejected({ action: "create_service", name: "Preço negativo", durationMinutes: 30, priceCents: -10 }, "preço negativo");
assert.equal(serviceRow("Preço negativo"), undefined, "preço negativo não grava serviço");
await rejected({ action: "create_service", name: "Preço texto", durationMinutes: 30, priceCents: "muito caro" }, "preço não numérico");
assert.equal(serviceRow("Preço texto"), undefined, "preço não numérico não grava serviço");
await rejected({ action: "create_service", name: "Preço acima do teto", durationMinutes: 30, priceCents: 100000001 }, "preço acima do teto");
await rejected({ action: "create_service", name: "Modalidade inventada", durationMinutes: 30, modality: "telepatia" }, "modalidade inválida");
assert.equal(serviceRow("Modalidade inventada"), undefined, "modalidade inválida não vira presencial em silêncio");
await rejected({ action: "create_service", name: "Duração curta", durationMinutes: 5 }, "duração abaixo do mínimo");

await ok({ action: "create_service", name: "Sem preço informado", durationMinutes: 30, priceCents: "" });
assert.equal(serviceRow("Sem preço informado")?.price_cents, null, "vazio continua significando sem preço");
await ok({ action: "create_service", name: "Com preço", durationMinutes: 30, priceCents: 50000, modality: "remote" });
const com = serviceRow("Com preço")!;
assert.equal(com.price_cents, 50000);
assert.equal(com.modality, "remote");

// ── Atualização de serviço: entrada inválida não é ignorada ─────────────────
const idCom = com.id as string;
await rejected({ action: "update_service", id: idCom, durationMinutes: 5 }, "atualizar com duração inválida");
await rejected({ action: "update_service", id: idCom, priceCents: -1 }, "atualizar com preço negativo");
await rejected({ action: "update_service", id: idCom, modality: "telepatia" }, "atualizar com modalidade inválida");
const depois = serviceRow("Com preço")!;
assert.equal(depois.duration_minutes, 30, "duração inválida não altera o serviço");
assert.equal(depois.price_cents, 50000, "preço inválido não altera o serviço");
assert.equal(depois.modality, "remote", "modalidade inválida não altera o serviço");
await ok({ action: "update_service", id: idCom, priceCents: 60000, durationMinutes: 45 });
assert.equal(serviceRow("Com preço")!.price_cents, 60000, "valor válido é aplicado");
assert.equal(serviceRow("Com preço")!.duration_minutes, 45);
await ok({ action: "update_service", id: idCom, name: "Com preço" });
assert.equal(serviceRow("Com preço")!.price_cents, 60000, "sem preço no pedido, o preço fica como estava");

// ── Pagamento: valor inválido não é descartado em silêncio ──────────────────
const hojeLocal = nowInProviderTimezone("America/Recife").slice(0, 10);
const amanha = new Date(`${hojeLocal}T12:00:00Z`);
amanha.setUTCDate(amanha.getUTCDate() + 1);
const horarioNovo = `${amanha.toISOString().slice(0, 10)}T11:00`;
await ok({ action: "create_appointment", serviceId: idCom, startsAtLocal: `${amanha.toISOString().slice(0, 10)}T09:00`, patientName: "Criança Sintética", guardianName: "Responsável Sintético", guardianPhone: "+55 (81) 99000-0001" });
const apt = raw.prepare(`SELECT id, amount_cents, payment_status FROM appointments WHERE clinic_id = 'clinic-alfa' ORDER BY created_at DESC LIMIT 1`).get() as Row;
assert.equal(apt.amount_cents, 60000, "consulta herda o preço do serviço");
await rejected({ action: "appointment_payment", id: apt.id, paymentStatus: "paid", amountCents: -5 }, "pagamento com valor negativo");
await rejected({ action: "appointment_payment", id: apt.id, paymentStatus: "paid", amountCents: "vinte" }, "pagamento com valor não numérico");
const aposPagamentoInvalido = raw.prepare(`SELECT amount_cents, payment_status FROM appointments WHERE id = ?`).get(apt.id) as Row;
assert.equal(aposPagamentoInvalido.payment_status, "pending", "pagamento inválido não muda o estado");
assert.equal(aposPagamentoInvalido.amount_cents, 60000, "pagamento inválido não muda o valor");
await ok({ action: "appointment_payment", id: apt.id, paymentStatus: "paid" });
assert.equal((raw.prepare(`SELECT payment_status, amount_cents FROM appointments WHERE id = ?`).get(apt.id) as Row).amount_cents, 60000, "sem valor no pedido, o valor da consulta fica");
await ok({ action: "appointment_payment", id: apt.id, paymentStatus: "paid", amountCents: 55000 });
assert.equal((raw.prepare(`SELECT amount_cents FROM appointments WHERE id = ?`).get(apt.id) as Row).amount_cents, 55000, "valor válido é aplicado");

// ── Paciente arquivado: não recebe consulta nova nem vínculo novo ───────────
raw.prepare(`INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted, status) VALUES (?, 'clinic-alfa', 'prof-a', 'cifrado-ficticio', ?)`)
  .run("paciente-arquivado", "archived");
raw.prepare(`INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted, status) VALUES (?, 'clinic-alfa', 'prof-a', 'cifrado-ficticio', ?)`)
  .run("paciente-ativo", "active");
const consultasAntes = () => (raw.prepare(`SELECT COUNT(*) AS n FROM appointments WHERE clinic_id = 'clinic-alfa'`).get() as Row).n as number;
const novaConsulta = (patientId: string) => call({
  action: "create_appointment", serviceId: idCom, startsAtLocal: horarioNovo, patientName: "Paciente Sintético",
  patientId, guardianName: "Responsável Sintético", guardianPhone: "+55 (81) 99000-0002",
});
const totalAntes = consultasAntes();
await rejected({ action: "create_appointment", serviceId: idCom, startsAtLocal: `${hojeLocal}T00:00` }, "consulta passada");
await rejected({ action: "create_appointment", serviceId: idCom, startsAtLocal: "2026-02-30T11:00" }, "data impossível");
assert.equal(consultasAntes(), totalAntes, "data inválida ou passada não grava consulta");
const arquivadoNovo = await novaConsulta("paciente-arquivado");
assert.equal(arquivadoNovo.status, 404, `paciente arquivado não pode receber consulta nova (respondeu ${arquivadoNovo.status})`);
assert.equal(consultasAntes(), totalAntes, "nenhuma consulta gravada para paciente arquivado");
const ativoNovo = await novaConsulta("paciente-ativo");
assert.equal(ativoNovo.status, 200, `paciente ativo continua aceito (respondeu ${ativoNovo.status})`);
const vinculoArquivado = await call({ action: "appointment_link_patient", id: apt.id, patientId: "paciente-arquivado" });
assert.equal(vinculoArquivado.status, 404, `vínculo com paciente arquivado recusado (respondeu ${vinculoArquivado.status})`);
const vinculoAtivo = await call({ action: "appointment_link_patient", id: apt.id, patientId: "paciente-ativo" });
assert.equal(vinculoAtivo.status, 200, `vínculo com paciente ativo aceito (respondeu ${vinculoAtivo.status})`);

console.log("operations-entrada-invalida: OK — valor, modalidade e duração inválidos recusados; vazio preservado");
