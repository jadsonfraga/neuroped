'use strict';
const DOMAINS=['Leitura','Escrita','Aritmética'];
const DATA=[
[
 ['Trilha das placas','l1','Leia como preferir.','LUA   ·   MAPA   ·   PIPA','Mostre as palavras uma vez. Convide à leitura direta, uma por vez; em alternativa, se o adulto ler, documente compreensão oral à parte.','Registre a produção literal, releitura, tentativa de decodificação e apoios; não adivinhe o que a criança leu em silêncio.'],
 ['Recado na porta','l2','Leia o recado. Depois, mostre ou conte o que encontrou.','Nina deixou a pipa no banco.','Convide à leitura da frase antes de perguntar oralmente “Onde está a pipa?”. Se você ler, marque a condição como compreensão oral.','Separe a leitura da resposta sobre o texto. Apontar ou responder por CAA pode mostrar compreensão, não leitura oral observada.'],
 ['Oficina do mapa','e1','Ouça a equipe. Você pode escrever ou dizer se prefere passar.','','Dite “vela”. Aguarde sem mostrar a palavra; repita de modo neutro se pedir. Use a área manual ou outra modalidade, sem tratar teclado como amostra manuscrita.','Registre exatamente o que ocorreu e se houve cópia, ditado, pista ou troca de modalidade. Palavra não familiar pede outro contexto, não um rótulo.'],
 ['Bilhete de uma palavra','e2','Escreva uma palavra para lembrar algo que levaria ao passeio.','','Convide a escolher uma palavra conhecida. Se pedir ajuda com o significado da tarefa, esclareça sem fornecer letras. Se não escreve ainda, respeite a etapa e descreva a oportunidade.','Registre a forma escolhida e a escrita observável sem avaliação normativa. Não considere o planejamento oral prova de escrita.'],
 ['Cestas da trilha','a1','Há 4 sementes em uma cesta e 3 em outra. Quantas há nas duas cestas juntas?','','Leia o problema se necessário, anotando que a leitura foi apoio de acesso. Permita apontar ou explicar estratégia. Ofereça desenhos ou contagem conforme experiência.','Anote se juntou, contou, decompôs ou usou outro recurso; uma escolha isolada não mostra como raciocinou.', ['6','7','8','Outro jeito']],
 ['Volta ao acampamento','a2','Havia 9 fichas. Você entregou 2 no posto. Quantas ficaram?','','Só apresente se subtração já foi ensinada ou se solicitação é observação exploratória sem supor expectativa. Aceite desenho, dedos ou explicação.','Se ler o problema, conserve os valores; não diga qual operação fazer. Separe limitação leitora de procedimento aritmético.', ['5','6','7','Outra resposta']]
],
[
 ['Mural do clube','l1','Leia o aviso. Depois, indique o que mudou.','A feira de trocas será na quinta. Se chover, passará do pátio para a biblioteca.','Convide a ler a passagem. Depois, pergunte “O que acontece se chover?”. Leia o texto em condição separada se houver barreira de acesso.','A localização da condição não equivale à decodificação integral. Registre como a resposta foi obtida.'],
 ['Pista no relato','l2','Leia a história curta e descubra por que Lia voltou.','Lia fechou o portão e seguiu em direção à quadra. Quando chegou, não encontrou a chave da mochila. Voltou pelo mesmo caminho.','Dê tempo para leitura direta. Pergunte por que Lia voltou e peça uma pista no próprio texto, sem antecipar explicação.','Admita leituras plausíveis; a chave motivar a volta é inferência pelo contexto, não frase literal do texto. Diferencie as duas.'],
 ['Recado para a turma','e1','Escreva um aviso curto. Ouça as duas informações da equipe.','','Ofereça oralmente a situação: “O jogo passou para sexta e será no pátio.” Peça que escreva um aviso curto para alguém ausente, sem ditar frase pronta.','Registre inclusão das informações, forma literal e revisão observável. Uma pista dada depois fica em nova oportunidade.'],
 ['Ditado de percurso','e2','Escute a frase e escreva como conseguir.','','Dite em ritmo neutro “A trilha vira perto da ponte.” Repita a frase sem soletrar, se solicitado; só apresente escrita visual em condição diferente.','Não use distribuição de erros como escore. Registre grafia literal, segmentação e observações separadamente.'],
 ['Oficina das caixas','a1','Há 4 caixas com 6 etiquetas em cada uma. Quantas etiquetas há ao todo?','','Use se a situação de grupos iguais for familiar. Pergunte qual foi o método, aceitando adição repetida, desenho ou multiplicação; apoio sem sugerir operação.','Resultado sem estratégia não demonstra entendimento de grupos iguais. Anote o recurso realmente usado.', ['10','18','24','Outro resultado']],
 ['Divisão do material','a2','São 18 marcadores para repartir igualmente entre 3 mesas. Quantos ficam em cada mesa?','','Mantenha os números e a palavra “igualmente”. Dê tempo para organizar. Se útil, em nova tentativa ofereça grade ou espaço de apoio sem guiar a operação.','Não infira domínio geral de divisão. Separe partilha observada, resposta oral e eventual seleção na tela.', ['3','6','9','Outro resultado']]
],
[
 ['Aviso com condição','l1','Leia o aviso e localize o que precisa ser feito antes de entrar.','A sala de criação abre às 14h. Visitantes sem inscrição podem entrar apenas se houver vaga. Mesmo nesse caso, devem procurar a recepção antes de entrar.','Depois da leitura direta, formule as perguntas oralmente: “Quando alguém sem inscrição pode entrar? O que essa pessoa ainda precisa fazer?”.','Registre se identifica condição e etapa prévia como distintas. Não transforme leitura feita pelo adulto em leitura direta.'],
 ['Duas versões do mesmo plano','l2','Compare os recados. O que mudou? O que permaneceu?','Recado 1: A coleta acontece na Sala 2, quarta, às 10h.\nRecado 2: Na quarta às 10h, a coleta será na Sala 4.','Convide a leitura das duas versões. Permita consultar e retornar a trechos. Pergunte de onde tirou cada parte da resposta.','Localizar a mudança não demonstra automaticamente leitura de palavras desconhecidas ou fluência.'],
 ['Instruções para um visitante','e1','Escreva uma orientação curta usando apenas o aviso.','Portão B · levar o cartão · chegar antes das 15h','Peça que transforme as informações em instrução para quem nunca esteve no local; tela é fonte de planejamento, não texto a copiar integralmente.','Descreva ordem, clareza, legibilidade na modalidade usada e revisão. Não compare grafia digitada com manuscrita.'],
 ['Mensagem sob restrição','e2','Escreva uma mensagem breve para duas pessoas que não receberam o mesmo aviso.','','Leia oralmente: “Uma pessoa sabe o endereço, mas não o horário. A outra sabe o horário, mas não sabe a sala: Sala 3, às 17h.” Combine escrita de uma mensagem curta ou duas linhas.','Se houver reformulação da instrução, registre separadamente. Não deduza uma dificuldade de escrita por mudança de demanda de memória.'],
 ['Kit dividido em partes','a1','Um rolo de 20 metros será usado em 3/4 de sua extensão. Quantos metros serão usados?','','Apresente somente se a ideia de fração de uma quantidade foi ensinada. Aceite esquema com partição, cálculo escrito ou explicação.','Não explique a decomposição antes da primeira tentativa. Se precisar ensinar o procedimento, retire do registro de desempenho autônomo.', ['5 m','12 m','15 m','Outro resultado']],
 ['Rumo ao observatório','a2','Às 8h, a temperatura era −3 °C. Depois, subiu 7 °C. Qual foi a temperatura após a subida?','','Confirme acesso ao sinal de menos e ao grau Celsius sem ensinar a resolução. Permita reta numérica ou estratégia própria; se ainda não estudada, registre.','Separe compreensão do sinal, estratégia de cálculo e explicação. Um número escolhido não prova como foi encontrado.', ['−10 °C','−4 °C','4 °C','Outro resultado']]
],
[
 ['A afirmação e a evidência','l1','Leia o relato e encontre uma conclusão que o texto ainda não permite.','A oficina passou a oferecer dois horários. Nesta semana, 18 pessoas compareceram pela manhã e 12 à tarde. Não há registros de presença da semana anterior. A equipe pretende comparar as próximas quatro semanas.','Depois da leitura, pergunte se o texto já permite dizer que a mudança aumentou a presença e qual informação falta. Se houver ajuda na leitura, documente em nova condição.','Separe leitura literal, integração de dados e inferência. A tarefa não mede toda a compreensão leitora.'],
 ['Regra, exceção e prazo','l2','Leia e explique em que circunstância a regra muda.','O material deve ser devolvido na terça. Só é possível devolver na quarta se a equipe confirmar o empréstimo extra até segunda. O aviso de aprovação chega pelo canal de atendimento.','Peça a regra, a condição e o prazo correspondente. Compare respostas espontâneas com respostas após pergunta de esclarecimento, sem misturar.','Não trate verbalização incompleta como prova de leitura incompleta sem observar a condição de resposta.'],
 ['Justifique uma proposta','e1','Escreva poucas linhas: escolha uma opção e explique com um dado da tabela.','Opção A: cobre 3 turmas por semana.\nOpção B: cobre 5 turmas por semana, com um turno adicional.','Convide a escolher sem gabarito, justificar por um dado e revisar se quiser. Documente se buscou apoio para ler, selecionar o dado ou escrever.','Forma e conteúdo podem variar com posição adotada. Observe justificativa, grafia, organização e clareza sem rubrica de classificação.'],
 ['Reescreva sem mudar o sentido','e2','Reescreva o aviso para ficar mais fácil entender quem precisa agir e quando.','Quem ainda não pediu o material pode solicitar até quinta. A entrega é na segunda para quem confirmar o endereço até sexta.','Peça uma versão própria que preserve destinatário, condição e prazo. Não ofereça modelo antes da tentativa inicial. A leitura do aviso pode ser mediada e registrada.','Separe revisão de informação, coerência e produção escrita. Não transforme preferência editorial em nota.'],
 ['Orçamento do mural','a1','O material custava R$ 80. O preço baixou 15%. Qual é o novo preço?','','Conduza se porcentagem já foi trabalhada. Solicite o método e aceite estimativa como etapa, cálculo mental ou escrito. Se houve uso de calculadora, registre.','Registre se calculou desconto ou preço final; não infira competência geral nem esconda o apoio.', ['R$ 65','R$ 68','R$ 72','Outro resultado']],
 ['Linhas de custo','a2','O plano A custa 20 + 4 por uso. O plano B custa 8 + 6 por uso. Em quantos usos os custos são iguais?','','Verifique exposição a equações ou comparação por tabela. Aceite tabela, teste de valores, raciocínio verbal ou equação; descreva a estratégia sem impor um algoritmo.','Um método não algébrico pode ser válido. Separe compreensão do custo fixo, cálculo e verificação.', ['4 usos','6 usos','8 usos','Outra resposta']]
]
];
const modeOptions=[
 ['Leitura direta oral observada','Leitura silenciosa + resposta; leitura não ouvida','Adulto leu — compreensão oral','Leitura compartilhada ou com pistas','Outra forma (descreva)'],
 ['Escrita manual (dedo/caneta)','Digitação (não manual)','Ditou para o adulto, sem escrita própria','Cópia manual com modelo à vista','Planejamento oral ou por CAA, sem escrita','Outra forma (descreva)'],
 ['Estratégia oral','Estratégia representada no papel/tela','Resposta por toque, CAA ou apontar','Apoio de leitura do enunciado; cálculo pela pessoa','Uso de calculadora','Outra forma (descreva)']
];
const LEVEL=['Pergunte se a pessoa já explora o sistema de escrita. Não exija leitura para acessar a aritmética.','Priorize contextos já ensinados e confirme se os grupos iguais e a partilha são familiares.','Verifique exposição a frações e números negativos; não use o ano escolar como prova de que foram trabalhados.','Confirme exposição a porcentagem e equivalência de expressões. Materiais e apoio devem ser descritos.'];
const MAP=['Circuito do passeio','Circuito da oficina','Circuito de projetos','Circuito de decisões'];
const ICON=['◇','✎','⊕'];
const $=id=>document.getElementById(id);
const elm=(tag,v)=>{const a=document.createElement(tag);a.textContent=v;return a};
const tx=(id,v)=>{$(id).textContent=v};
const fields=['mode','outcome','observation','support'];
const blank=()=>Object.fromEntries(fields.map(k=>[k,'']));
let station=0, band=0, year='', currentView='map', backFromPause='map', focusReturn='openMap';
let records=Array.from({length:6},()=>[]), draft=blank();
const hasDraft=()=>fields.some(k=>draft[k].trim());
const probe=()=>DATA[band][station];
const category=()=>Math.floor(station/2);
const inBand=y=>y<=2?0:y<=5?1:y<=7?2:3;
for(let n=1;n<=9;n++){$('year').append(elm('option',n+'º ano'));$('year').lastElementChild.value=String(n)}
async function allowChange(){return !hasDraft()||await globalThis.npActivityConfirm('Há um rascunho não registrado. Descartá-lo para mudar de estação ou recorte?')}
function snapshot(){return {band:$('band').selectedOptions[0].text,year:$('year').selectedOptions[0].text,station:probe()[0],domain:DOMAINS[category()]}}
async function jump(i,focus=true){
 if(i!==station&&!(await allowChange()))return false;
 if(i!==station)draft=blank();
 station=i;prepare();if(focus)$('task').focus();return true;
}
function prepare(){
 const [name,,instruction,,protocol,limit]=probe();
 tx('adjust',LEVEL[band]+' A tarefa pode ser ajustada pela escolarização efetiva, sem comparar com outras faixas.');
 tx('taskDomain',DOMAINS[category()]);tx('taskTitle',name);
 tx('instruction','Orientação oral à equipe: '+instruction);
 $('protocol').replaceChildren(elm('li',protocol),elm('li','Dê tempo, acompanhe o modo de participação escolhido e não valide acerto automaticamente. Se mudar condição, registre outra oportunidade.'));
 tx('limit',limit);
 const nav=$('stations');nav.replaceChildren();
 DATA[band].forEach((x,i)=>{
  const btn=elm('button',x[0]);btn.append(elm('small',DOMAINS[Math.floor(i/2)]+' · '+(records[i].some(r=>r.band===$('band').selectedOptions[0].text)?'com observação':'sem observação')));
  if(i===station)btn.setAttribute('aria-current','step');btn.onclick=()=>jump(i);nav.append(btn);
 });
 const covered=records.filter(list=>list.some(r=>r.band===$('band').selectedOptions[0].text)).length;
 tx('progress',covered+' de 6 estações com registro neste recorte; isso não é desempenho.');
 const modes=$('mode');modes.replaceChildren(elm('option','Selecione'));modes.firstChild.value='';modeOptions[category()].forEach(x=>modes.append(elm('option',x)));
 sync();drawRecords();summarize();
}
function sync(){for(const k of fields)$(k).value=draft[k];tx('feedback','')}
function drawRecords(){
 const target=$('records');target.replaceChildren();
 records[station].forEach((r,i)=>{
  if(r.band!==$('band').selectedOptions[0].text)return;
  const c=elm('article','');c.className='listrecord';
  c.append(elm('strong',r.station+' · '+r.mode+' · '+r.outcome),elm('p',r.observation||'Sem observação adicional.'));
  if(r.support)c.append(elm('p','Apoio informado: '+r.support));
  const b=elm('button','Remover esta tentativa');b.onclick=async ()=>{if(await globalThis.npActivityConfirm('Remover somente esta tentativa?')){records[station].splice(i,1);prepare()}};c.append(b);target.append(c);
 });
}
function summarize(){
 const list=['NEUROPED · EXPEDIÇÃO ESCOLAR','Observação autoral, não normativa, sem escore ou conclusão diagnóstica.','Escolarização, frequência, acesso e exposição (informados): '+($('school').value.trim()||'Não informados.'),''];
 DOMAINS.forEach((domain,j)=>{
  list.push(domain.toUpperCase());
  const selected=records.slice(j*2,j*2+2).flat();
  if(!selected.length)list.push('Não registrado; isso não equivale à ausência de habilidade.');
  selected.forEach((r,i)=>list.push((i+1)+'. '+r.station+' ['+r.band+'; ano informado: '+r.year+'] · '+r.mode+' · '+r.outcome+(r.observation?' | '+r.observation:'')+(r.support?' | Apoio informado: '+r.support:'')));
  list.push('');
 });
 if(hasDraft())list.push('Há uma tentativa em edição, não incluída nesta prévia.','');
 list.push('RELATOS EXTERNOS (não observação direta)',$('reported').value.trim()||'Não registrados.');
 $('export').value=list.join('\n');
}
function save(){
 const d=draft;
 if(!d.outcome){tx('feedback','Selecione o desfecho da tentativa.');return}
 const observed=d.outcome==='Ação ou resposta observada';
 if(observed&&(!d.mode||!d.observation.trim())){tx('feedback','Para registrar uma ação, indique a modalidade e descreva o que foi observado.');return}
 if(d.outcome==='Sem oportunidade'&&d.mode){tx('feedback','Sem oportunidade não deve ser registrado como leitura, escrita ou cálculo realizado.');return}
 if(d.outcome!=='Sem oportunidade'&&!d.observation.trim()){tx('feedback','Descreva o contexto, a ação ou por que não foi possível observar.');return}
 if(d.outcome==='Conteúdo não ensinado ou não confirmado'&&d.mode){tx('feedback','Sem exposição confirmada, se a atividade não foi feita, deixe a modalidade em branco.');return}
 if(d.mode==='Outra forma (descreva)'&&!d.support.trim()&&!d.observation.trim()){tx('feedback','Descreva a outra forma de resposta.');return}
 const value=snapshot();records[station].push({...value,...d,mode:d.mode||'Modalidade não registrada',observation:d.observation.trim(),support:d.support.trim()});
 draft=blank();prepare();tx('feedback','Tentativa registrada.');
}
for(const k of fields)$(k).oninput=()=>{draft[k]=$(k).value;tx('feedback','');summarize()};
$('band').oninput=async ()=>{const proposed=Number($('band').value);if(!(await allowChange())){$('band').value=String(band);return}band=proposed;station=0;draft=blank();prepare()};
$('year').oninput=async ()=>{const proposed=$('year').value;if(!(await allowChange())){$('year').value=year;return}year=proposed;if(year){band=inBand(Number(year));$('band').value=String(band);station=0}draft=blank();prepare()};
$('school').oninput=$('reported').oninput=summarize;
$('record').onclick=save;$('discard').onclick=async ()=>{if(hasDraft()&&!await globalThis.npActivityConfirm('Limpar só o rascunho?'))return;draft=blank();sync();summarize()};
$('selectPreview').onclick=()=>{$('export').focus();$('export').select()};
$('reset').onclick=async ()=>{if(!await globalThis.npActivityConfirm('Apagar todos os registros da sessão?'))return;band=0;station=0;year='';records=Array.from({length:6},()=>[]);draft=blank();for(const id of ['year','school','reported'])$(id).value='';$('band').value='0';eraseWriting();prepare()};
const pad=$('pad'), ctx=pad.getContext('2d');
let drawing=null, inked=false;
function point(e){const r=pad.getBoundingClientRect();return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]}
function wipe(){if(!ctx)return;ctx.clearRect(0,0,pad.width,pad.height);inked=false;drawing=null}
function eraseWriting(){wipe();$('writeKeyboard').value=''}
async function allowExit(){return !($('writing').hidden===false&&(inked||$('writeKeyboard').value))||await globalThis.npActivityConfirm('O rascunho da tela não é salvo. Se já o observou, quer descartá-lo para sair da cena?')}
function configureWriting(mode){
 const showPen=mode==='pen';
 $('penTab').setAttribute('aria-pressed',String(showPen));$('keyboardTab').setAttribute('aria-pressed',String(!showPen));
 $('penView').hidden=!showPen;$('keyboardView').hidden=showPen;
}
$('penTab').onclick=()=>configureWriting('pen');$('keyboardTab').onclick=()=>configureWriting('keyboard');
$('wipe').onclick=async ()=>{if(!inked||await globalThis.npActivityConfirm('Apagar somente o que está desenhado?'))wipe()};
if(ctx){
 pad.addEventListener('pointerdown',e=>{
  if(drawing!==null||e.button!==0)return;
  drawing=e.pointerId;pad.setPointerCapture(e.pointerId);const [x,y]=point(e);
  ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--np-stim-1').trim();ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--np-stim-1').trim();ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=4;
  ctx.beginPath();ctx.ellipse(x,y,2,2,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(x,y);
  inked=true;e.preventDefault();
 });
 pad.addEventListener('pointermove',e=>{if(e.pointerId!==drawing)return;const [x,y]=point(e);ctx.lineTo(x,y);ctx.stroke();e.preventDefault()});
 const up=e=>{if(e.pointerId===drawing)drawing=null};
 pad.addEventListener('pointerup',up);pad.addEventListener('pointercancel',up);pad.addEventListener('lostpointercapture',up);
}
function view(mode){
 currentView=mode;
 $('mapView').hidden=mode!=='map';$('sceneView').hidden=mode!=='scene';$('pauseView').hidden=mode!=='pause';
 $('returnMap').hidden=mode!=='scene';$('skip').hidden=mode!=='scene';
 tx('playTitle',mode==='scene'?probe()[0]:mode==='pause'?'Pausa':MAP[band]);
 tx('pause',mode==='pause'?'Continuar':'Pausar');
}
function map(){
 const ui=$('mapChoices');ui.replaceChildren();
 DATA[band].forEach((x,i)=>{
  const b=elm('button',x[0]);b.append(elm('small',DOMAINS[Math.floor(i/2)]));
  b.onclick=async ()=>{if((await jump(i,false)))scene()};ui.append(b);
 });
 view('map');
}
function scene(){
 const [name,,instruction,stimulus,,,,]=probe(), c=category();
 tx('icon',ICON[c]);tx('stimulus',stimulus||instruction);
 tx('participantNote',c===0?'Pode ler, perguntar ou pedir que a equipe leia. Se a equipe ler, será outra forma de participar.':c===1?(stimulus?instruction:''):'Você pode mostrar uma ideia, explicar a estratégia, escolher um cartão ou responder de outro jeito.');
 $('scratch').hidden=c!==2; $('writing').hidden=c!==1;eraseWriting();configureWriting('pen');
 const choices=$('choices');choices.replaceChildren();let selected=null;
 for(const option of probe()[6]||[]){
  const b=elm('button',option);b.setAttribute('aria-pressed','false');
  b.onclick=()=>{const next=selected===b?null:b;if(selected)selected.setAttribute('aria-pressed','false');selected=next;if(selected)selected.setAttribute('aria-pressed','true')};
  choices.append(b);
 }
 view('scene');
}
function open(kind){
 if(kind==='scene')scene();else{eraseWriting();$('writing').hidden=true;map()}
 focusReturn=kind==='scene'?'present':'openMap';
 $('play').showModal();$('exitPlay').focus();
}
$('scratch').onclick=()=>{$('writing').hidden=false;$('scratch').hidden=true;configureWriting('pen');$('penTab').focus()};
$('present').onclick=()=>open('scene');$('openMap').onclick=()=>open('map');
$('returnMap').onclick=$('skip').onclick=async ()=>{if((await allowExit())){eraseWriting();$('writing').hidden=true;map();$('mapChoices').firstElementChild.focus()}};
$('pause').onclick=()=>{if(currentView==='pause')view(backFromPause);else{backFromPause=currentView;view('pause')}};
$('play').addEventListener('cancel',async e=>{e.preventDefault();if((await allowExit()))$('play').close()});
$('exitPlay').onclick=async ()=>{if((await allowExit()))$('play').close()};
$('play').addEventListener('close',()=>{eraseWriting();$('choices').replaceChildren();$(focusReturn).focus()});
prepare();
