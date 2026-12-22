import assert from "node:assert/strict";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";
import { onRequestGet as staffGet, onRequestPost as staffPost, onRequestPatch as staffPatch } from "../../functions/api/live/brincamente";
import { onRequestGet as familyGet, onRequestPost as familyPost } from "../../functions/api/public-brincamente";
import { onRequestPost as familyAccessPost } from "../../functions/api/public-family-access";
import { generateFamilyCredential } from "../../functions/api/family-access/_shared";
import { encryptClinicalJson } from "../../functions/api/tenant/_crypto";

/**
 * Prova do BrincaMente integrado, com banco descartável e duas crianças
 * fictícias da MESMA clínica: liberar para uma, registrar pela família dela,
 * e o relato só aparece no painel dela — nunca no da outra.
 */
const f = await fixture();
const env = Object.assign(f.env, { BRINCAMENTE_ENABLED: "true" });
const db = env.DB;
const path = "/api/live/brincamente";
const CRIANCA_A = "paciente-alfa"; // 48 meses
const CRIANCA_B = "paciente-alfa-2"; // 30 meses, mesma clínica, sem liberação

function monthsAgo(n: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 10);
}

f.raw
  .prepare("INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted) VALUES (?, ?, ?, 'cifrado-ficticio')")
  .run(CRIANCA_B, ALFA, "prof-a");
for (const [patientId, birthDate] of [[CRIANCA_A, monthsAgo(48)], [CRIANCA_B, monthsAgo(30)]] as const) {
  const encrypted = await encryptClinicalJson(env, ALFA, `patient-profile:${patientId}`, { birthDate });
  f.raw.prepare("UPDATE live_patients SET profile_encrypted = ? WHERE id = ?").run(encrypted, patientId);
}

async function familyToken(patientId: string): Promise<string> {
  const credential = await generateFamilyCredential(db, env, {
    clinicId: ALFA,
    patientId,
    createdByUserId: "prof-a",
    consultationDate: new Date().toISOString().slice(0, 10),
  });
  const response = await familyAccessPost({
    request: new Request("https://test.invalid/api/public-family-access?view=login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: credential.login, code: credential.code }),
    }),
    env,
  } as never);
  assert.equal(response.status, 200);
  const data = await response.json();
  return data.sessionToken as string;
}

