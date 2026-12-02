const MB=1024*1024;
const MAX_ROW=2*MB;
const MAX_ROWS=500_000;
const SHEET_XML_LIMIT=192*MB;
const PRESCRIPTION_XML_LIMIT=768*MB;
const MAX_COLS=1024;
const XML_NS="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const OFFICE_REL="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const error=message=>new Error(message);
const id=value=>String(value ?? "").trim();
const cell=(row,index)=>id(row[index]);
const readView=async blob=>new DataView(await blob.arrayBuffer());
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let n=0;n<8;n++)i=(i>>>1)^((i&1)?0xedb88320:0);return i;});
const crcUpdate=(crc,bytes)=>{for(const b of bytes)crc=(crc>>>8)^crcTable[(crc^b)&255];return crc;};
const textDecoder=()=>new TextDecoder("utf-8",{fatal:true});

export async function listZip(blob){
  if(blob.size<22||blob.size>256*MB)throw error("ZIP fora do limite ou inválido (até 256 MB).");
  const tail=await readView(blob.slice(Math.max(0,blob.size-65557)));
  let end=-1;
  for(let i=tail.byteLength-22;i>=0;i--)if(tail.getUint32(i,true)===0x06054b50&&i+22+tail.getUint16(i+20,true)===tail.byteLength){end=i;break;}
  if(end<0)throw error("Diretório ZIP inválido.");
  const count=tail.getUint16(end+10,true), size=tail.getUint32(end+12,true), offset=tail.getUint32(end+16,true);
  if(tail.getUint16(end+4,true)||tail.getUint16(end+6,true)||tail.getUint16(end+8,true)!==count||!count||count>1000||size>4*MB||offset+size!==blob.size-tail.byteLength+end)throw error("Estrutura ZIP não suportada.");
  const dir=await readView(blob.slice(offset,offset+size)), entries=new Map();
  let p=0;
  for(let i=0;i<count;i++){
    if(p+46>size||dir.getUint32(p,true)!==0x02014b50)throw error("Entrada ZIP inválida.");
    const flags=dir.getUint16(p+8,true), method=dir.getUint16(p+10,true), crc=dir.getUint32(p+16,true);
    const packed=dir.getUint32(p+20,true), plain=dir.getUint32(p+24,true), at=dir.getUint32(p+42,true);
    const len=dir.getUint16(p+28,true), next=p+46+len+dir.getUint16(p+30,true)+dir.getUint16(p+32,true);
    if(next>size||at+30>offset||!len||dir.getUint16(p+34,true))throw error("Entrada ZIP incompleta.");
    const name=textDecoder().decode(new Uint8Array(dir.buffer,p+46,len));
    if(entries.has(name)||name.includes("\\")||name.includes("\0")||name.startsWith("/")||name.split("/").some(s=>s===".."||s==="."))throw error("Nome de entrada ZIP inválido ou duplicado.");
    entries.set(name,{name,flags,method,crc,packed,plain,at});
    p=next;
  }
  if(p!==size)throw error("Diretório ZIP inconsistente.");
  const open=async function*(name,max){
    const e=entries.get(name);
    if(!e||e.plain>max||e.packed>max||e.flags&~0x80e||![0,8].includes(e.method))throw error("Componente ZIP ausente, cifrado ou acima do limite.");
    const local=await readView(blob.slice(e.at,e.at+30));
    if(local.getUint32(0,true)!==0x04034b50||local.getUint16(6,true)!==e.flags||local.getUint16(8,true)!==e.method)throw error("Cabeçalho ZIP inconsistente.");
    const nl=local.getUint16(26,true), start=e.at+30+nl+local.getUint16(28,true);
    if(start+e.packed>offset||textDecoder().decode(await blob.slice(e.at+30,e.at+30+nl).arrayBuffer())!==name)throw error("Conteúdo ZIP inconsistente.");
    let stream=blob.slice(start,start+e.packed).stream();
    if(e.method===8)stream=stream.pipeThrough(new DecompressionStream("deflate-raw"));
    let length=0, crc=0xffffffff;
    for await(const bytes of stream){
      length+=bytes.length;
      if(length>e.plain||length>max)throw error("Componente ZIP excedeu o tamanho declarado.");
      crc=crcUpdate(crc,bytes);
      yield bytes;
    }
    if(length!==e.plain||((crc^0xffffffff)>>>0)!==e.crc)throw error("Falha de integridade do arquivo ZIP.");
  };
  const bytes=async(name,max)=>{
    const e=entries.get(name);
    if(!e||e.plain>max)throw error("Componente ausente ou acima do limite.");
    const data=new Uint8Array(e.plain);let p=0;
    for await(const chunk of open(name,max)){data.set(chunk,p);p+=chunk.length;}
    return data;
  };
  return {names:[...entries.keys()],sizeOf:name=>entries.get(name)?.plain??0,bytes,open};
}

