import { createHistory, createPatientCheck, createWorkbook, listZip } from "./history-core.js";
const el=id=>document.getElementById(id);
const form=el("setup"), input=el("files"), status=el("status"), generate=el("generate");
const reset=el("clear"), key=el("patient-key"), reference=el("reference");
const result=el("result"), events=el("events"), more=el("more");
const today=()=>new Intl.DateTimeFormat("fr-CA",{timeZone:"America/Recife",dateStyle:"short"}).format(new Date());
const config=[
  ["patient","Cadastro de pacientes",[["patient","ID do paciente",true]]],
  ["agenda","Agenda", [["patient","ID do paciente",true],["date","Data ou data e hora do agendamento",true],["status","Situação original",false],["detail","Descrição original",false]]],
  ["encounter","Atendimentos registrados", [["patient","ID do paciente",true],["date","Data do atendimento registrado",true],["detail","Nota original (trecho)",false]]],
  ["prescription","Prescrições", [["patient","ID do paciente",true],["date","Data da prescrição",true],["id","ID da receita (não o ID do item)",false],["detail","Item ou medicamento como exportado",false]]],
];
let sources=[], controls=[], busy=false, visibleRows=[], shown=0;
function option(label,value){const o=document.createElement("option");o.textContent=label;o.value=value;return o;}
function fill(select,options,placeholder){select.replaceChildren(option(placeholder,""),...options.map(([text,value])=>option(text,value)));select.value="";}
function buildSelect(parent,label,field){
  const name=document.createElement("label");name.htmlFor=field;name.textContent=label;
  const select=document.createElement("select");select.id=field;select.disabled=true;
  parent.append(name,select);return select;
}
function clearResult(){result.hidden=true;events.replaceChildren();visibleRows=[];shown=0;more.hidden=true;el("counts").textContent="";el("limitations").textContent="";}
function updateButton(){
  const current=controls.filter(c=>c.workbook.value!=="");
  const ready=current.every(c=>!c.pendingRead&&c.sheet.value!==""&&c.fields.every(f=>!f.required||f.select.value!==""));
  generate.disabled=busy||!ready||!current.some(c=>c.kind==="patient")||current.length<2;
}
function initialize(){
  controls=config.map(([kind,title,fields])=>{
    const group=document.createElement("fieldset"), l=document.createElement("legend");l.textContent=title;group.append(l);el("maps").append(group);
    const workbook=buildSelect(group,"Arquivo",kind+"-book"), sheet=buildSelect(group,"Aba",kind+"-sheet");
    const c={kind,workbook,sheet,book:null,pendingRead:null,fields:fields.map(([role,label,required])=>({role,required,select:buildSelect(group,label,kind+"-"+role)}))};
    workbook.addEventListener("change",async()=>{
      const read=Symbol();
      clearResult();c.pendingRead=read;updateButton();c.book=null;sheet.disabled=true;fill(sheet,[],"Selecione a aba");
      for(const f of c.fields){f.select.disabled=true;fill(f.select,[],"Selecione a coluna");}
      input.disabled=true;
      const selected=workbook.value;
      try{
        if(selected!==""){
          const obj=await sources[Number(selected)].open(), book=await createWorkbook(obj);
          if(c.pendingRead!==read)return;
          if(!book.sheets.length)throw new Error("Arquivo sem abas de planilha.");
          c.book=book;fill(sheet,book.sheets.map(s=>[s,s]),"Selecione a aba");sheet.disabled=false;status.textContent="Selecione a aba e confira as colunas.";
        }
      }catch(e){if(c.pendingRead===read)status.textContent=e.message;}
      finally{
        if(c.pendingRead===read){c.pendingRead=null;input.disabled=busy||controls.some(x=>x.pendingRead);updateButton();}
      }
    });
    sheet.addEventListener("change",async()=>{
      const read=Symbol();
      clearResult();c.pendingRead=read;updateButton();input.disabled=true;workbook.disabled=true;
      for(const f of c.fields){f.select.disabled=true;fill(f.select,[],"Selecione a coluna");}
      try{
        if(sheet.value&&c.book){
          for await(const row of c.book.rows(sheet.value,{kind:c.kind})){
            if(c.pendingRead!==read)return;
            const choices=Array.from(row,(value,index)=>[String(value??"").slice(0,160),String(index)]).filter(([label])=>label.trim());
            if(choices.length===0)throw new Error("Não encontrei cabeçalhos na primeira linha.");
            for(const f of c.fields){fill(f.select,choices.map(([label,v])=>[`${Number(v)+1}. ${label}`,v]),f.required?"Selecione a coluna":"Não usar");f.select.disabled=false;}
            break;
          }
        }
      }catch(e){if(c.pendingRead===read)status.textContent=e.message;}
      finally{
        if(c.pendingRead===read){c.pendingRead=null;workbook.disabled=false;input.disabled=busy||controls.some(x=>x.pendingRead);updateButton();}
      }
    });
    for(const f of c.fields)f.select.addEventListener("change",()=>{clearResult();updateButton();});
    return c;
  });
}
function wipe(){
  sources=[];input.value="";input.disabled=false;key.value="";reference.value=today();clearResult();
  for(const c of controls){c.pendingRead=null;c.book=null;fill(c.workbook,[],"Selecione o arquivo");c.workbook.disabled=true;fill(c.sheet,[],"Selecione a aba");c.sheet.disabled=true;for(const f of c.fields){fill(f.select,[],"Selecione a coluna");f.select.disabled=true;}}
  status.textContent="";updateButton();
}
input.addEventListener("change",async()=>{
  const files=[...input.files];wipe();
  if(!files.length)return;
  busy=true;input.disabled=true;reset.disabled=true;status.textContent="Lendo a lista de arquivos localmente…";
  try{
    if(files.length===1&&/\.zip$/i.test(files[0].name)){
      const zip=await listZip(files[0]);
      sources=zip.names.filter(n=>/\.xlsx$/i.test(n)&&!/(?:^|\/)__MACOSX\//.test(n)).map(name=>({name,open:async()=>new Blob([await zip.bytes(name,96*1024*1024)])}));
    }else{
      if(files.some(f=>!/\.xlsx$/i.test(f.name)||f.size>96*1024*1024))throw new Error("Abra um único ZIP ou arquivos XLSX de até 96 MB cada.");
      sources=files.map(file=>({name:file.name,open:async()=>file}));
    }
    if(!sources.length||sources.length>30)throw new Error("Nenhum XLSX reconhecido ou mais de 30 planilhas no lote.");
    for(const c of controls){fill(c.workbook,sources.map((x,i)=>[x.name,String(i)]),"Selecione o arquivo");c.workbook.disabled=false;}
    status.textContent=`${sources.length} arquivo(s) XLSX disponível(is) para conferência.`;
  }catch(e){status.textContent=e.message;}
  finally{busy=false;input.disabled=false;reset.disabled=false;updateButton();}
});
function showMore(){
  for(const r of visibleRows.slice(shown,shown+50)){
    const row=events.insertRow();
    for(const val of [r.date.split("-").reverse().join("/")+(r.time?" "+r.time.slice(0,5):""),r.kind==="agenda"?(r.future?"Agenda a conferir":"Agenda histórica"):r.kind==="encounter"?"Atendimento registrado":r.prescriptionLine?"Linha de prescrição sem ID de receita":"Prescrição histórica", [r.status,r.details?.join(" · ")].filter(Boolean).join(" | ")||"Não informado",r.source,String(r.rows)])row.insertCell().textContent=val;
  }
  shown+=50;more.hidden=shown>=visibleRows.length;
}
more.addEventListener("click",showMore);
form.addEventListener("submit",async ev=>{
  ev.preventDefault();if(generate.disabled)return;
  clearResult();
  const target=key.value.trim(), cut=reference.value;
  if(!target||!/^\d{4}-\d{2}-\d{2}$/.test(cut)){status.textContent="Confira o ID e a data.";return;}
  const current=controls.filter(c=>c.workbook.value!=="");
  if(new Set(current.map(c=>JSON.stringify([c.workbook.value,c.sheet.value]))).size!==current.length){status.textContent="Use uma aba diferente para cada tipo de registro.";return;}
  for(const c of current){
    const columns=c.fields.flatMap(f=>f.select.value===""?[]:[f.select.value]);
    if(new Set(columns).size!==columns.length){status.textContent="Não use a mesma coluna para campos diferentes.";return;}
  }
  busy=true;
  const disabled=new Map([...form.elements].map(n=>[n,n.disabled]));
  for(const n of disabled.keys())n.disabled=true;
  status.textContent="Conferindo o ID e organizando o histórico. Arquivos grandes podem demorar.";
  try{
    const read=async(c,visit)=>{
      let line=0;const mapping=Object.fromEntries(c.fields.map(f=>[f.role,f.select.value===""?-1:Number(f.select.value)]));
      for await(const row of c.book.rows(c.sheet.value,{kind:c.kind,columns:new Set(Object.values(mapping).filter(i=>i>=0))})){
        if(line++>0)visit(row,{kind:c.kind,epoch1904:c.book.epoch1904,source:`${sources[Number(c.workbook.value)].name} · ${c.sheet.value}`,...mapping});
        if(line%2048===0)await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(!line)throw new Error("Aba selecionada sem cabeçalho.");
    };
    const identity=createPatientCheck(target);
    await read(current.find(c=>c.kind==="patient"),(row,map)=>identity.add(row,map.patient));
    if(identity.status()!=="unique")throw new Error(identity.status()==="duplicate"?"ID repetido no cadastro. Nenhum histórico foi exibido.":"ID não encontrado no cadastro. Nenhum histórico foi exibido.");
    const history=createHistory(target,cut);
    for(const source of current.filter(c=>c.kind!=="patient"))await read(source,(row,map)=>history.add(map,row));
    const report=history.result();
    visibleRows=report.events;
    el("counts").textContent=`${visibleRows.length} registro(s) datado(s) na prévia. Agenda a conferir: ${report.futureAgenda}. Linhas de prescrição com data válida: ${report.prescriptionRows}; grupos com ID explícito: ${report.confirmedPrescriptionGroups}.`;
    el("limitations").textContent=`Linhas de prescrição sem ID próprio: ${report.unlinkedPrescriptions}. Elas aparecem separadamente e não contam como receitas distintas. Não exibidas: ${report.invalidDates} linha(s) com data inválida e ${report.conflictingPrescriptionRows} de prescrição com datas conflitantes para o mesmo ID.`;
    result.hidden=false;showMore();el("result-heading").focus();status.textContent="Prévia local concluída. Nada foi gravado.";
  }catch(e){clearResult();status.textContent=e.message;}
  finally{busy=false;for(const [n,v] of disabled)n.disabled=v;updateButton();}
});
reset.addEventListener("click",wipe);
key.addEventListener("input",clearResult);
reference.addEventListener("input",clearResult);
addEventListener("pageshow",e=>{if(e.persisted)location.reload();});
initialize();wipe();
