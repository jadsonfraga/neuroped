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
const concept=(name,cue,opts,ref,flow)=>make(name,'Compreensão de conceitos · opcional','Leia a cena em voz natural ou ofereça o texto. Registre a modalidade. Aceite apontar, CAA, escrita ou fala.',flow,'Exige acesso ao enunciado e familiaridade com o contexto. Não é medida de vocabulário, leitura ou compreensão verbal global.',cue,[],opts.map(x=>'text:'+x),ref,'concept');
const tasks=[
 [buildTask('Mural do recreio',['tB','sO','cG'],['cG','sO','dP','tB'],'Observe como compara três posições e se revisa uma peça após olhar o modelo.'),
 logic('Clube dos símbolos',['cG@u','hP@u'],['tO@l','sB@u','dG@r'],1,'Descubra se a marca em cima orienta a escolha, sem nomear a pista.'),
 memory('Bilhete do passeio',['xB','cO'],['pair:cO,xB','pair:xB,cO','pair:xG,cO'],1,'Registre reconhecimento de elementos e ordem; se necessário, separe a apresentação repetida.'),
 search('Um sinal no pátio',['dG@r'],['dG@l','dP@r','dG@r','tG@r'],2,'Observe quais cartões a criança compara e se retorna ao modelo.'),
 concept('Guardar para amanhã','Precisamos guardar um desenho sem dobrá-lo. O que ajuda?',['Um envelope pequeno','Uma pasta maior que o desenho','Uma caixa bem apertada'],1,'Registre a escolha e, se espontâneo, como a criança ligou o tamanho da pasta à tarefa.')],
 [buildTask('Painel da feira',['tO@u','sB','hG','dP'],['dP','hG','sB','tO@d','tO@u'],'O modelo tem duas linhas. Observe se compara linha, posição da marca e figura.'),
 logic('Etiquetas de laboratório',['sB@l','cB@l','hB@l'],['xB@r','dG@l','tB@l','sB@u'],2,'Observe se usa as duas características comuns sem confundir uma com a outra.'),
 memory('Ordem da demonstração',['cG','tO@l','hP'],['pair:cG,tO@r,hP','pair:hP,tO@l,cG','pair:cG,tO@l,hP','pair:cG,sO@l,hP'],2,'Registre ordem, elemento ou detalhe preservado, sem inferir memória geral.'),
 search('Mapa dos estandes',['pair:sG,dB@d'],['pair:dB@d,sG','pair:sG,dB@u','pair:sG,dG@d','pair:sG,dB@d'],3,'Observe se verifica a ordem das figuras e o detalhe da marca.'),
 concept('O que o aviso quer dizer?','Na feira, o aviso diz: “O material é compartilhado”. O que combina com o aviso?',['Uma pessoa leva tudo embora','As duplas usam o material em turnos','Cada dupla precisa trazer material novo'],1,'Registre a leitura do termo na situação, sem exigir que defina a palavra.')],
 [buildTask('Diagrama do estúdio',['hP@r','cG','xB@u','tO'],['xB@d','cG','hP@r','tO','xB@u','hP@l'],'Observe se confere o modelo por linha ou por atributo; aceite indicação mediada.'),
 logic('Regra aplicada a outro painel',['pair:cG@l,cG@u','pair:sO@l,sO@u','pair:xB@l,gap'],['xG@u','xB@u','xB@r','tB@u'],1,'A relação constante muda o ponto de lugar preservando forma e cor. Não diga isso antes da escolha.'),
 memory('Sequência de edição',['quad:tO@u,hG,dP@r,sB'],['quad:tO@u,hG,sB,dP@r','quad:tO@u,hG,dP@r,sB','quad:tO@d,hG,dP@r,sB','quad:tO@u,hG,dP@l,sB'],1,'Mostre modelo e opções no mesmo formato de duas linhas. Se não houver familiaridade com esse formato, não atribua dificuldade à memória.'),
 search('Revisão de ícones',['quad:cG,xB@u,tO,dP@r'],['quad:cG,xB@u,tO,dP@l','quad:xB@u,cG,tO,dP@r','quad:cG,xB@u,tO,dP@r','quad:cG,xB@u,dP@r,tO'],2,'Descreva como inspeciona as duas linhas sem usar tempo como medida.'),
 concept('O que conta como evidência?','Uma equipe diz: “Nossa planta cresceu”. Qual registro sustenta melhor essa frase?',['Medidas da mesma planta em duas datas','A cor do vaso','A opinião de alguém que não viu a planta'],0,'Registre se usa um dado pertinente e comparável. Leitura e familiaridade com o tema são condições.')],
 [buildTask('Matriz do projeto',['dP@r','sB@u','hG@l','xO@d'],['sB@d','hG@l','dP@r','xO@u','sB@u','xO@d'],'Observe se organiza posições e marcas com ou sem revisão. Interface neutra, sem exigência de rapidez.'),
 logic('Transferência de relação',['pair:cG@l,cB@r','pair:sG@l,sB@r','pair:dG@l,gap'],['dB@l','dG@r','dB@r','hB@r'],2,'Registre se preserva a forma e transfere as duas mudanças. Se comunicar outra regra plausível, documente-a.'),
 memory('Protocolo de quatro sinais',['quad:hG@r,tO,sB@l,dP'],['quad:hG@r,sB@l,tO,dP','quad:hG@r,tO,sB@r,dP','quad:hG@r,tO,sB@l,dP','quad:hG@l,tO,sB@l,dP'],2,'Apresente o modelo e as opções no mesmo formato, em duas linhas. Registre localização, elementos e acesso sem inferir capacidade global.'),
 search('Controle de versão do mapa',['quad:tO@l,hG@u,xB@d,dP@r'],['quad:tO@l,hG@u,xB@d,dP@l','quad:tO@l,hG@u,xB@u,dP@r','quad:tO@l,hG@u,xB@d,dP@r','quad:hG@u,tO@l,xB@d,dP@r'],2,'Registre o método de comparação se observável. Não cronometre nem derive índice de velocidade.'),
 concept('Decisão sob uma condição','Uma atividade só pode começar depois de confirmada a autorização. A autorização ainda não chegou. Qual ação respeita a condição?',['Começar e confirmar depois','Aguardar a confirmação antes de começar','Cancelar independentemente de haver autorização'],1,'Observe o entendimento de condição necessária no contexto. Não pontue a leitura ou a fala.')]];