function parseXml(text){
  if(/<!\s*(DOCTYPE|ENTITY)/i.test(text))throw error("Declaração XML não suportada.");
  const doc=new DOMParser().parseFromString(text,"application/xml");
  if(doc.getElementsByTagName("parsererror").length)throw error("XML inválido na planilha.");
  return doc;
}

async function* xmlRows(chunks,tag,root){
  const decoder=textDecoder();
  let buffer="", opened=false, closed=false, rowCount=0;
  for await(const chunk of chunks){
    buffer+=decoder.decode(chunk,{stream:true});
    if(!opened){
      const end=buffer.indexOf(`</${root}>`);
      const m=new RegExp(`<${root}(?:\\s[^<>]*?)?\\s*/?>`).exec(buffer);
      if(!m){if(buffer.length>MAX_ROW||end>=0)throw error("Estrutura da planilha não suportada.");continue;}
      if(/<!\s*(DOCTYPE|ENTITY)/i.test(buffer.slice(0,m.index)))throw error("Declaração XML não suportada.");
      buffer=buffer.slice(m.index+m[0].length);opened=true;
      if(m[0].endsWith("/>"))closed=true;
    }
    if(closed){buffer="";continue;}
    const fragments=[];
    const emit=function*(batch){
      const doc=parseXml(`<root xmlns="${XML_NS}">${batch.join("")}</root>`);
      for(const child of doc.documentElement.children){
        if(child.localName!==tag||child.namespaceURI!==XML_NS||++rowCount>MAX_ROWS)throw error("Limite de linhas ou estrutura XML não suportada.");
        yield child;
      }
    };
    while(true){
      buffer=buffer.trimStart();
      if(buffer.startsWith(`</${root}>`)){closed=true;buffer="";break;}
      if(!buffer.length||buffer.length<tag.length+2)break;
      if(buffer.startsWith("</")&&buffer.length<root.length+3)break;
      const m=new RegExp(`^<${tag}(?:\\s[^<>]*)?\\s*\/?>`).exec(buffer);
      if(!m){if(buffer.length<MAX_ROW&&!buffer.includes(">"))break;throw error("Elemento inesperado em planilha.");}
      const close=m[0].endsWith("/>")?m[0].length:buffer.indexOf(`</${tag}>`,m[0].length);
      if(close<0)break;
      const stop=m[0].endsWith("/>")?close:close+tag.length+3;
      if(stop>MAX_ROW)throw error("Linha de planilha acima do limite.");
      fragments.push(buffer.slice(0,stop));buffer=buffer.slice(stop);
      if(fragments.length>=256)yield* emit(fragments.splice(0));
    }
    if(fragments.length)yield* emit(fragments);
    if(buffer.length>MAX_ROW)throw error("Linha de planilha acima do limite.");
  }
  decoder.decode();
  if(!opened||!closed)throw error("Planilha incompleta ou sem linhas estruturadas.");
}

