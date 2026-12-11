/**
 * OPS-01/OPS-02 (ciclo 4 da espiral SaaS, 2026-09-26 —
 * docs/audits/SAAS_TENANCY_AUDIT_2026-09-26.md): a agenda/operações
 * escopava só por `provider_user_id`. Um profissional membro de duas
 * clínicas via a agenda inteira — serviços, regras, consultas com PHI
 * decifrada, lista de espera, avaliações, notificações e auditoria — de
 * uma clínica no contexto da outra.
 *
 * Este teste roda sobre o schema real (db/schema.d1.sql + todas as
 * migrações, incluindo 0029_operations_clinic_scope.sql) e os handlers reais
 * de functions/api/operations e functions/api/public-booking — sem mocks de
 * SQL. Duas clínicas o tempo todo: CLINICA_A e CLINICA_B, um único
 * profissional membro de ambas, para provar que uma nunca alcança a outra.
 *
 * Rodar: node --import tsx tests/unit/operations-tenant-isolation.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { assertPublicBookingClinicIsolation } from "./public-booking-clinic-regressions";

import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import {
  onRequestGet as publicGet,
  onRequestPost as publicPost,
} from "../../functions/api/public-booking";

const OPERATIONAL_KEY = "chave-operacional-de-teste-com-32-caracteres!!";

// ── Banco: bootstrap real (mesma política de tests/unit/cliente-zero-journey.test.ts) ──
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
      // SAVEPOINT mantém o batch atômico e permite checkpoints externos da fixture.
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
    `INSERT INTO users (id, name, email, role, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`,
  ).run(id, name, `${id}@example.test`, role, now(), now());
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

// ── Cenário: um profissional, duas clínicas ─────────────────────────────────
// Criar a clínica já dispara trg_clinic_create_billing_trial
// (0015_saas_billing_trial_seats_hardening.sql): trial de 14 dias, 2
// assentos, plano saas-professional — suficiente para passar o entitlement
// "clinical" sem inserção manual de billing.
insertUser("prof-p", "Profissional Compartilhado", "professional");
insertClinic("clinic-a", "clinica-a", "prof-p");
insertClinic("clinic-b", "clinica-b", "prof-p");
insertMembership("clinic-a", "prof-p", "professional");
insertMembership("clinic-b", "prof-p", "professional");

function authUser(id: string, role: string, name: string) {
  return { id, email: `${id}@example.test`, name, role, mustChangePassword: false };
}

function contextFor(clinicId: string, userId = "prof-p", role = "professional", name = "Profissional Compartilhado") {
  return (body?: Record<string, unknown>, method: "GET" | "POST" = body ? "POST" : "GET") => ({
    request: new Request("https://neuroped.test/api/operations", {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Tenant-Id": clinicId,
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY },
    data: { authUser: authUser(userId, role, name) },
  });
}

const asA = contextFor("clinic-a");
const asB = contextFor("clinic-b");

// ── 1. Serviço criado em A não aparece no dashboard de B ────────────────────
{
  const created = await opsPost(asA({ action: "create_service", name: "Consulta A", durationMinutes: 60 }) as never);
  assert.equal(created.status, 200, "criação de serviço em A deve ter sucesso");

  const dashboardB = await (await opsGet(asB() as never)).json() as any;
  assert.deepEqual(
    dashboardB.services.map((s: any) => s.name),
    [],
    "OPS-01: serviço da clínica A não pode aparecer no dashboard da clínica B",
  );

  const dashboardA = await (await opsGet(asA() as never)).json() as any;
  assert.deepEqual(dashboardA.services.map((s: any) => s.name), ["Consulta A"]);
}

// ── 2. Regra de disponibilidade e bloqueio de A não vazam para B ────────────
{
  await opsPost(asA({ action: "create_rule", weekday: 1, startMinute: 480, endMinute: 720, slotMinutes: 30 }) as never);
  await opsPost(asA({ action: "create_block", startsAtLocal: "2026-10-05T08:00", endsAtLocal: "2026-10-05T09:00", reason: "Feriado A" }) as never);

  const dashboardB = await (await opsGet(asB() as never)).json() as any;
  assert.deepEqual(dashboardB.rules, [], "OPS-01: regra de disponibilidade de A não pode aparecer em B");
  assert.deepEqual(dashboardB.blocks, [], "OPS-01: bloqueio de A não pode aparecer em B");
}

// ── 3. Consulta criada em A é invisível e imutável a partir de B ────────────
{
  const dashboardA = await (await opsGet(asA() as never)).json() as any;
  const serviceId = dashboardA.services[0].id;
  const createAppt = await opsPost(asA({
    action: "create_appointment",
    serviceId,
    startsAtLocal: "2026-10-06T10:00",
    guardianName: "Responsável A",
    guardianPhone: "11988887777",
    patientName: "Paciente A",
  }) as never);
  assert.equal(createAppt.status, 200);

  const dashboardAAfter = await (await opsGet(asA() as never)).json() as any;
  const appointmentIdA = dashboardAAfter.appointments[0].id;
  assert.equal(dashboardAAfter.appointments[0].guardianName, "Responsável A");

  const dashboardB = await (await opsGet(asB() as never)).json() as any;
  assert.deepEqual(
    dashboardB.appointments,
    [],
    "OPS-01: consulta com PHI da clínica A não pode aparecer no dashboard da clínica B",
  );

  // Ação cross-tenant direta: tentar mudar o status da consulta de A a partir
  // do contexto B precisa falhar como se a consulta não existisse. A consulta
  // já nasce 'confirmed' (create_appointment); 'checked_in' é uma transição
  // válida a partir daí.
  const cross = await opsPost(asB({ action: "appointment_status", id: appointmentIdA, status: "checked_in" }) as never);
  assert.equal(cross.status, 404, "OPS-01: transição de status de consulta de outra clínica deve ser 404, não 200");

  // A partir do contexto correto, a mesma ação funciona.
  const correct = await opsPost(asA({ action: "appointment_status", id: appointmentIdA, status: "checked_in" }) as never);
  assert.equal(correct.status, 200);
}

// ── 4. Auditoria de operações é isolada por clínica ─────────────────────────
{
  const dashboardA = await (await opsGet(asA() as never)).json() as any;
  const dashboardB = await (await opsGet(asB() as never)).json() as any;
  assert.ok(dashboardA.audit.length > 0, "clínica A deve ter trilha de auditoria própria");
  assert.ok(
    dashboardA.audit.every((entry: any) => !String(entry.action).includes("clinic-b")),
    "auditoria de A não pode conter metadados de B",
  );
  // A trilha de B é vazia porque nenhuma ação foi tomada nela até aqui.
  assert.deepEqual(dashboardB.audit, []);
}

// ── 5/6. Autoagendamento público fechado (2026-12-11) ─────────────────────
// Paciente não se autoagenda: providers/profile/slots/book respondem 403
// PUBLIC_SELF_BOOKING_DISABLED para qualquer clínica (com ou sem ?clinic=),
// sem expor perfil, serviços ou horários de nenhuma das duas. O isolamento
// interno entre clínicas segue provado nas seções anteriores.
{
  await opsPost(asA({
    action: "upsert_profile",
    displayName: "Dr. Compartilhado",
    specialty: "Neuropediatria",
    timezone: "America/Recife",
    bookingEnabled: true,
  }) as never);
  const profileRow = raw.prepare(`SELECT slug FROM booking_provider_profiles WHERE user_id = 'prof-p'`).get() as { slug: string };
  await opsPost(asB({ action: "create_service", name: "Consulta B", durationMinutes: 45 }) as never);
  insertClinic("clinic-c", "clinica-c", "prof-p");
  insertClinic("clinic-d", "clinica-d", "prof-p");
  raw.prepare(`UPDATE clinics SET status = 'suspended' WHERE id = 'clinic-d'`).run();
  insertMembership("clinic-d", "prof-p", "professional");

  const closedGet = async (query: string) => {
    const response = await publicGet({
      request: new Request(`https://neuroped.test/api/public-booking?${query}`),
      env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY },
    } as never);
    assert.equal(response.status, 403, `autoagendamento fechado: ${query}`);
    const body = await response.json() as any;
    assert.equal(body.code, "PUBLIC_SELF_BOOKING_DISABLED");
    assert.equal(body.providers, undefined);
    assert.equal(body.services, undefined);
    assert.equal(body.slots, undefined);
  };
  await closedGet(`provider=${profileRow.slug}`);
  await closedGet(`provider=${profileRow.slug}&clinic=clinica-a`);
  await closedGet(`provider=${profileRow.slug}&clinic=clinica-b`);
  await closedGet(`provider=${profileRow.slug}&clinic=clinica-c`);
  await closedGet(`provider=${profileRow.slug}&clinic=clinica-d`);
  await closedGet(`provider=${profileRow.slug}&clinic=nao-existe`);
  await closedGet(`action=slots&provider=${profileRow.slug}&clinic=clinica-b&date=2026-10-07`);
  await closedGet("action=providers");
  await closedGet("action=providers&clinic=clinica-a");

  const bookAttempt = await publicPost({
    request: new Request("https://neuroped.test/api/public-booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "book",
        provider: profileRow.slug,
        clinic: "clinica-a",
        serviceId: "qualquer",
        startsAtLocal: "2026-10-06T10:00",
        guardianName: "Família Pública",
        guardianPhone: "11999998888",
        patientName: "Criança",
        privacyAccepted: true,
      }),
    }),
    env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY },
  } as never);
  assert.equal(bookAttempt.status, 403, "book público fechado: só a recepção agenda");
  assert.equal(((await bookAttempt.json()) as any).code, "PUBLIC_SELF_BOOKING_DISABLED");
}

// O wrapper de batch não pode perder a atomicidade ao aceitar checkpoints da fixture.
{
  const probe = new DatabaseSync(":memory:");
  try {
    probe.exec("CREATE TABLE fixture_atomicity (id TEXT PRIMARY KEY)");
    const probeDb = makeDb(probe);
    await probeDb.batch([probeDb.prepare("INSERT INTO fixture_atomicity VALUES ('stable')")]);
    probe.exec("SAVEPOINT outer_fixture");
    await probeDb.batch([probeDb.prepare("INSERT INTO fixture_atomicity VALUES ('nested')")]);
    await assert.rejects(
      probeDb.batch([
        probeDb.prepare("INSERT INTO fixture_atomicity VALUES ('rollback-required')"),
        probeDb.prepare("INSERT INTO fixture_atomicity VALUES ('stable')"),
      ]),
      /UNIQUE constraint failed/,
    );
    assert.deepEqual(
      probe.prepare("SELECT id FROM fixture_atomicity ORDER BY id").all().map((row) => row.id),
      ["nested", "stable"],
      "batch falho reverte sua escrita e preserva as anteriores",
    );
    probe.exec("ROLLBACK TO outer_fixture; RELEASE outer_fixture");
    assert.deepEqual(
      probe.prepare("SELECT id FROM fixture_atomicity ORDER BY id").all().map((row) => row.id),
      ["stable"],
      "checkpoint externo desfaz a fixture sem perder o commit prévio",
    );
  } finally { probe.close(); }
}

// ── 7. Diretório público fechado em qualquer cenário de clínica ───────────
// Mesmo com serviço público válido nas duas clínicas, providers responde
// 403 sem listar ninguém e sem alterar dados.
{
  insertUser("directory-prof", "Profissional Sintético do Diretório", "professional");
  insertClinic("directory-a", "directory-alpha", "directory-prof");
  insertClinic("directory-b", "directory-beta", "directory-prof");
  insertMembership("directory-a", "directory-prof", "professional");
  insertMembership("directory-b", "directory-prof", "professional");
  raw.prepare(
    `INSERT INTO booking_provider_profiles
      (user_id, slug, display_name, specialty, booking_enabled)
     VALUES ('directory-prof', 'directory-synthetic', 'Profissional Sintético', 'Teste', 1)`,
  ).run();
  raw.prepare(
    `INSERT INTO booking_services
      (id, provider_user_id, clinic_id, name, duration_minutes, active, public_visible)
     VALUES ('directory-sa', 'directory-prof', 'directory-a', 'Serviço A', 60, 1, 1),
            ('directory-sb', 'directory-prof', 'directory-b', 'Serviço B', 60, 1, 1)`,
  ).run();
  for (const clinicSlug of [null, "directory-alpha", "directory-beta", "directory-ghost"]) {
    const url = new URL("https://neuroped.test/api/public-booking?action=providers");
    if (clinicSlug !== null) url.searchParams.set("clinic", clinicSlug);
    const before = raw.prepare("SELECT total_changes() AS n").get() as { n: number };
    const response = await publicGet({
      request: new Request(url),
      env: { DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY },
    } as never);
    assert.equal(response.status, 403, `diretório fechado: clínica=${clinicSlug}`);
    assert.equal(((await response.json()) as any).code, "PUBLIC_SELF_BOOKING_DISABLED");
    const after = raw.prepare("SELECT total_changes() AS n").get() as { n: number };
    assert.equal(after.n, before.n, "consulta ao diretório fechado não altera dados");
  }
  console.log("✓ diretório público fechado (403) com ou sem slug de clínica, sem escrita");
}

await assertPublicBookingClinicIsolation(raw, db, OPERATIONAL_KEY);

raw.close();
console.log("✓ operações: agenda, PHI de consultas e auditoria isolados por clínica (OPS-01/OPS-02); autoagendamento público fechado (403) sem vazamento entre clínicas");
