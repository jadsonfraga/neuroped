'use strict';
const q=id=>document.getElementById(id);
const names=['Praia das Pedras','Trilha das Conchas','Farol dos Pares'];
const palette={teal:'var(--np-stim-1)',gold:'var(--np-stim-2)',berry:'var(--np-stim-3)',navy:'var(--np-stim-4)',ink:'var(--np-stim-5)',white:'var(--np-stim-6)'};
const shape=(s,c='teal',scale=1,angle=0,mark='',extra={})=>({s,c,scale,angle,mark,...extra});
const circle=(...x)=>shape('círculo',...x), sq=(...x)=>shape('quadrado',...x), tri=(...x)=>shape('triângulo',...x), leaf=(...x)=>shape('folha',...x), penn=(...x)=>shape('bandeira',...x);
const practice=(choices,guide,pairs)=>({choices,guide,pairs,practice:true});
const odd=(choices,guide)=>({choices,guide});
const relate=(pairs,choices,guide)=>({choices,pairs,guide});
const boards=[
[
practice([circle('gold'),sq('gold'),circle('gold')],'Prática. Leia a consigna. O quadrado se distingue dos círculos pelo contorno; se for preciso mostrar como responder, modele apenas aqui. Não se registra prática.'),
odd([leaf(),leaf(),tri(),leaf()],'O triângulo tem um contorno diferente das três folhas. Registre a escolha e como foi indicada, sem dizer se coincide com a regra de construção.'),
odd([circle('gold',.62),circle('gold'),circle('gold'),circle('gold')],'Um círculo é menor; o contorno e a cor se mantêm.'),
odd([sq('navy',1,0,'ponto'),sq('navy',1,0,'ponto'),sq('navy',1,0,'ponto'),sq('navy')],'Um quadrado está sem a marca circular dos demais.'),
odd([tri('teal'),tri('teal',1,180),tri('teal'),tri('teal')],'Um triângulo aponta para baixo; os três restantes apontam para cima.')
],
[
practice([penn('gold',1,0,'ponto'),penn('gold',1,180,'ponto'),penn('gold',1,0,'ponto')],'Prática. A segunda bandeira está virada. Modele o modo de resposta somente na prática, se necessário.'),
odd([sq('teal',1,0,'dois-eixo'),circle('teal',1,0,'dois-eixo'),leaf('teal',1,0,'dois-eixo'),tri('teal',1,0,'dois-coluna')],'A disposição dos pontos difere no triângulo: na vertical, enquanto as demais têm a mesma linha horizontal. Todos os contornos são diferentes; o contorno isolado não cria um grupo de três.'),
odd([circle('navy',1,0,'ponto'),sq('navy',1,0,'ponto'),tri('navy',1,0,'ponto'),leaf('navy',1,0,'dois-eixo')],'A folha tem duas marcas; as demais têm uma. Todos os contornos diferem.'),
odd([shape('moldura','berry',1,0,'canto'),shape('moldura','berry',1,90,'canto'),shape('moldura','berry',1,180,'canto'),shape('moldura','berry',1,0,'centro')],'Três molduras têm a marca num canto, em posições absolutas diferentes. Na quarta, a marca está no centro.'),
odd([penn('teal',1,0,'risco'),penn('teal',1,180,'risco'),penn('teal',1,90,'risco'),penn('teal',.66,270,'risco')],'A bandeira menor se distingue pelo tamanho; as quatro têm orientações diferentes e conservam a mesma marca.')
],
[
practice([tri('berry'),tri('berry',.58),sq('berry',.58),sq('berry')],'Prática. Circunferência grande vira pequena; no segundo par, o quadrado pequeno preserva essa mudança. Se precisar modelar o modo de resposta, faça aqui.',[circle('berry'),circle('berry',.58),sq('berry')]),
relate([circle('gold'),circle('gold',1,0,'ponto'),tri('gold')],[tri('gold',1,0,'dois-eixo'),tri('gold',1,0,'ponto'),tri('gold'),circle('gold',1,0,'ponto')],'A primeira passagem acrescenta um ponto dentro da figura sem mudar seu contorno. Aplique a mesma relação ao triângulo.'),
relate([penn('berry'),penn('berry',1,180),leaf('berry')],[leaf('berry',.65,180),leaf('berry',1,90),leaf('berry'),leaf('berry',1,180)],'A bandeira gira meia volta mantendo tamanho e marcas. A folha do segundo par gira da mesma forma.'),
relate([sq('navy',1,0,'dois-eixo'),sq('navy',1,0,'dois-coluna'),circle('navy',1,0,'dois-eixo')],[circle('navy',1,0,'dois-coluna'),circle('navy',1,0,'dois-eixo'),circle('navy',1,0,'ponto'),sq('navy',1,0,'dois-coluna')],'Os dois pontos internos mudam de linha horizontal para coluna vertical. Aplique ao círculo sem mudar seu contorno.'),
relate([tri('teal',1,0,'ponto'),tri('teal',.58,0,'ponto'),leaf('teal',1,0,'risco')],[leaf('teal',1,0,'ponto'),leaf('teal',.58),leaf('teal',.58,0,'risco'),leaf('teal',1,0,'risco')],'A figura fica menor preservando a marca já presente; no segundo par, deve permanecer o traço da folha.')
]
];
function svg(a){
const fills={círculo:'<circle r="28"/>',quadrado:'<rect x="-25" y="-25" width="50" height="50" rx="3"/>',triângulo:'<path d="M0-34L30 22H-30Z"/>',folha:'<path d="M-32 5Q-18-27 31-15Q16 24-25 14L-34 24Z"/>',bandeira:'<path d="M-25-25H3L28-3 3 20H-25Z"/>',moldura:'<rect x="-28" y="-28" width="56" height="56" rx="8"/>'};
const p=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="3.7"/>';
const marks={'ponto':p(0,0),'dois-eixo':p(-8,1)+p(8,1),'dois-coluna':p(0,-7)+p(0,9),'canto':p(-16,-16),'centro':p(0,0),'risco':'<path d="M-9 1h18" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/>'};
const marker={'ponto':'um ponto interno','dois-eixo':'dois pontos lado a lado','dois-coluna':'dois pontos um acima do outro','canto':'um ponto no canto','centro':'um ponto no centro','risco':'um traço interno'};
const hue={teal:'verde',gold:'dourado',berry:'rosa escuro',navy:'azul'};
const transform=a.angle?(a.angle===180?'virado meia volta':a.angle===90?'virado um quarto de volta':'virado três quartos de volta'):'na orientação inicial';
return {alt:[a.s,hue[a.c],a.scale<.9?'menor':'maior',transform,marker[a.mark]||'sem marca'].join(', '),body:'<svg viewBox="0 0 96 88" aria-hidden="true" focusable="false"><g transform="translate(48 44) rotate('+a.angle+') scale('+a.scale+')"><g fill="'+palette[a.c]+'" stroke="'+palette.ink+'" stroke-width="1.35">'+fills[a.s]+'</g><g fill="'+(a.c==='gold'?'var(--np-stim-7)':'white')+'">'+(marks[a.mark]||'')+'</g></g></svg>'};
}
const make=(a,label)=>{const n=document.createElement('div'),d=svg(a); n.className='stim';n.setAttribute('role','img');n.setAttribute('aria-label',label+': '+d.alt);n.innerHTML=d.body;return n;};
let route=0,idx=0,records=new Map();
function screen(which){for(const id of ['home','session','review'])q(id).hidden=id!==which;}
function panel(open){q('observer').hidden=!open;q('toggle').setAttribute('aria-expanded',String(open));q('toggle').textContent=open?'Fechar registro do aplicador':'Abrir registro do aplicador';}
function draw(){
const item=boards[route][idx], saved=records.get(idx);q('route-tag').textContent=names[route];
q('stage').textContent=item.practice?'Prática':('Cena '+idx+' de '+(boards[route].length-1));
q('instr').textContent=item.pairs?'Qual cartão completa o par, seguindo a mesma mudança?':'Olhe os cartões. Qual deles é diferente dos outros?';
q('choices').replaceChildren(...item.choices.map((a,i)=>make(a,'Cartão '+(i+1))));q('choices').style.setProperty('--cols',item.choices.length);
q('relations').hidden=!item.pairs;q('relations').replaceChildren();
if(item.pairs){
 for(let i=0;i<2;i++){const pair=document.createElement('div');pair.className='pair';
 pair.append(make(item.pairs[i*2],i?'Início do segundo par':'Início do primeiro par'));
 const arrow=document.createElement('span');arrow.className='arrow';arrow.textContent='→';arrow.setAttribute('aria-hidden','true');pair.append(arrow);
 if(i===0)pair.append(make(item.pairs[1],'Fim do primeiro par'));else {const blank=document.createElement('span');blank.className='blank';blank.setAttribute('role','img');blank.setAttribute('aria-label','Lugar a completar');pair.append(blank);}
 q('relations').append(pair);}
}
q('guide').textContent=item.guide;
q('obsform').hidden=item.practice;
q('choice').replaceChildren(new Option('Selecione',''),...item.choices.map((_,i)=>new Option('Cartão '+(i+1))),...[ 'Sem indicação', 'Preferiu parar ou não realizar', 'Não avaliável por barreira de acesso' ].map(t=>new Option(t)));
for(const id of ['choice','mode','strategy','help'])q(id).value=saved?saved[id]:'';
q('registered').textContent=saved?'Observação registrada nesta sessão.':'';
q('next').textContent=idx===boards[route].length-1?'Revisar observações':idx===0?'Ir às cenas':'Próxima cena';
q('stop').hidden=idx===0;
}
function go(i){idx=i;panel(false);draw();q('instr').focus();}
function review(){const list=q('results');list.replaceChildren();
for(let i=1;i<boards[route].length;i++){const li=document.createElement('li');const r=records.get(i);li.textContent='Cena '+i+': '+(r?[r.choice,r.mode,r.strategy,r.help].join(' · '):'sem registro');list.append(li);}
screen('review');q('review-title').focus();}
document.querySelectorAll('[data-route]').forEach(b=>b.addEventListener('click',()=>{route=Number(b.dataset.route);records=new Map();screen('session');go(0);}));
q('toggle').addEventListener('click',()=>panel(q('observer').hidden));
q('back').addEventListener('click',()=>{if(idx)go(idx-1);else {screen('home');document.querySelector('[data-route="'+route+'"]').focus();}});
q('next').addEventListener('click',()=>{if(idx<(boards[route].length-1))go(idx+1);else review();});
q('stop').addEventListener('click',review);
q('resume').addEventListener('click',()=>{screen('session');go(idx);});
q('restart').addEventListener('click',async ()=>{if(!await globalThis.npActivityConfirm('Apagar as observações desta sessão?'))return;records.clear();screen('home');document.querySelector('[data-route="'+route+'"]').focus();});
q('obsform').addEventListener('submit',e=>{
e.preventDefault();if(!idx)return;
const record=Object.fromEntries(['choice','mode','strategy','help'].map(id=>[id,q(id).value]));
if(record.choice.startsWith('Cartão')===(record.mode==='Não se aplica')){q('registered').textContent='Confira se o modo de resposta combina com a indicação registrada.';return;}
records.set(idx,record);q('registered').textContent='Observação registrada nesta sessão.';
if(record.choice==='Preferiu parar ou não realizar')review();
});
