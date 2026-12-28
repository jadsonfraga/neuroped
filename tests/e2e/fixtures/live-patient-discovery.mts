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
  // Emissão exige registro profissional na conta (auditoria 23/12/2026, P0).
  // A conta fictícia ganha um registro fictício; nome e configuração seguem
  // vazios, então a assinatura e o restante do documento não mudam.
  f.raw.exec(`CREATE TABLE IF NOT EXISTS user_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL DEFAULT '',
    credentials_line TEXT NOT NULL DEFAULT '',
    specialty TEXT NOT NULL DEFAULT '',
    document_email TEXT NOT NULL DEFAULT '',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  f.raw.prepare("INSERT INTO user_profiles (user_id, credentials_line) VALUES ('owner-a', 'Registro profissional sintético') ON CONFLICT(user_id) DO UPDATE SET credentials_line=excluded.credentials_line").run();
  if (process.env.LIVE_AGENDA_OPERATOR_FIXTURE === "1") {
    f.raw.prepare("UPDATE users SET password_hash=? WHERE id='sec-a'").run(await hashPassword(password));
  }
  if (process.env.ARCHIVE_AUDIT_SCOPE_FIXTURE === "1") {
    f.raw.prepare("UPDATE users SET password_hash=? WHERE id='prof-a'").run(await hashPassword(password));
    f.raw.prepare("INSERT INTO clinic_memberships (clinic_id,user_id,role) VALUES ('clinica-beta-sintetica','owner-a','professional')").run();
  }
  const consultorio = process.env.LIVE_CONSULTORIO_FIXTURE === "1";
  if (consultorio) {
    f.raw.prepare("INSERT INTO clinic_memberships (clinic_id,user_id,role) VALUES (?,'owner-a','professional')").run(BETA);
  }
  const insert = f.raw.prepare("INSERT INTO live_patients(id,clinic_id,created_by_user_id,profile_encrypted,created_at) VALUES(?,?,'owner-a',?,?)");
  for (let i = 0; i < (consultorio ? 2 : 156); i++) {
    const id = "audit-patient-" + String(i).padStart(3, "0");
    const name = i === 0 ? "Paciente Remoto Sintético Distante" : "Paciente fictício " + i;
    const clinicId = consultorio && i === 1 ? BETA : ALFA;
    const profile = await encryptClinicalJson(fixtureEnv, clinicId, "patient-profile:" + id, { name });
    insert.run(id, clinicId, profile, new Date(Date.UTC(2024, 0, i + 1)).toISOString());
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
