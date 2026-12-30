/**
 * Vitrine de especialidades presa à recepção do NeuroPed SDG (auditoria da
 * #2132, 30/12/2026). Sem `?clinic`, o diretório público lista profissionais
 * de TODAS as clínicas com contato ativo; numa plataforma com mais de uma
 * clínica, a família que chega pela vitrine institucional poderia escolher
 * outro profissional e mandar o pedido ao destinatário errado.
 *
 * A vitrine usa `?clinic=@neuroped-sdg` (PUBLIC_IDENTITY.receptionClinicRef).
 * Aqui, duas clínicas sintéticas: a institucional, criada pelos scripts REAIS
 * de provisionamento e ativação, e uma clínica Beta com profissional público.
 * Com a referência, só a institucional aparece; o profissional da Beta não
 * abre perfil nem recebe pedido; sem a clínica institucional (ou com duas)
 * tudo falha fechado. O autoagendamento continua fechado (403).
 *
 * Rodar: node --import tsx tests/unit/public-booking-institutional-clinic.test.ts
 * Só dados fictícios.
 */
import assert from "node:assert/strict";
import type { DatabaseSync } from "node:sqlite";
import { OPERATIONAL_KEY, addBetaClinic, freshDb, twoClinicFixture } from "../fixtures/public-booking-two-clinics";
import { onRequestGet as publicGet, onRequestPost as publicPost, resolvePublicClinicRef } from "../../functions/api/public-booking";
import { PUBLIC_IDENTITY, RECEPTION_CONTACT_HREF } from "../../shared/public-identity";
import { isValidClinicSlug } from "../../shared/tenant";

const REF = PUBLIC_IDENTITY.receptionClinicRef;

// A referência nunca pode ser tomada por uma clínica cadastrada.
assert.equal(isValidClinicSlug(REF), false, "referência pública não pode ser slug válido de clínica");
assert.equal(RECEPTION_CONTACT_HREF, "#/agendar?clinic=%40neuroped-sdg");