const $=id=>document.getElementById(id), E=(tag,t)=>Object.assign(document.createElement(tag),{textContent:t||''});
const metas=['code','age','band','access','nextStep'], keys=['support','actor','result','note'];
keys.push('stage');const form=()=>Object.fromEntries(keys.map(k=>[k,''])); let idx=0, drafts={}, entries={}, currentView='', selection=null, step=0, build=[];
const useBand=()=>Number($('band').value), bandFor=n=>Number.isInteger(n)&&n>=72&&n<=215?Math.floor((n-72)/36):null;
const bandLabels=['6–8','9–11','12–14','15–17'];
const id=()=>useBand()+'-'+idx, spec=()=>tasks[useBand()][idx], itemDraft=()=>drafts[id()]??=form();
function decode(code){if(code.startsWith('text:'))return {n:code.slice(5),text:true};if(code==='arrR'||code==='arrL')return {n:code==='arrR'?'seta para a direita':'seta para a esquerda',arrow:code};if(code.startsWith('pair:')||code.startsWith('quad:'))return {n:code.split(':')[1].split(',').map(x=>decode(x).n).join(', '),parts:code.split(':')[1].split(','),quad:code.startsWith('quad:')};if(code==='gap')return {n:'espaço vazio'};const [shape,ink]=code;const pos=(code.match(/@([udlrm])/)||[])[1], scale=Number((code.match(/:([\d.]+)/)||[])[1]||1);const where={u:'em cima',d:'embaixo',l:'à esquerda',r:'à direita',m:'no centro'};return {shape,ink,pos,scale,n:names[shape]+' '+names[ink]+(scale<1?' pequeno':'')+(pos?', ponto '+where[pos]:'')};}
const NS='http://www.w3.org/2000/svg';
function svg(code){const prop=decode(code), out=document.createElementNS(NS,'svg');out.setAttribute('viewBox','0 0 100 76');out.setAttribute('aria-hidden','true');out.setAttribute('focusable','false');
 if(prop.arrow){out.innerHTML='<path d="M22 38H76M58 20l18 18-18 18" fill="none" stroke="var(--np-stim-5)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" '+(prop.arrow==='arrL'?'transform="translate(100) scale(-1 1)"':'')+'/>';return out;}
 if(prop.parts){prop.parts.forEach((x,i)=>{const q=svg(x),cols=prop.quad?2:prop.parts.length,w=100/cols,h=prop.quad?38:76;q.setAttribute('x',i%cols*w);q.setAttribute('y',Math.floor(i/cols)*h);q.setAttribute('width',w);q.setAttribute('height',h);out.append(q);});return out;}
 if(!prop.shape){out.innerHTML='<rect x="14" y="7" width="72" height="62" rx="12" fill="none" stroke="var(--np-stim-6)" stroke-width="3" stroke-dasharray="6 5"/>';return out;}
 const pts={u:[50,27],d:[50,50],l:[40,38],r:[60,38],m:[50,38]};let d=pts[prop.pos];
 out.innerHTML='<g transform="translate(50 38) scale('+prop.scale+') translate(-50 -38)" fill="'+colors[prop.ink]+'">'+defs[prop.shape]+(d?'<circle cx="'+d[0]+'" cy="'+d[1]+'" r="5" fill="var(--np-stim-7)" stroke="var(--np-stim-8)" stroke-width="1.5"/>':'')+'</g>';return out}
