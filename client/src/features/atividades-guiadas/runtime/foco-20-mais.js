'use strict';
const $=x=>document.getElementById(x), D=JSON.parse($('content').textContent);
$('title').textContent=D.title;$('subtitle').textContent=D.subtitle;document.title=D.title+' · '+D.edition;
let b=0,s=0, entries=[], logs={}, drafts={}, run=null;
const key=()=>b+':'+s, st=()=>D.bands[b].stations[s], present=()=>logs[key()]??=[];
const fields=['access','help','mode','outcome','description'], extra=['context','self','sources','question'];
const read=ids=>Object.fromEntries(ids.map(x=>[x,$(x).value]));
function put(id,n){$(id).textContent=n??''}
function element(tag,label){const e=document.createElement(tag);e.textContent=label;return e}
function button(id,label,fn,cls=''){const e=element('button',label);e.id=id;e.type='button';e.className=cls;e.onclick=fn;return e}
function saveDraft(){drafts[key()]=read(fields)}
function endCard(reason){if(!run)return;present().push('Cartão '+(run.i+1)+' · '+st().items[run.i]+' · Eventos de botão: '+run.taps+' · '+reason)}
function interrupt(){if(run){endCard('janela interrompida');run=null}}
function navigate(nb,ns){saveDraft();interrupt();b=nb;s=ns;$('band').value=String(b);for(const x of fields)$(x).value=drafts[key()]?.[x]??'';put('notice','');render()}
function render(){
 const band=D.bands[b],x=st();
 put('notes',band.notes);put('name',x.name);put('domain',x.domain);put('instruction',x.instruction);
 put('practice',x.practice);put('observe',x.observe);put('caution',x.caution);
 $('steps').replaceChildren(...x.steps.map(z=>element('li',z)));
 $('stations').replaceChildren(...band.stations.map((t,i)=>{const e=button('station-'+i,(i+1)+' · '+t.name,()=>{navigate(b,i);$('station-'+i).focus()});e.dataset.kind=t.kind;e.setAttribute('aria-pressed',i===s);return e}));
 scene(); showEvents();showRecords();
}
function scene(){
 const x=st(),div=$('scene');div.replaceChildren();
 if(x.rule)div.append(element('p',x.rule));
 const row=document.createElement('div');row.className='flex';
 if(x.kind==='stream'){
   if(!run){div.append(element('p','Um cartão de cada vez. A aplicadora guia o ritmo. Não há contagem de acertos.'));row.append(button('start','Iniciar sequência',()=>{run={i:0,taps:0};scene();$('face').focus()},'primary'));}
   else{
    const face=element('div',x.items[run.i]);face.id='face';face.setAttribute('aria-live','polite');face.tabIndex=-1;div.append(face);
    div.append(element('p','Cartão '+(run.i+1)+' de '+x.items.length));
    row.append(button('tap','Responder',()=>{run.taps++},'primary'),button('next','Próximo cartão',()=>{endCard('janela concluída');run=run.i+1<x.items.length?{i:run.i+1,taps:0}:null;scene();showEvents();(run?$('next'):$('start')).focus()}),button('pause','Parar sequência',()=>{interrupt();scene();showEvents();$('start').focus()}));
   }
 }else if(x.options?.length){
   for(const [i,z] of x.options.entries()){const e=button('choice-'+i,z,()=>{present().push('Seleção na interface: '+z);e.setAttribute('aria-pressed','true');for(const sib of row.children)if(e!==sib)sib.setAttribute('aria-pressed','false');showEvents()});e.dataset.choice='';e.setAttribute('aria-pressed','false');row.append(e)}
 }else div.append(element('p','Interação guiada com a aplicadora. É possível responder de forma oral, por gestos, escrita ou CAA se for adequado à atividade.'));
 div.append(row)
}
function showEvents(){$('event-log').replaceChildren(...present().map(z=>element('li',z)))}
function showRecords(){
 $('records').replaceChildren(...entries.map(z=>{const li=element('li',z.band+' · '+z.station+' · '+z.outcome+' ');li.append(button('del-'+z.id,'Remover registro',async ()=>{if(await npActivityConfirm('Remover esta tentativa do rascunho?')){entries=entries.filter(i=>i!==z);showRecords();$('report').value=''}}));return li}));
}
let id=0;
$('save').onclick=()=>{
 const d=read(fields), clear=x=>$(x).options[$(x).selectedIndex]?.text;
 const attempt=['realizou','parcial','nao'].includes(d.outcome);
 if(!d.outcome||!d.description.trim()||(attempt&&(d.access!=='sim'||!d.help))){put('notice','Selecione a condição e preencha a descrição; uma tentativa interpretável exige acesso e regra demonstrados no ensaio e ajuda registrada.');return}
 if(attempt&&d.help==='Não se aplica'){put('notice','Selecione a ajuda usada nesta tentativa.');return}
 entries.push({id:++id,band:D.bands[b].label,station:st().name,domain:st().domain,outcome:clear('outcome'),access:clear('access')||'não informado',help:clear('help')||'não informado',mode:d.mode.trim()||'não informada',desc:d.description.trim()});
 for(const x of fields)$(x).value='';saveDraft();showRecords();$('report').value='';put('notice','Tentativa registrada no rascunho local.');
};
$('clear-events').onclick=async ()=>{if(await npActivityConfirm('Limpar apenas os eventos desta estação?')){interrupt();logs[key()]=[];scene();showEvents()}};
$('subject').onclick=()=>{const on=document.body.classList.toggle('subject');$('subject').setAttribute('aria-pressed',on);put('subject',on?'Voltar ao modo aplicadora':'Tela do participante')};
$('review').onclick=()=>{const e=read(extra);const mask=v=>v.trim()||'Não registrado.';$('report').value=[
 'FOCO EM AÇÃO · '+D.edition+' · registro de observação, não diagnóstico',
 'CONDIÇÕES DA SESSÃO\n'+mask(e.context),
 'OBSERVAÇÃO DIRETA / OPORTUNIDADE\n'+(entries.length?entries.map((z,i)=>(i+1)+'. '+z.band+' | '+z.station+' | '+z.domain+'\n'+z.outcome+'; acesso: '+z.access+'; ajuda: '+z.help+'; modalidade: '+z.mode+'.\n'+z.desc).join('\n\n'):'Nenhuma tentativa registrada.'),
 'AUTORRELATO\n'+mask(e.self),'OUTRAS FONTES\n'+mask(e.sources),'QUESTÃO PARA REVISÃO\n'+mask(e.question),
 'Sem escores, normas ou conclusão diagnóstica. Eventos da interface não incluídos.'
 ].join('\n\n');$('report').focus()};
$('reset').onclick=async ()=>{if(await npActivityConfirm('Apagar todos os registros e campos desta sessão?')){entries=[];logs={};drafts={};run=null;for(const k of [...fields,...extra,'report'])$(k).value='';put('notice','Sessão limpa.');render()}};
$('band').replaceChildren(...D.bands.map((band,i)=>new Option(band.label,i)));
$('band').onchange=e=>navigate(Number(e.target.value),0);
for(const x of extra)$(x).addEventListener('input',()=>{$('report').value=''});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run){interrupt();scene();showEvents()}});
render();
