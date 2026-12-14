"use strict";
const stations=[
{title:"Acordo de comunicação",domain:"Preferências · iniciação · autoria",icon:"M5 6h32v18H18l-8 7v-7H5z M11 13h20m-20 5h13",scene:"Antes de começar, como você prefere que a gente converse ou troque informações? Podemos ajustar a qualquer momento.",choices:["Falar ou escrever","Usar CAA ou gesto","Escolher outro jeito","Prefiro não responder"],say:"‘Posso falar, escrever ou usar o jeito que combinarmos. Como fica melhor para você?’",watch:"O que a pessoa escolhe, acrescenta, confirma ou corrige; se solicita que a aplicadora faça algo diferente; como explicita que prefere encerrar. Anote quem propôs a adaptação.",adjust:"Leia os itens na ordem combinada, ofereça o recurso habitual e aceite indicação por sim/não se essa for a modalidade acessível. Nenhum toque de terceiro vale como resposta da pessoa.",avoid:"Pouco discurso, ausência de contato visual ou opção por escrita não são ausência de reciprocidade nem evidência de dificuldade social."},
{title:"Escolha em parceria",domain:"Troca de turnos · negociação",icon:"M4 11h29l-5-6m5 6-5 6M38 30H9l5-6m-5 6 5 6",scene:"Estamos preparando uma breve atividade em dupla. Você pode escolher entre fazer um rascunho primeiro ou conversar primeiro. Também podemos combinar outro caminho.",choices:["Rascunho primeiro","Conversa primeiro","Outro caminho","Prefiro não fazer"],say:"Depois de uma resposta, confirme com suas palavras o que você entendeu e ofereça uma chance de corrigir. Convide a escolher quem começa, se isso fizer sentido.",watch:"Como a preferência é apresentada; se a pessoa complementa, muda de ideia, pede tempo ou lida com a confirmação. Descreva os turnos com contexto, sem graduar sociabilidade.",adjust:"A dupla pode usar cartões, frases curtas, pausa ou troca escrita. Se respostas abertas não forem acessíveis, use confirmação das alternativas em vez de pressionar por explicação.",avoid:"Concordar, discordar ou não optar pode ser preferência, diferença de acesso ou economia de esforço; não transforme em traço estável."},
{title:"Para onde agora?",domain:"Pedido de informação · reparo",icon:"M7 36V15h26m-5-5 5 5-5 5M16 36h19m-4-4 4 4-4 4M7 6v4",scene:"Uma mensagem sobre um encontro informa: ‘Use a entrada de trás’. O local tem duas entradas que podem ser chamadas assim. Se quisesse ir, o que ajudaria a decidir para onde seguir?",choices:["Pedir uma referência","Pedir uma imagem ou indicação","Preferir outro jeito","Sem resposta / pular"],say:"‘O que você precisaria saber para escolher?’ Não esconda a ambiguidade. Se a pessoa pedir um detalhe, responda como faria em uma situação real.",watch:"Que informação de fato pediu ou indicou; se usou texto, gesto, CAA ou uma pergunta; se reformulou após a resposta, quando essa oportunidade existir.",adjust:"Descreva duas entradas verbalmente, por escrito ou em desenho simples. Aplique uma fase sem orientação adicional e outra, se consentida, com alternativas; registre separadamente.",avoid:"Familiaridade com mapas, texto, serviço ou tecnologia não mede compreensão social. Não é prova de orientação espacial."},
{title:"Mensagem com espaço para dúvida",domain:"Interpretação situada · evidência",icon:"M4 7h34v24H17l-8 7v-7H4z M17 15a4 4 0 1 1 6 4c-2 1-2 3-2 4m0 3h.1",scene:"Após receber sua sugestão para uma atividade, alguém responde só: ‘Pode ser’. A mensagem não tem tom de voz nem mais detalhes. Que leituras ou próximos passos fariam sentido para você?",choices:["Confirmar o que a pessoa quis dizer","Aguardar mais informação","Seguir pelo combinado, se fizer sentido","Outra leitura ou nenhum passo agora"],say:"Aceite mais de uma leitura. Se a pessoa quiser, pergunte o que a faria confirmar uma delas. Não revele uma resposta esperada.",watch:"Se cita algo da cena para explicar a leitura, se propõe uma alternativa ou esclarecimento e como sinaliza incerteza. Registre literalmente alguma frase quando for útil e autorizado.",adjust:"Leia com entonação neutra. Se necessário, descreva apenas que a mensagem é curta; não empreste emoção. Alternativa de acesso não vira inferência por si.",avoid:"Uma leitura literal isolada não implica dificuldade pragmática; o estímulo foi intencionalmente inespecífico."},
{title:"Quando o combinado muda",domain:"Flexibilidade e ajustes · sem surpresa",icon:"M7 9h28v25H7zM7 16h28M14 5v8m14-8v8M16 22h11m-5-3 5 3-5 3",scene:"Podemos pensar em uma mudança fictícia: o local escolhido para uma atividade não estará disponível. Há outro lugar possível, mas você também pode remarcar ou não continuar. O que gostaria de saber ou fazer?",choices:["Saber mais sobre o novo lugar","Planejar alternativa","Remarcar ou encerrar","Prefiro não responder"],say:"Diga antes que é uma hipótese e que nada muda na sessão real. A pessoa pode escolher mudar, manter o plano em outra data ou encerrar.",watch:"O que a pessoa consultou, manteve ou ajustou; possíveis âncoras como sequência, informação, acessibilidade ou previsibilidade apenas quando verbalizadas ou verificáveis.",adjust:"Mostre dois passos por vez, permita esquema escrito/visual ou a representação do plano por outra pessoa com autoria indicada.",avoid:"Preferir o plano anterior, pedir previsibilidade ou recusar improviso não comprova rigidez clínica."},
{title:"O jeito de explicar",domain:"Informação compartilhada · referência",icon:"M6 7h13v26H6zM24 11h12m-12 7h12m-12 7h8M10 13h5m-5 7h5m-5 7h5",scene:"Imagine que precisa deixar uma orientação curta para alguém que não estava aqui. Você pode escolher explicar como acessar o material desta sessão, como combinar uma pausa ou como se preparar para uma atividade que você conhece.",choices:["Acesso ao material","Combinado de pausa","Uma atividade conhecida","Não quero explicar agora"],say:"‘Como você passaria essa informação do jeito que preferir?’ Depois, confirme apenas um ponto se faltou para você, sem transformar o convite em teste de memória.",watch:"O que veio primeiro, o que foi usado como referência, como respondeu à pergunta de confirmação e se escolheu apoiar a fala com gesto, escrita ou imagem.",adjust:"Aceite ordenar opções e apontar passos em vez de narrar; registre se eles foram lidos, já estavam expostos ou foram selecionados por outra pessoa.",avoid:"Coerência de um relato não mede inteligência; resposta curta não mostra falta de compreensão sem verificar acesso."},
{title:"Ajustes no ambiente",domain:"Acesso sensorial · autorregulação",icon:"M4 16h8l9-8v26l-9-8H4zM27 14a10 10 0 0 1 0 15m5-20a16 16 0 0 1 0 25",scene:"Se quiser, podemos comparar dois jeitos de receber a mesma informação: ouvir uma vez ou ler/ver os passos. Também podemos manter a forma que já está funcionando.",choices:["Manter como está","Mudar o formato","Pedir tempo ou pausa","Encerrar"],say:"Não aumente som, luz ou estímulos. Ofereça alterações confortáveis e só compare duas condições se a pessoa concordar. Adaptação necessária não precisa ser retirada para comparação.",watch:"Se e como pediu ajuste, o que mudou de fato no ambiente e qual resposta se seguiu. Separe o que a pessoa contou da conduta que a aplicadora realmente viu.",adjust:"Considere espaço sem ruído, texto com fonte grande, pictogramas, CAA, leitura em voz alta ou pausas. Se for inviável oferecer acesso, não compare.",avoid:"Uma preferência sensorial não é um achado diagnóstico. Não atribua causalidade a uma melhora aparente sem condições comparáveis."},
{title:"Fechar com a própria voz",domain:"Esforço, estratégias e apoio · síntese",icon:"M5 9h32v23H5z M10 15h15m-15 6h11m8 0 3 3 4-5",scene:"Para encerrar: houve algo que facilitou, exigiu mais esforço ou você faria de outro jeito? Você pode dizer só o que quiser que seja lembrado.",choices:["Contar o que ajudou","Contar o que deu trabalho","Propor um ajuste","Prefiro não comentar"],say:"‘Ficou algo que você quer corrigir no modo como eu entendi?’ Se houver relato de roteiro, ensaio ou esforço, pergunte em que contexto isso acontece sem supor uma explicação.",watch:"A correção ou preferência expressa ao vivo é observação. O esforço e experiências de outros contextos relatados aqui pertencem às outras fontes. Registre ambos onde cabem.",adjust:"Ofereça a escolha de responder após uma pausa, por escrito, com CAA ou com apoio indicado. A pessoa pode pedir para terminar sem justificativa.",avoid:"Participação fluida não contradiz relato de esforço, e relatar estratégia não demonstra diagnóstico ou necessidade específica de suporte."}
];
const $=id=>document.getElementById(id);
const field=id=>$(id).value.trim();
const set=(id,v)=>{$(id).value=v};
const text=(tag,msg,cl)=>{const e=document.createElement(tag);e.textContent=msg;if(cl)e.className=cl;return e};
const svg=path=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 42 42');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',path);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','2.5');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');s.append(p);return s};
const ids=['condition','outcome','actor','mode','support','supportNote','response'];
const outcomes=Object.fromEntries([...$('outcome').options].map(o=>[o.value,o.textContent]));
let page='intro', idx=-1, participant=false, prePause=false, shown=false, records=[], sources=[], drafts=new Map(), editing=null, sourceEditing=null;
function display(name){
 page=name;for(const v of document.querySelectorAll('[data-page]'))v.hidden=(v.id!==name);
 document.body.classList.toggle('stage-only',participant&&(name==='activities'||name==='pause'));
 for(const x of document.querySelectorAll('#nav [data-view]'))x.setAttribute('aria-current',String(x.dataset.view===name));
 const h=$(name).querySelector('h2[tabindex]');if(h)h.focus();
 if(name==='review')report();
}
function nav(name){participant=false;display(name)}
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>nav(b.dataset.view)));
stations.forEach((s,i)=>{const b=text('button','','station');b.dataset.station=String(i);b.setAttribute('aria-current','false');const label=text('span',s.title);label.append(text('small',s.domain));b.append(text('span',String(i+1).padStart(2,'0'),'num'),label);b.addEventListener('click',()=>choose(i));$('tiles').append(b)});
function stash(){if(idx>=0)drafts.set(idx,{values:ids.map(field),editing})}
function choose(i){stash();idx=i;shown=false;editing=null;$('obsForm').reset();const d=drafts.get(i);if(d){d.values.forEach((x,n)=>set(ids[n],x));editing=d.editing}
 for(const b of document.querySelectorAll('[data-station]'))b.setAttribute('aria-current',String(+b.dataset.station===idx));
 $('working').hidden=false;$('activityIntro').hidden=true;
 const s=stations[i], guide=$('guide');guide.replaceChildren(text('p',s.domain,'session-label'),text('h3',s.title),text('p',s.say));
 const det=text('details','');det.open=true;det.append(text('summary','Observar, adaptar, não inferir'));
 for(const [title,body] of [['Observar',s.watch],['Adaptar',s.adjust],['Não inferir',s.avoid]]){const p=text('p','');p.append(text('strong',title+': '),document.createTextNode(body));det.append(p)}guide.append(det);
 $('feedback').textContent='';$('saveObs').textContent=editing===null?'Adicionar registro':'Atualizar registro';prepareScene();show(false);renderObs();
 $('showScene').focus();
}
function prepareScene(){
 const s=stations[idx], icon=text('div','','scene-symbol');icon.append(svg(s.icon));const h=text('h2',s.title);h.tabIndex=-1;
 const a=text('div','','choices');a.id='sceneChoices';a.hidden=true;for(const c of s.choices)a.append(text('span',c));
 const choice=text('button','Mostrar ideias, se quiser');choice.type='button';choice.setAttribute('aria-controls',a.id);choice.setAttribute('aria-expanded','false');choice.addEventListener('click',()=>{a.hidden=!a.hidden;choice.setAttribute('aria-expanded',String(!a.hidden));choice.textContent=a.hidden?'Mostrar ideias, se quiser':'Ocultar ideias'});
 const choicesHelp=text('p','Abrir as ideias pode mudar a tentativa. Registre manualmente se foram apresentadas.','hint clinical');
 $('scene').replaceChildren(icon,h,text('p',s.scene),choice,choicesHelp,a,text('p','Você pode responder do jeito combinado, sugerir outra opção, pausar ou não participar.','hint'));
}
function show(open){shown=open;$('scene').hidden=!shown;$('showScene').textContent=shown?'Ocultar cena':'Mostrar cena'}
$('showScene').addEventListener('click',()=>{show(!shown);if(shown)$('scene').querySelector('h2').focus()});
$('modeParticipant').addEventListener('click',()=>{participant=true;show(true);display('activities');$('scene').querySelector('h2').focus()});
$('unhideClinical').addEventListener('click',()=>{participant=false;display('activities');$('modeParticipant').focus()});
function pause(){prePause=participant;display('pause');$('pauseTitle').focus()}
$('stagePause').addEventListener('click',pause);$('normalPause').addEventListener('click',pause);
$('resume').addEventListener('click',()=>{participant=prePause;display('activities');if(participant)$('scene').querySelector('h2').focus();else $('normalPause').focus()});
function finishActivity(){stash();participant=false;idx=-1;
 $('working').hidden=true;$('activityIntro').hidden=false;for(const b of document.querySelectorAll('[data-station]'))b.setAttribute('aria-current','false');display('activities');}