async function familyCall(handler: typeof familyGet, method: string, token: string, body?: unknown) {
  return handler({
    request: new Request("https://test.invalid/api/public-brincamente", {
      method,
      headers: {
        ...(token ? { Authorization: `Family ${token}` } : {}),
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  } as never);
}

const tokenA = await familyToken(CRIANCA_A);
const tokenB = await familyToken(CRIANCA_B);
const scopeA = { clinicId: ALFA, patientId: CRIANCA_A };
const scopeB = { clinicId: ALFA, patientId: CRIANCA_B };
const releasesPathA = path + "?" + new URLSearchParams({ ...scopeA, view: "releases" });
const reportsPathA = path + "?" + new URLSearchParams({ ...scopeA, view: "reports" });
const reportsPathB = path + "?" + new URLSearchParams({ ...scopeB, view: "reports" });

// ── Liberação pela recepção (escopo dela) ──────────────────────────────────
// A recepção (assistente) libera; o financeiro, não; outra clínica, não.
// CRIANCA_A tem 48 meses: "iguais-da-sala" (b08–b11) está na faixa dela;
// "letras-e-numeros-escolhas" (b12–b15) está fora — desde a correção de
// 21/12/2026 a liberação fora da faixa é recusada na escrita (a família não
// veria a brincadeira). A linha fora da faixa usada adiante para provar a
// revalidação do lado da família é inserida direto no banco, simulando uma
// liberação legada (como a que existia em produção).
const released = await f.call("sec-a", staffPost, path, "POST", {
  ...scopeA,
  activityIds: ["iguais-da-sala"],
});
assert.equal(released.status, 201);
const releasedData = await released.json();
assert.deepEqual(releasedData.data.created.sort(), ["iguais-da-sala"]);
assert.equal(
  (await f.call("sec-a", staffPost, path, "POST", { ...scopeA, activityIds: ["letras-e-numeros-escolhas"] })).status,
  400,
);
f.raw
  .prepare(
    "INSERT INTO live_brincamente_releases (id, clinic_id, patient_id, released_by_user_id, activity_id, status, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?)",
  )
  .run("liberacao-legada-fora-da-faixa", ALFA, CRIANCA_A, "prof-a", "letras-e-numeros-escolhas", new Date().toISOString());
assert.equal((await f.call("fin-a", staffPost, path, "POST", { ...scopeA, activityIds: ["lembra-duas"] })).status, 403);
assert.equal((await f.call("prof-b", staffPost, path, "POST", { ...scopeA, activityIds: ["lembra-duas"] })).status, 403);
// Paciente de outra clínica com clinicId da ALFA: anti-enumeração.
assert.equal(
  (await f.call("sec-a", staffPost, path, "POST", { clinicId: ALFA, patientId: "paciente-beta", activityIds: ["lembra-duas"] })).status,
  404,
);
// Atividade fora do catálogo é recusada.
assert.equal((await f.call("sec-a", staffPost, path, "POST", { ...scopeA, activityIds: ["nao-existe"] })).status, 400);
// Liberar de novo não duplica: volta como "already".
const releasedAgain = await f.call("sec-a", staffPost, path, "POST", { ...scopeA, activityIds: ["iguais-da-sala"] });
assert.equal(releasedAgain.status, 200);
assert.deepEqual((await releasedAgain.json()).data.already, ["iguais-da-sala"]);
const openReleases = f.raw
  .prepare("SELECT COUNT(*) AS n FROM live_brincamente_releases WHERE clinic_id = ? AND patient_id = ? AND status = 'active'")
  .get(ALFA, CRIANCA_A) as { n: number };
assert.equal(openReleases.n, 2);

// ── Lado da família: a sessão diz qual é a criança ─────────────────────────
const areaA = await (await familyCall(familyGet, "GET", tokenA)).json();
assert.equal(areaA.ageMonths, 48);
assert.deepEqual(areaA.releasedIds.sort(), ["iguais-da-sala", "letras-e-numeros-escolhas"]);
const areaB = await (await familyCall(familyGet, "GET", tokenB)).json();
assert.equal(areaB.ageMonths, 30);
assert.deepEqual(areaB.releasedIds, []);
// Sem sessão, nada.
assert.equal((await familyCall(familyGet, "GET", "")).status, 401);

// ── Registro da família da criança A ───────────────────────────────────────
const relato = {
  activityId: "iguais-da-sala",
  outcome: "fez com apoio",
  engagementSeconds: 43,
  observation: "Pediu para olhar outra vez.",
  clientRequestId: "req-ficticio-0001",
};
const saved = await familyCall(familyPost, "POST", tokenA, relato);
assert.equal(saved.status, 201);
const savedData = await saved.json();
assert.ok(savedData.id);

// Reenvio do MESMO relato após timeout: devolve o mesmo registro, sem duplicar.
const resent = await familyCall(familyPost, "POST", tokenA, relato);
assert.equal(resent.status, 200);
const resentData = await resent.json();
assert.equal(resentData.deduplicated, true);
assert.equal(resentData.id, savedData.id);
const sessionCount = f.raw
  .prepare("SELECT COUNT(*) AS n FROM live_brincamente_sessions WHERE clinic_id = ? AND patient_id = ?")
  .get(ALFA, CRIANCA_A) as { n: number };
assert.equal(sessionCount.n, 1);

// A família da criança B não registra brincadeira que não foi liberada para ela.
assert.equal((await familyCall(familyPost, "POST", tokenB, { ...relato, clientRequestId: "req-ficticio-0002" })).status, 403);
// Liberada mas fora da faixa da criança A (48 meses): o servidor recusa.
assert.equal(
  (await familyCall(familyPost, "POST", tokenA, { ...relato, activityId: "letras-e-numeros-escolhas", clientRequestId: "req-ficticio-0003" })).status,
  400,
);
// Validações literais: taxonomia, tempo, observação, atividade, deduplicação.
assert.equal((await familyCall(familyPost, "POST", tokenA, { ...relato, outcome: "foi bem", clientRequestId: "req-ficticio-0004" })).status, 400);
assert.equal((await familyCall(familyPost, "POST", tokenA, { ...relato, engagementSeconds: 3601, clientRequestId: "req-ficticio-0005" })).status, 400);
assert.equal((await familyCall(familyPost, "POST", tokenA, { ...relato, observation: "x".repeat(501), clientRequestId: "req-ficticio-0006" })).status, 400);
assert.equal((await familyCall(familyPost, "POST", tokenA, { ...relato, activityId: "nao-existe", clientRequestId: "req-ficticio-0007" })).status, 400);
assert.equal((await familyCall(familyPost, "POST", tokenA, { activityId: "iguais-da-sala", outcome: "recusou" })).status, 400);

// A observação nunca aparece em claro na tabela crua.
const rawSessions = JSON.stringify(f.raw.prepare("SELECT * FROM live_brincamente_sessions").all());
assert.ok(!rawSessions.includes("Pediu para olhar outra vez"));

// ── Painel profissional: o relato aparece só na criança certa ──────────────
const reportsA = await (await f.call("prof-a", staffGet, reportsPathA)).json();
assert.equal(reportsA.data.reports.length, 1);
assert.equal(reportsA.data.reports[0].id, savedData.id);
assert.equal(reportsA.data.reports[0].outcome, "fez com apoio");
assert.equal(reportsA.data.reports[0].engagementSeconds, 43);
assert.equal(reportsA.data.reports[0].observation, "Pediu para olhar outra vez.");
assert.equal(reportsA.data.reports[0].source, "registro da família");
assert.equal(reportsA.data.reports[0].activityTitle, "Cadê o igual?");
const reportsB = await (await f.call("prof-a", staffGet, reportsPathB)).json();
assert.equal(reportsB.data.reports.length, 0);
// A recepção gerencia liberações, mas NÃO lê os relatos da família.
assert.equal((await f.call("sec-a", staffGet, reportsPathA)).status, 403);
assert.equal((await f.call("sec-a", staffGet, releasesPathA)).status, 200);
// Outra clínica não lê nada daqui.
assert.equal(
  (await f.call("prof-b", staffGet, path + "?" + new URLSearchParams({ clinicId: BETA, patientId: "paciente-beta", view: "reports" }))).status,
  200,
);
assert.equal((await f.call("prof-a", staffGet, path + "?" + new URLSearchParams({ clinicId: BETA, patientId: "paciente-beta", view: "reports" }))).status, 403);

// ── Revogação encerra a brincadeira na hora ────────────────────────────────
const releasesNow = await (await f.call("sec-a", staffGet, releasesPathA)).json();
const releaseId = releasesNow.data.releases.find((r: { activityId: string }) => r.activityId === "iguais-da-sala").id;
assert.equal((await f.call("sec-a", staffPatch, path, "PATCH", { ...scopeA, action: "revoke_release", releaseId })).status, 200);
assert.equal(
  (await familyCall(familyPost, "POST", tokenA, { ...relato, clientRequestId: "req-ficticio-0008" })).status,
  403,
);
const areaAfterRevoke = await (await familyCall(familyGet, "GET", tokenA)).json();
assert.deepEqual(areaAfterRevoke.releasedIds, ["letras-e-numeros-escolhas"]);
// Revogar de novo é conflito, não sucesso falso.
assert.equal((await f.call("sec-a", staffPatch, path, "PATCH", { ...scopeA, action: "revoke_release", releaseId })).status, 409);

// ── Sem a flag, tudo falha fechado ─────────────────────────────────────────
delete (env as Record<string, unknown>).BRINCAMENTE_ENABLED;
assert.equal((await familyCall(familyGet, "GET", tokenA)).status, 503);
assert.equal((await familyCall(familyPost, "POST", tokenA, relato)).status, 503);
assert.equal((await f.call("prof-a", staffGet, reportsPathA)).status, 503);
assert.equal((await f.call("sec-a", staffPost, path, "POST", { ...scopeA, activityIds: ["lembra-duas"] })).status, 503);

console.log("brincamente-api ok");
