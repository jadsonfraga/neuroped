/**
 * lgpd-deletion-eligibility-endpoint.test.ts — prova da consulta que a tela de
 * eliminação LGPD usa para dizer QUANDO a eliminação do titular fica liberada
 * (GET /api/live/governance/deletion-eligibility).
 *
 * Handler REAL contra o schema REAL (base + migrações, foreign_keys ligado).
 * Só dados sintéticos ('cipher-sintetico').
 *
 * Invariantes:
 *  1. sem sessão → 401; profissional sem gestão → 403; gestor de outra clínica → 403;
 *  2. paciente inexistente → 404;
 *  3. registro recente → RETENTION_PENDING, liberação = último registro + 20 anos;
 *  4. a data liberada coincide com a trava do purge: o run-deletion recusa o
 *     mesmo titular com RETENTION_PENDING e nada é apagado;
 *  5. registros com mais de 20 anos → sem bloqueio;
 *  6. legal hold prevalece sobre o prazo;
 *  7. a resposta não carrega conteúdo clínico (só datas e status).
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import Database from "better-sqlite3";
import { onRequestGet as eligibility } from "../../functions/api/live/governance/deletion-eligibility";
import { onRequestPost as runDeletion } from "../../functions/api/live/governance/run-deletion";
import { CLINICAL_RECORD_MIN_RETENTION_DAYS } from "../../shared/lgpd-compliance";

class D1StatementMock {
  constructor(
    private readonly db: Database.Database,
    private readonly sql: string,
    private readonly values: unknown[] = [],
  ) {}
  bind(...values: unknown[]) {
    return new D1StatementMock(this.db, this.sql, values);
  }
  async first<T>() {
    return (
      (this.db.prepare(this.sql).get(...this.values) as T | undefined) ?? null
    );
  }
  async all<T>() {
    return {
      success: true,
      results: this.db.prepare(this.sql).all(...this.values) as T[],
      meta: {},
    };
  }
  async run() {
    const result = this.db.prepare(this.sql).run(...this.values);
    return { success: true, meta: { changes: result.changes } };
  }
}

class D1DatabaseMock {
  constructor(private readonly db: Database.Database) {}
  prepare(sql: string) {
    return new D1StatementMock(this.db, sql);
  }
  async batch(statements: D1StatementMock[]) {
    return this.db.transaction(() =>
      statements.map((statement) => {
        const raw = statement as unknown as {
          db: Database.Database;
          sql: string;
          values: unknown[];
        };
        const result = raw.db.prepare(raw.sql).run(...raw.values);
        return { success: true, meta: { changes: result.changes } };
      }),
    )();
  }
}

const sqlite = new Database(":memory:");
sqlite.pragma("foreign_keys = ON");
sqlite.exec(readFileSync("db/schema.d1.sql", "utf8"));
for (const file of readdirSync("db/migrations").sort()) {
  try {
    sqlite.exec(readFileSync(`db/migrations/${file}`, "utf8"));
  } catch (error) {
    const message = (error as Error).message;
    assert.match(
      message,
      /duplicate column name/,
      `migração ${file} não aplicou por um motivo inesperado: ${message}`,
    );
  }
}

const db = new D1DatabaseMock(sqlite) as unknown as D1Database;

const RED = "clinic-red-elig";
const BLUE = "clinic-blue-elig";
const RECENT = "patient-recent-elig";
const OLD = "patient-old-elig";
const CIPHER = "cipher-sintetico";
const RECENT_AT = "2026-09-05T12:00:00.000Z";
const OLD_AT = "2000-01-01T00:00:00.000Z";

const env = {
  DB: db,
  CLINICAL_LIVE_ENABLED: "true",
  CLINICAL_DATA_KEY: "data-key-current-" + "d".repeat(48),
  CLINICAL_DATA_KEY_ID: "k1",
  CLINICAL_INDEX_KEY: "index-key-separated-" + "i".repeat(48),
};

interface Ator { id: string; email: string; name: string; role: string; mustChangePassword: boolean }
function criarUsuario(id: string): Ator {
  sqlite.prepare(`INSERT INTO users (id, name, email, role) VALUES (?, ?, ?, 'professional')`).run(id, `Usuário ${id}`, `${id}@example.test`);
  return { id, email: `${id}@example.test`, name: `Usuário ${id}`, role: "professional", mustChangePassword: false };
}
const RED_OWNER = criarUsuario("user-red-owner-elig");
const RED_PRO = criarUsuario("user-red-pro-elig");
const BLUE_OWNER = criarUsuario("user-blue-owner-elig");

function criarClinica(clinicId: string, slug: string, ownerId: string) {
  sqlite.prepare(`INSERT INTO clinics (id, slug, name, timezone, status, created_by_user_id) VALUES (?, ?, ?, 'America/Recife', 'active', ?)`).run(clinicId, slug, `Clínica ${slug}`, ownerId);
  sqlite.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at) VALUES (?, ?, 'owner', 1, ?, ?)`).run(clinicId, ownerId, RECENT_AT, RECENT_AT);
}
criarClinica(RED, "red-elig", RED_OWNER.id);
criarClinica(BLUE, "blue-elig", BLUE_OWNER.id);
sqlite.prepare(`UPDATE billing_subscriptions SET seats = 2 WHERE customer_id = (SELECT id FROM billing_customers WHERE clinic_id = ?)`).run(RED);
sqlite.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at) VALUES (?, ?, 'professional', 1, ?, ?)`).run(RED, RED_PRO.id, RECENT_AT, RECENT_AT);

function criarPaciente(patientId: string, at: string) {
  sqlite.prepare(`INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted) VALUES (?, ?, ?, ?)`).run(patientId, RED, RED_OWNER.id, CIPHER);
  sqlite.prepare(
    `INSERT INTO live_clinical_events (id, clinic_id, patient_id, author_user_id, event_type, occurred_at, provenance_kind, provenance_source, payload_encrypted)
     VALUES (?, ?, ?, ?, 'observation', ?, 'documented', 'system', ?)`,
  ).run(`event-${patientId}`, RED, patientId, RED_OWNER.id, at, CIPHER);
}
criarPaciente(RECENT, RECENT_AT);
criarPaciente(OLD, OLD_AT);
// Só neste fixture: soltar gatilhos de imutabilidade para datar o cadastro antigo.
for (const t of sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND (name LIKE '%immutable%' OR name LIKE '%append_only%')").all() as Array<{ name: string }>) sqlite.prepare(`DROP TRIGGER IF EXISTS ${t.name}`).run();
sqlite.prepare(`UPDATE live_patients SET created_at = ? WHERE id = ?`).run(OLD_AT, OLD);
// O cadastro recente tem created_at = agora (CURRENT_TIMESTAMP); fixa-o para o cálculo ser exato.
sqlite.prepare(`UPDATE live_patients SET created_at = ? WHERE id = ?`).run(RECENT_AT, RECENT);

function ctx(user: Ator | null, clinicId: string, patientId: string) {
  return {
    env,
    params: {},
    data: user ? { authUser: user } : {},
    request: new Request(`https://app.neuroped.test/api/live/governance/deletion-eligibility?clinicId=${clinicId}&patientId=${patientId}`),
  } as never;
}
const addDays = (iso: string, days: number) => new Date(new Date(iso).getTime() + days * 86_400_000).toISOString();

// 1) autorização
assert.equal((await eligibility(ctx(null, RED, RECENT))).status, 401);
assert.equal((await eligibility(ctx(RED_PRO, RED, RECENT))).status, 403);
assert.equal((await eligibility(ctx(BLUE_OWNER, RED, RECENT))).status, 403, "gestor de outra clínica não consulta");

// 2) inexistente
assert.equal((await eligibility(ctx(RED_OWNER, RED, "patient-nao-existe"))).status, 404);

// 3) registro recente → guarda vigente
{
  const res = await eligibility(ctx(RED_OWNER, RED, RECENT));
  assert.equal(res.status, 200);
  const body = await res.json() as Record<string, unknown>;
  assert.equal(body.blockedBy, "RETENTION_PENDING");
  assert.equal(body.lastRecordAt, RECENT_AT);
  assert.equal(body.releaseAt, addDays(RECENT_AT, CLINICAL_RECORD_MIN_RETENTION_DAYS));
  assert.equal(body.floorDays, CLINICAL_RECORD_MIN_RETENTION_DAYS);
  assert.equal(body.patientStatus, "active");
  // 7) nada clínico na resposta
  assert.ok(!JSON.stringify(body).includes(CIPHER), "resposta não pode carregar conteúdo cifrado");
}

// 4) coincide com a trava do purge: mesmo titular, aprovado, é recusado e nada some
{
  sqlite.prepare(`INSERT INTO live_deletion_requests (id, clinic_id, requested_by_user_id, patient_id, scope, status) VALUES ('req-recent-elig', ?, ?, ?, 'patient', 'approved')`).run(RED, RED_OWNER.id, RECENT);
  const res = await runDeletion({
    env, params: {}, data: { authUser: RED_OWNER },
    request: new Request("https://app.neuroped.test/api/live/governance/run-deletion", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clinicId: RED, requestId: "req-recent-elig" }) }),
  } as never);
  assert.equal(res.status, 409);
  assert.equal(((await res.json()) as { code: string }).code, "RETENTION_PENDING");
  assert.equal((sqlite.prepare(`SELECT COUNT(*) AS n FROM live_patients WHERE id = ?`).get(RECENT) as { n: number }).n, 1, "titular sob guarda não pode sumir");
}

// 5) mais de 20 anos → liberado
{
  const body = await (await eligibility(ctx(RED_OWNER, RED, OLD))).json() as Record<string, unknown>;
  assert.equal(body.blockedBy, null);
  assert.equal(body.releaseAt, addDays(OLD_AT, CLINICAL_RECORD_MIN_RETENTION_DAYS));
}

// 6) legal hold prevalece
{
  const updated = sqlite.prepare(`UPDATE tenant_lifecycle SET legal_hold = 1 WHERE clinic_id = ?`).run(RED);
  if (updated.changes === 0) sqlite.prepare(`INSERT INTO tenant_lifecycle (clinic_id, legal_hold) VALUES (?, 1)`).run(RED);
  const body = await (await eligibility(ctx(RED_OWNER, RED, OLD))).json() as Record<string, unknown>;
  assert.equal(body.blockedBy, "LEGAL_HOLD");
  assert.equal(body.legalHold, true);
}

console.log("lgpd-deletion-eligibility-endpoint: 7 invariantes OK");
