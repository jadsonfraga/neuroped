/**
 * Comentário do clínico no diário (lacuna 16), com os handlers REAIS e todas
 * as migrations em SQLite. Dados 100% fictícios.
 *
 * Provado:
 *  - flag DESLIGADA: comentário recusado; registro e correção seguem iguais;
 *  - flag LIGADA: comentário só por sucessão de registro ativo, sem mudar
 *    campos, data nem origem do relato; histórico preserva o original;
 *  - comentário "para a família" passa pela trava de termos do Portal;
 *  - secretaria não comenta; outra clínica não comenta;
 *  - o cliente reenvia o relato cru (listas e sim/não intactos);
 *  - conteúdo cifrado em repouso e auditoria sem texto.
 *
 * Rodar: node --import tsx --test tests/unit/live-diary-comments.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";
import { onRequestGet as diaryGet, onRequestPost as diaryPost } from "../../functions/api/live/diaries/index";
import { diaryCommentEnabled, diaryReportFingerprint } from "../../shared/live-diaries";

const PATH = "/api/live/diaries";
const base = {
  clinicId: ALFA,
  patientId: "paciente-alfa",
  diaryId: "diario-sono",
  entryDate: "2026-11-01",
  reportedBy: "family",
  fields: { bedtime: "21:30", wakeups: 2, cochilo: true, gatilhos: ["barulho", "calor"], notes: "Relato fictício" },
};
type Row = { id: string; status: string; fields: Record<string, unknown> };

test("flag e impressão digital do relato", () => {
  for (const off of [undefined, "", "0", "false", true]) assert.equal(diaryCommentEnabled(off), false);
  assert.equal(diaryCommentEnabled("1"), true);
  assert.equal(
    diaryReportFingerprint({ b: 1, a: [1], comentarioClinico: "x", comentarioParaFamilia: true }),
    diaryReportFingerprint({ a: [1], b: 1 }),
    "comentário não entra na comparação; ordem das chaves não importa",
  );
  assert.notEqual(diaryReportFingerprint({ a: 1 }), diaryReportFingerprint({ a: 2 }));
  const screen = readFileSync("client/src/components/DiarioClinico.tsx", "utf8");
  assert.match(screen, /diaryCommentEnabled\(import\.meta\.env\?\.VITE_DIARIO_COMENTARIO\)/);
  assert.match(screen, /\{live && diaryCommentOn && activeClinicId && livePatientId && \(/);
  // Ligadas em produção por decisão do titular (17/12/2026): tela no build, servidor no wrangler.toml.
  const deploy = readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8");
  assert.match(deploy, /^ {10}VITE_DIARIO_COMENTARIO: "1"$/m);
  assert.doesNotMatch(deploy, /DIARY_COMMENTS_ENABLED\s*[:=]/, "flag do servidor não é injetada pelo workflow");
  assert.match(readFileSync("wrangler.toml", "utf8"), /^DIARY_COMMENTS_ENABLED = "true"$/m);
});

test("comentário do clínico: desligado por padrão, preserva o relato, trava termos para a família", async () => {
  const f = await fixture();
  try {
    const post = (body: unknown, user = "prof-a", tenant = ALFA) => f.call(user, diaryPost as never, PATH, "POST", body, tenant);
    const list = async () =>
      ((await (await f.call("prof-a", diaryGet as never, `${PATH}?clinicId=${ALFA}&patientId=paciente-alfa&diaryId=diario-sono`, "GET", undefined, ALFA)).json()) as { data: Row[] }).data;
    const created = (await (await post(base)).json()) as { id: string };
    const comment = (over: Record<string, unknown> = {}, fieldsOver: Record<string, unknown> = {}) => ({
      ...base, supersedesEntryId: created.id,
      fields: { ...base.fields, comentarioClinico: "Combinar horário fixo de dormir.", comentarioParaFamilia: true, ...fieldsOver },
      ...over,
    });

    // 1. Flag desligada: recusado, nada muda.
    const off = await post(comment());
    assert.equal(off.status, 400);
    assert.equal(((await off.json()) as { code: string }).code, "DIARY_COMMENT_DISABLED");
    assert.equal((await list())[0].id, created.id, "registro original segue ativo");
    // Correção comum (sem comentário) continua igual com a flag desligada.
    const plain = await post({ ...base, supersedesEntryId: created.id, fields: { ...base.fields, notes: "Correção fictícia" } });
    assert.equal(plain.status, 201);
    const current = (await plain.json()) as { id: string };

    (f.env as Record<string, unknown>).DIARY_COMMENTS_ENABLED = "true";
    const on = (over: Record<string, unknown> = {}, fieldsOver: Record<string, unknown> = {}) =>
      comment({ supersedesEntryId: current.id, ...over }, { notes: "Correção fictícia", ...fieldsOver });

    // 2. Relato precisa ser idêntico; precisa apontar registro ativo.
    assert.equal((await post(on({}, { bedtime: "22:00" }))).status, 400, "mudar campo do relato é recusado");
    assert.equal(((await (await post(on({ entryDate: "2026-11-02" }))).json()) as { code: string }).code, "DIARY_COMMENT_MUST_KEEP_REPORT");
    assert.equal((await post(on({ reportedBy: "school" }))).status, 400);
    assert.equal((await post(on({ supersedesEntryId: undefined }))).status, 400);
    assert.equal((await post(on({ supersedesEntryId: created.id }))).status, 409, "registro já sucedido não recebe comentário");
    assert.equal((await post(on({}, { comentarioClinico: "", comentarioParaFamilia: undefined }))).status, 201, "sem texto de comentário é uma correção comum");
    const afterEmpty = (await list())[0];
    // 3. Termos barrados só quando vai para a família.
    const barred = await post(on({ supersedesEntryId: afterEmpty.id }, { comentarioClinico: "Quadro compatível com TEA, nível 2." }));
    assert.equal(barred.status, 400);
    assert.equal(((await barred.json()) as { code: string }).code, "DIARY_COMMENT_FAMILY_TERMS");
    const teamOnly = await post(on({ supersedesEntryId: afterEmpty.id }, { comentarioClinico: "Hipótese a discutir: TEA nível 2.", comentarioParaFamilia: false }));
    assert.equal(teamOnly.status, 201, "comentário só da equipe não passa pela trava da família");
    const teamRow = (await teamOnly.json()) as { id: string; fields: Record<string, unknown> };
    // 4. Secretaria e outra clínica não comentam.
    assert.equal((await post(on({ supersedesEntryId: teamRow.id }), "sec-a")).status, 403);
    assert.equal((await post(on({ supersedesEntryId: teamRow.id, clinicId: BETA }), "prof-b", BETA)).status, 404);
    // 5. Comentário para a família, relato intacto (lista, número e sim/não).
    const ok = await post(on({ supersedesEntryId: teamRow.id }));
    assert.equal(ok.status, 201);
    const row = (await list())[0];
    assert.deepEqual(row.fields.gatilhos, ["barulho", "calor"]);
    assert.equal(row.fields.wakeups, 2);
    assert.equal(row.fields.cochilo, true);
    assert.equal(row.fields.comentarioClinico, "Combinar horário fixo de dormir.");
    assert.equal(row.fields.comentarioParaFamilia, true);
    // Histórico preserva todas as versões; cifra em repouso; auditoria sem texto.
    const versions = f.raw.prepare("SELECT status, payload_encrypted FROM live_diary_entries WHERE patient_id = 'paciente-alfa'").all() as Array<{ status: string; payload_encrypted: string }>;
    assert.ok(versions.filter((v) => v.status === "corrected").length >= 3);
    for (const v of versions) assert.doesNotMatch(v.payload_encrypted, /Combinar horário|Relato fictício/);
    const audits = f.raw.prepare("SELECT metadata_json FROM saas_audit_log WHERE action LIKE 'live_diary_entry_%'").all() as Array<{ metadata_json: string }>;
    assert.ok(audits.some((a) => /"clinicianComment":true/.test(a.metadata_json)));
    for (const a of audits) assert.doesNotMatch(a.metadata_json, /Combinar|nível|Relato/);
  } finally {
    f.raw.close();
  }
});