function clearSelection(){if(selection)selection.setAttribute('aria-pressed','false');selection=null;}
function tiles(holder,codes,interactive){const p=$(holder);p.replaceChildren();codes.forEach((code,i)=>{const tile=E(interactive?'button':'div');tile.className='tile';if(code.startsWith('text:')){tile.append(E('span',decode(code).n));tile.classList?.add('textCard');}else tile.append(svg(code));if(interactive){tile.type='button';tile.setAttribute('aria-label','Cartão '+(i+1)+': '+decode(code).n);tile.setAttribute('aria-pressed','false');tile.onclick=()=>{const same=selection===tile;clearSelection();if(!same){selection=tile;tile.setAttribute('aria-pressed','true')}};}else{tile.setAttribute('role','img');tile.setAttribute('aria-label',decode(code).n);}p.append(tile)});}
function map(){const m=$('map');m.replaceChildren();tasks[useBand()].forEach((t,i)=>{const b=E('button',(i+1)+'. '+t[0]);b.type='button';if(i===idx)b.setAttribute('aria-current','true');b.onclick=()=>{idx=i;draw()};m.append(b)});}
function validity(d){const m=spec()[9];if(m==='memory'&&d.result!=='Sem oportunidade'&&d.stage!=='Reconhecer sem modelo visível')return 'Identifique a fase de reconhecimento sem o modelo.';if(m!=='memory'&&d.stage)return 'Esta missão não tem fase de reconhecimento; escolha Sem fases.';if(!d.support||!d.result)return 'Escolha uma oportunidade e um desfecho.';if((d.support==='Sem oportunidade')!==(d.result==='Sem oportunidade'))return 'Use “Sem oportunidade” nos dois campos, ou registre a oportunidade que aconteceu.';if(d.result==='Sem oportunidade'&&d.actor)return 'Sem oportunidade não deve ter respondente indicado.';if(['Resolveu como proposto','Tentou outra estratégia','Explorou sem concluir nesta tentativa'].includes(d.result)&&(!d.actor||['Adulto respondeu sem indicação clara','Autoria ou intenção indefinida'].includes(d.actor)))return 'Não atribua uma resposta à criança sem indicação identificável; use Inconclusivo.';if(d.result!=='Sem oportunidade'&&!d.note.trim())return 'Descreva o que observou e em qual condição.';return '';}
function records(){const root=$('attempts');root.replaceChildren();(entries[id()]||[]).forEach((x,i)=>{const d=E('div');d.className='attempt';d.append(E('strong','Tentativa '+(i+1)+' · '+x.result),E('div',x.support+(x.actor?' · '+x.actor:'')),E('div',x.note));const b=E('button','Remover tentativa '+(i+1));b.onclick=async ()=>{if(await npActivityConfirm('Remover somente esta tentativa?')){entries[id()].splice(i,1);records();report();}};d.append(b);root.append(d)});}
function report(){
 const age=bandFor(Number($('age').value))!==null?$('age').value+' meses':'idade não registrada no escopo de 72 a 215 meses';
 const lines=['OFICINA DE DESCOBERTAS · 6 A 17 ANOS','Roteiro autoral não validado. Sem QI, normas, escore ou inferência diagnóstica.','Código: '+($('code').value||'não informado')+' | '+age,'Acesso habitual: '+($('access').value||'não informado')];
 if(Number($('age').value)>=204&&Number($('age').value)<=215)lines.push('Aos 17 anos: fora da faixa oficial do WISC‑V; atividade autoral exploratória.');
 let total=0;
 tasks.forEach((row,b)=>row.forEach((x,i)=>{const list=entries[b+'-'+i]||[];if(list.length){lines.push('',bandLabels[b]+' anos · missão '+(i+1)+' · '+x[0]+' ('+x[1]+')');list.forEach((a,j)=>{total++;lines.push('Tentativa '+(j+1)+' · '+(a.stage?a.stage+' · ':'')+a.support+' · '+a.result+(a.actor?' · '+a.actor:'')+(a.note?' | '+a.note:''));if(a.support==='Modelo da estratégia ou solução')lines.push('Ação após demonstração; não equivale a resolução independente.');});}}));
 if(!total)lines.push('','Nenhuma tentativa registrada; isso não é um achado negativo.');
 if(Object.values(drafts).some(d=>keys.some(k=>d[k])))lines.push('','Há rascunho não registrado, excluído do resumo.');
 lines.push('','Próxima oportunidade/ajuste: '+($('nextStep').value||'não registrado'));$('report').value=lines.join('\n');
}
function ageHint(){const n=Number($('age').value),k=bandFor(n);$('ageHint').textContent=k===null?($('age').value?'Informe uma idade inteira entre 72 e 215 meses.':'A faixa organiza a missão, não define desempenho esperado.'):(n>=204?'17 anos: fora da faixa oficial do WISC‑V. Use apenas como observação autoral.':'Faixa sugerida pela idade; ajuste conforme acesso e familiaridade.');}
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
 if(!mode||mode==='concept'){$('cue').textContent=t[5];tiles('targets',t[6],false);tiles('choices',t[7],true);return;}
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
