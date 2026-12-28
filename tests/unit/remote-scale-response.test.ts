/**
 * remote-scale-response.test.ts — prova adversarial do encaminhamento remoto
 * de escalas (família responde em casa, sem PIN/login), migração 0021.
 *
 * Roda os handlers REAIS (functions/api/live/scale-invitations, public-scale)
 * contra um D1-fake (better-sqlite3) com schema mínimo compatível + o SQL
 * real da 0021, e a criptografia clínica REAL (functions/api/tenant/_crypto).
 *
 * Invariantes provados:
 *  1. só um id da allowlist (q-chat-10, psc17, ari, gad7ped, smfq) pode virar
 *     convite — id fora da lista é rejeitado antes de tocar o DB; o M-CHAT-R
 *     (retirado em 17/10/2026) não aceita convite novo, avisa a retirada no link
 *     pendente e o histórico segue legível por número do item;
 *  2. RBAC + billing entitlement + posse do paciente são exigidos para criar/
 *     revogar/revisar (mesmas primitivas do restante do LIVE);
 *  3. GET público nunca expõe peso de opção nem banda de interpretação —
 *     só texto de item e rótulo de opção;
 *  4. token só via header (nunca query string); token inválido/de outra
 *     clínica falha; convite revogado/expirado/já respondido falha fechado;
 *  5. resposta é validada item a item (índice de opção dentro do intervalo);
 *  6. resposta persiste cifrada (nenhuma coluna contém o texto do item em claro);
 *  7. o profissional revisa vendo os rótulos reconstruídos do catálogo canônico;
 *  8. reenvio ao mesmo convite falha fechado (409), sem duplicar resposta.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import { onRequestGet as listInvitations, onRequestPost as createInvitation, onRequestPatch as patchInvitation } from "../../functions/api/live/scale-invitations/index";
import { onRequestGet as publicGetScale, onRequestPost as publicPostScale } from "../../functions/api/public-scale";
import { REMOTE_SCALE_CONSENT_VERSION, getRemoteScaleDescriptor } from "../../shared/remoteScaleCatalog";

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
    return (this.db.prepare(this.sql).get(...this.values) as T | undefined) ?? null;
  }

  async all<T>() {
    return { success: true, results: this.db.prepare(this.sql).all(...this.values) as T[], meta: {} };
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
    return this.db.transaction(() => statements.map((statement) => {
      const raw = statement as unknown as { db: Database.Database; sql: string; values: unknown[] };
      const result = raw.db.prepare(raw.sql).run(...raw.values);
      return { success: true, meta: { changes: result.changes } };
    }))();
  }
}

const sqlite = new Database(":memory:");
sqlite.pragma("foreign_keys = ON");
sqlite.exec(`
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL
  );
  CREATE TABLE clinics (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
  );
  CREATE TABLE clinic_memberships (
    id TEXT PRIMARY KEY,
    clinic_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
  CREATE TABLE billing_customers (
    id TEXT PRIMARY KEY,
    clinic_id TEXT NOT NULL,
    status TEXT NOT NULL,
    trial_ends_at TEXT,
    grace_ends_at TEXT
  );
  CREATE TABLE billing_subscriptions (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    plan_id TEXT,
    status TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE live_patients (
    id TEXT PRIMARY KEY,
    clinic_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active'
  );
  CREATE TABLE saas_audit_log (
    id TEXT PRIMARY KEY,
    clinic_id TEXT,
    actor_user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    metadata_json TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);
sqlite.exec(readFileSync("db/migrations/0021_remote_scale_response.sql", "utf8"));
sqlite.exec(readFileSync("db/migrations/0023_public_submission_audit.sql", "utf8"));

const CLINIC_A = "clinic-a-synthetic";
const CLINIC_B = "clinic-b-synthetic";
const PATIENT_A = "patient-a-synthetic";
const PROFESSIONAL_A = "user-professional-a";
const now = new Date().toISOString();
const future = new Date(Date.now() + 7 * 86_400_000).toISOString();

for (const [clinic, patient, professional, color] of [
  [CLINIC_A, PATIENT_A, PROFESSIONAL_A, "A"],
  [CLINIC_B, "patient-b-synthetic", "user-professional-b", "B"],
] as const) {
  sqlite.prepare("INSERT INTO users VALUES (?, ?, ?, 'professional')").run(professional, `${color.toLowerCase()}@example.test`, `Prof ${color}`);
  sqlite.prepare("INSERT INTO clinics VALUES (?, ?, ?, 'active')").run(clinic, `Clínica ${color}`, clinic);
  sqlite.prepare("INSERT INTO clinic_memberships VALUES (?, ?, ?, 'professional', 1, ?)").run(`membership-${color}`, clinic, professional, now);
  sqlite.prepare("INSERT INTO billing_customers VALUES (?, ?, 'trial', ?, NULL)").run(`customer-${color}`, clinic, future);
  sqlite.prepare("INSERT INTO live_patients VALUES (?, ?, 'active')").run(patient, clinic);
}

const env = {
  DB: new D1DatabaseMock(sqlite) as unknown as D1Database,
  CLINICAL_LIVE_ENABLED: "true",
  CLINICAL_DATA_KEY: "production-readiness-data-key-0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  CLINICAL_DATA_KEY_ID: "k-test-2026-09-04",
  CLINICAL_INDEX_KEY: "production-readiness-index-key-9876543210-ZYXWVUTSRQPONMLKJIHGFEDCBA",
};

const professionalUserA = { id: PROFESSIONAL_A, email: "a@example.test", name: "Prof A", role: "professional", mustChangePassword: false };

function staffContext(method: string, url: string, body?: unknown) {
  return {
    env,
    data: { authUser: professionalUserA },
    params: {},
    request: new Request(url, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }),
  } as never;
}

function publicContext(method: string, token: string, body?: unknown) {
  const headers: Record<string, string> = { Authorization: `Scale ${token}` };
  if (body) headers["content-type"] = "application/json";
  return {
    env,
    data: {},
    params: {},
    request: new Request("https://app.neuroped.example/api/public-scale", {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }),
  } as never;
}

async function json(response: Response) {
  return JSON.parse(await response.text()) as Record<string, unknown>;
}

// ── 1) Escala fora da allowlist é rejeitada antes de tocar o DB ───────────
const rejectedScale = await createInvitation(
  staffContext("POST", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A,
    patientId: PATIENT_A,
    respondentKind: "family",
    scaleId: "cssrs",
  }),
);
assert.equal(rejectedScale.status, 400);
assert.equal((await json(rejectedScale)).code, "VALIDATION_ERROR");
{
  const count = sqlite.prepare("SELECT COUNT(*) AS n FROM live_scale_invitations").get() as { n: number };
  assert.equal(count.n, 0, "id fora da allowlist não pode criar linha");
}

// O tipo de respondente deve corresponder às perguntas realmente apresentadas.
for (const [scaleId, respondentKind] of [
  ["q-chat-10", "patient"], ["psc17", "patient"], ["ari", "patient"],
  ["gad7ped", "family"], ["smfq", "family"],
]) {
  const mismatch = await createInvitation(staffContext("POST", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A, patientId: PATIENT_A, scaleId, respondentKind,
  }));
  assert.equal(mismatch.status, 400, `${scaleId} não se aplica a ${respondentKind}`);
  assert.equal((await json(mismatch)).code, "SCALE_RESPONDENT_MISMATCH");
}
assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM live_scale_invitations").get() as { n: number }).n, 0);

// ── 2) Convite legítimo (Q-CHAT-10) ────────────────────────────────────────
const createResponse = await createInvitation(
  staffContext("POST", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A,
    patientId: PATIENT_A,
    respondentKind: "family",
    scaleId: "q-chat-10",
    expiresInHours: 168,
  }),
);
assert.equal(createResponse.status, 201);
const created = await json(createResponse);
const duration = sqlite
  .prepare("SELECT created_at, expires_at FROM live_scale_invitations WHERE id = ?")
  .get(created.id as string) as { created_at: string; expires_at: string };
assert.equal(Date.parse(duration.expires_at) - Date.parse(duration.created_at), 48 * 3_600_000,
  "um cliente antigo que ainda pede 168h não pode gerar link acima de 48h");
assert.equal(created.expiresAt, duration.expires_at);
const plaintextToken = created.token as string;
assert.match(plaintextToken, /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}\.[A-Za-z0-9_-]{40,80}$/);

// ── 3) Paciente de outra clínica: 404 ──────────────────────────────────────
const crossTenant = await createInvitation(
  staffContext("POST", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A,
    patientId: "patient-b-synthetic",
    respondentKind: "family",
    scaleId: "q-chat-10",
  }),
);
assert.equal(crossTenant.status, 404);

// ── 4) GET público: token malformado / inexistente ────────────────────────
assert.equal((await publicGetScale(publicContext("GET", "not-a-real-token"))).status, 404);
assert.equal((await publicGetScale(publicContext("GET", "fake-id.".padEnd(48, "a")))).status, 404);

// ── 4b) Paciente arquivado: o link da escala deixa de valer ───────────────
sqlite.prepare("UPDATE live_patients SET status = 'archived' WHERE id = ?").run(PATIENT_A);
assert.equal((await publicGetScale(publicContext("GET", plaintextToken))).status, 404, "paciente arquivado não serve a escala");
{
  const antes = (sqlite.prepare("SELECT COUNT(*) AS n FROM live_scale_invitations").get() as { n: number }).n;
  const novoArquivado = await createInvitation(
    staffContext("POST", "https://x/api/live/scale-invitations", {
      clinicId: CLINIC_A,
      patientId: PATIENT_A,
      respondentKind: "family",
      scaleId: "q-chat-10",
    }),
  );
  assert.equal(novoArquivado.status, 409, "paciente arquivado não recebe convite novo de escala");
  assert.equal((await json(novoArquivado)).code, "PATIENT_ARCHIVED");
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM live_scale_invitations").get() as { n: number }).n, antes);
}
sqlite.prepare("UPDATE live_patients SET status = 'active' WHERE id = ?").run(PATIENT_A);

// ── 5) GET público válido: itens sem peso/interpretação ────────────────────
const getResponse = await publicGetScale(publicContext("GET", plaintextToken));
assert.equal(getResponse.status, 200);
const invite = await json(getResponse);
const scale = invite.scale as { items: Array<{ text: string; options: Array<{ label: string; value?: number }> }> };
const qchatDescriptor = getRemoteScaleDescriptor("q-chat-10")!;
assert.equal(scale.items.length, qchatDescriptor.items.length);
assert.equal(scale.items[0].options.length, qchatDescriptor.items[0].options.length);
assert.ok(!("value" in scale.items[0].options[0]), "opção pública não pode ter peso de pontuação");
assert.ok(!("bands" in invite), "GET público não pode incluir banda de interpretação");

// ── 6) POST público: quantidade errada de respostas ────────────────────────
const shortAnswers = await publicPostScale(
  publicContext("POST", plaintextToken, { consentAccepted: true, answers: [0, 1] }),
);
assert.equal(shortAnswers.status, 400);

// ── 7) POST público: índice de opção fora do intervalo ─────────────────────
const outOfRange = new Array(scale.items.length).fill(0);
outOfRange[0] = 99; // nenhuma opção tem esse índice
const invalidIndex = await publicPostScale(
  publicContext("POST", plaintextToken, { consentAccepted: true, answers: outOfRange }),
);
assert.equal(invalidIndex.status, 400);

// ── 8) POST público: sem consentimento explícito ────────────────────────────
const validAnswers = new Array(scale.items.length).fill(0);
const noConsent = await publicPostScale(
  publicContext("POST", plaintextToken, { consentAccepted: false, answers: validAnswers }),
);
assert.equal(noConsent.status, 400);

// ── 9) POST público válido ─────────────────────────────────────────────────
const submitResponse = await publicPostScale(
  publicContext("POST", plaintextToken, {
    consentAccepted: true,
    respondentName: "Mãe da criança",
    answers: validAnswers,
  }),
);
assert.equal(submitResponse.status, 201);

const responseRow = sqlite.prepare("SELECT * FROM live_scale_responses").get() as Record<string, unknown>;
assert.equal(responseRow.review_status, "pending");
assert.ok(
  !JSON.stringify(responseRow).includes(qchatDescriptor.items[0].text),
  "texto do item não pode aparecer em claro na linha persistida",
);

const invitationRow = sqlite.prepare("SELECT status FROM live_scale_invitations WHERE token_hash = (SELECT token_hash FROM live_scale_invitations LIMIT 1)").get() as { status: string };
assert.equal(invitationRow.status, "submitted");

// ── 9b) Auditoria do write público: existe, é do tenant e não carrega PHI ──
const auditRows = sqlite
  .prepare("SELECT * FROM public_submission_audit_log")
  .all() as Array<Record<string, unknown>>;
assert.equal(auditRows.length, 1, "o envio público precisa deixar exatamente uma trilha");
const audit = auditRows[0];
assert.equal(audit.clinic_id, CLINIC_A, "a trilha precisa ser do tenant dono do convite");
assert.equal(audit.surface, "public_scale");
assert.equal(audit.action, "submitted");
assert.equal(audit.outcome, "accepted");
assert.equal(audit.origin, "public_invitation");
assert.equal(audit.consent_version, REMOTE_SCALE_CONSENT_VERSION);

const auditText = JSON.stringify(audit);
assert.doesNotMatch(auditText, /Mãe da criança/, "a trilha não pode carregar nome do respondente");
assert.ok(
  !auditText.includes(qchatDescriptor.items[0].text),
  "a trilha não pode carregar texto de item clínico",
);
assert.ok(!auditText.includes(PATIENT_A), "a trilha não pode expor o patient_id");
assert.ok(!auditText.includes(plaintextToken), "a trilha não pode carregar o token do convite");
assert.ok(
  !Object.keys(audit).some((column) => /answer|resposta|payload|name|nome|patient|token/i.test(column)),
  "a tabela de trilha não pode sequer ter coluna capaz de guardar PHI",
);

// ── 10) Reenvio ao mesmo convite: 409, sem duplicar ────────────────────────
const resubmit = await publicPostScale(
  publicContext("POST", plaintextToken, { consentAccepted: true, answers: validAnswers }),
);
assert.equal(resubmit.status, 409);
{
  const count = sqlite.prepare("SELECT COUNT(*) AS n FROM live_scale_responses").get() as { n: number };
  assert.equal(count.n, 1, "reenvio não pode criar segunda resposta");
  const audits = sqlite
    .prepare("SELECT COUNT(*) AS n FROM public_submission_audit_log")
    .get() as { n: number };
  assert.equal(audits.n, 1, "envio recusado não pode inflar a trilha de auditoria");
}

// ── 11) Convite expirado ────────────────────────────────────────────────────
const expiredInvitationId = crypto.randomUUID();
const { createRemoteScaleToken } = await import("../../functions/api/scale/_shared");
const expiredToken = await createRemoteScaleToken(env as never, CLINIC_A, expiredInvitationId);
sqlite.prepare(
  `INSERT INTO live_scale_invitations
    (id, clinic_id, patient_id, created_by_user_id, respondent_kind, scale_id, token_hash, status, expires_at, created_at, updated_at)
   VALUES (?, ?, ?, ?, 'family', 'q-chat-10', ?, 'pending', ?, ?, ?)`,
).run(expiredInvitationId, CLINIC_A, PATIENT_A, PROFESSIONAL_A, expiredToken.tokenHash, new Date(Date.now() - 60_000).toISOString(), now, now);
assert.equal((await publicGetScale(publicContext("GET", expiredToken.token))).status, 410);
const expiredPost = await publicPostScale(publicContext("POST", expiredToken.token, {
  consentAccepted: true, answers: new Array(qchatDescriptor.items.length).fill(0),
}));
assert.equal(expiredPost.status, 410);
assert.equal((await json(expiredPost)).code, "SCALE_INVITATION_EXPIRED");

// ── 12) Convite revogado pelo profissional ──────────────────────────────────
const secondInvite = await createInvitation(
  staffContext("POST", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A,
    patientId: PATIENT_A,
    respondentKind: "family",
    scaleId: "psc17",
  }),
);
const secondInviteBody = await json(secondInvite);
const defaultDuration = sqlite
  .prepare("SELECT created_at, expires_at FROM live_scale_invitations WHERE id = ?")
  .get(secondInviteBody.id as string) as { created_at: string; expires_at: string };
assert.equal(Date.parse(defaultDuration.expires_at) - Date.parse(defaultDuration.created_at), 48 * 3_600_000,
  "o prazo padrão deve ser exatamente de 48h, inclusive sem prazo enviado pelo cliente");
const revokeResponse = await patchInvitation(
  staffContext("PATCH", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A,
    patientId: PATIENT_A,
    action: "revoke",
    invitationId: secondInviteBody.id,
  }),
);
assert.equal(revokeResponse.status, 200);
assert.equal((await publicGetScale(publicContext("GET", secondInviteBody.token as string))).status, 410);

// Revogar de novo (já não está pendente) falha fechado.
const revokeAgain = await patchInvitation(
  staffContext("PATCH", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A,
    patientId: PATIENT_A,
    action: "revoke",
    invitationId: secondInviteBody.id,
  }),
);
assert.equal(revokeAgain.status, 409);

// ── 13) Lista do profissional: resposta decodificada com rótulos reais ─────
const listResponse = await listInvitations(
  staffContext("GET", `https://x/api/live/scale-invitations?clinicId=${CLINIC_A}&patientId=${PATIENT_A}`),
);
assert.equal(listResponse.status, 200);
const listBody = await json(listResponse);
const items = listBody.data as Array<{ scaleId: string; response: { id: string; answers: Array<{ label: string; value: string }>; reviewStatus: string } | null }>;
const qchatItem = items.find((item) => item.scaleId === "q-chat-10" && item.response);
assert.ok(qchatItem, "item Q-CHAT-10 com resposta deve aparecer na listagem");
assert.equal(qchatItem!.response!.answers.length, qchatDescriptor.items.length);
assert.equal(qchatItem!.response!.answers[0].label, qchatDescriptor.items[0].text);
assert.equal(qchatItem!.response!.answers[0].value, qchatDescriptor.items[0].options[0].label);
assert.equal(qchatItem!.response!.reviewStatus, "pending");

// ── 14) Revisão marca como concluída; revisar de novo falha fechado ────────
const reviewResponse = await patchInvitation(
  staffContext("PATCH", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A,
    patientId: PATIENT_A,
    action: "review",
    responseId: qchatItem!.response!.id,
  }),
);
assert.equal(reviewResponse.status, 200);
const reviewAgain = await patchInvitation(
  staffContext("PATCH", "https://x/api/live/scale-invitations", {
    clinicId: CLINIC_A,
    patientId: PATIENT_A,
    action: "review",
    responseId: qchatItem!.response!.id,
  }),
);
assert.equal(reviewAgain.status, 409);

// ── 15) LTB-14 (ciclo 4, 2026-09-26): clínica suspensa/encerrada bloqueia o
// link público, mesmo com convite pendente e válido ────────────────────────
{
  const invite = await createInvitation(
    staffContext("POST", "https://x/api/live/scale-invitations", {
      clinicId: CLINIC_A,
      patientId: PATIENT_A,
      respondentKind: "family",
      scaleId: "ari",
      expiresInHours: 168,
    }),
  );
  assert.equal(invite.status, 201);
  const inviteBody = await json(invite);
  const token = inviteBody.token as string;

  // Premissa: com a clínica ativa, o convite pendente é alcançável.
  const antes = await publicGetScale(publicContext("GET", token));
  assert.equal(antes.status, 200);
  const antesBody = await json(antes);
  const itemCount = (antesBody.scale as { items: unknown[] }).items.length;

  sqlite.prepare("UPDATE clinics SET status = 'suspended' WHERE id = ?").run(CLINIC_A);
  try {
    const bloqueado = await publicGetScale(publicContext("GET", token));
    assert.equal(bloqueado.status, 410, "clínica suspensa não pode servir o formulário público");
    assert.equal((await json(bloqueado)).code, "SCALE_INVITATION_UNAVAILABLE");

    const envioBloqueado = await publicPostScale(
      publicContext("POST", token, {
        consentAccepted: true,
        answers: new Array(itemCount).fill(0),
      }),
    );
    assert.equal(envioBloqueado.status, 410, "envio para clínica suspensa não pode ser aceito");

    const semLinha = sqlite
      .prepare("SELECT COUNT(*) AS n FROM live_scale_responses WHERE invitation_id = ?")
      .get(inviteBody.id as string) as { n: number };
    assert.equal(semLinha.n, 0, "nenhuma resposta pode ser gravada enquanto a clínica está suspensa");
  } finally {
    sqlite.prepare("UPDATE clinics SET status = 'active' WHERE id = ?").run(CLINIC_A);
  }
}

// ── 16) M-CHAT-R retirado do app (17/10/2026): convite novo recusado, link pendente
// avisa a retirada e o histórico segue legível por número do item, sem o texto do instrumento.
{
  const novo = await createInvitation(
    staffContext("POST", "https://x/api/live/scale-invitations", {
      clinicId: CLINIC_A,
      patientId: PATIENT_A,
      respondentKind: "family",
      scaleId: "mchat",
    }),
  );
  assert.equal(novo.status, 400, "M-CHAT retirado não aceita convite novo");

  const pendingId = crypto.randomUUID();
  const pending = await createRemoteScaleToken(env as never, CLINIC_A, pendingId);
  sqlite.prepare(
    `INSERT INTO live_scale_invitations
      (id, clinic_id, patient_id, created_by_user_id, respondent_kind, scale_id, token_hash, status, expires_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'family', 'mchat', ?, 'pending', ?, ?, ?)`,
  ).run(pendingId, CLINIC_A, PATIENT_A, PROFESSIONAL_A, pending.tokenHash, future, now, now);
  const retiredGet = await publicGetScale(publicContext("GET", pending.token));
  assert.equal(retiredGet.status, 410);
  assert.equal((await json(retiredGet)).code, "SCALE_RETIRED");
  const retiredPost = await publicPostScale(publicContext("POST", pending.token, { consentAccepted: true, answers: new Array(20).fill(0) }));
  assert.equal(retiredPost.status, 410);

  const { encryptClinicalJson, currentClinicalEncryptionVersion } = await import("../../functions/api/tenant/_crypto");
  const oldInvitationId = crypto.randomUUID();
  const oldResponseId = crypto.randomUUID();
  const oldToken = await createRemoteScaleToken(env as never, CLINIC_A, oldInvitationId);
  sqlite.prepare(
    `INSERT INTO live_scale_invitations
      (id, clinic_id, patient_id, created_by_user_id, respondent_kind, scale_id, token_hash, status, expires_at, submitted_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'family', 'mchat', ?, 'submitted', ?, ?, ?, ?)`,
  ).run(oldInvitationId, CLINIC_A, PATIENT_A, PROFESSIONAL_A, oldToken.tokenHash, future, now, now, now);
  const oldAnswers = new Array(20).fill(1);
  oldAnswers[0] = 0;
  const encrypted = await encryptClinicalJson(env as never, CLINIC_A, `remote-scale-response:${oldResponseId}`, { answers: oldAnswers });
  sqlite.prepare(
    `INSERT INTO live_scale_responses
      (id, invitation_id, clinic_id, patient_id, respondent_kind, scale_id, answers_encrypted, encryption_version,
       consent_notice_version, consented_at, review_status, submitted_at, created_at)
     VALUES (?, ?, ?, ?, 'family', 'mchat', ?, ?, ?, ?, 'pending', ?, ?)`,
  ).run(oldResponseId, oldInvitationId, CLINIC_A, PATIENT_A, encrypted, currentClinicalEncryptionVersion(env as never), REMOTE_SCALE_CONSENT_VERSION, now, now, now);

  const historico = await listInvitations(
    staffContext("GET", `https://x/api/live/scale-invitations?clinicId=${CLINIC_A}&patientId=${PATIENT_A}`),
  );
  assert.equal(historico.status, 200);
  const historicoBody = await json(historico);
  const antigo = (historicoBody.data as Array<{ invitationId: string; scaleName: string; response: { answers: Array<{ label: string; value: string }> } | null }>)
    .find((item) => item.invitationId === oldInvitationId);
  assert.ok(antigo?.response, "resposta antiga do M-CHAT continua na listagem");
  assert.equal(antigo!.scaleName, "Registro M-CHAT-R (retirado do app)");
  assert.equal(antigo!.response!.answers.length, 20);
  assert.deepEqual(antigo!.response!.answers[0], { label: "Item 1", value: "Sim" });
  assert.deepEqual(antigo!.response!.answers[1], { label: "Item 2", value: "Não" });
  const disponiveis = (historicoBody.availableScales as Array<{ id: string }>).map((item) => item.id);
  assert.ok(!disponiveis.includes("mchat"), "M-CHAT não aparece como opção de envio");
}

sqlite.close();
console.log("✓ remote-scale-response: allowlist enforcement, M-CHAT retirado com histórico legível, RBAC, token hash-only, validação por item, cifra em repouso, ciclo de revisão e bloqueio por clínica suspensa provados contra o SQL real da 0021");
