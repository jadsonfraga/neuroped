'use strict';
const S=[
 [
  "Interesse compartilhado",
  "Aguarde iniciativa sem retirar recursos; se útil, convide sem sugerir o tema.",
  "Aguarde iniciativa sem retirar recursos; se útil, convide sem sugerir o tema.",
  "Descreva o que a pessoa elegeu e se houve uma ação dirigida ao parceiro, inclusive orientando CAA ou o material.",
  "Selecionar um item não mostra, por si só, compartilhamento."
 ],
 [
  "Cooperação e turnos",
  "Com assentimento, ofereça uma contribuição real depois da escolha; considere a via que a pessoa usa normalmente.",
  "Com assentimento, ofereça uma contribuição real depois da escolha; considere a via que a pessoa usa normalmente.",
  "Registre sua proposta, a manifestação da pessoa e como cada uma se ligou à outra.",
  "Não crie discordância para observar reação; aceitar, recusar ou manter uma preferência não é falhar."
 ],
 [
  "Reparo comunicativo",
  "Use somente se a referência realmente não ficou inequívoca; peça esclarecimento sem fornecer a resposta.",
  "Use somente se a referência realmente não ficou inequívoca; peça esclarecimento sem fornecer a resposta.",
  "Registre a primeira indicação, a razão da dúvida e o que mudou.",
  "Se a primeira mensagem já estava clara, não finja confusão; marque sem oportunidade."
 ],
 [
  "Sentido em contexto",
  "Leia de forma neutra quando necessário; permita apontar a pista, escrever, falar ou usar CAA.",
  "Leia de forma neutra quando necessário; permita apontar a pista, escrever, falar ou usar CAA.",
  "Registre interpretação, pista usada e se a pessoa quis pedir confirmação.",
  "Leituras plausíveis podem coexistir; não confunda leitura, acesso auditivo ou repertório cultural com comunicação pragmática."
 ],
 [
  "Informação e interlocutor",
  "Mantenha os dois cartões disponíveis. Confirme acesso ao conteúdo sem apontar o que dizer.",
  "Mantenha os dois cartões disponíveis. Confirme acesso ao conteúdo sem apontar o que dizer.",
  "Registre como a pessoa delimitou o que cada um sabe ou como formulou um aviso.",
  "Compreensão da cena e memória podem afetar a tarefa; não rotule um déficit pela resposta a uma cena."
 ],
 [
  "Preferência e ajuste negociado",
  "Ofereça mudança reversível com assentimento; mantenha a versão inicial disponível.",
  "Ofereça mudança reversível com assentimento; mantenha a versão inicial disponível.",
  "Registre escolha, proposta alternativa e apoio quando houver, sem interpretar intenção.",
  "Não force mudança nem transforme uma preferência por manter em inflexibilidade."
 ],
 [
  "Interesses e continuidade",
  "Use um assunto escolhido pela pessoa; se houver abertura, faça um comentário curto, sem exigir expansão.",
  "Use um assunto escolhido pela pessoa; se houver abertura, faça um comentário curto, sem exigir expansão.",
  "Registre resposta ao comentário, retomada, redirecionamento ou encerramento, com autoria.",
  "Quantidade de detalhes, duração e intensidade isoladas não sustentam conclusão diagnóstica."
 ],
 [
  "Acesso e autorregulação",
  "Combine previamente alternativas. Ajuste necessidades reais. Retome apenas com convite e concordância.",
  "Combine previamente alternativas. Ajuste necessidades reais. Retome apenas com convite e concordância.",
  "Registre a necessidade expressa, a condição ambiental, o ajuste e o que ocorreu depois, sem atribuir causalidade.",
  "Não provoque desconforto nem retire suporte habitual para medir seu efeito."
 ]
];
const MISS=[
 [
  "Painel de interesses",
  "Espaço para uma pauta",
  "Tema que vale compartilhar"
 ],
 [
  "Duas ideias para a mostra",
  "Edição de uma publicação",
  "Programação de um encontro"
 ],
 [
  "Qual versão?",
  "Dois arquivos parecidos",
  "A referência na mensagem"
 ],
 [
  "Uma frase, um contexto",
  "Um comentário no grupo",
  "A intenção não vem escrita"
 ],
 [
  "Quem recebeu o recado?",
  "O detalhe que não chegou",
  "Duas versões do plano"
 ],
 [
  "Escolher a ordem",
  "Ajustar uma apresentação",
  "Um plano reversível"
 ],
 [
  "Uma indicação sua",
  "Sobre o que você conhece",
  "Dê contexto a uma ideia"
 ],
 [
  "Participar do seu jeito",
  "Controle da sessão",
  "Ajustes de acesso"
 ]
];
const CASES=[
 [
  [
   "A turma escolhe o que mostrar em um painel sobre a semana.",
   "Qual assunto você escolheria? Se quiser, mostre algo para examinarmos juntos.",
   [
    "01|Uma descoberta",
    "02|Um hobby",
    "03|Outro assunto"
   ],
   "Aguarde iniciativa sem retirar recursos; se útil, convide sem sugerir o tema.",
   "Interesse compartilhado"
  ],
  [
   "Um coletivo jovem está preparando um boletim. Há espaço para uma pauta curta.",
   "O que você proporia? Compartilhe um detalhe, se quiser.",
   [
    "01|Algo da comunidade",
    "02|Algo que você pratica",
    "03|Outra pauta"
   ],
   "Aguarde iniciativa sem retirar recursos; se útil, convide sem sugerir o tema.",
   "Interesse compartilhado"
  ],
  [
   "Um grupo comunitário quer abrir um encontro com um tema trazido por quem participa.",
   "O que você gostaria de trazer? Pode mostrar um detalhe que ajude outra pessoa a entender.",
   [
    "01|Uma ideia",
    "02|Uma atividade",
    "03|Outro tema"
   ],
   "Aguarde iniciativa sem retirar recursos; se útil, convide sem sugerir o tema.",
   "Interesse compartilhado"
  ]
 ],
 [
  [
   "Você e outra pessoa planejam uma mostra. Cada uma pode propor uma parte.",
   "Que parte você proporia? Se quiser, depois ouvimos a outra ideia.",
   [
    "1|Mostrar o processo",
    "2|Mostrar o resultado",
    "3|Outra proposta"
   ],
   "Com assentimento, ofereça uma contribuição real depois da escolha; considere a via que a pessoa usa normalmente.",
   "Cooperação e turnos"
  ],
  [
   "Duas pessoas podem decidir juntas o destaque de uma edição digital. Há espaço para mais de uma ideia.",
   "O que você sugeriria? Podemos comparar sua ideia com uma minha.",
   [
    "1|Relato curto",
    "2|Imagem comentada",
    "3|Outra proposta"
   ],
   "Com assentimento, ofereça uma contribuição real depois da escolha; considere a via que a pessoa usa normalmente.",
   "Cooperação e turnos"
  ],
  [
   "Duas pessoas estão montando um encontro aberto. É possível propor uma parte e ajustar a sequência juntos.",
   "O que você colocaria na programação? Se quiser, podemos combinar com a minha proposta.",
   [
    "1|Apresentação breve",
    "2|Momento de participação",
    "3|Outra proposta"
   ],
   "Com assentimento, ofereça uma contribuição real depois da escolha; considere a via que a pessoa usa normalmente.",
   "Cooperação e turnos"
  ]
 ],
 [
  [
   "O grupo preparou dois cartazes com o mesmo título, um para o corredor e outro para o mural interno.",
   "Se for preciso esclarecer, mostre qual versão você quis.",
   [
    "A|Para o corredor",
    "B|Para o mural interno"
   ],
   "Use somente se a referência realmente não ficou inequívoca; peça esclarecimento sem fornecer a resposta.",
   "Reparo comunicativo"
  ],
  [
   "A equipe tem dois arquivos com nomes bem parecidos: o roteiro para gravar e a versão para divulgar.",
   "Se a referência não ficar clara, como você distinguiria os dois?",
   [
    "A|Roteiro para gravar",
    "B|Versão para divulgar"
   ],
   "Use somente se a referência realmente não ficou inequívoca; peça esclarecimento sem fornecer a resposta.",
   "Reparo comunicativo"
  ],
  [
   "Um grupo comunitário circulou dois mapas: um com o acesso principal e outro com o acesso sem degraus.",
   "Se for útil, indique qual mapa você está mencionando.",
   [
    "A|Acesso principal",
    "B|Acesso sem degraus"
   ],
   "Use somente se a referência realmente não ficou inequívoca; peça esclarecimento sem fornecer a resposta.",
   "Reparo comunicativo"
  ]
 ],
 [
  [
   "Um colega quer assistir à apresentação. Da última fileira, olha para a tela e diz: “Daqui está difícil”.",
   "O que ele pode estar querendo dizer? Pode apontar para uma pista.",
   [
    "01|Última fileira",
    "02|Olha para a tela"
   ],
   "Leia de forma neutra quando necessário; permita apontar a pista, escrever, falar ou usar CAA.",
   "Sentido em contexto"
  ],
  [
   "A reunião iria terminar às 18h. Às 18h15 ainda há três assuntos na pauta. Alguém escreve: “Ainda falta bastante”.",
   "O que essa pessoa pode estar querendo transmitir? O que falta saber?",
   [
    "18h|Horário previsto",
    "18h15|Três assuntos ainda pendentes"
   ],
   "Leia de forma neutra quando necessário; permita apontar a pista, escrever, falar ou usar CAA.",
   "Sentido em contexto"
  ],
  [
   "A equipe anunciou a mudança de sala em cima da hora. Uma pessoa escreve: “Isso muda as coisas para mim”, sem explicar por quê.",
   "Que sentidos são possíveis? Como você poderia confirmar sem adivinhar?",
   [
    "01|Mudança de sala",
    "02|Aviso em cima da hora",
    "03|Motivo não informado"
   ],
   "Leia de forma neutra quando necessário; permita apontar a pista, escrever, falar ou usar CAA.",
   "Sentido em contexto"
  ]
 ],
 [
  [
   "O treino mudou de quadra. Uma pessoa leu o aviso atual; outra só recebeu o horário antigo.",
   "O que você diria à pessoa que só recebeu o primeiro aviso?",
   [
    "A|Leu o aviso atual",
    "B|Só recebeu o horário antigo"
   ],
   "Mantenha os dois cartões disponíveis. Confirme acesso ao conteúdo sem apontar o que dizer.",
   "Informação e interlocutor"
  ],
  [
   "O horário de uma exibição mudou. Uma colega viu o novo horário; outra recebeu apenas o cartaz original.",
   "Que informação ajudaria a colega que está com o cartaz original?",
   [
    "A|Viu o novo horário",
    "B|Recebeu apenas o cartaz original"
   ],
   "Mantenha os dois cartões disponíveis. Confirme acesso ao conteúdo sem apontar o que dizer.",
   "Informação e interlocutor"
  ],
  [
   "Uma atividade estava marcada na Sala 4. Houve mudança para a Sala 2. Uma pessoa recebeu o aviso atualizado; outra ainda está com a mensagem anterior.",
   "Como você avisaria quem tem apenas a mensagem anterior?",
   [
    "A|Nova sala: 2",
    "B|Mensagem anterior: sala 4"
   ],
   "Mantenha os dois cartões disponíveis. Confirme acesso ao conteúdo sem apontar o que dizer.",
   "Informação e interlocutor"
  ]
 ],
 [
  [
   "Para explorar o painel, podemos manter a ordem atual ou começar por outro cartão. As duas escolhas funcionam.",
   "Você prefere manter, mudar ou propor outra coisa?",
   [
    "↔|Manter a ordem",
    "↗|Mudar a primeira opção",
    "＋|Outra ideia"
   ],
   "Ofereça mudança reversível com assentimento; mantenha a versão inicial disponível.",
   "Preferência e ajuste negociado"
  ],
  [
   "Podemos manter a divisão que combinamos ou alternar quem apresenta a primeira parte. Não precisamos mudar nada.",
   "Qual opção prefere? Pode propor outro formato.",
   [
    "↔|Manter a divisão",
    "↗|Alternar a primeira parte",
    "＋|Outro formato"
   ],
   "Ofereça mudança reversível com assentimento; mantenha a versão inicial disponível.",
   "Preferência e ajuste negociado"
  ],
  [
   "Para conversar sobre um projeto, podemos seguir pela visão geral ou começar pelo exemplo. Podemos também manter como está.",
   "Quer ajustar o começo ou seguir com o que já combinamos?",
   [
    "↔|Manter como está",
    "↗|Começar pelo exemplo",
    "＋|Outra forma"
   ],
   "Ofereça mudança reversível com assentimento; mantenha a versão inicial disponível.",
   "Preferência e ajuste negociado"
  ]
 ],
 [
  [
   "Pode escolher um evento, jogo, música ou assunto que faça sentido para você. Os cartões só dão ideias.",
   "Se quiser, mostre uma parte interessante. Você também pode escolher outro tema.",
   [
    "♪|Música",
    "◇|Atividade",
    "＋|Outro assunto"
   ],
   "Use um assunto escolhido pela pessoa; se houver abertura, faça um comentário curto, sem exigir expansão.",
   "Interesses e continuidade"
  ],
  [
   "Pode apresentar algo que aprendeu, praticou ou descobriu, sem precisar relatar nada pessoal.",
   "Qual detalhe você mostraria? Posso comentar algo sobre ele?",
   [
    "◦|Algo que descobriu",
    "↗|Algo que pratica",
    "＋|Outro assunto"
   ],
   "Use um assunto escolhido pela pessoa; se houver abertura, faça um comentário curto, sem exigir expansão.",
   "Interesses e continuidade"
  ],
  [
   "Se quiser, traga um tema, uma atividade comunitária, um projeto ou outra coisa que considere interessante.",
   "O que vale a pena alguém saber sobre isso? Posso fazer um comentário breve?",
   [
    "◇|Uma prática",
    "↗|Um projeto ou ideia",
    "＋|Outro assunto"
   ],
   "Use um assunto escolhido pela pessoa; se houver abertura, faça um comentário curto, sem exigir expansão.",
   "Interesses e continuidade"
  ]
 ],
 [
  [
   "Podemos parar um pouco, mudar o modo de responder ou seguir.",
   "O que você prefere neste momento?",
   [
    "Ⅱ|Pausar",
    "↔|Mudar o modo de resposta",
    "→|Seguir ou encerrar"
   ],
   "Combine previamente alternativas. Ajuste necessidades reais. Retome apenas com convite e concordância.",
   "Acesso e autorregulação"
  ],
  [
   "Podemos reduzir a leitura, usar texto ou CAA, ficar em silêncio por um momento ou encerrar.",
   "O que tornaria a atividade mais acessível para você, se algo precisar mudar?",
   [
    "Ⅱ|Pausar",
    "↔|Ajustar o acesso",
    "→|Seguir ou encerrar"
   ],
   "Combine previamente alternativas. Ajuste necessidades reais. Retome apenas com convite e concordância.",
   "Acesso e autorregulação"
  ],
  [
   "Você pode escolher o que é confortável: outra forma de responder, ritmo diferente, pausa ou fim da sessão.",
   "Quer manter como está ou combinar outro jeito de participar?",
   [
    "Ⅱ|Pausar",
    "↔|Combinar um ajuste",
    "→|Seguir ou encerrar"
   ],
   "Combine previamente alternativas. Ajuste necessidades reais. Retome apenas com convite e concordância.",
   "Acesso e autorregulação"
  ]
 ]
];
const FIELD=[
 [
  "Interesse compartilhado",
  "Aguarde iniciativa sem retirar recursos; se útil, convide sem sugerir o tema.",
  "Descreva o que a pessoa elegeu e se houve uma ação dirigida ao parceiro, inclusive orientando CAA ou o material.",
  "Selecionar um item não mostra, por si só, compartilhamento."
 ],
 [
  "Cooperação e turnos",
  "Com assentimento, ofereça uma contribuição real depois da escolha; considere a via que a pessoa usa normalmente.",
  "Registre sua proposta, a manifestação da pessoa e como cada uma se ligou à outra.",
  "Não crie discordância para observar reação; aceitar, recusar ou manter uma preferência não é falhar."
 ],
 [
  "Reparo comunicativo",
  "Use somente se a referência realmente não ficou inequívoca; peça esclarecimento sem fornecer a resposta.",
  "Registre a primeira indicação, a razão da dúvida e o que mudou.",
  "Se a primeira mensagem já estava clara, não finja confusão; marque sem oportunidade."
 ],
 [
  "Sentido em contexto",
  "Leia de forma neutra quando necessário; permita apontar a pista, escrever, falar ou usar CAA.",
  "Registre interpretação, pista usada e se a pessoa quis pedir confirmação.",
  "Leituras plausíveis podem coexistir; não confunda leitura, acesso auditivo ou repertório cultural com comunicação pragmática."
 ],
 [
  "Informação e interlocutor",
  "Mantenha os dois cartões disponíveis. Confirme acesso ao conteúdo sem apontar o que dizer.",
  "Registre como a pessoa delimitou o que cada um sabe ou como formulou um aviso.",
  "Compreensão da cena e memória podem afetar a tarefa; não rotule um déficit pela resposta a uma cena."
 ],
 [
  "Preferência e ajuste negociado",
  "Ofereça mudança reversível com assentimento; mantenha a versão inicial disponível.",
  "Registre escolha, proposta alternativa e apoio quando houver, sem interpretar intenção.",
  "Não force mudança nem transforme uma preferência por manter em inflexibilidade."
 ],
 [
  "Interesses e continuidade",
  "Use um assunto escolhido pela pessoa; se houver abertura, faça um comentário curto, sem exigir expansão.",
  "Registre resposta ao comentário, retomada, redirecionamento ou encerramento, com autoria.",
  "Quantidade de detalhes, duração e intensidade isoladas não sustentam conclusão diagnóstica."
 ],
 [
  "Acesso e autorregulação",
  "Combine previamente alternativas. Ajuste necessidades reais. Retome apenas com convite e concordância.",
  "Registre a necessidade expressa, a condição ambiental, o ajuste e o que ocorreu depois, sem atribuir causalidade.",
  "Não provoque desconforto nem retire suporte habitual para medir seu efeito."
 ]
];
const KEYS=['support','result','note','actor','condition','source'];
const blank=()=>({...Object.fromEntries(KEYS.map(k=>[k,''])),origin:null});
const selection=()=>({band:$('band').selectedOptions[0].text,mode:$('mode').value,mission:MISS[current][Number($('band').value)],sceneId:'E'+(current+1)+'-F'+(Number($('band').value)+1)+'-J1',age:$('age').value.trim()});
const changed=()=>draft[current].origin&&JSON.stringify(draft[current].origin)!==JSON.stringify(selection());
const contextWarning='O recorte ou modo mudou desde o início da tentativa. Volte à configuração original ou limpe o rascunho antes de registrá-lo.';
const $=id=>document.getElementById(id);
const meta=['code','age','band','mode','observer','access','self','family','school','history','pattern','clinical'];
const drafts=()=>S.map(blank);
let current=0,records=S.map(()=>[]),draft=drafts();
function bandForAge(n){return Number.isInteger(n)&&n>=144&&n<=239?(n<180?0:n<216?1:2):null}
function check(s,r,n,actor,source,condition){
 if(!s||!r)return 'Escolha oportunidade e desfecho.';
 if(s.startsWith('Outro apoio')&&!condition.trim())return 'Descreva o outro apoio no campo da condição.';
 if(r!=='Sem oportunidade'&&!source)return 'Informe a procedência desta tentativa.';
 if(source.startsWith('Somente evento')&&(r!=='Inconclusivo'||actor&&actor!=='Autoria não determinada'))return 'Um evento de interface, sem autoria confirmada, só pode ser inconclusivo; não atribua resposta à pessoa.';
 if(r==='Sem oportunidade'&&source)return 'Não registre procedência de resposta quando não houve oportunidade.';
 if((s==='Não houve oportunidade')!==(r==='Sem oportunidade'))return 'Use “Sem oportunidade” nos dois campos ou descreva uma oportunidade que ocorreu.';
 if(r==='Ocorreu'&&!['Pessoa participante, por fala','Pessoa participante, por CAA, gesto ou escrita','Adulto executou indicação observada da pessoa participante'].includes(actor))return 'Para registrar que ocorreu, identifique uma resposta da pessoa participante; autoria incerta ou resposta só do adulto fica inconclusiva.';
 if(r==='Sem oportunidade'&&actor)return 'Não indique respondente quando não houve oportunidade.';
 if(r==='Não ocorreu nesta oportunidade'&&['Adulto respondeu sem indicação observada','Autoria não determinada'].includes(actor))return 'Se o adulto respondeu pela pessoa participante ou a autoria não ficou clara, use “Inconclusivo”, não “Não ocorreu”.';
 if(!n.trim()&&r!=='Sem oportunidade')return 'Descreva a ação, o contexto ou por que não foi possível observar.';
 return '';
}
function elm(t,txt){const el=document.createElement(t);el.textContent=txt;return el}
function text(id,prefix,v){$(id).textContent=prefix+v}
function drawTrail(){const nav=$('trail');nav.replaceChildren();const bnd=Number($('band').value);S.forEach((s,i)=>{const b=elm('button','');b.type='button';b.className='mapstep';b.append(elm('strong',(i+1)+'. '+MISS[i][bnd]),elm('span',records[i].length?'Registro disponível':Object.values(draft[i]).some(Boolean)?'Rascunho não registrado':'Sem registro'));if(i===current)b.setAttribute('aria-current','step');b.onclick=()=>go(i);nav.append(b)});text('progress','',records.filter(x=>x.length).length+' de 8 estações com alguma tentativa registrada. Isso não é um escore.')}
const WORLDS=['Mapa de situações · 12–14','Mapa de situações · 15–17','Mapa de situações · 18–19'];
const MAPLINE=['Escolha uma situação, se quiser. Você pode pular ou parar.','Escolha por onde começar. Você pode mudar a ordem, pular ou parar.','Escolha o cenário que faz sentido explorar. Passe ou encerre quando quiser.'];
const TOUCH=new Set([0,1,5,6]); // As demais cenas são material de conversa, não alternativas de resposta.
let playView='map',beforePause='map',openedBy='openMap';
function view(kind){
 playView=kind;$('world').hidden=kind!=='map';$('playing').hidden=!['mission','practice'].includes(kind);$('paused').hidden=kind!=='pause';
 $('backMap').hidden=kind==='map'||kind==='pause';$('decline').hidden=kind!=='mission';$('togglePause').textContent=kind==='pause'?'Continuar':'Pausar';
}
function pause(on){if(on){if(playView!=='pause')beforePause=playView;view('pause')}else view(beforePause);}
function worldStyle(){const b=Number($('band').value);$('child').dataset.band=b;text('childTheme','',WORLDS[b]);return b}
function ensureChild(by){if(!$('child').open){openedBy=by;$('child').showModal();}}
function mapView(){const b=worldStyle();text('childTitle','','Mapa de situações');text('worldIntro','',MAPLINE[b]);const m=$('missionMap');m.replaceChildren();
 MISS.forEach((x,i)=>{const k=elm('button','');k.type='button';const n=elm('span','Estação '+String(i+1).padStart(2,'0'));n.className='mapnumber';const title=elm('span',x[b]);title.className='mapname';k.append(n,title);k.onclick=()=>{go(i,false);present(false)};m.append(k)});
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
 text('interactionNote','',TOUCH.has(current)?'Toque para marcar ou use sua forma de comunicar. Pode trocar de ideia ou não escolher.':'Os cartões apresentam detalhes da cena. Você pode apontar, falar, escrever ou usar seu recurso habitual.');
 view('mission');if(paused)pause(true);ensureChild(paused?'quickpause':'present');$('backAdult').focus();
}
function practice(){worldStyle();text('childContext','','');text('childTitle','','Experimente');text('childPrompt','','Toque em um símbolo. Pode mudar de escolha ou voltar ao mapa.');
 showCards(['◯|Círculo','◇|Losango','□|Quadrado'],true);text('interactionNote','','Isto é só para conhecer os cartões, sem registro.');view('practice');$('backMap').focus();
}
function adapt(){const modes=$('mode').selectedIndex;text('adapt','Acesso: ',modes===1?'Mantenha a CAA habitual disponível, dê tempo e confirme o significado sem indicar uma resposta. Se a equipe operar a tela, registre quem indicou a opção e quem tocou.':modes===2?'Ofereça uma informação de cada vez se útil. Não exija fala longa, contato ocular ou tom específico.':modes===3?'Aceite digitação no dispositivo habitual, escrita ou apontar. Não avalie ortografia, velocidade ou caligrafia.':'Combine a forma de participação e documente o apoio habitual. Não retire apoios nem trate seu uso como pista.')}
function drawTask(){const s=S[current],b=Number($('band').value);text('name',(current+1)+'. ',s[0]);const [target,flow,fact,stop]=FIELD[current];text('primaryTarget','Alvo: ',target);text('registerTarget','O que registrar: ',target);text('setup','Na aplicação: ',flow);const c=CASES[current][b];text('say','Na tela da pessoa participante: ',c[1]);text('ageFlow','Ajuste desta cena: ',c[3]);text('evidence','No registro: ',fact);text('boundary','Atenção: ',stop);text('observe','Observe: ',s[3]);text('limit','Não conclua além do que a situação permite: ',s[4]);adapt();const scene=$('scene');scene.replaceChildren();for(const c of CASES[current][b][2]){const [icon,label]=c.split('|');const tile=elm('div',label);tile.className='tile';const a=elm('b',icon);a.setAttribute('aria-hidden','true');tile.prepend(a);scene.append(tile)}$('prev').disabled=current===0;$('next').textContent=current<7?'Próxima':'Ir ao fechamento'}
function drawRecords(){const a=$('attempts');a.replaceChildren();records[current].forEach((v,i)=>{const f=elm('fieldset','');f.append(elm('legend','Tentativa '+(i+1)),elm('div',v.band+' · '+v.mission+' · '+v.support+' · '+v.result+(v.source?' · '+v.source:'')+(v.actor?' · '+v.actor:'')),elm('div',v.note||'Sem anotação adicional.'));if(v.condition)f.append(elm('div','Condição: '+v.condition));const b=elm('button','Remover tentativa '+(i+1));b.className='remove';b.onclick=async ()=>{if(await npActivityConfirm('Remover apenas esta tentativa?')){records[current].splice(i,1);drawRecords();drawTrail();finish()}};f.append(b);a.append(f)})}
function drawDraft(){for(const k of KEYS)$(k).value=draft[current][k];$('warn').textContent=changed()?contextWarning:''}
function go(i,focus=true){current=i;drawTrail();drawTask();drawDraft();drawRecords();if(focus)$('task').focus()}
function finish(){
 const v=id=>$(id).value.trim(), age=bandForAge(Number(v('age')))===null?'idade não confirmada no escopo de 144–239 meses':v('age')+' meses';
 const parts=['TRILHA DE OBSERVAÇÃO | 12 A 19 ANOS','Registro descritivo para revisão. Não validado, sem escore ou conclusão diagnóstica.','Código: '+(v('code')||'não registrado')+' · '+age+' · Observador: '+(v('observer')||'não registrado'),'Acesso habitual/condições: '+(v('access')||'não registrado'),'','TENTATIVAS NA SESSÃO | diferencie observação direta e evento de interface'];
 records.forEach((items,i)=>{parts.push((i+1)+'. '+S[i][0]+' | Alvo: '+FIELD[i][0]);if(!items.length)parts.push('Não registrada.');items.forEach((a,j)=>parts.push('  Tentativa '+(j+1)+' · '+a.band+(a.age?' ('+a.age+' meses)':'')+' · '+a.mission+' ['+a.sceneId+'] · '+a.mode+' · '+a.support+' · '+a.result+(a.source?' · Fonte: '+a.source:'')+(a.actor?' · Respondente: '+a.actor:'')+(a.condition?' · Condição: '+a.condition:'')+(a.note?' | '+a.note:'')))});
 const uncommitted=draft.filter(x=>Object.values(x).some(Boolean)).length;
 if(uncommitted)parts.push('Atenção: '+uncommitted+' estação(ões) com preenchimento não confirmado, excluído deste registro.');
 parts.push('','OBSERVAÇÕES ESPONTÂNEAS NA SESSÃO','Repetição, flexibilidade, interesses ou respostas sensoriais, com contexto: '+(v('pattern')||'Não registrado; não equivale a ausência.'),'','RELATOS SEPARADOS','Autorrelato: '+(v('self')||'não registrado'),'Familiar ou pessoa de referência (indicar fonte): '+(v('family')||'não registrado'), 'Escola, curso, trabalho ou comunidade (indicar fonte): '+(v('school')||'não registrado'),'História e impacto: '+(v('history')||'não registrado'),'','LEITURA CLÍNICA E PRÓXIMA VERIFICAÇÃO',v('clinical')||'Não registrada.');
 const report=parts.join('\n');$('preview').value=report;$('paper').textContent=report;
}
for(const k of KEYS)$(k).oninput=()=>{const d=draft[current]; d[k]=$(k).value;if(KEYS.some(key=>d[key])&&!d.origin)d.origin=selection();if(!KEYS.some(key=>d[key]))d.origin=null;$('warn').textContent=changed()?contextWarning:'';finish()};
function shortcut(r){
 const d=draft[current];if(changed()){$('warn').textContent=contextWarning;return;}
 if(r==='Sem oportunidade'&&(d.actor||d.note||d.condition||d.source||(d.support&&d.support!=='Não houve oportunidade'))){
  $('warn').textContent='Há um rascunho em andamento. Para marcar sem oportunidade, limpe o rascunho antes ou ajuste os campos manualmente.';return;
 }
 if(d.support==='Não houve oportunidade'&&r!=='Sem oportunidade'){
  $('warn').textContent='Selecione uma oportunidade que ocorreu antes de usar este desfecho.';return;
 }
 if(!d.origin)d.origin=selection();d.result=r;if(r==='Sem oportunidade')d.support='Não houve oportunidade';drawDraft();finish();$('warn').textContent='Desfecho selecionado. Confira e clique em Registrar tentativa.';
}
$('skipOpportunity').onclick=()=>shortcut('Sem oportunidade');
$('skipRefusal').onclick=()=>shortcut('Recusou');$('skipAccess').onclick=()=>shortcut('Não acessível');
$('add').onclick=()=>{const item=draft[current],error=$('age').value&&bandForAge(Number($('age').value))===null?'A idade informada está fora do escopo desta trilha (144–239 meses). Corrija a idade antes de registrar.':changed()?contextWarning:check(item.support,item.result,item.note,item.actor,item.source,item.condition);if(error){$('warn').textContent=error;return}records[current].push({...item,...selection(),note:item.note.trim()});draft[current]=blank();drawDraft();drawRecords();drawTrail();finish();$('warn').textContent='Tentativa registrada.'};
$('clearDraft').onclick=async ()=>{if(Object.values(draft[current]).some(Boolean)&&!await npActivityConfirm('Limpar só os campos não registrados desta estação?'))return;draft[current]=blank();drawDraft();finish()};
$('prev').onclick=()=>go(current-1);$('next').onclick=()=>current<7?go(current+1):$('family').focus();
for(const id of meta)$(id).oninput=()=>{if(id==='age'){const b=bandForAge(Number($('age').value));if(b!==null){$('band').value=String(b);text('agehint','','Faixa sugerida pela idade; pode ajustar o cenário pela familiaridade. As formas de resposta estão abertas em todas as faixas.')}else text('agehint','',$('age').value?'Fora do escopo: use idade inteira entre 144 e 239 meses.':'Faixa escolhida não substitui registrar a idade.')}if(['band','age','mode'].includes(id)){drawTrail();drawTask();$('warn').textContent=changed()?contextWarning:''}finish()};
$('copy').onclick=async()=>{try{await Promise.reject(new Error("Cópia automática desativada"));$('copystatus').textContent='Registro copiado.'}catch{$('preview').focus();$('preview').select();$('copystatus').textContent='Texto selecionado. Use a função Copiar do dispositivo.'}};
$('print').onclick=()=>void 0;$('reset').onclick=async ()=>{if(!await npActivityConfirm('Apagar todos os dados desta sessão? Não há recuperação.'))return;for(const id of meta){if(['band','mode'].includes(id))$(id).selectedIndex=0;else $(id).value=''}records=S.map(()=>[]);draft=drafts();$('copystatus').textContent='';$('agehint').textContent='Faixas ajustam o cenário, não definem desempenho esperado.';go(0);finish()};
$('openMap').onclick=mapView;$('present').onclick=()=>present(false);$('quickpause').onclick=()=>present(true);
$('backMap').onclick=mapView;$('rehearse').onclick=practice;$('togglePause').onclick=()=>pause(playView!=='pause');
$('decline').onclick=mapView;
$('backAdult').onclick=()=>$('child').close();
$('child').addEventListener('close',()=>{$('childCards').replaceChildren();$(openedBy).focus()});
go(0);finish();
