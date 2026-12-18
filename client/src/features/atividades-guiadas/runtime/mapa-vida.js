'use strict';
const domains=[
 ['Comunicação','Sinais e escolhas','Como a pessoa expressa algo, recebe a informação ou sinaliza que precisa de outra explicação?'],
 ['Vida prática','Rotina e cuidado','O que faz ao longo de uma rotina e o que outras pessoas ou o ambiente tornam possível?'],
 ['Participação social','Pessoas e contextos','Como se envolve ou prefere não se envolver em situações que têm sentido para ela?'],
 ['Movimento no cotidiano','Ilha opcional','Use só se o movimento modifica o acesso à atividade. Não substitui exame ou medida motora.']
];
const stages=[
 ['Primeira infância · bebês','Use episódios usuais de cuidado; descreva sinais e respostas de quem cuida. Não leia idade, intenção ou competência em um sinal isolado.',[
  [['Pedir continuidade','Durante uma interação conhecida, como a criança mostra que quer que continue? O que a outra pessoa reconhece e faz?'],['Sinalizar desconforto','Quando a rotina fica desconfortável, que sinal costuma aparecer? Quem o reconhece e em quanto tempo costuma responder?']],
  [['Participar de um cuidado','Na troca de roupa, que parte da rotina a criança habitualmente acompanha com movimento ou sinal? Descreva como foi no último exemplo.'],['Voltar a se acomodar','Em um momento de descanso, o que ela faz e o que o adulto providencia para ajudá-la a se acomodar?']],
  [['Encontrar uma pessoa conhecida','Em um encontro tranquilo com alguém conhecido, o que se viu na última vez? Compare, se houver, outra situação com ruído ou menos familiaridade.'],['Pausa na brincadeira','Numa troca espontânea, como a criança indica que quer virar, parar ou voltar? A resposta do adulto fez diferença naquela situação?']],
  [['Alcançar algo preferido','O que muda ao aproximar um objeto habitual ou ajustar a posição com segurança? Registre o movimento espontâneo, se observado no cotidiano.'],['Ajuste de posição','Durante um cuidado usual, em que posição a criança participa com mais conforto segundo a pessoa que a acompanha?']]
 ]],
 ['Pré-escola','Considere casa, parque, creche ou outros locais reais; indicar, mostrar e usar CAA são vias de comunicação.',[
  [['Escolher a continuação','Quando pode escolher entre seguir, mudar ou parar uma brincadeira conhecida, como comunica a preferência sem que alguém responda antes?'],['Pedir outra explicação','Numa orientação que não entendeu, costuma pedir repetição, olhar o modelo, tentar outra ação ou se afastar? Peça um exemplo concreto.']],
  [['Começar a organização','Ao terminar uma brincadeira, o que faz para guardar o que usou? O que ficou à vista ou foi indicado por outra pessoa?'],['Acessar um objeto de uso diário','Na hora de buscar algo que já conhece, o que consegue encontrar e em que momento precisa de um ajuste, lembrete ou ajuda?']],
  [['Entrar em uma brincadeira','Quando encontra um grupo conhecido, o que costuma fazer para se aproximar, observar, entrar ou preferir outra atividade?'],['Mudar o combinado','Quando alguém propõe uma troca de atividade, o que ajuda a criança a decidir se participa ou não?']],
  [['Circular na rotina','Em uma passagem habitual entre espaços, o que costuma fazer sem ajuda e o que depende de corrimão, disposição de objetos ou apoio?'],['Manusear algo que usa','Em um objeto simples de uso diário, descreva que parte consegue manipular e o que foi ajustado.']]
 ]],
 ['Idade escolar','Não trate escolarização nem sala de aula como oportunidades universais; use diferentes contextos de aprendizagem e convivência.',[
  [['Avisar que faltou informação','Quando não sabe onde achar material ou começar uma tarefa usual, como pede uma orientação? Em outro local faz do mesmo jeito?'],['Explicar uma escolha','Numa escolha feita na rotina, como conta ou mostra o que prefere e como confirma se foi entendido?']],
  [['Guardar para achar depois','Quando precisa guardar e recuperar um material usado, onde ele fica e que lembretes, marcas ou ações de outras pessoas entram no processo?'],['Preparar uma atividade conhecida','Antes de uma atividade habitual, o que costuma reunir ou conferir? Peça uma situação recente, sem avaliar hábitos a partir de uma demonstração.']],
  [['Combinar uma regra','Em um jogo ou atividade em grupo que escolheu, como negocia uma regra, esclarece o combinado ou decide não participar?'],['Pedir espaço','Quando um ambiente compartilhado fica difícil de acompanhar, como pede espaço, pausa ou mudança? Que respostas das pessoas costumam facilitar?']],
  [['Usar um recurso físico','Qual movimento costuma pedir adaptação para usar materiais, abrir uma embalagem ou alcançar algo no lugar em que realmente acontece?'],['Fazer uma transição','Em um trajeto comum, em que condição participa melhor e quem ajuda, quando necessário?']]
 ]],
 ['Adolescência','Aceite a perspectiva da própria pessoa e não compare autonomia sem considerar escolha, oportunidade e acessibilidade.',[
  [['Esclarecer um combinado curto','Quando uma mensagem curta não deixa claro horário ou lugar, o que costuma fazer para esclarecer ou decidir se responde?'],['Corrigir um mal-entendido','Quando percebe que foi entendido de outro jeito, o que costuma dizer, mostrar, escrever ou pedir a outro para esclarecer?']],
  [['Planejar antes de sair','Quando decide participar de uma atividade, como confere o que precisa levar ou saber? O que fica a cargo de outra pessoa?'],['Voltar a algo interrompido','Numa rotina em que precisou parar, que marcas, listas, indicações ou recursos ajudaram a recuperar o ponto certo?']],
  [['Declinar sem perder acesso','Em uma situação social real, como recusa uma proposta ou negocia outra forma de participar? A possibilidade de recusar estava disponível?'],['Ajustar o modo de participação','Entre situações de convivência que conhece, o que ajuda a participar de um jeito que prefere? Peça dois exemplos contrastantes, se houver.']],
  [['Manusear dispositivo de preferência','Quando realmente usa um objeto ou dispositivo escolhido, o que torna o manuseio confortável ou difícil naquele ambiente?'],['Circular em atividade de interesse','Que partes do deslocamento numa atividade habitual faz, quais prefere deixar a outro e o que depende de acesso físico?']]
 ]],
 ['Vida adulta','Não suponha trabalho, casamento, estudo ou moradia independente; contraste ambientes e apoios escolhidos pela pessoa.',[
  [['Combinar atendimento acessível','Quando precisa de informação de um atendimento ou serviço, como pergunta, confirma e escolhe a forma de receber a resposta?'],['Confirmar instrução em conjunto','Quando a informação envolve outra pessoa, como distingue sua escolha daquilo que ela ofereceu ou executou?']],
  [['Organizar um compromisso escolhido','Em um compromisso real, o que conferiu antes, como guardou a informação e que apoio usou? Se outra pessoa assumiu partes, quais?'],['Resolver mudança de local','Quando algo que faz de rotina muda de lugar, quem reorganiza os passos e que recursos costumam ficar disponíveis?']],
  [['Escolher como se envolver','Numa atividade comunitária, de lazer ou de convivência que já conhece, como define o próprio grau de participação? O que facilita ou dificulta?'],['Combinar apoio de alguém','Em uma situação na qual quis apoio, o que foi pedido, como foi acordado e o que a outra pessoa fez ou não fez?']],
  [['Usar uma adaptação habitual','Que tarefa envolve um recurso ambiental ou assistivo, e qual é a ação da própria pessoa com esse recurso?'],['Acessar um espaço real','Em uma atividade que escolheu, existem trechos onde o ambiente torna o movimento mais fácil ou difícil? Descreva o último exemplo.']]
 ]],
 ['Envelhecimento','A fase não implica declínio, dependência ou barreira; considere preferências, oportunidades, condições e alterações observadas ao longo do tempo.',[
  [['Escolher como receber informações','Nos contatos reais importantes para a pessoa, como prefere receber os detalhes e como sinaliza que faltou informação?'],['Compartilhar decisão com apoio','Quando escolhe pedir ajuda numa conversa, o que informa pessoalmente e o que pede para outra pessoa completar?']],
  [['Preparar atividade significativa','Como organiza uma atividade que gosta de fazer, de acordo com sua rotina? O que costuma deixar à mão ou pedir a alguém?'],['Lidar com dia diferente','Em dias em que uma rotina muda, o que faz para se orientar ou retomar? Se isso mudou com o tempo, quem viu e quando?']],
  [['Manter contato à sua maneira','Quando quer combinar ou recusar um encontro, que estratégia usa? Descreva a ocasião e a reação de quem estava envolvido.'],['Participação em ambiente variado','Que condições em casa e em outro ambiente fazem diferença para uma atividade que quer manter? Compare situações com oportunidade semelhante.']],
  [['Escolher recurso de acesso','Quando prefere ou precisa usar um apoio físico, em qual atividade usa e o que costuma realizar com ele sem intervenção pessoal?'],['Mover-se onde importa','Em um espaço familiar ou escolhido, que arranjos mudam o acesso? Descreva o que é feito, não o que se presume pela idade.']]
 ]]
];
const $=id=>document.getElementById(id), value=id=>$(id).value.trim();
function node(tag,s,cl){const n=document.createElement(tag);n.textContent=s;if(cl)n.className=cl;return n}
function addOption(el,text,v){const o=node('option',text);o.value=v;el.append(o)}
stages.forEach((x,i)=>{addOption($('stage'),x[0],i);addOption($('recordStage'),x[0],i)});
domains.forEach((x,i)=>addOption($('recordDomain'),x[0],i));
let domain=0, records=[], direct=[], edit=null, directEdit=null, nextId=1;
const keys=['recordStage','recordDomain','context','who','period','task','opportunity','usual','support','exampleNote'];
const dkeys=['directType','directMode','directNote'];
const opp=Object.fromEntries([...$('opportunity').options].map(x=>[x.value,x.textContent]));
function navigate(id){
 document.querySelectorAll('[data-content]').forEach(e=>{e.hidden=e.id!==id});
 document.querySelectorAll('nav [data-page]').forEach(e=>e.setAttribute('aria-current',String(e.dataset.page===id)));
 const t=$(id).querySelector('h2');if(t)t.focus();if(id==='review')report();
}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',async ()=>{
 if(b.dataset.page==='interview'&&b.closest('#explore')&&!value('exampleNote')&&edit===null){$('recordStage').value=value('stage');$('recordDomain').value=String(domain);}
 navigate(b.dataset.page);
}));
domains.forEach((d,i)=>{
 const b=node('button','');b.dataset.domain=String(i);b.append(node('span','Ilha '+String(i+1).padStart(2,'0'),'isle'),node('span',d[0]),node('small',d[1]));
 b.addEventListener('click',()=>{domain=i;renderMap()});$('domains').append(b);
});
function renderMap(){
 const x=stages[Number(value('stage'))];$('stageHelp').textContent=x[1];
 document.querySelectorAll('[data-domain]').forEach(b=>b.setAttribute('aria-current',String(Number(b.dataset.domain)===domain)));
 $('examples').replaceChildren(...x[2][domain].map((e,i)=>{const a=node('article','','tile');a.append(node('span','Pista '+(i+1),'tag'),node('h3',e[0]),node('p',e[1]),node('p',domains[domain][2],'hint'));return a}));
}
$('stage').addEventListener('change',renderMap);renderMap();
function updateOpportunity(){
 const offered=value('opportunity')==='sim';
 $('usual').disabled=!offered;$('support').disabled=!offered;
 $('usual').required=offered;$('support').required=offered;
}
$('opportunity').addEventListener('change',updateOpportunity);updateOpportunity();
function recordText(v){
 const support=v[6]==='sim'?'\nHabitualidade: '+v[7]+'\nApoio: '+v[8]:'\nFrequência e apoio não inferidos a partir deste registro.';
 return ['Fonte: '+v[3]+' · Contexto: '+v[2]+' · Período: '+v[4], 'Situação: '+(v[5]||'descrita no exemplo'), 'Oportunidade: '+opp[v[6]]+support,'Descrição atribuída: '+v[9]].join('\n');
}
function card(title,body,doEdit,doDelete){
 const p=node('article','','tile');p.append(node('h3',title),node('p',body,'entry'));const bar=node('div','','bar');
 const e=node('button','Editar'),d=node('button','Remover');e.addEventListener('click',doEdit);d.addEventListener('click',async ()=>{if(await globalThis.npActivityConfirm('Remover este registro da sessão?'))doDelete()});bar.append(e,d);p.append(bar);return p;
}
function resetRecord(){const stage=value('recordStage'),dom=value('recordDomain');$('form').reset();$('recordStage').value=stage;$('recordDomain').value=dom;edit=null;$('saveRecord').textContent='Adicionar registro';$('cancelEdit').hidden=true;updateOpportunity();}
$('cancelEdit').addEventListener('click',async ()=>{if(await globalThis.npActivityConfirm('Cancelar sem aplicar as alterações?'))resetRecord()});
function renderEntries(){
 $('entries').replaceChildren(...records.map(r=>{
 const v=r.values;
 return card(domains[v[1]][0]+' · '+v[2],recordText(v),async ()=>{
  if(value('exampleNote')&&edit!==r.id&&!await globalThis.npActivityConfirm('Substituir no formulário o que ainda não foi adicionado?'))return;
  edit=r.id;keys.forEach((id,i)=>{$(id).value=v[i]});updateOpportunity();
  $('saveRecord').textContent='Atualizar registro';$('cancelEdit').hidden=false;$('recordStage').focus();
 },()=>{records=records.filter(x=>x.id!==r.id);if(edit===r.id)resetRecord();renderEntries();$('recordStatus').textContent='Registro removido.'});
 }));
}
$('form').addEventListener('submit',e=>{
 e.preventDefault();const v=keys.map(value);$('recordStatus').classList.remove('error');
 if(!v[3]||!v[4]||!v[9]){$('recordStatus').classList.add('error');$('recordStatus').textContent='Registre a fonte, o período e a descrição, ainda que o dado esteja indisponível.';return;}
 if(v[6]!=='sim'){v[7]='';v[8]='';}
 if(edit!==null){const r=records.find(x=>x.id===edit);if(r)r.values=v;}
 else records.push({id:nextId++,values:v});
 resetRecord();renderEntries();$('recordStatus').textContent='Registro adicionado ou atualizado nesta sessão.';
});
function resetDirect(){$('directForm').reset();directEdit=null;$('directForm').querySelector('button').textContent='Adicionar observação pontual'}
function renderDirect(){
 $('directEntries').replaceChildren(...direct.map(r=>card(r.values[0],r.values.slice(1).join('\n'),async ()=>{
 if(value('directNote')&&directEdit!==r.id&&!await globalThis.npActivityConfirm('Substituir no formulário o que ainda não foi adicionado?'))return;
 directEdit=r.id;dkeys.forEach((x,i)=>{$(x).value=r.values[i]});$('directForm').querySelector('button').textContent='Atualizar observação pontual';$('directType').focus();
 },()=>{direct=direct.filter(x=>x.id!==r.id);if(directEdit===r.id)resetDirect();renderDirect();})));
}
$('directForm').addEventListener('submit',e=>{
 e.preventDefault();const v=dkeys.map(value);
 if(v.some(x=>!x)){$('directStatus').textContent='Registre a condição e o que ocorreu, sem presumir autoria.';return;}
 if(directEdit!==null){const r=direct.find(x=>x.id===directEdit);if(r)r.values=v;}
 else direct.push({id:nextId++,values:v});
 resetDirect();renderDirect();$('directStatus').textContent='Observação pontual registrada fora da entrevista.';
});
function report(){
 const r=['MAPA DA VIDA · ENTREVISTA ADAPTATIVA DESCRITIVA','Provisório. Não é Vineland-3, laudo, escore ou diagnóstico.','','COTIDIANO SEGUNDO CADA FONTE'];
 if(!records.length)r.push('Nenhum registro adicionado. Ausência de registro não é dado negativo.');
 for(const x of records){const v=x.values;r.push('',stages[v[0]][0]+' · '+domains[v[1]][0],recordText(v))}
 r.push('','OBSERVAÇÕES PONTUAIS (não indicam frequência ou desempenho habitual)');
 if(!direct.length)r.push('Sem observação pontual registrada.');
 for(const x of direct)r.push('',...x.values);
 r.push('','CONTRASTES, LACUNAS E CONTEXTO A VERIFICAR',value('contrasts')||'Não registrado.','','APOIO OU PRÓXIMO PASSO ACORDADO',value('next')||'Não registrado.');
 $('summary').value=r.join('\n');
}
$('contrasts').addEventListener('input',report);$('next').addEventListener('input',report);
$('selectText').addEventListener('click',()=>{$('summary').focus();$('summary').select();$('reviewStatus').textContent='Texto selecionado; copie manualmente apenas para destino autorizado.'});
$('clearAll').addEventListener('click',async ()=>{if(!await globalThis.npActivityConfirm('Apagar todos os registros e campos desta sessão? Esta ação não pode ser desfeita.'))return;
 records=[];direct=[];nextId=1;resetRecord();resetDirect();for(const id of ['contrasts','next'])$(id).value='';renderEntries();renderDirect();report();$('reviewStatus').textContent='Registros apagados nesta janela.';$('directStatus').textContent='';$('recordStatus').textContent='';
});
