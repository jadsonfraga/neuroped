import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";
import {ACCEPTED_FIRST_VISIT_STORAGE,auditBrowserLaunchOptions} from "../../scripts/lib/browser-audit-runtime.mjs";
const origin=new URL(process.env.LIVE_DISCOVERY_URL).origin;
assert.equal(new URL(origin).hostname,"127.0.0.1");
assert.match(process.env.LIVE_DISCOVERY_EMAIL,/@example\.test$/);
const patient="audit-patient-155", clinic="clinica-alfa-sintetica";
const lost=process.env.ARCHIVE_AUDIT_LOST==="1";
const repeat=process.env.ARCHIVE_AUDIT_REPEAT==="1";
const switched=process.env.ARCHIVE_AUDIT_SWITCH==="1";
assert.ok(!repeat || lost);
assert.ok(!switched || lost);
const newer=process.env.ARCHIVE_AUDIT_VERSION==="1";
assert.ok(!newer || (!lost && !repeat && !switched));
const down=process.env.ARCHIVE_AUDIT_READBACK_DOWN==="1";
const browser=await chromium.launch(auditBrowserLaunchOptions());
try{
 async function signin(route,email=process.env.LIVE_DISCOVERY_EMAIL){
   const ctx=await browser.newContext({acceptDownloads:true,serviceWorkers:"block"});
   await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await ctx.addInitScript(storage=>{for(const [k,v] of Object.entries(storage))localStorage.setItem(k,v);},ACCEPTED_FIRST_VISIT_STORAGE);
   const p=await ctx.newPage(); p.setDefaultTimeout(22000);
   await p.goto(origin+"/?next="+encodeURIComponent(route)+"#/login");
   await p.locator("#login-email").fill(email);
   await p.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
   const attempt=p.waitForResponse(r=>r.request().method()==="POST"&&new URL(r.url()).pathname==="/api/auth/login");
   await p.getByTestId("login-form").locator('button[type="submit"]').click();
   const resp=await attempt;assert.equal(resp.status(),200);
   return {p,ctx,accessToken:(await resp.json()).accessToken};
 }
 const route="/laudo-neuroped?patientId="+patient;
 const {p}=await signin(route);
 await p.getByTestId("input-paciente").fill("PACIENTE FICTÍCIO DE TESTE");
 await p.getByTestId("textarea-motivoAvaliacao").fill("SIMULAÇÃO DE SOFTWARE. Sem finalidade clínica, sem assinatura e sem emissão.");
 await p.getByRole("button",{name:"Gerar laudo",exact:true}).click();
 // Gate de emissão do Editor (decisão do titular, 2026-12-20): aprovar o
 // texto (hash) antes de gerar — sem aprovação+hash, o painel não gera PDF.
 await p.getByRole("button",{name:"Aprovar este texto para PDF",exact:true}).click();
 await p.getByText(/Texto aprovado para PDF por/).waitFor();
 // Trava de QA (decisão do titular, 2026-12-20): esta geração (sem CIDs)
 // é REPROVADA pela doutrina; a emissão exige a confirmação explícita do
 // titular (owner, neste fluxo), registrada com quem/papel/quando/hash.
 await p.getByRole("button",{name:"Confirmar emissão com QA reprovado",exact:true}).click();
 await p.getByText(/Emissão com QA reprovado confirmada por/).waitFor();
 const save=p.getByRole("button",{name:"PDF sem assinar",exact:true});
 let posts=0,readbacks=0;
 p.on("request",r=>{const u=new URL(r.url());if(r.method()==="GET"&&u.pathname==="/api/live/documents"&&u.searchParams.has("draftArchivedAt"))readbacks++;});
 p.on("request",r=>{if(r.method()==="POST"&&new URL(r.url()).pathname==="/api/live/documents")posts++;});
 async function clickAndReadFile(){
   const [dl] = await Promise.all([p.waitForEvent("download"), save.click()]);
   const bytes=await readFile(await dl.path());
   await dl.delete();
   assert.match(bytes.subarray(0,5).toString(),/^%PDF-/);
   return {bytes,sha:createHash("sha256").update(bytes).digest("hex")};
 }
 let heldRequest, releaseResponse;
 let readbackHeld, readbackRelease;
 if (switched) {
   readbackHeld=new Promise(resolve=>{heldRequest=resolve;});
   readbackRelease=new Promise(resolve=>{releaseResponse=resolve;});
   await p.route(/\/api\/live\/documents\?.*draftArchivedAt=/,async r=>{
     const response=await r.fetch({timeout:4000});
     assert.equal(response.status(),200);
     assert.equal((await response.json()).data.length,1);
     heldRequest();
     await readbackRelease;
     await r.fulfill({response}).catch(()=>{}); // Navigation can abort the old request.
   });
 }
 const first=await clickAndReadFile();
 const msg=down?/arquivamento a conferir/i:lost?/arquivamento confirmado no Prontuário/i:/baixado e arquivado/i;
 if (switched) {
   try {
     await Promise.race([readbackHeld, p.waitForEvent("close",{timeout:4000}).then(()=>{throw new Error("Closing during readback");})]);
     await p.getByTestId("select-active-clinic").selectOption("clinica-beta-sintetica");
     await p.waitForFunction(()=>sessionStorage.getItem("neuroped:active-clinic-id")==="clinica-beta-sintetica");
   } finally { releaseResponse(); }
   await p.waitForFunction(()=>document.querySelector("#active-clinic-select")?.value==="clinica-beta-sintetica");
   assert.equal(await p.getByText(/arquivamento confirmado no Prontuário/i).count(),0);
 } else {
   await p.getByText(msg).waitFor();
 }
 assert.equal(posts,1);
 assert.equal(readbacks,lost?1:0);
 const readOnly=await signin("/paciente/"+patient);
 await readOnly.p.waitForURL(u=>u.hash==="#/paciente/"+patient);
 async function readback(){
   const res=await readOnly.ctx.request.get(origin+"/api/live/documents?clinicId="+clinic+"&patientId="+patient,
     {headers:{Authorization:"Bearer "+readOnly.accessToken,"X-Tenant-Id":clinic}});
   assert.equal(res.status(),200);
   return (await res.json()).data.filter(x=>x.version.content?.metadata?.source==="laudo-neuroped");
 }
 const before=await readback();
 assert.equal(before.length,1);
 function check(d,f){
   assert.equal(d.status,"draft");
   assert.equal(d.familyVisibility,false);
   assert.equal(d.version.content.signature.status,"unsigned");
   assert.equal(d.version.content.sha256,f.sha);
   assert.deepEqual(Buffer.from(d.version.content.pdfBase64,"base64"),f.bytes);
 }
 check(before[0],first);
 assert.equal(posts,1);
 if(down) {
   await p.getByText(/Confira os documentos do paciente no Prontuário/).waitFor();
   assert.equal(await p.getByText(/arquivamento confirmado no Prontuário/i).count(),0);
 }
 const other=await signin("/paciente/"+patient,"prof-a@example.test");
 const checkUrl=origin+"/api/live/documents?"+new URLSearchParams({clinicId: clinic,patientId:patient,draftArchivedAt:before[0].version.issuedAt});
 const actual=await readOnly.ctx.request.get(checkUrl,{headers:{Authorization:"Bearer "+readOnly.accessToken,"X-Tenant-Id":clinic}});
 assert.equal(actual.status(),200);
 assert.deepEqual((await actual.json()).data.map(d=>d.id),[before[0].id]);
 const comparison=await other.ctx.request.get(checkUrl,{headers:{Authorization:"Bearer "+other.accessToken,"X-Tenant-Id":clinic}});
 assert.equal(comparison.status(),200);
 assert.deepEqual((await comparison.json()).data,[]);
 if(repeat){
   const second=await clickAndReadFile();
   await p.getByText(msg).last().waitFor();
   const after=await readback();
   assert.equal(after.length,2);
   const firstAgain=after.find(x=>x.id===before[0].id);
   const secondOnly=after.find(x=>x.id!==before[0].id);
   assert.ok(firstAgain && secondOnly);
   check(firstAgain,first);check(secondOnly,second);
   const firstId=firstAgain.version.content.metadata.archiveAttemptId;
   const secondId=secondOnly.version.content.metadata.archiveAttemptId;
   assert.ok(firstId && secondId);
   assert.notEqual(firstId,secondId);
   assert.equal(posts,2);
   assert.equal(readbacks,2);
 }
 if(newer){
   const headers={Authorization:"Bearer "+readOnly.accessToken,"X-Tenant-Id":clinic};
   const updated=await readOnly.ctx.request.post(origin+"/api/live/documents", {headers,data:{
     clinicId:clinic,patientId:patient,documentId:before[0].id,documentType:"report",origin:"clinician",
     status:"draft",familyVisibility:false,issuedAt:before[0].version.issuedAt,content:before[0].version.content,
   }});
   assert.equal(updated.status(),201);
   const current=await readback();
   assert.equal(current.length,1);
   assert.equal(current[0].currentVersion,2);
   check(current[0],first);
   const supersededAttempt=await readOnly.ctx.request.get(checkUrl,{headers});
   assert.equal(supersededAttempt.status(),200);
   assert.deepEqual((await supersededAttempt.json()).data,[]);
 }
 console.log(JSON.stringify({lost,down,repeat,switched,newerVersionExcluded:newer,readbackRequests:readbacks,readbackViaNewLogin:true,otherAuthorExcluded:true,exactBytes:true,privateUnsigned:true,posts,distinctArchives:repeat?2:1}));

}finally{await browser.close();}
