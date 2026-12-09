'use strict';
const S=[
['Escolha compartilhada','Apresente os cartões e escolha junto apenas se a criança aceitar.','Qual você quer explorar primeiro? Se quiser, me mostre algo nele.','Observa-se como manifesta preferência e se inclui o parceiro na atenção ao detalhe.','Escolher não é o mesmo que compartilhar interesse; uma recusa é uma resposta válida.',[['🐚|Praia','🪁|Pipa','🎨|Desenho'],['🛰️|Espaço','🧩|Quebra-cabeça','🌿|Natureza'],['🎧|Áudio','📐|Projeto','📷|Imagem']]],
['Uma decisão de cada vez','Montem juntos uma combinação de dois cartões, cada pessoa escolhendo um.','Você pode escolher um. Depois, quer decidir comigo o segundo?','Observe turno, proposta própria e resposta à contribuição alheia.','Cumprir sequência não demonstra reciprocidade; anote se houve troca ou só seguimento de instrução.',[['🐢|Personagem','🏝️|Lugar','🎒|Objeto'],['🖼️|Cartaz','🎭|Cena','🔍|Pista'],['🎬|Vídeo','🎙️|Entrevista','📰|Notícia']]],
['Quando precisa esclarecer','Use um mal-entendido real, se surgir, por exemplo se dois cartões puderem ser o alvo.','Não entendi qual você escolheu. Pode indicar de outro jeito?','Registre se repete, aponta, complementa ou muda de meio.','Se a primeira mensagem foi clara, marque sem oportunidade; não finja incompreensão.',[['🐱|Gato na caixa','🐱|Gato no banco'],['🚲|Bicicleta perto da árvore','🚲|Bicicleta perto da porta'],['📦|Caixa para guardar','📦|Caixa para emprestar']]],
['Uma mensagem, dois contextos','Leia o contexto. Aceite explicações diferentes que façam sentido; não mostre uma alternativa como certa.','O que essa pessoa talvez queira dizer? O que ajudaria a descobrir?','Observe se usa a situação, busca esclarecimento ou propõe outra leitura.','Diferença cultural, literalidade, vocabulário ou acesso auditivo podem alterar a resposta.',[['💬|“Tá alto.”','🎵|Música tocando','🧱|Prateleira distante'],['💬|“Já deu.”','⏳|Tempo terminou','🎲|Quero parar'],['💬|“Deixa pra lá.”','🤔|Pedi uma explicação','📅|Mudou o plano']]],
['O que cada pessoa sabe','Mostre a mesma situação de duas perspectivas, sem esconder informação da criança.','O que cada pessoa viu ou sabe? Como você explicaria ao outro?','Observe se distingue informação de cada pessoa e se adapta a mensagem.','Anote compreensão do cenário e demanda de memória; não transforme desempenho em escore de teoria da mente.',[['🚪|Uma pessoa viu a porta fechar','👀|Outra estava de costas'],['🗒️|Uma pessoa leu o aviso','⚽|Outra já tinha saído'],['📱|Uma pessoa recebeu a mudança de horário','🚌|Outra não recebeu a mensagem']]],
['Um ajuste combinado','Com assentimento, anuncie uma pequena mudança reversível e ofereça manter a versão original.','Podemos manter como estava ou trocar uma coisa. O que prefere?','Observe comunicação da preferência, negociação e eventual retomada após apoio.','Não imponha mudança nem provoque sofrimento; uma escolha firme não define inflexibilidade.',[['🎨|Trocar a cor','↩️|Manter a cor'],['🧭|Mudar a ordem','↩️|Manter a ordem'],['🎙️|Alternar quem apresenta','↩️|Manter os papéis']]],
['Interesses que abrem uma conversa','Convide a criança a falar ou mostrar algo de que gosta e, se houver abertura, acrescente um comentário breve.','O que você gostaria de me mostrar sobre isso? Posso perguntar uma coisa?','Observe como compartilha detalhes, reage a contribuições e retoma o assunto.','Interesse intenso isolado não é achado diagnóstico. Descreva repetição somente se ocorreu e seu contexto, sem inferir função.',[['🦖|Algo de que gosto','🖍️|Posso mostrar'],['🧪|Algo que aprendi','🎮|Algo que pratico'],['🔧|Um projeto','💡|Um tema que me interessa']]],
['Acesso, pausa e retomada','Ao longo da sessão, ofereça os ajustes habituais. Se surgiu incômodo, identifique estímulo, ajuste e retomada sem forçar.','Quer uma pausa, outra forma de responder ou seguir assim?','Observe como sinaliza necessidade e o que muda com o ajuste, se houve oportunidade.','Não produza sons ou toques para testar. Se não houve necessidade de ajuste, registre sem oportunidade.',[['✋|Pausa','👉|Apontar','▶️|Continuar'],['🔇|Menos barulho','🖼️|Usar cartão','▶️|Continuar'],['⏸️|Pausa','✍️|Responder por escrito','🗣️|Responder falando']]]
];
// Convites originais e níveis de leitura, em ordem das oito estações.
const MISS=[
 ['Escolha da vez','Primeira escolha','Ponto de partida','Escolha um cartão. Se quiser, mostre o que chamou sua atenção.','Escolha por onde quer começar. Que detalhe você mostraria?','O que você exploraria primeiro? Compartilhe um detalhe, se quiser.'],
 ['Dupla criativa','Montagem em equipe','Projeto a dois','Vamos escolher um primeiro cartão. Depois decidimos juntos o segundo.','Escolha uma peça e combine comigo a segunda.','Proponha uma combinação. O que você manteria da minha sugestão?'],
 ['Mostre de outro jeito','Qual deles?','Uma mensagem mais clara','Se ficar difícil mostrar qual é, você pode apontar.','Se houver dúvida entre os dois, mostre o que os diferencia.','Se sua escolha não ficar clara, como você explicaria qual dos dois quis dizer?'],
 ['A mesma fala','Pistas da situação','Mensagens em contexto','Veja onde a pessoa está. O que ela pode estar querendo dizer?','A frase é igual. O que muda quando a situação muda?','Que interpretações cabem aqui? O que você perguntaria para confirmar?'],
 ['Dois pontos de vista','Quem viu o quê?','Informação incompleta','Uma pessoa viu uma coisa. E a outra?','Que informação uma pessoa tem e a outra não?','Como você avisaria quem ficou sem a informação, sem supor que já sabe?'],
 ['Trocar ou manter?','Mudar o plano?','Ajuste negociado','Você prefere trocar um detalhe ou deixar como está?','Quer mudar a ordem, manter o plano ou sugerir outra opção?','Qual ajuste aceitaria? Também vale preservar o plano ou negociar outro.'],
 ['O que eu gosto','Meu assunto','Deixa eu te mostrar','Escolha algo de que gosta. Você pode me mostrar um detalhe.','Escolha algo que você aprendeu ou pratica. Qual parte quer mostrar?','Apresente um detalhe de um projeto ou tema que você gosta. Posso perguntar algo?'],
 ['Do seu jeito','Uma pausa, se quiser','Ajuste de acesso','Quer uma pausa, apontar ou continuar?','Quer mudar alguma coisa para ficar mais confortável ou seguir?','Quer continuar ou ajustar o ambiente ou a forma de responder?']
];
// Cenas autorais independentes dos materiais oficiais; cada recorte muda situação e demanda.
const CASES=[
 [
  ['No recreio, podemos olhar um desenho ou uma pista de brinquedo.','Escolha um para me mostrar.',['🎨|Desenho','🚗|Pista de carrinhos'],'Mostre duas imagens; espere a criança dirigir algo ao parceiro, não só tocar.', 'Escolha e compartilhamento'],
  ['A turma tem fotos para montar um mural.','Escolha uma foto para o mural.',['🔍|Uma descoberta','🏀|Uma brincadeira','🌱|Uma planta'],'Espere se ela chama atenção para um detalhe ou só faz a seleção.', 'Escolha e compartilhamento'],
  ['Sua equipe quer abrir um podcast sobre coisas da escola.','Escolha um tema para apresentar à equipe.',['🎙️|Convivência','🧪|Ciência no cotidiano','🎧|Música e cultura'],'Converse como parceiro: observe o que a criança destaca para envolver quem ouve, mesmo usando CAA.', 'Escolha e compartilhamento']
 ],
 [
  ['Vamos montar uma cena. Cada pessoa escolhe uma peça.','Escolha a primeira peça.',['🛝|Parquinho','🌳|Árvore','🪁|Pipa'],'Depois, indique uma peça sua e espere: observe se aceita, redireciona ou propõe outra.', 'Turnos e cooperação'],
  ['O mural da turma tem espaço para dois avisos. Cada pessoa propõe um.','Escolha seu aviso.',['📚|Troca de livros','⚽|Jogo no recreio','🎨|Mostra de desenhos'],'Dê a sua sugestão no segundo turno; considere como negociam uma combinação.', 'Turnos e cooperação'],
  ['A equipe precisa escolher dois temas para o jornal da escola.','Proponha o primeiro tema.',['🌱|Horta da escola','🎙️|Entrevista','🏅|Esporte da turma'],'Apresente uma preferência diferente sem contrariar de propósito; acolha contraproposta.', 'Turnos e cooperação']
 ],
 [
  ['Há dois desenhos de gato. Às vezes, só dizer “o gato” não mostra qual.','Mostre qual gato você quis.',['🐱|Gato na caixa','🐱|Gato no banco'],'Só use a pergunta se o adulto realmente não entendeu a indicação inicial.', 'Esclarecimento'],
  ['A turma vai usar duas caixas parecidas para atividades diferentes.','Mostre qual caixa você quis.',['📦|Caixa de jogos','📦|Caixa de materiais'],'Use apenas quando referência estiver ambígua. Uma informação extra pode resolver, sem exigir frase.', 'Esclarecimento'],
  ['A equipe tem duas versões do cartaz, uma para imprimir e outra para publicar na escola.','Indique qual versão você quis.',['🖨️|Para imprimir','💻|Para mostrar na tela'],'Se a primeira mensagem foi clara, não simule confusão para obter nova resposta.', 'Esclarecimento']
 ],
 [
  ['A turma está ouvindo música. Uma criança põe as mãos nos ouvidos e diz: “Tá alto.”','O que ela quis dizer?',['🎵|Música tocando','👂|Mãos nos ouvidos'],'Leia a frase naturalmente. Aceite apontar para a pista, sem exigir interpretação desenvolvida.', 'Sentido em contexto'],
  ['Depois de várias rodadas, uma criança guarda as peças e diz: “Já deu.”','O que a frase quer dizer aqui?',['🎲|Várias rodadas','📦|Peças guardadas'],'Depois da primeira leitura, pergunte só se útil qual pista orientou a resposta.', 'Sentido em contexto'],
  ['Uma pessoa pede ajuda no grupo da turma. Quando o colega responde, diz: “Deixa pra lá.” Não explica por quê.','O que ela pode ter querido dizer?',['💬|Pedido de ajuda','↩️|Resposta que encerra a troca'],'A incerteza é legítima: registre possibilidades e se a criança pediria esclarecimento.', 'Sentido em contexto']
 ],
 [
  ['A bola caiu no corredor. Ana viu. Leo estava de costas e não viu.','Quem viu a bola cair?',['👀|Ana viu a queda','↩️|Leo estava de costas'],'Confirme os dois personagens sem apontar qual deve ser a resposta.', 'Perspectiva de informação'],
  ['A professora avisou que o recreio mudou de lugar. Lia ouviu; Rui já tinha saído.','Quem ainda precisa do aviso?',['📣|Lia ouviu','🚪|Rui já tinha saído'],'Se houver erro de compreensão, anote a condição e separe uma nova apresentação.', 'Perspectiva de informação'],
  ['O jogo da turma mudou de horário. Um colega abriu a mensagem; o outro não a recebeu.','O que você diria a quem não recebeu a mensagem?',['📱|Mensagem lida por um colega','🚌|Outro colega não recebeu'],'Observe se adapta a mensagem ao que o interlocutor sabe, sem avaliar formalidade.', 'Perspectiva de informação']
 ],
 [
  ['Vamos colorir o cartaz. Podemos manter a cor ou testar outra por um momento.','Prefere manter ou trocar a cor?',['↩️|Manter a cor','🎨|Trocar a cor'],'Aceite ambas as escolhas sem insistência.', 'Preferência e mudança'],
  ['No jogo da turma, podemos manter a ordem das jogadas ou trocar a primeira rodada.','Você quer manter ou mudar a ordem?',['↩️|Manter a ordem','🧭|Trocar a primeira rodada'],'Aceite uma terceira proposta e não trate preferência por rotina como achado.', 'Preferência e mudança'],
  ['Sua equipe pode manter os papéis ou trocar quem apresenta primeiro.','Qual é a sua preferência?',['↩️|Manter os papéis','🎙️|Alternar quem apresenta'],'Observe como comunica a escolha ou negocia. Não exija justificar uma recusa.', 'Preferência e mudança']
 ],
 [
  ['Você pode escolher algo de que gosta para mostrar. Pode ser outra coisa que não está nos cartões.','Mostre algo de que gosta.',['🦖|Animais','🖍️|Desenho','🧩|Quebra-cabeça'],'Se houver abertura, faça um comentário curto sobre o que a criança já mostrou.', 'Interesses e troca'],
  ['Pense em algo que você gosta de fazer ou aprender. Os cartões só dão ideias.','Mostre algo que gosta de fazer.',['🎮|Jogar','📚|Ler ou pesquisar','🛠️|Construir'],'Anote como responde ao comentário e se redireciona, mantém ou encerra a conversa.', 'Interesses e troca'],
  ['Você pode trazer um detalhe sobre um tema, projeto ou habilidade que conhece bem.','Compartilhe um detalhe sobre seu tema.',['🔧|Um projeto','💡|Um tema','🎯|Uma habilidade'],'Considere forma de acesso e interesse real. Não use quantidade de detalhes como marcador.', 'Interesses e troca']
 ],
 [
  ['Se quiser, você pode parar um pouco ou pedir outro jeito de participar.','O que ajudaria agora?',['✋|Pausa','👉|Apontar','▶️|Continuar'],'Mostre opções reais e nunca crie desconforto para observar reação.', 'Acesso e autorregulação'],
  ['Na atividade, podemos deixar mais silencioso, usar outro jeito de responder ou seguir igual.','Você quer ajustar alguma coisa?',['🔇|Menos barulho','🖼️|Usar cartão','▶️|Continuar'],'Vincule o ajuste à condição observada, sem inferir a causa da retomada.', 'Acesso e autorregulação'],
  ['Você pode escolher uma acomodação para continuar do seu jeito.','O que facilitaria sua participação agora?',['⏸️|Fazer uma pausa','✍️|Responder por escrito','🗣️|Responder falando'],'Se a pessoa não precisou de ajuste, não conte isso como ausência de dificuldade.', 'Acesso e autorregulação']
 ]
];
const FIELD=[
 ['Compartilhar interesse com alguém.','Depois da escolha, espere. Se for útil, convide: “Quer me mostrar uma parte?”','Anote o detalhe que mostrou, como o dirigiu ao parceiro e se houve convite.','Tocar para escolher não é compartilhar. Sem chance real de compartilhar, marque sem oportunidade.'],
 ['Responder à contribuição do parceiro.','Escolha seu cartão só depois do turno da criança. Pergunte: “Como juntamos os dois?”','Anote se incorporou, recusou ou negociou a proposta e como fez isso.','Alternar sob comando não basta; anote quando não chegou a existir uma proposta a que responder.'],
 ['Esclarecer uma mensagem que de fato ficou ambígua.','Use só diante de dúvida real. Diga: “Mostre qual dos dois você quis.”','Anote a primeira mensagem e o que mudou: apontou, repetiu, descreveu ou usou outro meio.','Se a mensagem já estava clara, não invente um erro: marque sem oportunidade.'],
 ['Usar uma pista do contexto para interpretar uma fala.','Leia a cena e a frase. Pergunte o sentido nesta situação. Se útil, depois pergunte: “O que te fez pensar nisso?”','Anote interpretação e pista citada. Registre a leitura em voz alta como condição.','Aceite mais de uma leitura plausível. Se não foi possível acessar a cena, não marque como erro.'],
 ['Distinguir a informação disponível para cada personagem.','Apresente as duas perspectivas lado a lado. Confira se a criança entendeu quem viu ou recebeu o quê.','Anote a informação atribuída a cada pessoa; se houver reformulação, registre em outra tentativa.','Memória, compreensão e leitura podem limitar a resposta. Não rotule o desempenho como déficit isolado.'],
 ['Comunicar uma preferência diante de uma mudança proposta.','Avise que manter é possível. Apresente uma mudança reversível e aceite uma terceira opção.','Anote se aceitou, recusou, negociou ou pediu apoio e como comunicou isso.','Preferir manter ou recusar não é inflexibilidade por si só. Se houver desconforto, pause.'],
 ['Responder ao comentário de alguém sobre um interesse escolhido.','Convide a criança a mostrar um interesse. Se houver abertura, faça um comentário breve, sem corrigir.','Anote se respondeu ao comentário, retomou, redirecionou ou encerrou a troca.','Tempo de fala e intensidade do interesse, isoladamente, não são achados diagnósticos.'],
 ['Sinalizar uma necessidade de ajuste ou pausa.','Ofereça ajuste quando fizer sentido. Se houver pausa, retome só com concordância da criança.','Anote a condição, como sinalizou necessidade e o que se observou depois do ajuste, se aplicado.','Sem situação relevante, marque sem oportunidade. Não provoque estímulo nem interprete retomada como prova causal.']
];
const KEYS=['support','result','note','actor','condition'];
const blank=()=>({...Object.fromEntries(KEYS.map(k=>[k,''])),origin:null});
const selection=()=>({band:$('band').selectedOptions[0].text,mode:$('mode').value,mission:MISS[current][Number($('band').value)],sceneId:'E'+(current+1)+'-F'+(Number($('band').value)+1)+'-v5'});
const changed=()=>draft[current].origin&&JSON.stringify(draft[current].origin)!==JSON.stringify(selection());
const contextWarning='O recorte ou modo mudou desde o início da tentativa. Volte à configuração original ou limpe o rascunho antes de registrá-lo.';
const $=id=>document.getElementById(id);
const meta=['code','age','band','mode','observer','access','family','school','history','pattern','clinical'];
const drafts=()=>S.map(blank);
let current=0,records=S.map(()=>[]),draft=drafts();
function bandForAge(n){return Number.isInteger(n)&&n>=72&&n<=155?(n<96?0:n<120?1:2):null}
function check(s,r,n,actor){
 if(!s||!r)return 'Escolha oportunidade e desfecho.';
 if((s==='Não houve oportunidade')!==(r==='Sem oportunidade'))return 'Use “Sem oportunidade” nos dois campos ou descreva uma oportunidade que ocorreu.';
 if(r==='Ocorreu'&&!['Criança diretamente','Criança por CAA, gesto ou escrita','Adulto executou indicação observada da criança'].includes(actor))return 'Para registrar que ocorreu, identifique uma resposta da criança; autoria incerta ou resposta só do adulto fica inconclusiva.';
 if(r==='Sem oportunidade'&&actor)return 'Não indique respondente quando não houve oportunidade.';
 if(r==='Não ocorreu nesta oportunidade'&&['Adulto respondeu sem indicação observada','Autoria não determinada'].includes(actor))return 'Se o adulto respondeu pela criança ou a autoria não ficou clara, use “Inconclusivo”, não “Não ocorreu”.';
 if(!n.trim()&&r!=='Sem oportunidade')return 'Descreva a ação, o contexto ou por que não foi possível observar.';
 return '';
}
function elm(t,txt){const el=document.createElement(t);el.textContent=txt;return el}
function text(id,prefix,v){$(id).textContent=prefix+v}
function drawTrail(){const nav=$('trail');nav.replaceChildren();const bnd=Number($('band').value);S.forEach((s,i)=>{const b=elm('button','');b.type='button';b.className='mapstep';b.append(elm('strong',(i+1)+'. '+MISS[i][bnd]),elm('span',records[i].length?'Registro disponível':Object.values(draft[i]).some(Boolean)?'Rascunho não registrado':'Sem registro'));if(i===current)b.setAttribute('aria-current','step');b.onclick=()=>go(i);nav.append(b)});text('progress','',records.filter(x=>x.length).length+' de 8 estações com alguma tentativa registrada. Isso não é um escore.')}
const WORLDS=['Expedição das Escolhas','Laboratório de Pistas','Estúdio de Decisões'];
const MAPLINE=['Você escolhe o caminho. A gente explora uma missão por vez.','Escolha uma pista para explorar. Você pode mudar de rota.','Escolha um cenário para explorar. A ordem é sua.'];
const TOUCH=new Set([0,1,5,6]); // As demais cenas são material de conversa, não alternativas de resposta.
let playView='map',beforePause='map',openedBy='openMap';
function view(kind){
 playView=kind;$('world').hidden=kind!=='map';$('playing').hidden=!['mission','practice'].includes(kind);$('paused').hidden=kind!=='pause';
 $('backMap').hidden=kind==='map'||kind==='pause';$('togglePause').textContent=kind==='pause'?'Continuar':'Pausar';
}
function pause(on){if(on){if(playView!=='pause')beforePause=playView;view('pause')}else view(beforePause);}
function worldStyle(){const b=Number($('band').value);$('child').dataset.band=b;text('childTheme','',WORLDS[b]);return b}
function ensureChild(by){if(!$('child').open){openedBy=by;$('child').showModal();}}
function mapView(){const b=worldStyle();text('childTitle','','Mapa de missões');text('worldIntro','',MAPLINE[b]);const m=$('missionMap');m.replaceChildren();
 MISS.forEach((x,i)=>{const k=elm('button','');k.type='button';const n=elm('span','Missão '+(i+1));n.className='mapnumber';const title=elm('span',x[b]);title.className='mapname';k.append(n,title);k.onclick=()=>{go(i,false);present(false)};m.append(k)});
 view('map');ensureChild('openMap');$('rehearse').focus();
}
function showCards(cards,interactive){const area=$('childCards');area.replaceChildren();let selected=null;
 for(const card of cards){const [icon,label]=card.split('|');const tile=elm(interactive?'button':'div',label);tile.className='tile';const art=elm('b',icon);art.setAttribute('aria-hidden','true');tile.prepend(art);
 if(interactive){tile.type='button';tile.setAttribute('aria-pressed','false');tile.onclick=()=>{const same=selected===tile;if(selected)selected.setAttribute('aria-pressed','false');selected=same?null:tile;if(selected)selected.setAttribute('aria-pressed','true');}}
 area.append(tile);
 }
}
function present(paused){const b=worldStyle();text('childTitle','',MISS[current][b]);const c=CASES[current][b];text('childContext','',c[0]);text('childPrompt','',c[1]);
 showCards(c[2],TOUCH.has(current));
 text('interactionNote','',TOUCH.has(current)?'Toque para marcar ou use sua forma de comunicar. Pode trocar de ideia.':'São cartões da cena. Você pode apontar, falar, escrever ou usar sua forma de comunicar.');
 view('mission');if(paused)pause(true);ensureChild(paused?'quickpause':'present');$('backAdult').focus();
}
function practice(){worldStyle();text('childContext','','');text('childTitle','','Experimente');text('childPrompt','','Toque em um símbolo. Pode mudar de escolha ou voltar ao mapa.');
 showCards(['◯|Círculo','◇|Losango','□|Quadrado'],true);text('interactionNote','','Isto é só para conhecer os cartões, sem registro.');view('practice');$('backMap').focus();
}
function adapt(){const modes=$('mode').selectedIndex;text('adapt','Acesso: ',modes===1?'Ofereça cartões e tempo para apontar ou usar a CAA habitual; confirme a escolha de forma neutra.':modes===2?'Use uma frase por vez; aceite resposta breve, gestual ou por CAA.':modes===3?'Aceite fala, CAA ou escrita; não exija narrativa longa para completar a atividade.':'Combine o modo de resposta com a criança e registre o suporte real.')}
function drawTask(){const s=S[current],b=Number($('band').value);text('name',(current+1)+'. ',s[0]);const [target,flow,fact,stop]=FIELD[current];text('primaryTarget','Alvo: ',target);text('registerTarget','O que registrar: ',target);text('setup','Na aplicação: ',flow);const c=CASES[current][b];text('say','Na tela da criança: ',c[1]);text('ageFlow','Ajuste desta cena: ',c[3]);text('evidence','No registro: ',fact);text('boundary','Atenção: ',stop);text('observe','Observe: ',s[3]);text('limit','Não conclua além do que a situação permite: ',s[4]);adapt();const scene=$('scene');scene.replaceChildren();for(const c of CASES[current][b][2]){const [icon,label]=c.split('|');const tile=elm('div',label);tile.className='tile';const a=elm('b',icon);a.setAttribute('aria-hidden','true');tile.prepend(a);scene.append(tile)}$('prev').disabled=current===0;$('next').textContent=current<7?'Próxima':'Ir ao fechamento'}
function drawRecords(){const a=$('attempts');a.replaceChildren();records[current].forEach((v,i)=>{const f=elm('fieldset','');f.append(elm('legend','Tentativa '+(i+1)),elm('div',v.band+' · '+v.mission+' · '+v.support+' · '+v.result+(v.actor?' · '+v.actor:'')),elm('div',v.note||'Sem anotação adicional.'));if(v.condition)f.append(elm('div','Condição: '+v.condition));const b=elm('button','Remover tentativa '+(i+1));b.className='remove';b.onclick=async ()=>{if(await npActivityConfirm('Remover apenas esta tentativa?')){records[current].splice(i,1);drawRecords();drawTrail();finish()}};f.append(b);a.append(f)})}
function drawDraft(){for(const k of KEYS)$(k).value=draft[current][k];$('warn').textContent=changed()?contextWarning:''}
function go(i,focus=true){current=i;drawTrail();drawTask();drawDraft();drawRecords();if(focus)$('task').focus()}
function finish(){
 const v=id=>$(id).value.trim(), age=bandForAge(Number(v('age')))===null?'idade não confirmada no escopo de 72–155 meses':v('age')+' meses';
 const parts=['TRILHA DE OBSERVAÇÃO | 6 A 12 ANOS','Registro descritivo para revisão. Não validado, sem escore ou conclusão diagnóstica.','Código: '+(v('code')||'não registrado')+' · '+age+' · Observador: '+(v('observer')||'não registrado'),'Acesso habitual/condições: '+(v('access')||'não registrado'),'','OBSERVAÇÃO DIRETA'];
 records.forEach((items,i)=>{parts.push((i+1)+'. '+S[i][0]+' | Alvo: '+FIELD[i][0]);if(!items.length)parts.push('Não registrada.');items.forEach((a,j)=>parts.push('  Tentativa '+(j+1)+' · '+a.band+' · '+a.mission+' ['+a.sceneId+'] · '+a.mode+' · '+a.support+' · '+a.result+(a.actor?' · Respondente: '+a.actor:'')+(a.condition?' · Condição: '+a.condition:'')+(a.note?' | '+a.note:'')))});
 const uncommitted=draft.filter(x=>Object.values(x).some(Boolean)).length;
 if(uncommitted)parts.push('Atenção: '+uncommitted+' estação(ões) com preenchimento não confirmado, excluído deste registro.');
 parts.push('','OBSERVAÇÕES ESPONTÂNEAS NA SESSÃO','Repetição, flexibilidade, interesses ou respostas sensoriais, com contexto: '+(v('pattern')||'Não registrado; não equivale a ausência.'),'','RELATOS SEPARADOS','Família: '+(v('family')||'não registrado'),'Escola: '+(v('school')||'não registrado'),'História e impacto: '+(v('history')||'não registrado'),'','LEITURA CLÍNICA E PRÓXIMA VERIFICAÇÃO',v('clinical')||'Não registrada.');
 const report=parts.join('\n');$('preview').value=report;$('paper').textContent=report;
}
for(const k of KEYS)$(k).oninput=()=>{const d=draft[current]; d[k]=$(k).value;if(KEYS.some(key=>d[key])&&!d.origin)d.origin=selection();if(!KEYS.some(key=>d[key]))d.origin=null;$('warn').textContent=changed()?contextWarning:'';finish()};
function shortcut(r){
 const d=draft[current];if(changed()){$('warn').textContent=contextWarning;return;}
 if(r==='Sem oportunidade'&&(d.actor||d.note||d.condition||(d.support&&d.support!=='Não houve oportunidade'))){
  $('warn').textContent='Há um rascunho em andamento. Para marcar sem oportunidade, limpe o rascunho antes ou ajuste os campos manualmente.';return;
 }
 if(d.support==='Não houve oportunidade'&&r!=='Sem oportunidade'){
  $('warn').textContent='Selecione uma oportunidade que ocorreu antes de usar este desfecho.';return;
 }
 if(!d.origin)d.origin=selection();d.result=r;if(r==='Sem oportunidade')d.support='Não houve oportunidade';drawDraft();finish();$('warn').textContent='Desfecho selecionado. Confira e clique em Registrar tentativa.';
}
$('skipOpportunity').onclick=()=>shortcut('Sem oportunidade');
$('skipRefusal').onclick=()=>shortcut('Recusou');$('skipAccess').onclick=()=>shortcut('Não acessível');
$('add').onclick=()=>{const item=draft[current],error=changed()?contextWarning:check(item.support,item.result,item.note,item.actor);if(error){$('warn').textContent=error;return}records[current].push({...item,...selection(),note:item.note.trim()});draft[current]=blank();drawDraft();drawRecords();drawTrail();finish();$('warn').textContent='Tentativa registrada.'};
$('clearDraft').onclick=async ()=>{if(Object.values(draft[current]).some(Boolean)&&!await npActivityConfirm('Limpar só os campos não registrados desta estação?'))return;draft[current]=blank();drawDraft();finish()};
$('prev').onclick=()=>go(current-1);$('next').onclick=()=>current<7?go(current+1):$('family').focus();
for(const id of meta)$(id).oninput=()=>{if(id==='age'){const b=bandForAge(Number($('age').value));if(b!==null){$('band').value=String(b);text('agehint','','Faixa sugerida pela idade; ajuste pela comunicação e pelo acesso.')}else text('agehint','',$('age').value?'Fora do escopo: use idade inteira entre 72 e 155 meses.':'Faixa escolhida não substitui registrar a idade.')}if(['band','age','mode'].includes(id)){drawTrail();drawTask();$('warn').textContent=changed()?contextWarning:''}finish()};
$('copy').onclick=async()=>{try{await Promise.reject(new Error("Cópia automática desativada"));$('copystatus').textContent='Registro copiado.'}catch{$('preview').focus();$('preview').select();$('copystatus').textContent='Texto selecionado. Use a função Copiar do dispositivo.'}};
$('print').onclick=()=>void 0;$('reset').onclick=async ()=>{if(!await npActivityConfirm('Apagar todos os dados desta sessão? Não há recuperação.'))return;for(const id of meta){if(['band','mode'].includes(id))$(id).selectedIndex=0;else $(id).value=''}records=S.map(()=>[]);draft=drafts();$('copystatus').textContent='';$('agehint').textContent='Faixas ajustam o cenário, não definem desempenho esperado.';go(0);finish()};
$('openMap').onclick=mapView;$('present').onclick=()=>present(false);$('quickpause').onclick=()=>present(true);
$('backMap').onclick=mapView;$('rehearse').onclick=practice;$('togglePause').onclick=()=>pause(playView!=='pause');
$('backAdult').onclick=()=>$('child').close();
$('child').addEventListener('close',()=>{$('childCards').replaceChildren();$(openedBy).focus()});
go(0);finish();
