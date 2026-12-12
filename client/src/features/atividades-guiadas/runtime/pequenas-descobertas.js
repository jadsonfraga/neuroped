'use strict';
const bands=['0 a 5 meses','6 a 11 meses','12 a 17 meses','18 a 23 meses','24 a 35 meses','36 a 42 meses'];
const domains=['Cognição','Linguagem receptiva','Linguagem expressiva','Motricidade fina','Motricidade ampla','Relato socioemocional e adaptativo'];
// Each station has its own prompt, observation and interpretive limit.
const cards=[
[
['Um rosto por perto','Com o bebê alerta e apoiado como de costume, aproxime seu rosto pela frente, na distância em que costumam interagir. Alterne uma expressão suave com uma pausa.','Para onde a criança olha e o que faz quando a expressão muda.','O olhar numa troca breve não mede visão ou cognição global.'],
['Uma voz familiar','Peça que o cuidador fale perto do bebê, num volume confortável, e faça uma pausa. Use a posição em que o bebê já está confortável.','Mudanças no olhar, na expressão, no movimento ou na vocalização após a fala.','Uma resposta à voz pode ser inicial; não demonstra compreensão de palavras nem avalia audição.'],
['Pausa na conversa','No colo com o apoio habitual, responda suavemente a um som ou expressão do bebê e espere. Se não houver iniciativa, mantenha a interação breve, sem insistir.','Sons, expressões ou movimentos que apareçam espontaneamente ou após a fala do adulto.','A ausência de som neste momento não diz como o bebê se comunica nas outras rotinas.'],
['Mãos que se encontram','Enquanto o bebê está confortável, deixe as mãos livres e observe a atividade espontânea. Não toque na palma para provocar resposta.','Se abre a mão, aproxima uma mão da outra ou explora os dedos.','Descreva o movimento; não é teste de reflexo, força ou preensão.'],
['Movimentos no espaço','Observe o bebê acordado de costas no piso firme, se essa posição já for bem tolerada, ou no colo com o apoio de sempre.','Como se movem braços, pernas e cabeça naquela posição.','A posição e o apoio mudam o que é possível ver. Não retire o apoio habitual.'],
['Acalmar e voltar à troca','Pergunte como o bebê costuma sinalizar desconforto e o que muda quando o cuidador fala ou o pega no colo. Peça um exemplo recente.','Na descrição do cuidador, registre o sinal e em que situação a rotina mudou.','É relato da rotina, não observação direta.']
],
[
['Cadê a parte visível?','Com a criança na posição em que já brinca, deixe parte de um brinquedo grande visível atrás de uma caixa firme, ao alcance.','Se olha ou tenta alcançar a parte que aparece; note qual pista recebeu.','Descreve a procura nesta cena; não conclui o que faria se o objeto estivesse todo oculto.'],
['Palavra conhecida','Escolha com o cuidador um objeto que a criança reconhece na rotina. Com ele visível, o cuidador diz seu nome de forma usual, sem apontar.','Se olha, se volta ou toca o objeto. Registre separadamente se a reação só apareceu depois de um gesto.','O contexto e a familiaridade com a voz ajudam a entender a resposta.'],
['Minha vez de falar','Quando surgir um som ou gesto espontâneo, responda como numa conversa e faça uma pausa curta.','Se repete um som, vocaliza de outro modo, gesticula ou olha para retomar a troca.','Não exija imitação nem considere um gesto inferior a um som.'],
['De uma mão para a outra','Ofereça um brinquedo grande e leve, apropriado para a idade, no centro e ao alcance das mãos. Deixe a criança explorá-lo.','Se pega com uma ou duas mãos, muda a mão que segura ou gira o brinquedo.','O tamanho e o peso do objeto influenciam o modo de pegar.'],
['Chegar pelo chão','No piso livre, com o adulto ao lado, deixe um brinquedo visível a uma distância próxima a partir da posição habitual da criança.','Olhar, alcance, giro ou forma de deslocamento que a criança iniciar por conta própria.','Não espere um tipo de deslocamento específico, nem coloque a criança sentada ou em pé para a missão.'],
['Interesse e ajuda na rotina','Pergunte como a criança reage a uma pessoa conhecida e o que faz durante a troca de roupa ou ao lavar as mãos. Peça uma cena recente de cada.','Na descrição da família, separe a reação à pessoa e o que a criança faz na rotina com o adulto.','O relato descreve situações familiares e fica separado do que se viu na sala.']
],
[
['O brinquedo no cesto','Mostre um brinquedo grande, coloque-o num cesto aberto e estável e espere. A criança pode olhar, apontar ou buscar a partir da posição habitual.','Se acompanha o percurso, procura no local ou usa algum gesto para pedir ajuda.','O modo de responder depende de onde o cesto está e de como a criança pode alcançá-lo.'],
['Dê para mim','O cuidador convida a entregar um objeto conhecido que a criança já tem, com a frase habitual da família. Aguarde antes de estender a mão.','Se entrega, olha, oferece ou responde somente após a mão estendida.','Separe a fala da pista gestual; participação também depende de querer entregar.'],
['Escolha à sua maneira','Mostre duas opções grandes e familiares, ambas visíveis e alcançáveis. Pergunte qual quer e aguarde, sem exigir uma palavra.','Se a escolha aparece no olhar, no gesto, no alcance, no som ou na palavra.','Registre como a escolha foi expressa e se o adulto precisou aproximar uma opção.'],
['Soltar dentro','Deixe uma vasilha larga e estável e um bloco grande apropriado à idade ao alcance. Mostre uma vez como soltá-lo dentro, se necessário.','Como segura, leva e solta o bloco; diferencie a exploração espontânea da resposta após demonstração.','Esta cena depende da posição e do tamanho do recipiente; não mede destreza global.'],
['Do tapete até o cesto','Com o espaço livre e o adulto perto, convide a chegar até um cesto próximo, no mesmo nível do piso. Permita o modo de deslocamento habitual.','Como inicia o deslocamento e se usa o apoio habitual ou pede ajuda.','Não peça para levantar ou caminhar fora do que a criança já faz com segurança.'],
['Pedir ajuda e colaborar','Pergunte como a criança pede ajuda quando quer um brinquedo e de que modo participa na hora de guardar objetos grandes. Peça exemplos do dia a dia.','Que sinal ela usa e o que faz antes, durante ou depois da ajuda do adulto.','O relato não substitui a observação direta dessas ações.']
],
[
['Um objeto, dois usos','Disponha um copo vazio, resistente e grande e uma vasilha larga. Deixe a criança explorar; se fizer sentido, mostre uma ação de brincadeira com o copo vazio.','Se explora o que o copo faz ou usa um gesto de faz de conta; diferencie iniciativa e imitação.','A familiaridade doméstica com o objeto influencia a brincadeira.'],
['Leve ao cesto','Com um objeto grande à mão e uma caixa aberta visível, diga uma instrução familiar curta, como colocar o objeto na caixa.','Se inicia e conclui a ação após ouvir; registre se só o faz quando o adulto aponta ou demonstra.','Não confunda execução com disposição para participar naquele momento.'],
['Contar o que quer','Ponha dois brinquedos grandes e familiares à vista e ao alcance. Faça um convite breve para escolher e dê tempo para a criança responder.','Se aponta, usa gesto, vocaliza ou combina palavras ou sinais, sem exigir um formato.','A comunicação pode ser por fala, gesto, sinal ou recurso que a criança já usa.'],
['Tampa que sai','Ofereça uma caixa grande, leve e estável com tampa grande já frouxa, sem trava nem dobradiça, e supervisione de perto.','Se estabiliza a caixa, levanta a tampa ou alterna as mãos; anote a ajuda que ocorreu.','Use somente recipiente que não prenda os dedos; não cabe medir força.'],
['Buscar pelo caminho livre','No piso plano e livre, coloque um brinquedo grande perto e outro um pouco mais adiante. Convide a escolher e se aproximar como costuma fazer.','Mudança de direção, paradas e apoios no modo de deslocamento habitual.','Não use degraus, obstáculos, corrida imposta ou suspensão de apoio.'],
['Quando um plano muda','Pergunte como a criança mostra desagrado quando acaba uma brincadeira e como participa de uma troca de roupa. Procure uma cena típica, sem provocar frustração.','Qual sinal aparece e quais apoios a família relata que usa.','Não atribua à criança um comportamento que o cuidador não descreveu.']
],
[
['Agrupar para guardar','Com peças grandes e seguras de dois tipos visivelmente distintos e duas vasilhas, brinque de guardar. Deixe a criança iniciar e demonstre uma escolha só se necessário.','Como agrupa, se mantém ou muda o critério e que ajuda ocorreu.','Ainda que organize os objetos, a atividade não mede domínio geral de categorias.'],
['Uma ideia de cada vez','Com uma peça grande e uma caixa estável, convide a pôr a peça dentro. Se a criança aceitar, convide a tirá-la em uma segunda fala.','Como responde a cada pedido e se a indicação por gesto muda a ação.','Os convites são separados; não equivalem a seguir uma instrução de duas etapas.'],
['O que aconteceu aqui?','Use uma figura impressa grande com uma ação cotidiana familiar. Pergunte o que a pessoa está fazendo e aceite descrição por gesto, sinal ou fala.','Como indica o que está acontecendo, sem corrigir o modo de expressão.','Conhecimento da figura, familiaridade cultural e linguagem de instrução afetam a resposta.'],
['Traços no papel','Fixe uma folha sobre superfície firme e ofereça giz grosso, inteiro e adequado à idade, com o adulto ao lado. Convide a fazer marcas livres.','Como pega o giz, faz marcas e usa a outra mão para apoiar ou segurar a folha.','Não peça cópia de formas e não transforme o traço em medida de maturidade.'],
['Passeio das entregas','Em piso plano e desimpedido, convide a levar um brinquedo grande e leve até um cesto próximo, pelo modo de deslocamento habitual e com apoio usual.','Como combina deslocamento, transporte e parada; se preferir, observe apenas um desses trechos.','A necessidade de usar as mãos no apoio pode tornar o transporte inacessível. Não retire apoios.'],
['Turnos e rotina em casa','Pergunte como a criança espera uma vez na brincadeira e o que já faz ao lavar ou secar as mãos, com o apoio habitual. Peça uma cena de cada.','Separe o que iniciou, o que o cuidador fez e o que fizeram juntos.','A descrição tem o contexto da rotina daquela família e não é desempenho medido.']
],
[
['O próximo passo da brincadeira','Com dois objetos grandes e comuns, como vasilha e colher grande adequada à idade, convide a brincar de preparar algo imaginário. Use apenas material vazio.','Se cria uma ação, encadeia duas ações ou incorpora a ideia do adulto.','Não reproduza um roteiro obrigatório de faz de conta. A brincadeira pode tomar outro rumo.'],
['Onde está o brinquedo?','Com duas caixas estáveis e abertas, deixe um brinquedo grande em uma delas. Diga uma pista curta, como procurar na caixa perto da cadeira.','Se usa a pista falada e se um gesto posterior muda o local procurado.','Orientação no espaço, idioma e familiaridade com as palavras pesam nesta cena.'],
['Uma história na figura','Mostre uma imagem impressa com uma ação clara e faça uma pergunta aberta sobre a cena. Se a criança quiser, convide a contar o que poderia acontecer depois.','Que elementos comunica e como liga ideias por palavra, gesto, sinal ou recurso habitual.','Imaginar um desfecho é opcional. O que a criança diz não deve ser tratado como relato de fato pessoal.'],
['Peças que se encaixam','Disponha peças grandes de encaixe apropriadas à idade sobre uma mesa firme e convide a juntar como quiser, sem pressão para terminar.','Como orienta a peça, tenta outra posição ou firma a base com a outra mão.','Um encaixe difícil pode depender do próprio material; não use peças pequenas.'],
['Siga a linha no chão','Use uma linha larga e plana já existente no piso livre. Convide a acompanhá-la pelo modo de locomoção habitual, com os apoios de sempre.','Como ajusta a direção e como inicia, muda de ritmo ou para se decidir parar por conta própria.','A linha não testa equilíbrio formal. Não use superfícies elevadas, saltos ou mudança de apoio.'],
['Uma espera e uma rotina','Pergunte o que a criança faz quando precisa esperar sua vez e descreva com o cuidador uma etapa de vestir ou arrumar seus pertences.','O que a criança costuma iniciar, qual apoio recebe e o que faz depois dele.','Conserve separadas as informações sobre convivência e autonomia; ambas vêm do cuidador.']
]
];
const direct=['Ação observada','Ação observada com apoio','Tentado; ação não observada','Recusou ou preferiu parar','Não tentado','Não acessível'];
const reported=['Exemplo relatado','Cuidador não deu exemplo','Pergunta não feita','Relato indisponível'];
const outcomeLegend='“Não tentado” indica que a missão não foi oferecida; “não acessível” indica que, nas condições da sessão, o modo de participar não era acessível. Em caso de recusa ou interrupção pela criança, encerre e use a marca correspondente, sem insistir.';
const records=cards.map(b=>b.map(()=>null));
const $=s=>document.querySelector(s);
const agebar=$('.agebar'), trail=$('.trail'), list=$('.mission-list'), detail=$('#detail'), sum=$('#summary');
let age=-1, selected=-1;
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
function btn(cls,txt,run){const e=el('button',cls,txt);e.type='button';e.addEventListener('click',run);return e;}
function selectAge(i){age=i;selected=-1;Array.from(agebar.children).forEach((n,j)=>n.setAttribute('aria-pressed',j===i));trail.hidden=false;sum.hidden=true;$('#band').textContent=bands[i];drawList();const title=el('h2','', 'Escolha uma missão');title.id='mission-title';title.tabIndex=-1;detail.replaceChildren(title,el('p','muted','Os convites descrevem o que fazer e o que observar. As perguntas da última estação ficam separadas como relato.'));}
bands.forEach((name,i)=>{const e=btn('age',name,()=>selectAge(i));e.setAttribute('aria-pressed','false');agebar.append(e);});
function drawList(){list.replaceChildren(...cards[age].map((m,j)=>{const e=btn('mission',undefined,()=>openMission(j,true));e.setAttribute('aria-current',j===selected?'true':'false');e.dataset.marked=records[age][j]!==null;const marker=el('span','marker',String(j+1));marker.setAttribute('aria-hidden','true');e.append(marker);const desc=el('span');desc.append(el('strong','',m[0]),el('span','mini',domains[j]+(records[age][j]!==null?' · marcada':'')));e.append(desc);return e;}));}
function box(label,content){const b=el('div','box');b.append(el('strong','',label),el('p','',content));return b;}
function openMission(j,focus){selected=j;sum.hidden=true;Array.from(list.children).forEach((n,i)=>n.setAttribute('aria-current',i===j?'true':'false'));
const [name,action,watch,limit]=cards[age][j], report=j===5;
const h=el('h2','',name);h.id='mission-title';h.tabIndex=-1;
const field=el('div','outcomes');field.setAttribute('role','group');field.setAttribute('aria-label',report?'Classificar relato do cuidador':'Classificar observação direta');
const status=el('p','status');status.setAttribute('role','status');
(report?reported:direct).forEach(t=>{const e=btn('outcome',t,()=>mark(t));e.setAttribute('aria-pressed',records[age][j]===t);field.append(e);});
function mark(t){records[age][j]=t;list.children[j].dataset.marked=t!==null;list.children[j].querySelector('.mini').textContent=domains[j]+(t!==null?' · marcada':'');Array.from(field.children).forEach(e=>e.setAttribute('aria-pressed',e.textContent===t));status.textContent=t?'Marca desta missão: '+t+'.':'Marca removida.';}
const actions=el('div','actions');actions.append(btn('ghost','Limpar marca',()=>mark(null)));if(j<5)actions.append(btn('ghost','Próxima missão',()=>openMission(j+1,true)));
detail.replaceChildren(el('span','label',report?'Relato do cuidador':'Observação direta'),h,box(report?'O que perguntar':'Como convidar',action),box(report?'O que ouvir':'O que observar',watch),box('Limite da leitura',limit),el('p','muted',report?'Só marque o que foi dito pelo cuidador.':outcomeLegend),field,status,actions);
if(focus)h.focus();
}
function showSummary(){const h=el('h2','','Síntese da sessão');h.id='summary-title';h.tabIndex=-1;
sum.replaceChildren(h,el('p','muted',bands[age]+' · Estas marcas descrevem esta sessão e não geram resultado clínico.'));
if(records[age].every(r=>r===null))sum.append(el('p','','Ainda sem marcações nesta faixa.'));
else for(let n=0;n<2;n++){
 const isReport=n===1,ul=el('ul');records[age].forEach((r,i)=>{if(r!==null&&(i===5)===isReport)ul.append(el('li','',cards[age][i][0]+': '+r));});
 sum.append(el('h3','',isReport?'Relato do cuidador':'Observação direta'),ul.children.length?ul:el('p','muted','Ainda sem marcações nesta fonte.'));
}
const row=el('div','actions');
row.append(btn('ghost','Fechar síntese',()=>{sum.hidden=true;$('#show-summary').focus();}));sum.append(row);sum.hidden=false;h.focus();}
$('#show-summary').addEventListener('click',showSummary);
