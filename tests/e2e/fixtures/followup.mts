import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { backup } from "node:sqlite";
import { fixture, ALFA, BETA } from "../../unit/_multiclinic-fixture";
import { encryptClinicalJson } from "../../../functions/api/tenant/_crypto";
import { hashPassword } from "../../../functions/api/auth/_crypto";
const [file]=process.argv.slice(2);
const pw=process.env.FOLLOWUP_PASSWORD, dataKey=process.env.FOLLOWUP_FIXTURE_KEY;
assert.ok(file?.endsWith(".sqlite") && !existsSync(file) && pw && dataKey && pw.length>20 && dataKey.length>32);
const f=await fixture();
try {
  const env={...f.env,CLINICAL_DATA_KEY:dataKey};
  const hash=await hashPassword(pw);
  f.raw.prepare("UPDATE users SET password_hash=? WHERE id IN ('owner-a','owner-b','sec-a')").run(hash);
  for (const [clinic,id] of [[ALFA,"paciente-alfa"],[BETA,"paciente-beta"]]) {
    const profile=await encryptClinicalJson(env,clinic,"patient-profile:"+id,{name:"Criança fictícia "+id});
    f.raw.prepare("UPDATE live_patients SET profile_encrypted=? WHERE id=?").run(profile,id);
  }
  f.raw.prepare("INSERT INTO booking_staff_links (provider_user_id,staff_user_id,created_by_user_id) VALUES('owner-a','sec-a','owner-a')").run();
  f.raw.prepare("INSERT INTO booking_services(id,provider_user_id,name,duration_minutes) VALUES('service-test','owner-a','Consulta fictícia',30)").run();
  f.raw.prepare(`INSERT INTO appointments(id,clinic_id,provider_user_id,service_id,patient_id,starts_at_local,ends_at_local,timezone,status,source,booking_token_hash)
    VALUES('appointment-a',?,'owner-a','service-test','paciente-alfa','2026-11-29T10:00','2026-11-29T10:30','America/Recife','in_care','professional','test-booking-hash')`).run(ALFA);
  f.raw.prepare(`INSERT INTO appointments(id,clinic_id,provider_user_id,service_id,patient_id,starts_at_local,ends_at_local,timezone,status,source,booking_token_hash)
    VALUES('appointment-return',?,'owner-a','service-test','paciente-alfa','2026-12-06T10:00','2026-12-06T10:30','America/Recife','in_care','professional','test-booking-return-hash')`).run(ALFA);
  await backup(f.raw,file);
} finally {f.raw.close();}