const hostileEnv = (d1: D1Database) => ({ DB: d1, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY, PUBLIC_SELF_BOOKING: "on" });
async function get(d1: D1Database, query: string) {
  const response = await publicGet({ env: hostileEnv(d1), request: new Request(`https://x.test/api/public-booking?${query}`) } as never);
  return { status: response.status, body: (await response.json()) as any };
}
async function post(d1: D1Database, body: Record<string, unknown>) {
  const response = await publicPost({
    env: hostileEnv(d1),
    request: new Request("https://x.test/api/public-booking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  } as never);
  return { status: response.status, body: (await response.json()) as any };
}
const refQuery = `clinic=${encodeURIComponent(REF)}`;
const count = (raw: DatabaseSync, sql: string) => Number((raw.prepare(sql).get() as { n: number }).n);
const contact = { guardianName: "Resp Sintético", guardianPhone: "11999998888", guardianEmail: "", patientName: "Criança Sintética", privacyAccepted: true };

// 1. Sem clínica institucional: a referência falha fechado, nunca cai no diretório geral.
{
  const t = freshDb();
  addBetaClinic(t.raw);
  const general = await get(t.d1, "action=providers");
  assert.deepEqual(general.body.providers.map((p: any) => p.slug), ["dra-beta"], "sem ?clinic o diretório mostra a outra clínica (o risco)");
  assert.equal(await resolvePublicClinicRef(t.d1, REF), REF, "sem institucional a referência não resolve");
  const scoped = await get(t.d1, `action=providers&${refQuery}`);
  assert.equal(scoped.status, 200);
  assert.deepEqual(scoped.body.providers, [], "vitrine institucional não lista profissional de outra clínica");
  const wait = await post(t.d1, { action: "waitlist", provider: "dra-beta", clinic: REF, serviceId: "svc-beta", ...contact });
  assert.equal(wait.status, 409, "pedido pela vitrine não vai a outra clínica");
  assert.equal(count(t.raw, "SELECT COUNT(*) AS n FROM waitlist_entries"), 0);
}

// 2. Clínica institucional real (provisionamento + ativação) ao lado da Beta.
const t = await twoClinicFixture();
const { institutionalSlug, ownerSlug, ownerService } = t;
{
  assert.equal(await resolvePublicClinicRef(t.d1, REF), institutionalSlug, "referência resolve para a clínica institucional");
  assert.equal(await resolvePublicClinicRef(t.d1, "clinica-beta"), "clinica-beta", "slug comum segue igual");
  assert.equal(await resolvePublicClinicRef(t.d1, null), null, "sem clínica segue igual");

  const general = await get(t.d1, "action=providers");
  assert.deepEqual(general.body.providers.map((p: any) => p.slug).sort(), [ownerSlug, "dra-beta"].sort(), "diretório geral inalterado");
  const scoped = await get(t.d1, `action=providers&${refQuery}`);
  assert.deepEqual(scoped.body.providers.map((p: any) => p.slug), [ownerSlug], "vitrine lista só o profissional do NeuroPed SDG");

  const ownerProfile = await get(t.d1, `action=profile&provider=${ownerSlug}&${refQuery}`);
  assert.equal(ownerProfile.status, 200);
  assert.equal(ownerProfile.body.receptionOnly, true);
  assert.ok(ownerProfile.body.services.length > 0);
  const betaProfile = await get(t.d1, `action=profile&provider=dra-beta&${refQuery}`);
  assert.ok(!betaProfile.body?.services, "perfil de outra clínica não abre pela vitrine institucional");

  // Pedido de contato: Beta recusada; institucional aceita e grava na clínica certa.
  const betaWait = await post(t.d1, { action: "waitlist", provider: "dra-beta", clinic: REF, serviceId: "svc-beta", ...contact });
  assert.equal(betaWait.status, 409);
  const ownerWait = await post(t.d1, { action: "waitlist", provider: ownerSlug, clinic: REF, serviceId: ownerService, ...contact });
  assert.equal(ownerWait.status, 201, JSON.stringify(ownerWait.body));
  const rows = t.raw.prepare(`SELECT clinic_id, provider_user_id FROM waitlist_entries`).all() as Array<{ clinic_id: string; provider_user_id: string }>;
  assert.equal(rows.length, 1);
  assert.match(rows[0].clinic_id, /^institutional-/, "pedido gravado na clínica institucional");
  assert.equal(rows[0].provider_user_id, "u-owner");
  const noConsent = await post(t.d1, { action: "waitlist", provider: ownerSlug, clinic: REF, serviceId: ownerService, ...contact, privacyAccepted: false });
  assert.equal(noConsent.status, 400, "sem consentimento não grava");

  // Só a recepção agenda: a referência não reabre nenhuma ação fechada.
  const appointmentsBefore = count(t.raw, "SELECT COUNT(*) AS n FROM appointments");
  const slots = await get(t.d1, `action=slots&provider=${ownerSlug}&${refQuery}&service=${ownerService}&date=2027-02-01`);
  assert.equal(slots.status, 403);
  assert.equal(slots.body.code, "PUBLIC_SELF_BOOKING_DISABLED");
  for (const action of ["book", "prepare_booking", "recover_booking", "reschedule"]) {
    const attempt = await post(t.d1, { action, provider: ownerSlug, clinic: REF, serviceId: ownerService, startsAtLocal: "2027-02-01T09:30", ...contact });
    assert.equal(attempt.status, 403, action);
    assert.equal(attempt.body.code, "PUBLIC_SELF_BOOKING_DISABLED", action);
  }
  assert.equal(count(t.raw, "SELECT COUNT(*) AS n FROM appointments"), appointmentsBefore, "nenhuma consulta criada");
}

// 3. Rastro adulterado: sem a auditoria do provisionamento, não é institucional.
{
  t.raw.exec("PRAGMA foreign_keys = OFF;");
  const audit = t.raw.prepare(`SELECT * FROM saas_audit_log WHERE action = 'institutional_internal_access_granted'`).get() as Record<string, unknown>;
  t.raw.prepare(`DELETE FROM saas_audit_log WHERE id = ?`).run(audit.id as string);
  assert.equal(await resolvePublicClinicRef(t.d1, REF), REF, "sem auditoria a referência não resolve");
  assert.deepEqual((await get(t.d1, `action=providers&${refQuery}`)).body.providers, []);
  t.raw.prepare(`INSERT INTO saas_audit_log (id, clinic_id, actor_user_id, action, target_type, target_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(audit.id as string, audit.clinic_id as string, audit.actor_user_id as string, audit.action as string, audit.target_type as string, audit.target_id as string, audit.metadata_json as string, audit.created_at as string);
  assert.equal(await resolvePublicClinicRef(t.d1, REF), institutionalSlug);

  // Duas clínicas "institucionais": ambiguidade falha fechado.
  t.raw.prepare(`INSERT INTO clinics (id, slug, name, status, created_by_user_id) VALUES ('institutional-ffffffffffffffffffffffff', 'neuroped-sdg-ffffffffffff', 'Cópia', 'active', 'u-beta')`).run();
  t.raw.prepare(`INSERT INTO clinic_memberships (clinic_id, user_id, role, active) VALUES ('institutional-ffffffffffffffffffffffff', 'u-beta', 'owner', 1)`).run();
  t.raw.prepare(`INSERT INTO saas_audit_log (id, clinic_id, actor_user_id, action, target_type, target_id) VALUES ('institutional-agenda-v1-ffffffffffffffffffffffff', 'institutional-ffffffffffffffffffffffff', 'u-beta', 'institutional_internal_access_granted', 'clinic', 'institutional-ffffffffffffffffffffffff')`).run();
  assert.equal(await resolvePublicClinicRef(t.d1, REF), REF, "duas institucionais: não escolhe às cegas");
  assert.deepEqual((await get(t.d1, `action=providers&${refQuery}`)).body.providers, []);
}

console.log("✓ vitrine presa à clínica institucional: duas clínicas sintéticas, falha fechado, sem autoagendamento");
