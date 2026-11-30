import assert from "node:assert/strict";
import { test } from "node:test";
import { fixture, ALFA } from "./_multiclinic-fixture";
import { encryptClinicalJson } from "../../functions/api/tenant/_crypto";
import { onRequestGet, onRequestPost } from "../../functions/api/live/family-portal/index";

test("seletor não perde laudo antigo atrás de registros privados e não entrega o corpo", async () => {
  const f = await fixture();
  try {
    const docs=f.raw.prepare(`INSERT INTO live_documents(id,clinic_id,patient_id,author_user_id,document_type,origin,status,family_visibility,updated_at)
      VALUES (?,?,'paciente-alfa','owner-a','report','clinician',?,?,?)`);
    const versions=f.raw.prepare(`INSERT INTO live_document_versions(id,clinic_id,document_id,patient_id,author_user_id,version,origin,issued_at,content_encrypted)
      VALUES (?,?,?,'paciente-alfa','owner-a',1,'clinician',?,?)`);
    const add=async(id:string,appearance:number,published:boolean,content:Record<string,unknown>)=>{
      const at=new Date(Date.UTC(2025,0,1,0,appearance)).toISOString();
      docs.run(id,ALFA,published?"published":"draft",published?1:0,at);
      versions.run(id+"-v1",ALFA,id,at,await encryptClinicalJson(f.env,ALFA,"document-version:"+id+"-v1",content));
    };
    await add("old-report",0,true,{title:"Laudo sintético",text:"Corpo que não pode sair pela lista"});
    for(let i=1;i<=200;i++) {const at=new Date(Date.UTC(2025,0,1,0,i)).toISOString(); docs.run("private-"+i,ALFA,"draft",0,at);}
    for(let i=0;i<40;i++) await add("nontext-"+String(i).padStart(2,"0"),300,true,{title:"Sem texto exportável",pdfSha256:"sintético"});
    await add("late-exportable",300,true,{title:"Laudo com a mesma data",text:"Outro texto sintético"});
    const list=(cursor="")=>f.call("owner-a",onRequestGet, `/api/live/family-portal?view=eligible-documents&clinicId=${ALFA}&patientId=paciente-alfa${cursor?"&cursor="+encodeURIComponent(cursor):""}`,"GET",undefined,ALFA);
    const first=await list(); assert.equal(first.status,200);
    const page1=await first.json();
    assert.deepEqual(page1.data,[]);
    assert.ok(page1.nextCursor);
    const last=await list(page1.nextCursor); assert.equal(last.status,200);
    const page2=await last.json();
    assert.equal(page2.nextCursor,null);
    assert.deepEqual(page2.data,[
      { id:"late-exportable",versionId:"late-exportable-v1",title:"Laudo com a mesma data",documentType:"report",issuedAt:"2025-01-01T05:00:00.000Z" },
      { id:"old-report",versionId:"old-report-v1",title:"Laudo sintético",documentType:"report",issuedAt:"2025-01-01T00:00:00.000Z" },
    ]);
    const bad=await list("invalido"); assert.equal(bad.status,400);
    const post = (versionId:string)=>f.call("owner-a",onRequestPost,"/api/live/family-portal","POST",{clinicId:ALFA,patientId:"paciente-alfa",doctorReviewed:true,maxViews:1,expiresInHours:1,documentVersions:[{id:"old-report",versionId}],content:{documentIds:["old-report"]}},ALFA);
    const outdated=await post("previous-version");
    assert.equal(outdated.status,409);
    assert.equal((await outdated.json()).code,"PORTAL_DOCUMENT_VERSION_CHANGED");
    assert.equal((await post("old-report-v1")).status,201);
  } finally { f.raw.close(); }
});
