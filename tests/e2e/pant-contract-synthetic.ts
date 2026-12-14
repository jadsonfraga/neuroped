/**
 * Ensaio técnico isolado. Não aceita caminhos de entrada, dados, certificado,
 * destino externo nem aprovação médica real. Cada PDF continua um rascunho.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { jsPDF } from "jspdf";
import { assertSignedPdfIntegrity, signPdfWithP12 } from "../../client/src/lib/icpSign.ts";
import { auditarDossie, type DossiePanty } from "../../client/src/lib/laudo/pantyAudit.ts";
import { createPantPdf } from "../../client/src/lib/renderizador/document.mjs";
import { structurePastedText } from "../../client/src/lib/renderizador/auto-structure.mjs";

const fixture = {
  family: "Relato sintético: a família diz que a criança concluiu a atividade.",
  school: "Relato sintético: a escola diz que a atividade ficou incompleta.",
  reconciliation: "As fontes descrevem contextos distintos; ambos os relatos foram preservados.",
};
const sha = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");
const run = (command: string, args: string[]) => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const dir = mkdtempSync(join(tmpdir(), "neuroped-pant-contrato-sintetico-"));
const work = (file: string) => join(dir, file);

function makeText(): string {
  // O intake real, com três fontes da fixture, preserva cada versão e o
  // registro da conciliação. O caso é construído aqui; não há entrada externa.
  return run("python3", ["-B", "-c", [
    "import json, sys",
    "from pathlib import Path",
    "sys.path.insert(0, 'tools/pant_intake')",
    "from neuroped_fluxo.core import validate, draft_documents, approve_text, handoff",
    "case = json.loads(Path('tools/pant_intake/exemplos/caso_demo_pronto.json').read_text())",
    "family, school, reconciliation = sys.argv[1:4]",
    "case['sources'].append({'id': 'escola', 'type': 'documento_escolar', 'date': '2026-09-05'})",
    "case['domains']['historia_atual'] = [{'text': report, 'source_id': sid, 'review_status': 'confirmado'} for sid, report in [('pais', family), ('escola', school)]]",
    "case['domains']['conduta'][0]['text'] = reconciliation",
    "case['contradictions'] = [{'resolved': False}]",
    "assert not validate(case)['can_handoff']",
    "case['contradictions'][0].update(resolved=True, resolution=reconciliation)",
    "draft = draft_documents(case)",
    "assert draft['status'] != 'BLOQUEADO'",
    "assert draft['not_final_pant'] and draft['not_signed']",
    "approval = approve_text(case, draft, 'Ator sintético', 'APROVAR TEXTO')",
    "assert approval['declaration_only'] and not approval['digital_signature']",
    "assert not handoff(case, draft, approval)['final_pdf_emitted']",
    "sys.stdout.write(draft['documents']['anamnese'])",
  ].join("\n"), fixture.family, fixture.school, fixture.reconciliation]);
}

function pantyAudit() {
  const panty: DossiePanty = {
    tipo: "PANTY",
    fontes: [
      { id: "pais", natureza: "familia", data: "2026-09-05", relato: fixture.family },
      { id: "escola", natureza: "escola", data: "2026-09-05", relato: fixture.school },
    ],
    divergencias: [{ id: "d1", fonteIds: ["pais", "escola"], descricao: fixture.reconciliation, resolvida: false }],
    hipoteses: [], metas: [], medicamentos: [],
    cronologiaRevisada: true, narrativaRevisada: true, revisaoCidConfirmada: true,
    aceiteMedico: { confirmado: false },
  };
  assert.ok(auditarDossie(panty).achados.some((issue) => issue.codigo === "ACEITE"));
  assert.equal(auditarDossie({ ...panty, aceiteMedico: {
    confirmado: true, responsavel: "Ator sintético", data: "2026-09-05",
  } }).apto, true);
  // "Apto" aqui é só auditoria documental; jamais renderiza/assina PANTY.
}

function asset(name: string): string {
  return JSON.parse(readFileSync("client/public/renderizador/" + name + ".json", "utf8")).data;
}

function docQA(file: string) {
  const match = run("pdfinfo", [file]).match(/^Pages:\s+(\d+)$/m);
  assert.ok(match, "Poppler deve reconhecer a estrutura e o número de páginas");
  const count = Number(match[1]);
  assert.ok(count >= 2, "prevê capa e conteúdo");
  const pages = Array.from({ length: count }, (_, index) => {
    const page = index + 1;
    const text = run("pdftotext", ["-f", String(page), "-l", String(page), file, "-"])
      .replace(/\s+/g, " ").trim();
    assert.match(text, /RASCUNHO\s*[·\u00b7]\s*NÃO LIBERADO/, "cada página deve continuar sendo rascunho");
    assert.doesNotMatch(text, /VERSÃO DEFINITIVA|REVISÃO MÉDICA CONFIRMADA/);
    const raster = work(`page-${page}`);
    run("pdftoppm", ["-f", String(page), "-l", String(page), "-r", "200", "-singlefile", "-png", file, raster]);
    const image = readFileSync(raster + ".png");
    assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.ok(image.readUInt32BE(16) >= 1000 && image.readUInt32BE(20) >= 1000);
    return { page, text_sha256: sha(text), raster_sha256: sha(image), text };
  });
  const contents = pages.map((p) => p.text).join(" ");
  for (const value of Object.values(fixture)) assert.ok(contents.includes(value), value);
  return pages.map(({ page, text_sha256, raster_sha256 }) => ({ page, text_sha256, raster_sha256 }));
}

function requireSyntheticAcceptance(
  text: string,
  pdf: Uint8Array,
  sourcePdfDigest: string,
  approval: { mode: string; statement: string; exactTextSha256: string } | undefined,
  pages: { page: number; text_sha256: string; raster_sha256: string }[],
  expectedPageIndexes: number[],
) {
  assert.equal(approval?.mode, "synthetic-not-medical");
  assert.equal(approval.statement, "APROVAR TEXTO FICTÍCIO");
  assert.equal(approval.exactTextSha256, sha(text), "versão do texto não aprovada");
  assert.equal(sourcePdfDigest, sha(pdf), "PDF mudou desde o QA");
  assert.deepEqual(pages.map((page) => page.page), expectedPageIndexes, "QA por página incompleto");
}

function testCertificate() {
  const password = randomBytes(18).toString("hex");
  run("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "1",
    "-subj", "/CN=NeuroPed Test Only/O=Offline Synthetic Fixture",
    "-keyout", work("ephemeral.key"), "-out", work("ephemeral.pem")]);
  run("openssl", ["pkcs12", "-export", "-keypbe", "PBE-SHA1-3DES", "-certpbe", "PBE-SHA1-3DES",
    "-macalg", "sha256", "-inkey", work("ephemeral.key"), "-in", work("ephemeral.pem"),
    "-out", work("ephemeral.p12"), "-passout", "pass:" + password]);
  const p12 = Uint8Array.from(readFileSync(work("ephemeral.p12"))).buffer;
  rmSync(work("ephemeral.key"));
  rmSync(work("ephemeral.p12"));
  return { p12, password };
}

function verifySignatureIndependently(bytes: Buffer) {
  const raw = bytes.toString("latin1");
  const ranges = Array.from(raw.matchAll(/\/ByteRange\s*\[\s*0\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g));
  assert.equal(ranges.length, 1);
  const [firstEnd, secondStart, secondLength] = ranges[0].slice(1).map(Number);
  assert.ok([firstEnd, secondStart, secondLength].every(Number.isSafeInteger));
  assert.ok(firstEnd > 0 && secondStart > firstEnd && secondLength > 0);
  assert.equal(secondStart + secondLength, bytes.length, "todos os bytes devem estar cobertos");
  const omitted = raw.slice(firstEnd, secondStart);
  assert.match(omitted, /^<[0-9a-f]+>$/i);
  const cms = Buffer.from(omitted.slice(1, -1), "hex");
  assert.equal(cms[0], 0x30, "CMS em sequência DER");
  const lengthBytes = cms[1] & 0x80 ? cms[1] & 0x7f : 0;
  assert.ok(lengthBytes <= 4);
  const contentLength = lengthBytes ? cms.readUIntBE(2, lengthBytes) : cms[1];
  const end = 2 + lengthBytes + contentLength;
  assert.ok(end > 4 && end <= cms.length);
  assert.ok(cms.subarray(end).every((byte) => byte === 0), "somente padding nulo após CMS");
  writeFileSync(work("cms.der"), cms.subarray(0, end));
  writeFileSync(work("signed-range.bin"), Buffer.concat([bytes.subarray(0, firstEnd), bytes.subarray(secondStart)]));
  // -noverify não confere confiança ICP-Brasil (certificado autoassinado).
  // -nointern obriga o certificado efêmero conhecido; mensagem e assinatura
  // continuam a ser verificadas criptograficamente pelo OpenSSL.
  run("openssl", ["cms", "-verify", "-binary", "-inform", "DER", "-noverify", "-nointern",
    "-certfile", work("ephemeral.pem"), "-in", work("cms.der"),
    "-content", work("signed-range.bin"), "-out", work("verified-signed-range.bin")]);
}

async function main() {
  assert.equal(process.argv.length, 2, "o ensaio não aceita parâmetros de entrada ou destino");
  pantyAudit();
  const text = makeText();
  const prepared = structurePastedText(text);
  const pdf = createPantPdf(jsPDF, prepared.markdown, {
    patient: "Caso fictício", detail: "Resultado de teste sem validade clínica",
    title: "Ensaio sintético de documentos", subtitle: "Não emitir", releaseStatus: "draft",
  }, {
    fonts: { normal: asset("regular.ttf"), bold: asset("bold.ttf"), italic: asset("italic.ttf") },
    logo: "data:image/png;base64," + asset("brasao.png"),
  });
  const draft = Buffer.from(pdf.output("arraybuffer"));
  const preview = work("preview.pdf");
  writeFileSync(preview, draft);
  const draftPages = docQA(preview);
  const indexes = Array.from({ length: pdf.getNumberOfPages() }, (_, i) => i + 1);
  const acceptance = { mode: "synthetic-not-medical", statement: "APROVAR TEXTO FICTÍCIO", exactTextSha256: sha(text) };
  assert.throws(() => requireSyntheticAcceptance(text, draft, sha(draft), undefined, draftPages, indexes));
  assert.throws(() => requireSyntheticAcceptance(text + "!", draft, sha(draft), acceptance, draftPages, indexes), /texto não aprovada/);
  assert.throws(() => requireSyntheticAcceptance(text, draft, sha(draft), acceptance, draftPages.slice(1), indexes), /QA por página incompleto/);
  const draftDigest = sha(draft);
  assert.throws(() => requireSyntheticAcceptance(text, Buffer.concat([draft, Buffer.from("!")]), draftDigest,
    acceptance, draftPages, indexes), /PDF mudou/);
  requireSyntheticAcceptance(text, draft, draftDigest, acceptance, draftPages, indexes);

  const { p12, password } = testCertificate();
  const signed = Buffer.from(await signPdfWithP12(draft, p12, password, {
    name: "NeuroPed Test Only", reason: "Somente teste criptográfico",
  }));
  await assertSignedPdfIntegrity(signed, indexes.length);
  verifySignatureIndependently(signed);
  // Altera um byte da versão do PDF sem modificar sua posição ou ByteRange:
  // o verificador externo deve recusar (digest do conteúdo assinado).
  const bad = Buffer.from(signed);
  assert.match(bad.subarray(0, 8).toString(), /^%PDF-\d\.\d/);
  bad[7] = bad[7] === 0x34 ? 0x35 : 0x34;
  assert.throws(() => verifySignatureIndependently(bad));
  assert.throws(() => verifySignatureIndependently(Buffer.concat([signed, Buffer.from("!")])));

  const signedFile = work("signed-test.pdf");
  writeFileSync(signedFile, signed);
  assert.deepEqual(docQA(signedFile), draftPages, "assinatura não muda o conteúdo nem as páginas");
  const manifest = {
    scope: "off-line-synthetic-rehearsal", text_sha256: sha(text), preview_sha256: draftDigest,
    signed_test_pdf_sha256: sha(signed), qa_pages: draftPages,
    sources: [
      { id: "pais", sha256: sha(fixture.family) },
      { id: "escola", sha256: sha(fixture.school) },
      { id: "medico", sha256: sha(fixture.reconciliation) },
    ],
    synthetic_acceptance: acceptance,
    clinical_release: "BLOCKED_EXTERNAL_PANT_V12", human_medical_approval: false,
    clinical_signature_verified: false, v12_assets_verified: false,
  };
  const registry = work("registry.sqlite");
  const db = new DatabaseSync(registry);
  try {
    db.exec("CREATE TABLE artifacts (id TEXT PRIMARY KEY, pdf BLOB NOT NULL, manifest TEXT NOT NULL)");
    db.prepare("INSERT INTO artifacts VALUES (?, ?, ?)").run("synthetic-test", signed, JSON.stringify(manifest));
  } finally {
    db.close();
  }
  const reader = new DatabaseSync(registry, { readOnly: true });
  try {
    const hit = reader.prepare("SELECT pdf, manifest FROM artifacts WHERE id = ?").get("synthetic-test");
    assert.ok(hit);
    assert.deepEqual(JSON.parse(String(hit.manifest)), manifest);
    const restored = Buffer.from(hit.pdf as Uint8Array);
    assert.deepEqual(restored, signed, "a releitura deve retornar exatamente os bytes arquivados");
    assert.equal(sha(restored), manifest.signed_test_pdf_sha256);
    verifySignatureIndependently(restored);
  } finally {
    reader.close();
  }
  console.log(JSON.stringify({
    ...manifest,
    source_reconciliation: "verified", approval_before_test_signature: "synthetic-only",
    independent_verifier: "OpenSSL CMS and Poppler", disposable_sqlite_readback: "verified",
    clinical_pdf_issued: false, panty_pdf_rendered: false,
  }, null, 2));
}

try {
  await main();
} finally {
  rmSync(dir, { recursive: true, force: true });
}
