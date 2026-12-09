'use strict';
// Arte vetorial e tarefas próprias. O registro nunca é preenchido pelo toque.
const colors={B:'var(--np-stim-1)',G:'var(--np-stim-2)',O:'var(--np-stim-3)',P:'var(--np-stim-4)',K:'var(--np-stim-5)'};
const names={B:'azul',G:'verde',O:'laranja',P:'roxo',K:'escuro',c:'círculo',s:'quadrado',t:'triângulo',d:'losango',h:'hexágono',x:'cruz',dot:'ponto',line:'linha',gap:'lugar vazio'};
const defs={c:'<circle cx="50" cy="38" r="23"/>',s:'<rect x="28" y="16" width="44" height="44" rx="4"/>',t:'<path d="M50 13 77 61H23Z"/>',d:'<path d="M50 12 76 38 50 64 24 38Z"/>',h:'<path d="M33 14H67L80 38 67 62H33L20 38Z"/>',x:'<path d="M41 15H59V29H73V47H59V61H41V47H27V29H41Z"/>',dot:'<circle cx="50" cy="38" r="9"/>',line:'<rect x="22" y="34" width="56" height="8" rx="4"/>'};
// Sem correspondência com subtestes do WISC-V. Cenas, regras e vetores desta oficina são autorais.
const make=(name,domain,goal,flow,limit,cue,model,opts,ref,stage=null)=>[name,domain,goal,flow,limit,cue,model,opts,ref,stage];
const buildTask=(name,model,opts,flow)=>make(name,'Organização visuoespacial','Mantenha o modelo à vista; deixe a criança colocar uma peça por toque ou indicar ao adulto.',flow,'Não exija arrastar. A resposta pode depender do acesso ao tablet; se a aplicadora tocar, registre quem indicou.','Monte como no modelo.',model,opts,null,'build');
const logic=(name,model,opts,ref,flow)=>make(name,'Relações visuais novas','Apresente os exemplos com gesto neutro. Não nomeie a regra antes da tentativa.',flow,'Um toque isolado não prova uso de regra. Descreva estratégia apenas se observável ou comunicada.','Qual peça combina com o painel?',model,opts,ref);
const memory=(name,model,opts,ref,flow)=>make(name,'Memória visual breve','Mostre o modelo antes de abrir as escolhas. Oculte-o só após haver oportunidade de observá-lo.',flow,'Sem exposição adequada, marque sem oportunidade. Se reapresentar, registre uma nova tentativa com ajuda.','Qual você viu?',model,opts,ref,'memory');
const search=(name,model,opts,ref,flow)=>make(name,'Busca visual · sem tempo','Deixe o alvo e as opções visíveis juntos, sem pressa.',flow,'Não mede velocidade de processamento. Observe busca e autocorreção; registre efeito de acesso visual ou motor.','Ache o cartão igual.',model,opts,ref);
const tasks=[
 [buildTask('Porta da oficina',['cB'],['cB','sO'],'Modele o gesto de colocar em um treino separado. Na missão, anote como escolhe e indica.'),
 logic('Dois do mesmo tipo',['sG','sO'],['cG','sB'],1,'Observe exploração de contornos. Não trate uma escolha como prova de abstração.'),
 memory('Peça que passou',['hP'],['cO','hP'],1,'Registre se houve fixação ou atenção observável durante a apresentação e como indicou depois.'),
 search('Farol no painel',['dO'],['dO','tG'],0,'Veja se percorre as duas opções. Aceite olhar confirmado ou gesto; não obrigue a tocar.')],
 [buildTask('Dois lugares na ponte',['tG','cB'],['cB','dO','tG'],'Observe se coloca as peças na ordem do modelo e se tenta ajustar.'),
 logic('Peças da mesma cor',['cP','dP'],['cO','sP','tG'],1,'Registre qual propriedade pareceu orientar a escolha apenas se a criança a indicar.'),
 memory('Bilhete de embarque',['tO@u'],['tO@d','tG@u','tO@u'],2,'Observe se preserva a posição da marca e se houve apoio para perceber o modelo.'),
 search('Janela com um ponto',['sB@l'],['sB@r','sB@l','dB@l'],1,'Registre se compara a localização da marca além da forma.')],
 [buildTask('Painel de três lugares',['xB','cG','tO'],['tO','sP','cG','xB'],'Observe se confere o modelo entre as colocações; tempo não é desfecho.'),
 logic('A marca viaja com a peça',['cG@l','sB@l'],['tP@u','dO@r','hG@l'],2,'Anote a relação comum escolhida; aceite uma justificativa alternativa comunicada.'),
 memory('Dois selos na ordem',['sG','dB'],['pair:sG,dB','pair:dB,sG','pair:sO,dB'],0,'Registre se a ordem ou apenas os elementos foram preservados.'),
 search('Uma placa entre outras',['tP@u'],['tP@d','dP@u','tP@u','tG@u'],2,'Observe varredura, alternância de opções e autocorreção antes de concluir a tentativa.')],
 [buildTask('Varal de sinais',['dP@r','sB','cG'],['sB','dP@l','cG','dP@r'],'Observe se mantém a posição da marca ao escolher e se reposiciona peças.'),
 logic('Família de cartões',['tO@l','sO@l'],['dO@r','sG@l','cO@l','hP@u'],2,'A combinação tem duas pistas: cor e posição do ponto. Não revele a regra no convite.'),
 memory('Par com detalhe',['xG@l','tB'],['pair:xG@r,tB','pair:tB,xG@l','pair:xG@l,cB','pair:xG@l,tB'],3,'Descreva separadamente a ordem, a figura e a posição quando distinguíveis.'),
 search('Procura de dois detalhes',['hB@r'],['hG@r','hB@l','hB@r','dB@r'],2,'Anote se descarta alternativas por uma pista de cada vez, quando isso for observável.')],
 [buildTask('Mural de duas linhas',['cB','xP@u','dO','hG'],['xP@d','hG','cB','xP@u','dO'],'O modelo é lido da esquerda para a direita, uma linha de cada vez. Observe a organização e as revisões.'),
 logic('Dupla pista da equipe',['hG@r','tG@r'],['cG@l','dB@r','sG@r','tG@u'],2,'Observe se conserva as duas propriedades comuns. Se outra regra fizer sentido, descreva-a como hipótese da criança.'),
 memory('Três marcas no mapa',['dP','sG@u','cB'],['pair:dP,sG@d,cB','pair:dP,sG@u,cB','pair:cB,sG@u,dP','pair:dP,tG@u,cB'],1,'Descreva quais componentes permaneceram e quais mudaram; não atribua falha de memória sem acesso ao modelo.'),
 search('Painel de arranjos',['pair:tO,xP'],['pair:xP,tO','pair:tO,xG','pair:sO,xP','pair:tO,xP'],3,'Verifique comparação de ordem e atributos, sem medir tempo.')]
];
const $=id=>document.getElementById(id), E=(tag,t)=>Object.assign(document.createElement(tag),{textContent:t||''});
const metas=['code','age','band','access','nextStep'], keys=['support','actor','result','note'];
keys.push('stage');const form=()=>Object.fromEntries(keys.map(k=>[k,''])); let idx=0, drafts={}, entries={}, currentView='', selection=null, step=0, build=[];
const useBand=()=>Number($('band').value), bandFor=n=>Number.isInteger(n)&&n>=24&&n<=83?Math.floor((n-24)/12):null;
const id=()=>useBand()+'-'+idx, spec=()=>tasks[useBand()][idx], itemDraft=()=>drafts[id()]??=form();
function decode(code){if(code==='arrR'||code==='arrL')return {n:code==='arrR'?'seta para a direita':'seta para a esquerda',arrow:code};if(code.startsWith('pair:')||code.startsWith('quad:'))return {n:code.split(':')[1].split(',').map(x=>decode(x).n).join(', '),parts:code.split(':')[1].split(','),quad:code.startsWith('quad:')};if(code==='gap')return {n:'espaço vazio'};const [shape,ink]=code;const pos=(code.match(/@([udlrm])/)||[])[1], scale=Number((code.match(/:([\d.]+)/)||[])[1]||1);const where={u:'em cima',d:'embaixo',l:'à esquerda',r:'à direita',m:'no centro'};return {shape,ink,pos,scale,n:names[shape]+' '+names[ink]+(scale<1?' pequeno':'')+(pos?', ponto '+where[pos]:'')};}
const NS='http://www.w3.org/2000/svg';
function svg(code){const prop=decode(code), out=document.createElementNS(NS,'svg');out.setAttribute('viewBox','0 0 100 76');out.setAttribute('aria-hidden','true');out.setAttribute('focusable','false');
 if(prop.arrow){out.innerHTML='<path d="M22 38H76M58 20l18 18-18 18" fill="none" stroke="var(--np-stim-5)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" '+(prop.arrow==='arrL'?'transform="translate(100) scale(-1 1)"':'')+'/>';return out;}
 if(prop.parts){prop.parts.forEach((x,i)=>{const q=svg(x),cols=prop.quad?2:prop.parts.length,w=100/cols,h=prop.quad?38:76;q.setAttribute('x',i%cols*w);q.setAttribute('y',Math.floor(i/cols)*h);q.setAttribute('width',w);q.setAttribute('height',h);out.append(q);});return out;}
 if(!prop.shape){out.innerHTML='<rect x="14" y="7" width="72" height="62" rx="12" fill="none" stroke="var(--np-stim-6)" stroke-width="3" stroke-dasharray="6 5"/>';return out;}
 const pts={u:[50,27],d:[50,50],l:[40,38],r:[60,38],m:[50,38]};let d=pts[prop.pos];
 out.innerHTML='<g transform="translate(50 38) scale('+prop.scale+') translate(-50 -38)" fill="'+colors[prop.ink]+'">'+defs[prop.shape]+(d?'<circle cx="'+d[0]+'" cy="'+d[1]+'" r="5" fill="var(--np-stim-7)" stroke="var(--np-stim-8)" stroke-width="1.5"/>':'')+'</g>';return out}
