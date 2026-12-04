/** Generate a disposable SQLite fixture for local D1. This never accepts an existing database. */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { backup } from "node:sqlite";
import { fixture, ALFA, BETA } from "../../unit/_multiclinic-fixture";
import { encryptClinicalJson } from "../../../functions/api/tenant/_crypto";
import { hashPassword } from "../../../functions/api/auth/_crypto";

const destination = process.argv[2];
const password = process.env.LIVE_DISCOVERY_PASSWORD;
assert.ok(destination?.endsWith(".sqlite") && !existsSync(destination), "use um novo arquivo .sqlite");
assert.ok(password && password.length >= 12, "configure uma senha fictícia, exclusiva da fixture");
const dataKey = process.env.LIVE_DISCOVERY_FIXTURE_DATA_KEY;
if (dataKey !== undefined) assert.ok(dataKey.length >= 32, "a chave efêmera da fixture deve ter pelo menos 32 caracteres");
const f = await fixture();
try {
  const fixtureEnv = dataKey === undefined ? f.env : { ...f.env, CLINICAL_DATA_KEY: dataKey };
  f.raw.exec("DELETE FROM live_patients");
  f.raw.prepare("UPDATE users SET password_hash=? WHERE id='owner-a'").run(await hashPassword(password));
  if (process.env.LIVE_AGENDA_OPERATOR_FIXTURE === "1") {
    f.raw.prepare("UPDATE users SET password_hash=? WHERE id='sec-a'").run(await hashPassword(password));
  }
  if (process.env.ARCHIVE_AUDIT_SCOPE_FIXTURE === "1") {
    f.raw.prepare("UPDATE users SET password_hash=? WHERE id='prof-a'").run(await hashPassword(password));
    f.raw.prepare("INSERT INTO clinic_memberships (clinic_id,user_id,role) VALUES ('clinica-beta-sintetica','owner-a','professional')").run();
  }
  const insert = f.raw.prepare("INSERT INTO live_patients(id,clinic_id,created_by_user_id,profile_encrypted,created_at) VALUES(?,?,'owner-a',?,?)");
  for (let i = 0; i < 156; i++) {
    const id = "audit-patient-" + String(i).padStart(3, "0");
    const name = i === 0 ? "Paciente Remoto Sintético Distante" : "Paciente fictício " + i;
    const profile = await encryptClinicalJson(fixtureEnv, ALFA, "patient-profile:" + id, { name });
    insert.run(id, ALFA, profile, new Date(Date.UTC(2024, 0, i + 1)).toISOString());
  }
  if (process.env.CONSULTORIO_JOURNEY_FIXTURE === "1") {
    // Segunda clínica com o mesmo profissional e um paciente próprio, para a
    // jornada costurada provar que a troca de contexto não reaproveita dados.
    f.raw.prepare("INSERT INTO clinic_memberships (clinic_id,user_id,role) VALUES ('clinica-beta-sintetica','owner-a','professional')").run();
    const id = "jornada-beta-001";
    const profile = await encryptClinicalJson(fixtureEnv, BETA, "patient-profile:" + id, { name: "Paciente fictício da clínica Beta" });
    f.raw.prepare("INSERT INTO live_patients(id,clinic_id,created_by_user_id,profile_encrypted,created_at) VALUES(?,?,'owner-a',?,?)")
      .run(id, BETA, profile, "2024-06-01T00:00:00.000Z");
  }
  if (process.env.LIVE_DISCOVERY_PRONTUARIO_LEGACY === "1") {
    const id = "prontuario-legado-ficticio";
    const payload = await encryptClinicalJson(fixtureEnv, ALFA, "clinical-event:" + id, { valueText: "Registro gestacional sintético legado." });
    f.raw.prepare(`INSERT INTO live_clinical_events
      (id, clinic_id, patient_id, author_user_id, event_type, occurred_at, encounter_id, provenance_kind, provenance_source, payload_encrypted, status)
      VALUES (?,?,'audit-patient-000','prof-a','observation',?,'anamnese:gestacional','documented','clinician',?,'active')`)
      .run(id, ALFA, "2024-01-01T00:00:00.000Z", payload);
  }
  if (process.env.LIVE_PORTAL_PICKER_FIXTURE === "1") {
    const insertDoc = f.raw.prepare(`INSERT INTO live_documents
      (id,clinic_id,patient_id,author_user_id,document_type,origin,status,family_visibility,current_version,created_at,updated_at)
      VALUES (?,?,'audit-patient-155','owner-a',?,'clinician',?,?,1,?,?)`);
    const insertVer = f.raw.prepare(`INSERT INTO live_document_versions
      (id,clinic_id,document_id,patient_id,author_user_id,version,origin,issued_at,content_encrypted)
      VALUES (?,?,?,'audit-patient-155','owner-a',1,'clinician',?,?)`);
    for (let i=0;i<201;i++) {
      const id="audit-portal-doc-"+i, version=id+"-v1";
      const when=new Date(Date.UTC(2025,0,1,0,i)).toISOString();
      const title=i===0?"Amostra fictícia liberada":"Nota privada fictícia";
      insertDoc.run(id,ALFA,i?"clinical_note":"report",i?"draft":"published",i?0:1,when,when);
      insertVer.run(version,ALFA,id,when,await encryptClinicalJson(fixtureEnv,ALFA,"document-version:"+version,{title,text:"Texto exclusivamente sintético."}));
    }
  }
  await backup(f.raw, destination);
} finally {
  f.raw.close();
}
