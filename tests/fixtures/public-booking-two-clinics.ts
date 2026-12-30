/**
 * Fixture sintética de duas clínicas para o pedido de contato público
 * (auditoria da #2132): schema real (base + migrações), clínica institucional
 * criada pelos scripts REAIS de provisionamento e ativação, e uma clínica Beta
 * com profissional público. Só dados fictícios; usada pelo teste unitário
 * public-booking-institutional-clinic e pela jornada de navegador
 * tests/e2e/especialidades-jornada-publica.mjs.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
// @ts-expect-error módulo .mjs sem tipos
import { activateInstitutionalBooking } from "../../scripts/operations/activate-institutional-booking.mjs";
// @ts-expect-error módulo .mjs sem tipos
import { provisionInstitutionalAgenda } from "../../scripts/operations/provision-institutional-agenda.mjs";

export const OWNER = "owner@example.test";
export const E2E = "e2e@example.test";
export const OPERATIONAL_KEY = "chave-operacional-de-teste-com-32-caracteres!!";

export function freshDb() {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = OFF;");
  raw.exec(readFileSync("db/schema.d1.sql", "utf8"));
  for (const nome of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    try { raw.exec(readFileSync(`db/migrations/${nome}`, "utf8")); }
    catch (erro) { assert.match(String(erro), /duplicate column name/i, `${nome}: ${String(erro)}`); }
  }
  raw.exec("PRAGMA foreign_keys = ON;");
  raw.prepare(`INSERT INTO billing_plans (id, name, slug, price_cents, seat_price_cents) SELECT 'saas-professional', 'Plano', 'saas-professional', 9900, 9900 WHERE NOT EXISTS (SELECT 1 FROM billing_plans WHERE id = 'saas-professional')`).run();
  for (const [id, email, role] of [["u-owner", OWNER, "admin"], ["u-e2e", E2E, "reader"], ["u-beta", "beta@example.test", "professional"]]) {
    raw.prepare(`INSERT INTO users (id, name, email, role, is_active) VALUES (?, ?, ?, ?, 1)`).run(id, id, email, role);
  }
  const adapter = {
    query: async (sql: string, params: unknown[] = []) => raw.prepare(sql).all(...(params as never[])),
    batch: async (statements: Array<{ sql: string; params: unknown[] }>) => {
      raw.exec("BEGIN");
      try { for (const { sql, params } of statements) raw.prepare(sql).all(...(params as never[])); raw.exec("COMMIT"); }
      catch (error) { raw.exec("ROLLBACK"); throw error; }
    },
  };
  const d1 = {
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
      try { const out = []; for (const s of statements) out.push(await s.run()); raw.exec("RELEASE b"); return out; }
      catch (e) { raw.exec("ROLLBACK TO b; RELEASE b"); throw e; }
    },
    async exec(sql: string) { raw.exec(sql); return { count: 0, duration: 0 }; },
  } as unknown as D1Database;
  return { raw, adapter, d1 };
}

/** Clínica Beta sintética: outra clínica ativa, com profissional público. */
export function addBetaClinic(raw: DatabaseSync) {
  raw.prepare(`INSERT INTO clinics (id, slug, name, status, created_by_user_id) VALUES ('clinic-beta', 'clinica-beta', 'Clínica Beta', 'active', 'u-beta')`).run();
  raw.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active) VALUES ('clinic-beta', 'u-beta', 'owner', 1)`).run();
  raw.prepare(`INSERT INTO booking_provider_profiles (user_id, slug, display_name, specialty, booking_enabled) VALUES ('u-beta', 'dra-beta', 'Dra. Beta', 'Pediatria', 1)`).run();
  raw.prepare(`INSERT INTO booking_services (id, provider_user_id, clinic_id, name, duration_minutes, active, public_visible) VALUES ('svc-beta', 'u-beta', 'clinic-beta', 'Consulta Beta', 30, 1, 1)`).run();
}


/** Clínica institucional real ao lado da Beta, com o perfil público ativado. */
export async function twoClinicFixture() {
  const t = freshDb();
  addBetaClinic(t.raw);
  const repoConfig = JSON.parse(readFileSync("scripts/operations/institutional-booking.config.json", "utf8"));
  assert.equal((await provisionInstitutionalAgenda(t.adapter, { ownerEmail: OWNER, e2eEmail: E2E, apply: true })).status, "configured");
  const activation = await activateInstitutionalBooking(t.adapter, { ownerEmail: OWNER, e2eEmail: E2E, config: { ...repoConfig, confirmedByOwner: true }, apply: true, runId: "test", today: "2026-10-06" });
  assert.equal(activation.status, "activated");
  const institutionalSlug = (t.raw.prepare(`SELECT slug FROM clinics WHERE id LIKE 'institutional-%'`).get() as { slug: string }).slug;
  const ownerService = (t.raw.prepare(`SELECT id FROM booking_services WHERE provider_user_id = 'u-owner'`).get() as { id: string }).id;
  return { ...t, institutionalSlug, ownerSlug: activation.slug as string, ownerService };
}