function clearSelection(){if(selection)selection.setAttribute('aria-pressed','false');selection=null;}
function tiles(holder,codes,interactive){const p=$(holder);p.replaceChildren();codes.forEach((code,i)=>{const tile=E(interactive?'button':'div');tile.className='tile';tile.append(svg(code));if(interactive){tile.type='button';tile.setAttribute('aria-label','Cartão '+(i+1)+': '+decode(code).n);tile.setAttribute('aria-pressed','false');tile.onclick=()=>{const same=selection===tile;clearSelection();if(!same){selection=tile;tile.setAttribute('aria-pressed','true')}};}else{tile.setAttribute('role','img');tile.setAttribute('aria-label',decode(code).n);}p.append(tile)});}
function map(){const m=$('map');m.replaceChildren();tasks[useBand()].forEach((t,i)=>{const b=E('button',(i+1)+'. '+t[0]);b.type='button';if(i===idx)b.setAttribute('aria-current','true');b.onclick=()=>{idx=i;draw()};m.append(b)});}
function validity(d){const m=spec()[9];if(m==='memory'&&d.result!=='Sem oportunidade'&&d.stage!=='Reconhecer sem modelo visível')return 'Identifique a fase de reconhecimento sem o modelo.';if(m!=='memory'&&d.stage)return 'Esta missão não tem fase de reconhecimento; escolha Sem fases.';if(!d.support||!d.result)return 'Escolha uma oportunidade e um desfecho.';if((d.support==='Sem oportunidade')!==(d.result==='Sem oportunidade'))return 'Use “Sem oportunidade” nos dois campos, ou registre a oportunidade que aconteceu.';if(d.result==='Sem oportunidade'&&d.actor)return 'Sem oportunidade não deve ter respondente indicado.';if(['Resolveu como proposto','Tentou outra estratégia','Explorou sem concluir nesta tentativa'].includes(d.result)&&(!d.actor||['Adulto respondeu sem indicação clara','Autoria ou intenção indefinida'].includes(d.actor)))return 'Não atribua uma resposta à criança sem indicação identificável; use Inconclusivo.';if(d.result!=='Sem oportunidade'&&!d.note.trim())return 'Descreva o que observou e em qual condição.';return '';}
function records(){const root=$('attempts');root.replaceChildren();(entries[id()]||[]).forEach((x,i)=>{const d=E('div');d.className='attempt';d.append(E('strong','Tentativa '+(i+1)+' · '+x.result),E('div',x.support+(x.actor?' · '+x.actor:'')),E('div',x.note));const b=E('button','Remover tentativa '+(i+1));b.onclick=async ()=>{if(await npActivityConfirm('Remover somente esta tentativa?')){entries[id()].splice(i,1);records();report();}};d.append(b);root.append(d)});}
function report(){
 const age=bandFor(Number($('age').value))!==null?$('age').value+' meses':'idade não registrada no escopo de 24 a 83 meses';
 const lines=['OFICINA DE DESCOBERTAS · 2 A 6 ANOS','Roteiro autoral não validado. Sem QI, normas, escore ou inferência diagnóstica.','Código: '+($('code').value||'não informado')+' | '+age,'Acesso habitual: '+($('access').value||'não informado')];
 let total=0;
 tasks.forEach((row,b)=>row.forEach((x,i)=>{const list=entries[b+'-'+i]||[];if(list.length){lines.push('',(b+2)+' anos · missão '+(i+1)+' · '+x[0]+' ('+x[1]+')');list.forEach((a,j)=>{total++;lines.push('Tentativa '+(j+1)+' · '+(a.stage?a.stage+' · ':'')+a.support+' · '+a.result+(a.actor?' · '+a.actor:'')+(a.note?' | '+a.note:''));if(a.support==='Modelo da estratégia ou solução')lines.push('Ação após demonstração; não equivale a resolução independente.');});}}));
 if(!total)lines.push('','Nenhuma tentativa registrada; isso não é um achado negativo.');
 if(Object.values(drafts).some(d=>keys.some(k=>d[k])))lines.push('','Há rascunho não registrado, excluído do resumo.');
 lines.push('','Próxima oportunidade/ajuste: '+($('nextStep').value||'não registrado'));$('report').value=lines.join('\n');
}
function ageHint(){const k=bandFor(Number($('age').value));$('ageHint').textContent=k===null?($('age').value?'A idade deve estar entre 24 e 83 meses.':'A faixa organiza a missão, não define desempenho esperado.'):(+$('age').value<30?'24–29 meses: exploração assistida e acesso; sem inferência sobre inteligência.':'Faixa sugerida pela idade; pode ser ajustada conforme acesso.');}
function draw(){map();const [name,domain,goal,flow,limit,, ,opts,ref]=spec();$('name').textContent=name;$('domain').textContent=domain;$('goal').textContent='Proponha: '+goal;$('run').textContent='Observe: '+flow;$('limit').textContent=limit;$('key').textContent=spec()[9]==='build'?'Compare a construção com o modelo visível. Não converta a correspondência em ponto.':'Referência funcional da cena: cartão '+(ref+1)+' ('+decode(opts[ref]).n+'). Não é um ponto.';for(const k of keys)$(k).value=itemDraft()[k];$('warn').textContent='';records();report();}
function buildTiles(opt){
 const root=$('assembly'), row=$('choices'), slots=spec()[6].length;root.replaceChildren();row.replaceChildren();root.hidden=false;
 root.classList.toggle?.('square',slots===4);
 for(let i=0;i<slots;i++){const b=E('button','');b.type='button';b.className='tile';
  b.setAttribute('aria-label','Lugar '+(i+1)+': '+(build[i]?decode(build[i]).n:'vazio'));
  b.append(svg(build[i]||'gap'));b.onclick=()=>{if(build[i]){build[i]=null;buildTiles(opt);root.children[i].focus()}};root.append(b);
 }
 opt.forEach((x,j)=>{const b=E('button','');b.type='button';b.className='tile';b.setAttribute('aria-label','Peça '+(j+1)+': '+decode(x).n);b.append(svg(x));
 b.onclick=()=>{let available=build.indexOf(null);if(available<0)return;build[available]=x;buildTiles(opt);row.children[j].focus()};row.append(b);});
}
function modelFor(t){return t[9]==='build'&&t[6].length===4?['quad:'+t[6].join(',')]:t[6]}
function drawPhase(){
 const t=spec(), mode=t[9];clearSelection();$('phase').hidden=true;$('phaseLabel').hidden=true;$('assembly').hidden=true;$('assembly').replaceChildren();
 if(currentView==='practice'){$('cue').textContent='Escolha qualquer peça, do seu jeito.';tiles('targets',[],false);tiles('choices',['hG','xP'],true);return;}
 if(mode==='build'){$('cue').textContent=t[5];tiles('targets',modelFor(t),false);buildTiles(t[7]);return;}
 if(!mode){$('cue').textContent=t[5];tiles('targets',t[6],false);tiles('choices',t[7],true);return;}
 $('phaseLabel').hidden=false;$('phaseLabel').textContent=step?'Etapa de escolha':'Etapa de apresentação';
 $('cue').textContent=step?t[5]:'Veja estes cartões.';tiles('targets',step?[]:t[6],false);tiles('choices',step?t[7]:[],true);
 $('phase').hidden=step>0;$('phase').textContent='Aplicadora: ocultar modelo';
}
function present(p){currentView=p?'practice':id();step=0;build=Array(spec()[6].length).fill(null);$('childTitle').textContent=p?'Experimente os cartões':spec()[0];$('show').hidden=false;$('paused').hidden=true;$('pause').textContent='Pausa';$('clearSelection').hidden=false;drawPhase();$('child').showModal();$('returnAdult').focus();}
$('phase').onclick=()=>{if($('show').hidden||$('phase').hidden||spec()[9]!=='memory')return;step=1;drawPhase();$('clearSelection').focus();};
$('practice').onclick=()=>present(true);$('open').onclick=()=>present(false);$('returnAdult').onclick=()=>$('child').close();
$('clearSelection').onclick=()=>{clearSelection();if(currentView!=='practice'&&spec()[9]==='build'){build.fill(null);buildTiles(spec()[7]);}};
$('child').addEventListener('close',()=>{clearSelection();build=[];$('targets').replaceChildren();$('choices').replaceChildren();$('assembly').replaceChildren();$(currentView==='practice'?'practice':'open').focus()});
$('pause').onclick=()=>{const stop=!$('show').hidden;$('show').hidden=stop;$('paused').hidden=!stop;$('pause').textContent=stop?'Continuar':'Pausa';$('clearSelection').hidden=stop;$('phase').hidden=stop||currentView==='practice'||spec()[9]!=='memory'||step>0;};
keys.forEach(k=>$(k).oninput=()=>{itemDraft()[k]=$(k).value;$('warn').textContent='';report()});$('add').onclick=()=>{const d=itemDraft(),err=validity(d);if(err){$('warn').textContent=err;return}(entries[id()]??=[]).push({...d,note:d.note.trim()});drafts[id()]=form();draw();$('warn').textContent='Tentativa registrada.'};
metas.forEach(k=>$(k).oninput=()=>{if(k==='age'){const b=bandFor(Number($('age').value));if(b!==null){$('band').value=String(b);idx=0;}ageHint();draw();}else if(k==='band'){idx=0;draw();}else report();});
$('copy').onclick=async()=>{try{await Promise.reject(new Error("Cópia automática desativada"));$('copyStatus').textContent='Registro copiado.';}catch{$('report').focus();$('report').select();$('copyStatus').textContent='Registro selecionado. Use Copiar no seu dispositivo.';}};
$('reset').onclick=async ()=>{if(!await npActivityConfirm('Apagar todo o preenchimento desta sessão?'))return;for(const k of metas)$(k).value=k==='band'?'0':'';idx=0;drafts={};entries={};$('copyStatus').textContent='';ageHint();draw();};
draw();
