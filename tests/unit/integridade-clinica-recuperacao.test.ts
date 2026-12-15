/** Handlers clínicos reais e backup SQLite isolado, com casos fictícios. Sem rede. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { mock, test } from "node:test";
import { fixture, ALFA } from "./_multiclinic-fixture";
import { onRequestPost as createPatient, onRequestGet as readPatients } from "../../functions/api/live/patients/index";
import { onRequestPost as createEvent, onRequestGet as readEvents } from "../../functions/api/live/events/index";
import { onRequestPost as createDoc, onRequestGet as readDocs } from "../../functions/api/live/documents/index";
import { onRequestGet as exportTenant } from "../../functions/api/tenants/[id]/export";
import { decryptClinicalJson } from "../../functions/api/tenant/_crypto";

const day = "2026-12-14T12:00:00.000Z";
const A = { name: "Pessoa Fictícia Lima Alfa", birthDate: "2016-05-01", marker: "NOTA-SINTETICA-A-COM-AJUDA" };
const B = { name: "Pessoa Fictícia Lima Alba", birthDate: "2016-05-02", marker: "NOTA-SINTETICA-B-SEM-AJUDA" };
const sha = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex");

test("cadastro, registros e rascunhos privados não cruzam pacientes; exportação e backup recuperam conteúdo", async () => {
  const f = await fixture();
  const dir = mkdtempSync(join(tmpdir(), "ig-neuroped-sintetico-"));
  let recovered: DatabaseSync | undefined;
  try {
    // O fixture genérico começa com marcadores de outras provas. Este teste
    // cria os próprios cadastros cifrados via API, não aproveita essas linhas.
    f.raw.exec("DELETE FROM live_patients");
    const call = (h: (c: never) => Response | Promise<Response>, path: string, method = "GET", body?: unknown) =>
      f.call("owner-a", h, path, method, body, ALFA);
    const checked = async (response: Response, code: number) => {
      assert.equal(response.status, code, await response.clone().text());
      return response.json();
    };
    const records = [];
    for (const person of [A, B]) {
      const patient = await checked(await call(createPatient, "/api/live/patients", "POST", {
        clinicId: ALFA, name: person.name, birthDate: person.birthDate,
      }), 201);
      assert.ok(patient.id);
      const event = await checked(await call(createEvent, "/api/live/events", "POST", {
        clinicId: ALFA, patientId: patient.id, eventType: "observation", occurredAt: day,
        encounterId: "nppr-v1-anamnese-queixaPrincipal", provenanceKind: "documented", provenanceSource: "clinician",
        payload: { domain: "other", findingStatus: "present", valueText: person.marker },
      }), 201);
      const attachment = Buffer.from("ANEXO-FICTICIO PRIVADO " + person.marker, "utf8");
      const document = await checked(await call(createDoc, "/api/live/documents", "POST", {
        clinicId: ALFA, patientId: patient.id, documentType: "other", origin: "clinician", status: "draft",
        familyVisibility: false, issuedAt: day,
        content: { kind: "test-only-embedded-attachment", bytesBase64: attachment.toString("base64"), sha256: sha(attachment) },
      }), 201);
      records.push({ patientId: patient.id as string, eventId: event.id as string, documentId: document.id as string, marker: person.marker, hash: sha(attachment) });
    }
    const [a,b] = records;
    assert.notEqual(a.patientId,b.patientId);
    // A edição de uma versão não pode apontar para o documento do outro cadastro.
    const otherVersion = await call(createDoc, "/api/live/documents", "POST", {
      clinicId:ALFA, patientId:b.patientId, documentId:a.documentId,
      documentType:"other", origin:"clinician", status:"draft", content:"Troca fictícia proibida",
    });
    assert.equal(otherVersion.status,404);
    const release = await call(createDoc, "/api/live/documents", "POST", {
      clinicId:ALFA, patientId:a.patientId, documentType:"report", origin:"clinician",
      status:"published", familyVisibility:true, content:{mimeType:"application/pdf",signature:{status:"unsigned"}},
    });
    assert.equal(release.status,503);
    assert.equal((await release.json() as {code:string}).code,"SIGNATURE_VERIFIER_UNAVAILABLE");
    const list = await checked(await call(readPatients, `/api/live/patients?clinicId=${ALFA}&q=Pessoa%20Fictícia%20Lima`), 200);
    assert.deepEqual(list.data.map((row: { profile: { name: string; birthDate: string } }) => [row.profile.name,row.profile.birthDate]).sort(),
      [[A.name,A.birthDate],[B.name,B.birthDate]].sort());
    for (const current of [a,b,a]) {
      const query = `?clinicId=${ALFA}&patientId=${current.patientId}`;
      const timeline = await checked(await call(readEvents, "/api/live/events" + query + "&status=active"), 200);
      assert.deepEqual(timeline.data.map((e: { id: string; payload: { valueText: string } }) => [e.id,e.payload.valueText]), [[current.eventId,current.marker]]);
      const docs = await checked(await call(readDocs, "/api/live/documents" + query), 200);
      assert.deepEqual(docs.data.map((d: { id:string; patientId:string }) => [d.id,d.patientId]),[[current.documentId,current.patientId]]);
    }

    const archive = await checked(await call(exportTenant, `/api/tenants/${ALFA}/export?format=json`), 200);
    assert.equal(archive.manifest.complete, true);
    assert.equal(archive.manifest.counts.patients, 2);
    assert.equal(archive.manifest.counts.clinicalEvents, 2);
    assert.equal(archive.manifest.digestSha256, sha(JSON.stringify({
      schemaVersion: archive.manifest.schemaVersion,
      generatedAt: archive.manifest.generatedAt,
      data: archive.data,
    })));
    const serial = JSON.stringify(archive);
    for (const value of records) for (const field of [value.patientId,value.eventId,value.documentId,value.marker,value.hash]) assert.ok(serial.includes(field), "exportação deve conter o vínculo e conteúdo esperado");
    assert.ok(serial.includes("bytesBase64"), "o anexo embutido veio no pacote");
    assert.doesNotMatch(serial, /clinica-beta-sintetica/);

    const tables = ["live_patients","live_clinical_events","live_documents","live_document_versions"];
    const digests = (db: DatabaseSync) => Object.fromEntries(tables.map(t => [
      t, sha(JSON.stringify(db.prepare(`SELECT * FROM ${t} ORDER BY id`).all())),
    ]));
    const baseline = digests(f.raw);
    const file = join(dir, "backup-sintetico.sqlite");
    await backup(f.raw, file);
    recovered = new DatabaseSync(file);
    recovered.exec("PRAGMA foreign_keys=ON");
    assert.deepEqual(recovered.prepare("PRAGMA integrity_check").all().map(x=>x.integrity_check), ["ok"]);
    assert.deepEqual(recovered.prepare("PRAGMA foreign_key_check").all(), []);
    assert.deepEqual(digests(recovered), baseline);
    for (const item of records) {
      const version = recovered.prepare(
        "SELECT id,patient_id,content_encrypted FROM live_document_versions WHERE document_id=? AND clinic_id=?",
      ).get(item.documentId, ALFA) as { id:string; patient_id:string; content_encrypted:string };
      assert.equal(version.patient_id,item.patientId);
      const decoded = await decryptClinicalJson<{bytesBase64:string;sha256:string}>(
        f.env, ALFA, "document-version:" + version.id, version.content_encrypted,
      );
      assert.equal(decoded.sha256,item.hash);
      assert.equal(sha(Buffer.from(decoded.bytesBase64,"base64")),item.hash);
    }

    const clock = mock.timers;
    clock.enable({ apis: ["Date"], now: new Date(Date.now() + 40 * 60 * 60 * 1000) });
    try {
      const query = `?clinicId=${ALFA}&patientId=${a.patientId}`;
      assert.equal((await call(readEvents, "/api/live/events" + query)).status, 401);
      assert.equal((await call(createEvent, "/api/live/events", "POST", { clinicId:ALFA, patientId:b.patientId })).status, 401);
      assert.deepEqual(digests(f.raw),baseline);
    } finally { clock.reset(); }
  } finally {
    recovered?.close();
    f.raw.close();
    rmSync(dir,{recursive:true,force:true});
  }
});