$('stageStop').addEventListener('click',finishActivity);$('endActivity').addEventListener('click',finishActivity);
function resetObs(){editing=null;$('obsForm').reset();$('saveObs').textContent='Adicionar registro';if(idx>=0)drafts.delete(idx)}
function askWipe(message){return npActivityConfirm(message)}
$('clearObs').addEventListener('click',async ()=>{if(await askWipe('Limpar apenas os campos deste formulário? Registros adicionados ficam.')){resetObs();$('feedback').textContent='Formulário limpo.'}});
function row(title,body,edit,remove){const e=text('article','','record');e.append(text('h4',title),text('p',body));const bar=text('div','','bar');const a=text('button','Editar'),b=text('button','Remover');a.addEventListener('click',edit);b.addEventListener('click',async ()=>{if(await askWipe('Remover este registro desta sessão?'))remove()});bar.append(a,b);e.append(bar);return e}
function bodyObs(v){return [
 'Condição: '+(v[0]||'não registrada'),
 'Autoria: '+(v[2]||'não registrada')+' · Modalidade: '+(v[3]||'não registrada'),
 'Ajuda/adaptação: '+(v[4]||'não registrada')+(v[5]?' · '+v[5]:''),
 'Registro: '+v[6]
].join('\n')}
function renderObs(){
 const root=$('currentRecords');root.replaceChildren();
 for(const r of records.filter(r=>r.station===idx)){root.append(row(outcomes[r.values[1]],bodyObs(r.values),async ()=>{
  if((field('response')||field('condition')||field('supportNote')||field('outcome')||field('mode'))&&editing!==r.id&&!await askWipe('Substituir o que está no formulário pela tentativa escolhida?'))return;
  editing=r.id;r.values.forEach((x,n)=>set(ids[n],x));$('saveObs').textContent='Atualizar registro';$('condition').focus();
 },()=>{records=records.filter(x=>x.id!==r.id);if(editing===r.id)resetObs();renderObs();$('feedback').textContent='Registro removido.'}))}
}
let nextId=1;
$('obsForm').addEventListener('submit',e=>{
 e.preventDefault();if(idx<0)return;
 const v=ids.map(field), feedback=$('feedback');feedback.classList.remove('alert');
 const fail=(m,id)=>{feedback.classList.add('alert');feedback.textContent=m;$(id).focus()};
 if(!v[0])return fail('Indique a condição da tentativa; se não houve apresentação, registre a razão.', 'condition');
 if(!v[6])return fail('Descreva a ação ou a razão de não ter sido observável.', 'response');
 if(v[1]==='participou'&&(!v[3]||v[3]==='Não se aplica'))return fail('Indique a modalidade observada ou selecione “Outra / não identificada”.','mode');
 if(v[1]==='participou'&&v[2]==='Não se aplica')return fail('Indique a autoria ou registre que ela não foi confirmada.','actor');
 if(v[3]==='Toque de autoria confirmada'&&v[2]!=='A própria pessoa'&&v[2]!=='Pessoa com mediação observada'&&v[2]!=='Outra pessoa realizou')return fail('Confirme quem tocou ou altere a modalidade para não identificada.','actor');
 if(v[1]!=='participou'){if(v[1]==='semOportunidade'||v[1]==='barreira'||v[1]==='semResposta'){v[2]='Não se aplica';v[3]='Não se aplica'}else if(!v[3])v[3]='Não registrada';}
 if(editing===null)records.push({id:nextId++,station:idx,values:v});
 else{const r=records.find(r=>r.id===editing);if(r)r.values=v}
 resetObs();renderObs();feedback.textContent='Tentativa registrada por você nesta sessão.';
});
const sid=['sourceKind','sourceDomain','sourceContext','sourceText'];
function resetSource(){$('sourceForm').reset();sourceEditing=null;$('saveSource').textContent='Adicionar fonte'}
function bodySource(v){return [v[2],v[3]].join('\n')}
function renderSources(){
 const root=$('sourceRecords');root.replaceChildren();
 for(const r of sources){const v=r.values;root.append(row(v[0]+' · '+v[1],bodySource(v),async ()=>{
 if((field('sourceText')||field('sourceContext')||field('sourceKind'))&&sourceEditing!==r.id&&!await askWipe('Substituir o que está no formulário pela fonte escolhida?'))return;
 sourceEditing=r.id;v.forEach((x,n)=>set(sid[n],x));$('saveSource').textContent='Atualizar fonte';$('sourceKind').focus();
 },()=>{sources=sources.filter(x=>x.id!==r.id);if(sourceEditing===r.id)resetSource();renderSources();$('sourceFeedback').textContent='Fonte removida.'}))}
}
$('sourceForm').addEventListener('submit',e=>{
 e.preventDefault();const v=sid.map(field);
 if(v.some(x=>!x)){$('sourceFeedback').textContent='Preencha origem, contexto e conteúdo; se o dado estiver indisponível, diga o que faltou.';return}
 if(sourceEditing===null)sources.push({id:nextId++,values:v});
 else{const r=sources.find(r=>r.id===sourceEditing);if(r)r.values=v}
 resetSource();renderSources();$('sourceFeedback').textContent='Fonte registrada em bloco separado.';
});
$('clearSource').addEventListener('click',async ()=>{if(await askWipe('Limpar o formulário sem remover fontes já registradas?')){resetSource();$('sourceFeedback').textContent='Formulário limpo.'}});
function report(){
 const f=id=>field(id)||'não registrado';
 const lines=['ENTRE CONTEXTOS · 20+ · REGISTRO DESCRITIVO PROVISÓRIO','Não é ADOS-2, laudo, diagnóstico ou medida de desempenho.','',
 'CONDIÇÕES DE OBSERVAÇÃO','Ambiente: '+f('env'),'Comunicação combinada: '+f('access'),'Pausa / interrupção: '+f('signal'),'Adaptações: '+f('adjust'),'','OBSERVAÇÃO DIRETA / OPORTUNIDADES','Os rótulos indicam a condição de registro, não capacidade geral. Ausência de registro não é negativa.'];
 if(!records.length)lines.push('Nenhuma tentativa registrada.');
 for(const r of records)lines.push('',stations[r.station].title+' · '+outcomes[r.values[1]],bodyObs(r.values));
 lines.push('','AUTORRELATO / TERCEIROS / DOCUMENTOS / FONTES INDISPONÍVEIS');
 if(!sources.length)lines.push('Nenhuma fonte adicional registrada.');
 for(const r of sources)lines.push('',r.values[0]+' · '+r.values[1],bodySource(r.values));
 lines.push('','LEITURA PROFISSIONAL PROVISÓRIA (não é observação direta)',f('interpretation'),'','PENDÊNCIAS E PRÓXIMO PASSO ACORDADO',f('next'));
 set('report',lines.join('\n'));
}
$('interpretation').addEventListener('input',report);$('next').addEventListener('input',report);
$('selectReport').addEventListener('click',()=>{$('report').focus();$('report').select();$('reviewFeedback').textContent='Texto selecionado. Copie manualmente apenas se houver destino clínico autorizado.'});
$('clearSession').addEventListener('click',async ()=>{
 if(!await askWipe('Apagar todos os campos e registros desta janela? Esta ação não pode ser desfeita.'))return;
 records=[];sources=[];drafts.clear();idx=-1;participant=false;nextId=1;resetObs();resetSource();renderObs();renderSources();
 for(const id of ['env','access','signal','adjust','interpretation','next'])set(id,'');
 $('reviewFeedback').textContent='Sessão limpa nesta janela.';$('feedback').textContent='';$('sourceFeedback').textContent='';$('working').hidden=true;$('activityIntro').hidden=false;
 for(const b of document.querySelectorAll('[data-station]'))b.setAttribute('aria-current','false');report();
});
