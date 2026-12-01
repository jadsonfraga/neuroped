import assert from "node:assert/strict";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";
import { onRequestPost as create, onRequestGet as read, onRequestPatch as patch } from "../../functions/api/live/followup-agreements";
import { onRequestGet as open, onRequestPost as reply } from "../../functions/api/public-followup";
import { onRequestGet as receiptList, onRequestPost as receipt } from "../../functions/api/operations/followup-receipts";

const f = await fixture();
try {
  const env = Object.assign(f.env,{ FOLLOWUP_AGREEMENTS_ENABLED:"true" });
  f.raw.prepare("INSERT INTO booking_staff_links (provider_user_id,staff_user_id,created_by_user_id) VALUES ('prof-a','sec-a','owner-a')").run();
  const due = new Date(Date.now()+3*86400000).toISOString();
  const path = "/api/live/followup-agreements";
  const staff = "/api/operations/followup-receipts?provider=prof-a&clinicId="+ALFA;
  const scope = { clinicId:ALFA, patientId:"paciente-alfa" };
  const clinicianPath = path+"?"+new URLSearchParams(scope);
  const input = {...scope,question:"Em quais atividades precisou de ajuda para retomar?",respondent:"teacher",dueAt:due,authorized:true};
  const inviteResponse = await f.call("prof-a",create,path,"POST",input);
  assert.equal(inviteResponse.status,201);
  const invite = await inviteResponse.json();
  assert.equal(invite.data.deliveryStatus,"not_sent");
  assert.equal((await f.call("owner-b",read,clinicianPath)).status,403);
  assert.equal((await f.call("prof-a",create,path,"POST",{...input,patientId:"paciente-beta"})).status,404);
  assert.equal((await f.call("prof-a",create,path,"POST",{...input,appointmentId:"another-encounter"})).status,404);
  assert.equal((await f.call("prof-a",create,path,"POST",{...input,authorized:false})).status,400);
  async function publicCall(handler: typeof open, method:string, secret:string, code:string, body?:unknown) {
    return handler({request:new Request("https://test.invalid/api/public-followup",{
      method,headers:{Authorization:"Followup "+secret+"."+code,"Content-Type":"application/json"},
      body:body===undefined?undefined:JSON.stringify(body),
    }),env} as never);
  }
  assert.equal((await publicCall(open,"GET",invite.token,"0".repeat(16))).status,410);
  const publicData = await (await publicCall(open,"GET",invite.token,invite.code)).json();
  assert.deepEqual(Object.keys(publicData).sort(),["dueAt","question","respondent"]);
  assert.equal(publicData.question,input.question);
  const answer = { outcome:"no_opportunity",sourceLabel:"Professora fictícia",consent:true,note:"A aula aconteceu fora da sala." };
  assert.equal((await publicCall(reply,"POST",invite.token,invite.code,answer)).status,201);
  assert.equal((await publicCall(reply,"POST",invite.token,invite.code,answer)).status,410);
  const rows = await (await f.call("sec-a",receiptList,staff)).json();
  assert.equal(rows.data.length,1);
  assert.doesNotMatch(JSON.stringify(rows),/Professora fictícia|Em quais atividades|A aula aconteceu/);
  assert.equal((await f.call("sec-a",receipt,staff,"POST",{ id:invite.data.id })).status,200);
  assert.equal((await f.call("sec-a",patch,path,"PATCH",{ ...scope,id:invite.data.id,action:"review",orientation:"Não autorizado" })).status,403);
  const initial = await (await f.call("prof-a",read,clinicianPath)).json();
  assert.equal(initial.data[0].workflowStatus,"awaiting_review");
  assert.ok(initial.data[0].receivedAt);
  assert.equal((await f.call("prof-a",patch,path,"PATCH",{ ...scope,id:invite.data.id,action:"review",orientation:"Confirmar na próxima semana." })).status,200);
  const final = await (await f.call("prof-a",read,clinicianPath)).json();
  assert.equal(final.data[0].workflowStatus,"reviewed");
  assert.equal(final.data[0].review.orientation,"Confirmar na próxima semana.");
  assert.deepEqual(final.data[0].answer,answer);
  const rs = JSON.stringify(f.raw.prepare("SELECT * FROM live_followup_agreements").all());
  for (const value of [invite.token.split(".")[1],invite.code,input.question,answer.sourceLabel,final.data[0].review.orientation]) assert.ok(!rs.includes(value));
  assert.equal((await f.call("prof-a",read,path+"?"+new URLSearchParams({clinicId:BETA,patientId:"paciente-beta"}))).status,403);
  console.log("Combinados: escopo, autoria, autorização, resposta única, recepção mínima e revisão clínica.");
} finally { f.raw.close(); }
