/** Fechamento do autoagendamento público + isolamento interno: harness SQLite/D1 real, sem mock de SQL. */
import assert from "node:assert/strict";
import type { DatabaseSync } from "node:sqlite";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { onRequestGet as publicGet, onRequestPost as publicPost } from "../../functions/api/public-booking";

export async function assertPublicBookingClinicIsolation(raw: DatabaseSync, db: D1Database, key: string) {
  const userId = "s13-regression-professional";
  const now = new Date().toISOString();
  const env = { DB: db, OPERATIONAL_DATA_KEY: key };
  raw.prepare(`INSERT INTO users (id, name, email, role, is_active, created_at, updated_at)
    VALUES (?, 'S13 Synthetic Professional', 's13-professional@example.test', 'professional', 1, ?, ?)`)
    .run(userId, now, now);
  for (const suffix of ["a", "b", "c"]) {
    raw.prepare(`INSERT INTO clinics (id, slug, name, status, created_by_user_id, created_at, updated_at)
      VALUES (?, ?, ?, 'active', ?, ?, ?)`)
      .run(`s13-${suffix}`, `s13-${suffix}`, `S13 Synthetic ${suffix}`, userId, now, now);
    if (suffix !== "c") {
      raw.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active, created_at, updated_at)
        VALUES (?, ?, 'professional', 1, ?, ?)`)
        .run(`s13-${suffix}`, userId, now, now);
    }
  }
  const opsContext = (clinic: string, body?: Record<string, unknown>) => ({
    request: new Request("https://neuroped.test/api/operations", {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "X-Tenant-Id": clinic },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
    data: { authUser: { id: userId, name: "S13 Synthetic Professional", email: "s13-professional@example.test", role: "professional", mustChangePassword: false } },
  });
  async function configure(clinic: string, body: Record<string, unknown>) {
    const response = await opsPost(opsContext(clinic, body) as never);
    assert.equal(response.status, 200, `S13 fixture ${clinic}/${body.action}: ${await response.text()}`);
  }
  await configure("s13-a", {
    action: "upsert_profile", displayName: "S13 Synthetic Professional", specialty: "Neuropediatria",
    timezone: "America/Recife", bookingEnabled: true,
  });
  const profile = raw.prepare("SELECT slug FROM booking_provider_profiles WHERE user_id = ?").get(userId) as { slug: string };
  // Autoagendamento público fechado (2026-12-11): mesmo com serviço válido
  // nas duas clínicas, nenhuma action pública de marcação responde dados
  // nem grava nada — só a recepção agenda, pela agenda interna.
  async function closedGet(query: Record<string, string>) {
    const response = await publicGet({ request: new Request(`https://neuroped.test/api/public-booking?${new URLSearchParams(query)}`), env } as never);
    assert.equal(response.status, 403, `public GET fechado ${JSON.stringify(query)}`);
    const body = await response.json() as any;
    assert.equal(body.code, "PUBLIC_SELF_BOOKING_DISABLED");
    assert.equal(body.providers, undefined);
    assert.equal(body.services, undefined);
    assert.equal(body.slots, undefined);
  }
  async function createService(clinic: string) {
    await configure(clinic, { action: "create_service", name: `Consulta ${clinic}`, durationMinutes: 60 });
    return (raw.prepare("SELECT id FROM booking_services WHERE provider_user_id = ? AND clinic_id = ?").get(userId, clinic) as { id: string }).id;
  }
  const serviceB = await createService("s13-b");
  const serviceA = await createService("s13-a");
  const future = new Date();
  future.setUTCDate(future.getUTCDate() + 30);
  const date = future.toISOString().slice(0, 10);
  for (const clinic of ["s13-a", "s13-b", "s13-c", "s13-missing"]) {
    await closedGet({ action: "providers", clinic });
    await closedGet({ provider: profile.slug, clinic });
    await closedGet({ action: "slots", provider: profile.slug, clinic, service: clinic === "s13-b" ? serviceB : serviceA, date });
  }
  await closedGet({ action: "providers" });
  await closedGet({ provider: profile.slug });

  const snapshot = () => ({
    appointments: raw.prepare("SELECT * FROM appointments WHERE provider_user_id = ? ORDER BY id").all(userId),
    waitlist: raw.prepare("SELECT * FROM waitlist_entries WHERE provider_user_id = ? ORDER BY id").all(userId),
  });
  const before = snapshot();
  for (const action of ["book", "waitlist", "prepare_booking", "recover_booking", "reschedule", "review"]) {
    const response = await publicPost({
      request: new Request("https://neuroped.test/api/public-booking", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action, provider: profile.slug, clinic: "s13-a", serviceId: serviceA,
          startsAtLocal: `${date}T13:00`, preferredDate: date, token: "sintetico",
          guardianName: "Responsável sintético", patientName: "Paciente sintético",
          guardianEmail: "s13-a@example.test", guardianPhone: "11999998888", privacyAccepted: true,
        }),
      }), env,
    } as never);
    assert.equal(response.status, 403, `public POST fechado: ${action}`);
    assert.equal(((await response.json()) as any).code, "PUBLIC_SELF_BOOKING_DISABLED");
  }
  assert.deepEqual(snapshot(), before, "actions fechadas não gravam consulta nem lista de espera");

  // Agenda interna continua isolada por clínica (serviços de A não vazam p/ B).
  for (const [clinic, service] of [["s13-a", serviceA], ["s13-b", serviceB]] as const) {
    const response = await opsGet(opsContext(clinic) as never);
    assert.equal(response.status, 200);
    const body = await response.json() as any;
    assert.deepEqual(body.services.map((item: { id: string }) => item.id), [service]);
    assert.deepEqual(body.appointments, []);
    assert.deepEqual(body.waitlist, []);
  }
  console.log("✓ autoagendamento público fechado (403) nas duas clínicas, sem escrita; agenda interna isolada por clínica");
}
