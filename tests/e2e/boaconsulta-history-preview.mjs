import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { createDeflateRaw, deflateRawSync, crc32 } from "node:zlib";
import { chromium } from "playwright";
import { Readable } from "node:stream";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const SZ=230_685;
function zip(entries){
  const local=[], central=[];let offset=0,dirSize=0;
  for(const [key,raw] of Object.entries(entries)){
    const name=Buffer.from(key), prepared=raw?.packed ? raw : null;
    const data=prepared?null:Buffer.from(raw), packed=prepared?.packed??deflateRawSync(data);
    const size=prepared?.size??data.length;
    const l=Buffer.alloc(30), c=Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50,0); l.writeUInt16LE(20,4);
    c.writeUInt32LE(0x02014b50,0); c.writeUInt16LE(20,6);
    l.writeUInt16LE(8,8); c.writeUInt16LE(8,10);
    const crc=prepared?.crc??crc32(data); l.writeUInt32LE(crc,14); c.writeUInt32LE(crc,16);
    l.writeUInt32LE(packed.length,18); c.writeUInt32LE(packed.length,20);
    l.writeUInt32LE(size,22); c.writeUInt32LE(size,24);
    l.writeUInt16LE(name.length,26); c.writeUInt16LE(name.length,28); c.writeUInt32LE(offset,42);
    local.push(l,name,packed);central.push(c,name);offset+=l.length+name.length+packed.length;dirSize+=c.length+name.length;
  }
  const end=Buffer.alloc(22), n=central.length/2;
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(n,8);end.writeUInt16LE(n,10);end.writeUInt32LE(dirSize,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,...central,end]);
}
const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main", rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
function row(i,values){return `<row r="${i}">`+values.map((v,j)=>v===undefined?"":`<c r="${String.fromCharCode(65+j)}${i}" t="${typeof v==="number"?"n":Array.isArray(v)?"s":"inlineStr"}">${typeof v==="number"||Array.isArray(v)?`<v>${v}</v>`:`<is><t>${v}</t></is>`}</c>`).join("")+"</row>";}
function book(rows,shared=false,packedSheet){return zip({
  "xl/workbook.xml":`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Dados" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels":`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
  "xl/worksheets/sheet1.xml":packedSheet??`<worksheet xmlns="${ns}"><sheetData>${rows.join("")}</sheetData></worksheet>`,
  ...(shared?{"xl/sharedStrings.xml":`<sst xmlns="${ns}" count="0" uniqueCount="0"/>`}:{}),
});}
const heavy=process.env.NEUROPED_HISTORY_HEAVY==="1";
const padding="x".repeat(heavy?3140:850);
function* prescriptionXml(){
  yield `<worksheet xmlns="${ns}"><sheetData>`;
  yield row(1,["id_patient","data_prescricao","id_atendimento","prescricao_texto","Ignore"]);
  yield row(2,["001","2026-11-30","EN1","Item fictício A"]);
  yield row(3,["001","2026-11-30","EN1","Item fictício B"]);
  for(let i=4;i<=SZ;i++)yield row(i,["outro","2026-11-29","EN0","",padding]);
  yield row(SZ+1,["001",46357,"EN2","ÚLTIMA LINHA"]);
  yield "</sheetData></worksheet>";
}
async function preparePrescription(){
  let size=0,crc=0;
  function* chunks(){
    let s="",n=0;
    for(const xml of prescriptionXml()){
      s+=xml;
      if(++n%128===0){const b=Buffer.from(s);size+=b.length;crc=crc32(b,crc);yield b;s="";}
    }
    if(s){const b=Buffer.from(s);size+=b.length;crc=crc32(b,crc);yield b;}
  }
  const parts=[];
  for await(const part of Readable.from(chunks()).pipe(createDeflateRaw({level:3})))parts.push(part);
  assert.ok(size>(heavy?740_525_771:192*1024*1024) && size<768*1024*1024,"fixture testa o limite aumentado sem o ultrapassar");
  return {size,crc,packed:Buffer.concat(parts)};
}
const prepared=await preparePrescription();
const agenda=book([row(1,["Paciente_ID","Data","Situação","Procedimento"]),row(2,["001","01/12/2026 09:30","Cancelado","Histórico teste"]),row(3,["001","2026-12-03 11:00","Confirmado","Futuro teste"]),row(4,["1","2026-12-03","Confirmado","NÃO EXIBIR"])]);
const pack=zip({
  "Cadastro.xlsx":book([row(1,["Paciente_ID"]),row(2,["001"]),row(3,["1"]),row(4,["duplo"]),row(5,["duplo"])],true),
  "Agenda.xlsx":agenda,
  "Atendimentos.xlsx":book([row(1,["Paciente_ID","Data","Nota"]),row(2,["001","2026-11-30","Atendimento sintético"])]),
  "Prescrições.xlsx":book([],false,prepared),
});
const publicDir=new URL("../../client/public/historico-boaconsulta/",import.meta.url);
const files=/^\/(index\.html|history\.css|history-(?:ui|core)\.js)$/;
const server=createServer(async(req,res)=>{
  try{const match=files.exec(req.url??"");if(!match){res.writeHead(404).end();return;}
    const f=match[1];res.writeHead(200,{"Content-Type":f.endsWith(".js")?"text/javascript":f.endsWith(".css")?"text/css":"text/html"});
    res.end(await readFile(new URL(f,publicDir)));
  }catch{res.writeHead(500).end();}
}).listen(0,"127.0.0.1");
await once(server,"listening");
let browser;
try{
  browser=await chromium.launch(auditBrowserLaunchOptions());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(12000);
  const requests=[];page.on("request",r=>requests.push(r.method()+" "+r.url()));
  await page.addInitScript(()=>{
    const listen=EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener=function(type,listener,options){
      if(type!=="change"||this.id!=="agenda-sheet")return listen.call(this,type,listener,options);
      return listen.call(this,type,async event=>{
        await listener.call(this,event);
        window.completedSyntheticHeaderRead=true;
      },options);
    };
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  const filesInput=page.locator("#files");
  const xlsxType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  await filesInput.setInputFiles({name:"agenda-sintetica.xlsx",mimeType:xlsxType,buffer:agenda});
  await page.locator("#agenda-book").selectOption({label:"agenda-sintetica.xlsx"});
  await page.locator('#agenda-sheet option[value="Dados"]').waitFor({state:"attached"});
  await page.evaluate(()=>{
    const hold=new Promise(resolve=>{window.releaseSyntheticHeader=resolve;});
    const original=Blob.prototype.stream;
    Blob.prototype.stream=function(){
      Blob.prototype.stream=original;
      return original.call(this).pipeThrough(new TransformStream({async transform(chunk,controller){
        window.syntheticHeaderPaused=true;
        await hold;
        controller.enqueue(chunk);
      }}));
    };
  });
  await page.locator("#agenda-sheet").selectOption({label:"Dados"});
  await page.waitForFunction(()=>window.syntheticHeaderPaused);
  await page.locator("#clear").click();
  assert.ok(await filesInput.isEnabled(),"a limpeza permite abrir outro arquivo antes do fim da leitura anterior");
  await filesInput.setInputFiles({name:"substituicao-sintetica.xlsx",mimeType:xlsxType,buffer:agenda});
  await page.evaluate(()=>window.releaseSyntheticHeader());
  await page.waitForFunction(()=>window.completedSyntheticHeaderRead);
  assert.equal(await page.locator("#agenda-patient option").count(),1,"uma leitura anterior não pode repor os cabeçalhos limpos");
  assert.ok(await page.locator("#agenda-patient").isDisabled());
  assert.equal(await page.locator("#agenda-book option").last().textContent(),"substituicao-sintetica.xlsx");
  await page.locator("#files").setInputFiles({name:"exportacao-sintetica.zip",mimeType:"application/zip",buffer:pack});
  for(const [scope,label,columns] of [["patient","Cadastro.xlsx",{patient:"0"}],["agenda","Agenda.xlsx",{patient:"0",date:"1",status:"2",detail:"3"}],["encounter","Atendimentos.xlsx",{patient:"0",date:"1",detail:"2"}],["prescription","Prescrições.xlsx",{patient:"0",date:"1",detail:"3"}]]){
    await page.locator(`#${scope}-book`).selectOption({label});
    await page.locator(`#${scope}-sheet`).selectOption({label:"Dados"});
    for(const [field,index] of Object.entries(columns))await page.locator(`#${scope}-${field}`).selectOption(index);
  }
  const submit=()=>page.locator("#generate").click();
  await page.locator("#patient-key").fill("duplo");await page.locator("#reference").fill("2026-12-02");
  await submit();await page.getByText("ID repetido no cadastro.",{exact:false}).waitFor();
  assert.equal(await page.locator("#result").isVisible(),false);
  await page.locator("#patient-key").fill("001");
  const t=performance.now();await submit();
  await page.getByText("Prévia local concluída. Nada foi gravado.",{exact:true}).waitFor({timeout:180000});
  assert.match(await page.locator("#counts").innerText(),/6 registro.*Agenda a conferir: 1.*data válida: 3; grupos com ID explícito: 0/);
  const details=await page.locator("#events").innerText();
  for(const expected of ["Agenda a conferir","Cancelado","Atendimento sintético","Atendimentos.xlsx · Dados","Linha de prescrição sem ID de receita","Item fictício A","Item fictício B","ÚLTIMA LINHA"])assert.ok(details.includes(expected),expected);
  assert.ok(!details.includes("NÃO EXIBIR"));
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
  assert.ok(requests.every(x=>x.startsWith(`GET http://127.0.0.1:${server.address().port}/`)));
  await page.locator("#clear").click();
  assert.equal(await page.locator("#result").isVisible(),false);
  assert.equal(await page.locator("#patient-key").inputValue(),"");
  console.log(`ZIP sintético: ${SZ} linhas de prescrição e ${prepared.size} bytes XML, unicidade, última linha, agenda futura, sem envio, limpeza; ${Math.round(performance.now()-t)} ms.`);
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