const elems=(node,name)=>[...node.children].filter(x=>x.localName===name);
const xlsxText=node=>[...elems(node,"t"),...elems(node,"r").flatMap(r=>elems(r,"t"))].map(x=>x.textContent).join("");
function column(ref){
  const m=/^([A-Z]{1,3})[1-9]\d{0,6}$/.exec(ref??"");
  if(!m)throw error("Coluna sem referência válida.");
  let n=0;for(const c of m[1])n=n*26+c.charCodeAt(0)-64;
  if(n>MAX_COLS)throw error("Planilha excedeu o limite de colunas.");
  return n-1;
}
export async function createWorkbook(blob){
  const zip=await listZip(blob);
  const small=async name=>parseXml(textDecoder().decode(await zip.bytes(name,2*MB)));
  const wb=await small("xl/workbook.xml");
  const rel=await small("xl/_rels/workbook.xml.rels");
  if(wb.documentElement.localName!=="workbook"||wb.documentElement.namespaceURI!==XML_NS||rel.documentElement.localName!=="Relationships")throw error("Formato XLSX não reconhecido.");
  const relationRows=elems(rel.documentElement,"Relationship");
  const relations=new Map(relationRows.map(x=>[x.getAttribute("Id"),x]));
  if(relations.size!==relationRows.length||relations.has(null))throw error("Referências de abas duplicadas ou inválidas.");
  const section=elems(wb.documentElement,"sheets")[0];
  if(!section)throw error("Planilha sem abas.");
  const sheetRows=elems(section,"sheet");
  const specs=new Map(sheetRows.map(x=>[x.getAttribute("name"),x.getAttributeNS(OFFICE_REL,"id")]));
  if(specs.size!==sheetRows.length||specs.has(null)||[...specs.values()].some(v=>!v))throw error("Nomes ou referências de abas inválidos.");
  const epoch1904=["1","true"].includes(elems(wb.documentElement,"workbookPr")[0]?.getAttribute("date1904"));
  let strings;
  async function getStrings(){
    if(strings)return strings;
    const result=[];
    if(zip.names.includes("xl/sharedStrings.xml")){
      let chars=0;
      for await(const si of xmlRows(zip.open("xl/sharedStrings.xml",96*MB),"si","sst")){
        const s=xlsxText(si);chars+=s.length;
        if(chars>32*MB)throw error("Planilha excedeu o limite de textos compartilhados.");
        result.push(s);
      }
    }
    strings=result;return strings;
  }
  return {sheets:[...specs.keys()],epoch1904,async *rows(sheet,{kind,columns}={}){
    const r=relations.get(specs.get(sheet));
    const target=r?.getAttribute("Target")??"";
    const path=target.startsWith("/xl/")?target.slice(1):`xl/${target}`;
    if(!r||r.getAttribute("TargetMode")==="External"||!r.getAttribute("Type")?.endsWith("/worksheet")||!/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(path))throw error("Aba não reconhecida.");
    const shared=await getStrings();
    const large=zip.sizeOf(path)>SHEET_XML_LIMIT;
    const limit=kind==="prescription"?PRESCRIPTION_XML_LIMIT:SHEET_XML_LIMIT;
    let header=true;
    for await(const el of xmlRows(zip.open(path,limit),"row","sheetData")){
      const row=[], seen=new Set();
      for(const c of elems(el,"c")){
        const ix=column(c.getAttribute("r"));
        if(seen.has(ix))throw error("Coluna duplicada na mesma linha.");
        seen.add(ix);
        if(!header&&columns&&!columns.has(ix))continue;
        const type=c.getAttribute("t")??"n";
        const v=elems(c,"v")[0]?.textContent??"";
        const inline=elems(c,"is")[0];
        if(elems(c,"f").length||type==="e"){row[ix]="";continue;}
        if(type==="s"&&(!/^\d+$/.test(v)||!(Number(v) in shared)))throw error("Referência de texto inválida.");
        row[ix]=type==="s"?shared[Number(v)]:type==="inlineStr"&&inline?xlsxText(inline):v;
      }
      if(header&&large){
        const names=new Set(row.map(v=>id(v).normalize("NFKD").replace(/\p{M}/gu,"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim()));
        if(!["ID PATIENT","ID ATENDIMENTO","DATA PRESCRICAO","PRESCRICAO TEXTO"].every(n=>names.has(n)))throw error("A planilha grande não corresponde à exportação de prescrições esperada.");
      }
      header=false;
      yield row;
    }
  }};
}
export function createPatientCheck(key){
  const target=id(key);let matches=0;
  return {add(row,column){if(target&&column>=0&&cell(row,column)===target)matches++;},status(){return matches===1?"unique":matches===0?"missing":"duplicate";}};
}
function parseDate(value,excel1904){
  const raw=id(value);
  let y,m,d,h="",min="",sec="00",ms="";
  let a=/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/.exec(raw);
  if(a){[,y,m,d,h="",min="",sec="00",ms=""]=a;}
  else if((a=/^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(raw))){[,d,m,y,h="",min="",sec="00"]=a;}
  else if(/^\d{5}(?:\.\d+)?$/.test(raw)){
    const n=Number(raw), epoch=excel1904?Date.UTC(1904,0,1):Date.UTC(1899,11,30);
    const timestamp=new Date(epoch+Math.round(n*86400000)).toISOString();
    return {date:timestamp.slice(0,10),time:Number.isInteger(n)?"":timestamp.slice(11,23)};
  }else return null;
  if(Number(y)<1900||Number(y)>2200||Number(h)>23||Number(min)>59||Number(sec)>59)return null;
  const date=`${y}-${m}-${d}`;
  const t=new Date(`${date}T00:00:00.000Z`);
  return Number.isFinite(+t)&&t.toISOString().slice(0,10)===date?{date,time:h?`${h}:${min}:${sec}.${ms.padEnd(3,"0")}`:""}:null;
}
export function createHistory(key,referenceDay){
  const events=[], rx=new Map();
  let invalidDates=0, unlinkedPrescriptions=0, prescriptionRows=0, futureAgenda=0;
  return {add(mapping,row){
    if(cell(row,mapping.patient)!==id(key))return;
    const when=parseDate(row[mapping.date],mapping.epoch1904);
    if(!when){invalidDates++;return;}
    const detail=cell(row,mapping.detail).slice(0,360);
    const base={...when,kind:mapping.kind,status:cell(row,mapping.status).slice(0,160),details:detail?[detail]:[],source:mapping.source??"",rows:1,future:mapping.kind==="agenda"&&when.date>=referenceDay};
    if(mapping.kind==="agenda"){
      if(base.future)futureAgenda++;
      events.push(base);return;
    }
    if(mapping.kind==="encounter"){events.push(base);return;}
    if(mapping.kind!=="prescription")throw error("Tipo de origem inválido.");
    prescriptionRows++;
    const code=cell(row,mapping.id);
    if(!code){unlinkedPrescriptions++;events.push({...base,prescriptionLine:true});return;}
    const previous=rx.get(code);
    if(previous){
      if(previous.date!==base.date||previous.time!==base.time)previous.conflicting=true;
      if(detail&&previous.details.length<12&&!previous.details.includes(detail))previous.details.push(detail);
      previous.rows++;
    }else rx.set(code,{...base,code});
  },result(){
    const groups=[...rx.values()];
    return {invalidDates,unlinkedPrescriptions,prescriptionRows,futureAgenda,
      conflictingPrescriptionRows:groups.filter(g=>g.conflicting).reduce((n,x)=>n+x.rows,0),
      confirmedPrescriptionGroups:groups.filter(g=>!g.conflicting).length,
      events:[...events,...groups.filter(g=>!g.conflicting)].sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time))};
  }};
}
