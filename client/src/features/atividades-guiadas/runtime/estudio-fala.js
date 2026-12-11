'use strict';
const LEVEL=[
'Faça atividades curtas, com imagens familiares e palavras disponíveis na experiência da criança. A exploração de sons individuais é opcional e exige compreensão da proposta; se não houver acesso, não aplique.',
'Confirme exposição à alfabetização sem usar letras, soletração ou leitura como requisito. Mude apenas uma condição por nova tentativa, documentando qualquer apoio.',
'Escolha vocabulário familiar e acrescente contexto sem elevar a exigência de leitura. Diferenças linguísticas, escolarização e contato com o tema podem mudar a observação.'
];
const ART={
 barco:'<path fill="var(--np-stim-1)" d="M48 12v54H19z"/><path fill="var(--np-stim-2)" d="M53 18v48h28z"/><path fill="var(--np-stim-3)" d="M13 70h78L75 87H29z"/><path stroke="var(--np-stim-4)" fill="none" d="M9 94q10-7 20 0t20 0t20 0t20 0"/>',
 mala:'<rect x="17" y="32" width="66" height="52" rx="11" fill="var(--np-stim-5)"/><path d="M36 32v-9h27v9M34 35v46m32-46v46" fill="none" stroke="var(--np-stim-6)"/><circle cx="52" cy="58" r="5" fill="var(--np-stim-7)"/>',
 mapa:'<path fill="var(--np-stim-8)" d="m13 25 24-12 26 13 24-12v61L64 88 37 75 13 87z"/><path stroke="var(--np-stim-9)" fill="none" d="m37 15 1 60m25-48 1 58M24 62l15-11 18 11 20-18"/><circle cx="76" cy="44" r="5" fill="var(--np-stim-10)"/>',
 lata:'<rect x="24" y="28" width="52" height="51" fill="var(--np-stim-11)"/><ellipse cx="50" cy="27" rx="26" ry="9" fill="var(--np-stim-12)"/><ellipse cx="50" cy="79" rx="26" ry="9" fill="var(--np-stim-13)"/><path d="M32 51h35" stroke="var(--np-stim-14)"/>',
 lupa:'<circle cx="46" cy="43" r="26" fill="var(--np-stim-15)" stroke="var(--np-stim-16)"/><path d="m64 63 23 26" stroke="var(--np-stim-16)" stroke-width="11"/>',
 tigela:'<path d="M15 41h70L70 76H30z" fill="var(--np-stim-17)"/><ellipse cx="50" cy="42" rx="36" ry="10" fill="var(--np-stim-18)"/><ellipse cx="50" cy="42" rx="26" ry="6" fill="var(--np-stim-19)"/>',
 peixe:'<path d="M8 50q35-43 69 0-34 43-69 0zM75 50l18-18v36z" fill="var(--np-stim-20)"/><circle cx="33" cy="46" r="5" fill="var(--np-stim-21)"/><path d="M51 36q-7 14 0 28" fill="none" stroke="var(--np-stim-22)"/>',
 ponte:'<path stroke="var(--np-stim-23)" fill="none" d="M13 76h75M16 67h68M22 66V27m55 39V27M22 34q27 32 55 0m-45 11v20m11-12v12m14-12v12m10-20v20"/><path stroke="var(--np-stim-24)" fill="none" d="M11 87q13-5 26 0t26 0t26 0"/>',
 pirata:'<path fill="var(--np-stim-25)" d="M15 59q14-12 17-29h36q7 19 17 29z"/><circle cx="50" cy="64" r="20" fill="var(--np-stim-26)"/><path d="M30 54h40m-25 23q5 5 11 0m2-22 9 11" stroke="var(--np-stim-27)" fill="none"/>',
 mochila:'<path fill="var(--np-stim-28)" d="M22 39q0-17 20-18h16q19 1 19 18v41H22z"/><path stroke="var(--np-stim-29)" d="M36 22v-7h27v7" fill="none"/><rect x="29" y="51" width="40" height="24" rx="5" fill="var(--np-stim-30)"/>',
 bilhete:'<path d="m18 31 25-9 6 9 7-14 27 6 4 45-26 9-7-9-6 13-31-6z" fill="var(--np-stim-31)"/><path stroke="var(--np-stim-32)" stroke-dasharray="3 4" d="m52 32 3 34"/>',
 trilha:'<path d="M8 83 34 32l18 25 15-17 25 43z" fill="var(--np-stim-33)"/><path d="M14 83q18-29 41-30l10-7 20 37" fill="var(--np-stim-34)"/><circle cx="74" cy="24" r="9" fill="var(--np-stim-35)"/>',
 marcador:'<path d="m23 73 48-51 8 8-49 50-12 4z" fill="var(--np-stim-36)"/><path d="m62 32 13-15 9 8-13 14zm-39 41-5 11 12-4z" fill="var(--np-stim-37)"/>',
 nuvem:'<path d="M15 61q-8-26 21-26 12-25 34-5 20-1 15 21 12 11 0 20H25q-8-1-10-10z" fill="var(--np-stim-38)"/><path d="m31 79-6 8m25-8-6 8m26-8-6 8" stroke="var(--np-stim-39)"/>',
 banca:'<path d="M18 38h64v43H18z" fill="var(--np-stim-40)"/><path d="M10 40 22 24h55l13 16z" fill="var(--np-stim-41)"/><path d="M27 57h47M28 39v38m45-38v38" fill="none" stroke="var(--np-stim-42)"/>',
 conversa:'<path d="M10 20h49v31H30l-12 11V51h-8z" fill="var(--np-stim-43)"/><path d="M49 49h41v28h-9v10l-11-10H49z" fill="var(--np-stim-44)"/><path stroke="var(--np-stim-45)" d="M19 31h25m-25 10h30m9 18h22m-22 8h16"/>',
 caixa:'<path fill="var(--np-stim-46)" d="M18 34h64v45H18z"/><path fill="var(--np-stim-47)" d="m18 34 12-15h42l10 15z"/><path d="M50 21v57M18 35h64" fill="none" stroke="var(--np-stim-48)"/>',
 lanterna:'<path fill="var(--np-stim-49)" d="m13 64 45-24 10 20-45 24-10-7z"/><path fill="var(--np-stim-50)" d="m51 40 22-26 14 28-23 23z"/><path stroke="var(--np-stim-51)" fill="none" d="m79 11 3-6m9 10 6-3m-6 14 5 2"/>',
 tucano:'<path fill="var(--np-stim-52)" d="M26 63q-6-22 13-35 27-10 32 22l-5 25H42z"/><path fill="var(--np-stim-53)" d="M63 35 91 43l-20 12-10-4z"/><circle cx="57" cy="40" r="4" fill="var(--np-stim-54)"/><path stroke="var(--np-stim-55)" d="M35 81h37"/>',
 semente:'<path fill="var(--np-stim-56)" d="M18 79q14-21 64 0z"/><path stroke="var(--np-stim-57)" fill="none" d="M50 79V35"/><path fill="var(--np-stim-58)" d="M50 52q-32 0-26-26 25 2 26 26zm1-8q6-21 29-22-3 22-29 22z"/>',
 tecido:'<path d="M22 16q15 9 30 3t29 6v59q-16-10-32-4t-27-2z" fill="var(--np-stim-59)"/><path d="M31 21v56m10-55v56m11-58v56m12-56v55m11-52v55M24 31q23 8 54-2m-54 12q24 8 54-1m-54 13q25 7 54-2m-54 13q26 6 54-1" fill="none" stroke="var(--np-stim-60)" stroke-width="2"/>',
 ingresso:'<path d="m12 31 75-9 4 19q-16 2-13 15 1 8 14 9l2 11-75 9-2-13q12-5 10-13t-14-11z" fill="var(--np-stim-61)"/><path stroke="var(--np-stim-62)" stroke-dasharray="2 4" d="m67 25 7 52"/>',
 vidro:'<path fill="var(--np-stim-63)" d="M33 15h34v12l-6 12v41H39V39l-6-12z"/><path d="M44 49h12m-12 7h12m-12 8h12" stroke="var(--np-stim-64)"/>',
 gota:'<path fill="var(--np-stim-65)" d="M50 12q-7 20-26 43a30 30 0 1 0 52 0Q57 31 50 12z"/><path d="M39 72q-7-8-1-17" fill="none" stroke="var(--np-stim-66)"/>',
 guitarra:'<path fill="var(--np-stim-67)" d="M29 49q10-11 19 0l6 2 28-32 7 6-29 33q7 9-1 17-24 20-41-3-8-13 11-23z"/><circle cx="39" cy="65" r="6" fill="var(--np-stim-68)"/><path d="M37 67l48-46" stroke="var(--np-stim-69)" stroke-width="2"/>'
};
const slots=[
 {name:'Sílabas',circuit:'Consciência fonológica',guide:'Consciência da estrutura da palavra, não precisão articulatória. Demonstre a ação com uma palavra diferente da aplicada; aceite uma batida, marcação ou gesto por parte, sem exigir pronúncia.',limit:'Confirme o nome que criança ou examinador usarão para a imagem. Palavra desconhecida ou tarefa não compreendida não é erro de consciência fonológica.',by:[
 [['barco'],'Nomeie “barco” oralmente, uma vez. Convide: “Como você dividiria barco em partes faladas? Pode marcar com batidas.”',['barco']],
 [['mapa','tigela'],'Diga “mapa” e “tigela” em ritmo natural. Peça para marcar oralmente ou com gestos as partes de cada palavra, uma de cada vez.',['mapa','tigela']],
 [['ingresso','lanterna'],'Diga “ingresso” e “lanterna”, uma por vez. Peça para mostrar as partes faladas e explicar ou demonstrar como decidiu.',['ingresso','lanterna']]
 ]},
 {name:'Sons da fala',circuit:'Consciência fonológica',guide:'Aplique sem letras ou leitura. Fale os nomes de modo natural e ofereça repetição neutra, quando solicitada. Diferencie resposta pela palavra inteira, pela primeira sílaba e pelo primeiro som, sem pedir que a criança nomeie letras.',limit:'Contato com jogos de linguagem, compreensão, acesso auditivo e escolarização influenciam a tarefa. Não aplique se não houver compreensão após exemplo neutro; não converta dificuldade em diagnóstico.',by:[
 [['peixe','ponte','lupa'],'Opcional e apenas com compreensão: nomeie “peixe”, “ponte” e “lupa” nas figuras. Pergunte qual começa com som parecido com “peixe”: “ponte” ou “lupa”.',['peixe','ponte','lupa']],
 [['mala','mochila','lata'],'Nomeie “mala”, “mochila” e “lata”. Pergunte: “Qual começa com um som parecido com o de mala?” Peça que indique pela fala, CAA ou gesto.',['mala','mochila','lata']],
 [['ponte','pirata','vidro'],'Apresente os três nomes oralmente e pergunte qual começa com o mesmo primeiro som de “ponte”: “pirata” ou “vidro”. Se pedir que explique, separe essa oportunidade.',['ponte','pirata','vidro']]
 ]},
 {name:'Fonologia',circuit:'Fala e linguagem em uso',guide:'Convide à nomeação sem fornecer o alvo primeiro. Se só houver produção após modelo, registre como nova tentativa. Descreva o que ouviu sem tratar pronúncia regional como alteração.',limit:'Amostra curta não estabelece inventário de sons, padrão fonológico, inteligibilidade global ou transtorno. Eventual palavra semelhante não constitui reprodução do ABFW.',by:[
 [['lata','mala'],'Mostre as imagens uma de cada vez: “O que é isto?” Não corrija.',['lata','mala']],
 [['lanterna','ponte'],'Convide a nomear cada imagem espontaneamente. Se útil, depois peça uma frase livre sobre sua função.',['lanterna','ponte']],
 [['vidro','trilha'],'Convide a nomear ou descrever as imagens em uma frase criada no momento. Se houver modelo, registre separadamente.',['vidro','trilha']]
 ]},
 {name:'Vocabulário',circuit:'Fala e linguagem em uso',guide:'Observe nomeação, gesto, seleção ou descrição de função separadamente. Pergunte se conhece o objeto antes de interpretar uma resposta. Nome regional ou sinônimo claro é válido.',limit:'A oportunidade descreve acesso e uso dessas palavras, não tamanho de vocabulário ou compreensão global. Não misture conhecimento do conceito com necessidade de produzir oralmente.',by:[
 [['tigela','caixa'],'“Mostre onde você poderia colocar algumas peças. O que é a figura que escolheu?” Aponte as duas sem indicar a resposta.',['tigela','caixa']],
 [['lupa','mapa'],'“Qual ajuda a ver um detalhe de perto? E para se orientar por um caminho?” Descreva as duas escolhas, sem gabarito visível.',['lupa','mapa']],
 [['marcador','lanterna','bilhete'],'“Em que situação seria útil cada um desses objetos?” Aceite descrever uso e nome regional separadamente.',['marcador','lanterna','bilhete']]
 ]},
 {name:'Fluência',circuit:'Fala e linguagem em uso',guide:'Convide a uma fala natural, sem prazo, leitura obrigatória ou correção. Registre trechos breves e contexto. Descreva o que foi audível; CAA pode apoiar a comunicação mas não constitui fala para esta observação.',limit:'Não use contagens, taxas ou rótulos clínicos neste protótipo. Ausência de amostra ou de um evento nesta cena não exclui dificuldade em outros contextos.',by:[
 [['semente','gota'],'“O que pode acontecer quando a gente coloca água nessa plantinha?” Aceite falar, mostrar ou passar; só fala observada constitui amostra de fluência.',['cena livre']],
 [['barco','nuvem'],'“Invente algo que poderia acontecer com este barco quando o tempo muda.” Aceite a extensão que a criança escolher.',['cena livre']],
 [['trilha','lanterna'],'“Se quisesse contar a alguém uma ideia inspirada nestas imagens, por onde começaria?” Pode também falar sobre um tema de interesse.',['cena livre']]
 ]},
 {name:'Pragmática',circuit:'Fala e linguagem em uso',guide:'Observe como inicia, responde, esclarece ou encerra uma troca real. Ofereça fala, CAA, apontar, gesto ou escrita; registre a condição. Acompanhe o interesse sem exigir contato ocular ou fingir confusão.',limit:'Distinguir escolha de compartilhamento, relato de observação direta e diferença cultural de dificuldade. Uma interação breve não determina competência social.',by:[
 [['caixa','peixe'],'“Você quer me mostrar uma das figuras? Se quiser, podemos decidir juntos qual vamos olhar primeiro.”',['troca compartilhada']],
 [['mapa','bilhete'],'“Imagine que queremos avisar alguém sobre esta história. Por onde você começaria?” Faça uma contribuição verdadeira, se houver concordância.',['troca compartilhada']],
 [['conversa','ingresso','ponte'],'“O evento mudou de local e alguém não recebeu o aviso. Como você comunicaria a mudança?” Se houver dúvida genuína, peça esclarecimento de forma neutra.',['troca compartilhada']]
 ]},
 {name:'Fala motora',circuit:'Observação motora dinâmica',guide:'Selecione um alvo familiar de cada vez. Observe tentativa sem modelo se possível; depois, só com assentimento, tente o mesmo alvo por imitação e, se pertinente, produção simultânea ou outra ajuda especificada. Registre produções orais literais por tentativa; não force repetições. Se espontânea não ocorreu, não renomeie imitação como espontânea.',limit:'Compare o mesmo alvo sob condições explícitas e repetições factíveis. A variação pode ter várias explicações; não determina apraxia, disartria ou diagnóstico fonológico. Sem produção de fala suficiente, documente não avaliado; gesto ou CAA não é prova sobre fala motora.',by:[
 [['lata','tigela'],'Use alvos familiares “lata” e “tigela”, separados. Mantenha o mesmo alvo em cada comparação.',['lata','tigela']],
 [['mochila','lanterna'],'Use “mochila” e “lanterna” em oportunidades separadas. Registre tentativa espontânea ou convite sem modelo, depois condição imitada se pertinente.',['mochila','lanterna']],
 [['guitarra','ingresso'],'Use “guitarra” e “ingresso” apenas se familiares, um por vez. Além de segmentos, registre transições e acento quando audíveis.',['guitarra','ingresso']]
 ]}
];
const extra=[
 [['mala'],'Se houver interesse, apresente “mala” oralmente; convide a marcar as partes da palavra.',['mala']],
 [['gota','guitarra','lupa'],'Nomeie as figuras em sequência. Conduza uma comparação pelo começo falado de “gota”, sem mostrar letras.',['gota','guitarra','lupa']],
 [['tecido','tucano'],'Use nomeação das duas figuras uma por vez, sem primeira sílaba dada.',['tecido','tucano']],
 [['banca','bilhete'],'“O que se pode fazer com cada um destes objetos ou neste lugar?” Aceite exemplos demonstrados, gesto e CAA.',['banca','bilhete']],
 [['nuvem','lanterna'],'“Quer contar ou mostrar algo sobre uma dessas figuras?” Para fluência, descreva apenas o que foi produzido oralmente.',['cena livre']],
 [['banca','mapa'],'Convide a escolher um detalhe que valha comentar. Se houver abertura, reaja ao detalhe escolhido em vez de impor nova tarefa.',['troca compartilhada']],
 [['ponte','pirata'],'Alvos alternativos “ponte” e “pirata”. Selecione um alvo familiar e mantenha-o invariável entre condições, com clara autoria da produção.',['ponte','pirata']]
];
const $=id=>document.getElementById(id);
const elm=(tag,value)=>{const x=document.createElement(tag);x.textContent=value;return x};
const FIELDS=['condition','outcome','sample','cue','target','segments','transitions','stress'];
const drafted=()=>Object.fromEntries(FIELDS.map(k=>[k,'']));
let slot=0, scene=0, paused=false, initiator='present', draft=drafted(), records=slots.map(()=>[]);
const age=()=>Number($('band').value);
const current=()=>scene===1?extra[slot]:slots[slot].by[age()];
function configurable(){
 return FIELDS.some(k=>draft[k]);
}
function text(id,value){$(id).textContent=value}
function prepare(){
 const domain=slots[slot], c=current(), motor=slot===6;
 text('bandNote',LEVEL[age()]);
 const nav=$('domains');nav.replaceChildren();
 slots.forEach((s,i)=>{
  const b=elm('button',s.name);b.type='button';
  b.append(elm('span',records[i].length?('Registros: '+records[i].length):'Sem registro'));
  if(i===slot)b.setAttribute('aria-current','step');
  b.onclick=async ()=>{if(!(await allowChange()))return;slot=i;scene=0;draft=drafted();prepare();$('guidePanel').focus()};
  nav.append(b);
 });
 text('progress',records.filter(r=>r.length).length+' de 7 estações com registro; isto não é desempenho.');
 text('domainTitle',domain.name);text('circuit',domain.circuit);
 const list=$('scene');list.replaceChildren(elm('option','Cena proposta para o recorte'),elm('option','Cena alternativa, se familiar'));list.selectedIndex=scene;
 const guide=$('guideDetails');guide.replaceChildren();
 const speak=elm('p','Proposta oral (somente para a equipe): '+c[1]);speak.className='oral';guide.append(speak);
 const items=elm('ol','');[domain.guide,'Use palavras familiares na variedade da pessoa. Se outro nome for escolhido antes da atividade, confirme que preserva a propriedade sonora desta proposta ou use uma cena diferente; documente a forma falada e a condição.',domain.limit].forEach((p,j)=>{const li=elm('li',p);if(j===2)li.className='limit';items.append(li)});guide.append(items);
 $('targetLine').hidden=!motor;
 const t=$('target');t.replaceChildren();const p=elm('option','Selecione');p.value='';t.append(p);c[2].forEach(a=>t.append(elm('option',a)));
 const hint=motor?'Repita o alvo quando apropriado, mas salve uma produção por tentativa; informe o que foi observado e com qual ajuda.':'Registre uma ação concreta e as condições. O toque na apresentação não preenche este registro.';
 text('registerHint',hint);sync();drawRecords();finish();
}
async function allowChange(){return !configurable()||await globalThis.npActivityConfirm('Há dados não registrados nesta tentativa. Quer descartar o rascunho e mudar a atividade?')}
function sync(){for(const k of FIELDS)$(k).value=draft[k];$('motorFields').hidden=slot!==6||draft.outcome!=='Produção de fala observada';text('status','')}
function read(){
 for(const k of FIELDS)$(k).addEventListener('input',()=>{
  draft[k]=$(k).value; text('status','');
  if(k==='outcome'){
   $('motorFields').hidden=slot!==6||draft.outcome!=='Produção de fala observada';
   if(draft.outcome!=='Produção de fala observada')for(const m of ['segments','transitions','stress']){$(m).value='';draft[m]=''}
  }finish();
 });
}
function check(){
 const d=draft, blank=!d.sample.trim();
 if(!d.condition||!d.outcome)return 'Selecione condição e desfecho.';
 if(d.condition==='Outra pista (descreva abaixo)'&&!d.cue.trim())return 'Informe em que consistiu a pista.';
 if(slot<=1&&['Imitação após modelo','Produção simultânea'].includes(d.condition))return 'Esta estação não usa produção por imitação ou em simultâneo; registre a adaptação adequada sem mudar a tarefa.';
 if(d.outcome==='Sem oportunidade'&&d.condition!=='Não apresentada')return 'Se não houve oportunidade, registre “Não apresentada”.';
 if(d.condition==='Não apresentada'&&!['Sem oportunidade','Não acessível','Recusou ou pausou','Não avaliado — amostra insuficiente'].includes(d.outcome))return 'Sem apresentação não há resposta observável atribuível à cena.';
 if(d.outcome!=='Sem oportunidade'&&blank)return 'Indique o que ocorreu em termos observáveis ou o motivo pelo qual não foi possível observar.';
 if(slot===6&&d.outcome==='Produção de fala observada'&&!d.target)return 'Para esta comparação motora, selecione exatamente o alvo oral observado.';
 return '';
}
function drawRecords(){
 const e=$('logged');e.replaceChildren();const group=records[slot];
 group.forEach((a,i)=>{
  const art=elm('article','');art.className='record';
  art.append(elm('h3','Tentativa '+(i+1)),elm('p',a.description),elm('p',a.detail));
  const btn=elm('button','Remover esta tentativa');btn.type='button';
  btn.onclick=async ()=>{if(await globalThis.npActivityConfirm('Remover apenas esta tentativa?')){group.splice(i,1);prepare()}};
  art.append(btn);e.append(art);
 });
}
function finish(){
 const v=id=>$(id).value.trim();
 const chunks=['NEUROPED · ESTÚDIO DE FALA','Rascunho descritivo não validado. Não equivale a instrumento oficial e não fornece escore ou diagnóstico.',
 'Acesso habitual: '+(v('access')||'não informado')+' | Línguas/condições/escolarização: '+(v('background')||'não informado'),''];
 slots.forEach((s,i)=>{
  chunks.push(s.circuit.toUpperCase()+' | '+s.name);
  if(!records[i].length)chunks.push('Não registrada; isto não equivale a ausência.');
  records[i].forEach((a,j)=>chunks.push('Tentativa '+(j+1)+': '+a.description+(a.detail?'\n'+a.detail:'')));chunks.push('');
 });
 if(configurable())chunks.push('Há uma tentativa em edição, ainda não incluída.','');
 chunks.push('RELATOS EXTERNOS (não observações diretas)',v('reported')||'Não registrados.','',
 'REFERÊNCIA A EXAME LICENCIADO APLICADO FORA DESTE HTML',v('licensed')||'Não informada.');
 $('output').value=chunks.join('\n');
}
function add(){
 const error=check();if(error){text('status',error);return}
 const d=draft, motor=slot===6&&d.outcome==='Produção de fala observada';
 const ageLabel=$('band').selectedOptions[0].text;
 const description=ageLabel+' · '+(scene===0?'Cena proposta':'Cena alternativa')+(d.target?' · Alvo oral: '+d.target:'')+' · '+d.condition+' · '+d.outcome;
 const detail=[d.sample.trim(),d.cue.trim()?'Adaptação/pista informada: '+d.cue.trim():'',motor&&d.segments.trim()?'Consoantes/vogais: '+d.segments.trim():'',motor&&d.transitions.trim()?'Transições: '+d.transitions.trim():'',motor&&d.stress.trim()?'Acento/ritmo: '+d.stress.trim():''].filter(Boolean).join(' | ');
 records[slot].push({description,detail});
 draft=drafted();prepare();text('status','Oportunidade registrada.');
}
function showPause(value){
 paused=value;$('playContent').hidden=value;$('paused').hidden=!value;
 text('togglePause',value?'Continuar':'Pausar');
}
function show(isPaused){
 const images=$('cards');images.replaceChildren();
 const pickable=slot===0||slot===1||slot===3||slot===5;
 const oralOnly=slot===0||slot===1;
 let chosen=null;
 current()[0].forEach((key,index)=>{
  const element=elm(pickable?'button':'div','');
  element.className='card';
  if(pickable){element.type='button';element.setAttribute('aria-label','Cartão '+(index+1));element.setAttribute('aria-pressed','false');
   element.onclick=()=>{
    const next=chosen===element?null:element;
    if(chosen){chosen.classList.remove('selected');chosen.setAttribute('aria-pressed','false')}
    chosen=next;if(chosen){chosen.classList.add('selected');chosen.setAttribute('aria-pressed','true')}
   };
  }else element.setAttribute('aria-label','Cartão '+(index+1));
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('stroke-width','3');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
  // Conteúdo SVG é apenas a constante autoral; texto digitado não entra em HTML.
  svg.innerHTML=ART[key];element.append(svg);images.append(element);
 });
 text('childTip',oralOnly?'As imagens não têm nomes escritos. Você pode pedir que a equipe repita.':pickable?'O toque só marca um cartão na tela.':'As imagens são um convite para conversar.');
 initiator=isPaused?'directPause':'present';
 showPause(isPaused);$('play').showModal();$('closePlay').focus();
}
read();
$('band').oninput=async ()=>{const old=$('band').dataset.previous||'0';if(!(await allowChange())){$('band').value=old;return}$('band').dataset.previous=$('band').value;draft=drafted();scene=0;prepare()};
$('scene').oninput=async ()=>{const newScene=$('scene').selectedIndex;if(!(await allowChange())){$('scene').selectedIndex=scene;return}scene=newScene;draft=drafted();prepare()};
for(const field of ['access','background','reported','licensed'])$(field).oninput=finish;
$('present').onclick=()=>show(false);$('directPause').onclick=()=>show(true);
$('closePlay').onclick=()=>$('play').close();$('skipScene').onclick=()=>$('play').close();
$('togglePause').onclick=()=>showPause(!paused);
$('play').addEventListener('close',()=>{$('cards').replaceChildren();$(initiator).focus()});
$('register').onclick=add;
$('clearDraft').onclick=async ()=>{if(configurable()&&!await globalThis.npActivityConfirm('Limpar apenas a tentativa em edição?'))return;draft=drafted();sync();finish()};
$('selectOutput').onclick=()=>{$('output').focus();$('output').select()};
$('reset').onclick=async ()=>{if(!await globalThis.npActivityConfirm('Apagar todos os registros e campos desta sessão?'))return;slot=0;scene=0;draft=drafted();records=slots.map(()=>[]);$('band').value='0';$('band').dataset.previous='0';for(const field of ['access','background','reported','licensed'])$(field).value='';prepare()};
prepare();
