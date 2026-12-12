"use strict";
const domains=["Motricidade fina","Motricidade grossa","Marcha e mobilidade","Postura e tônus","Força funcional"];
const data=[
["0–5 meses","Bebê acordado e confortável. Observe com o cuidador perto, sustentação de cabeça conforme necessário e superfície firme no chão.",[
["Mãos no campo de visão","Observe se aproxima as mãos do centro do corpo ou do rosto. Se estiver interessado, apresente brinquedo grande, leve e seguro ao alcance, sem forçar a preensão.","Abertura das mãos, direção do alcance e espontaneidade de cada lado."],
["Movimento no tapete","Em posição habitual e segura, observe movimentos livres de braços, pernas, cabeça e tronco. De bruços, somente acordado, supervisionado e quando a posição já for tolerada.","Variedade, simetria e tempo em que sustenta a posição de forma confortável."],
["Mobilidade pré-marcha","No tapete, observe como muda a orientação da cabeça e do corpo ao acompanhar a voz do cuidador.","Lado para o qual dirige o corpo, se o tronco acompanha e se houve ajuda. Não se provoca marcha."],
["Alinhamento em repouso e em ação","Observe cabeça, tronco e membros antes e durante o interesse pelo brinquedo, sem mobilizar articulações.","Apoio usado, posição do corpo, variação com vigília e choro. Isso não mede tônus passivo."],
["Movimentos contra a gravidade","Observe se braços ou pernas se elevam espontaneamente no tapete e como voltam à superfície.","Lado, amplitude aparente e repetição espontânea, sem carga. Isso não quantifica força."]]],
["6–11 meses","Use brinquedos grandes, inteiros e sem peças soltas. Deixe a criança partir da posição que tolera; não a coloque em pé para cumprir a atividade.",[
["Trocar o objeto de mão","Ofereça argola grossa ou bloco grande no centro e deixe que explore e transfira se quiser.","Mão que inicia, transferência, soltura e se a outra mão estabiliza."],
["Alcançar perto do corpo","Em postura que já utiliza no chão, ofereça brinquedo perto de um lado; repita do outro na mesma condição, se houver interesse.","Apoio das mãos, rotação do tronco e retorno à posição inicial."],
["Seu jeito de chegar","Observe a forma habitual de aproximar-se de um brinquedo no chão, quando já se desloca espontaneamente.","Estratégia, direções e participação dos lados. Rolar, arrastar e engatinhar não são exigências da atividade."],
["Base na posição escolhida","Observe cabeça e tronco enquanto olha e alcança, com o apoio habitual.","Base de apoio, alinhamento e ajuste ao alcance; não classifique tônus pela posição."],
["Apoiar e liberar a mão","Se já usa o apoio das mãos no tapete, observe quando libera uma para o brinquedo próximo.","Distribuição de apoio, diferença entre os lados e sinais de fadiga; sem interpretar como graduação de força."]]],
["12–23 meses","Escolha um ambiente livre de obstáculos. Mantenha a ajuda e o dispositivo usuais. Sem peças pequenas ou tarefas acima da altura do chão.",[
["Blocos dentro do pote","Ofereça recipiente aberto e blocos grandes. Mostre a ação uma vez apenas se a instrução não bastar.","Alcance, abertura da mão ao soltar e uso da outra mão para segurar o pote."],
["Do chão ao brinquedo","Deixe um brinquedo no tapete e observe como a criança muda de posição para alcançá-lo, usando o apoio que já conhece.","Ordem dos movimentos, equilíbrio no retorno e apoio pedido ou oferecido."],
["Entre dois lugares familiares","Se a criança já anda ou usa andador, observe trecho curto, plano, com supervisão próxima. Se ainda não anda, descreva o deslocamento habitual.","Início, base aparente, apoios, alcance de cada perna e mudança de direção, sem comparar com idade normativa."],
["Tronco com as mãos livres","Na brincadeira sentada, veja como o tronco se organiza ao encaixar um objeto à frente.","Em que momento apoia a mão, inclina ou recupera a posição; não traduza isso em tônus."],
["Colocar e tirar","Com as mãos, eleva um brinquedo leve do tapete à caixa baixa, se já faz esse gesto.","Amplitude observada, lado, compensações e pausas. Não acrescente peso."]]],
["2–3 anos","Instruções de um passo, com demonstração breve quando necessário. Tarefas sem cronômetro e sem pressão para imitar.",[
["Peças grandes e rabiscos","Escolha inserir uma peça grande na abertura ou fazer marcas com giz grosso lavável.","Preensão, controle da soltura, pressão aparente no papel e mão que estabiliza o material."],
["Bola rolando","Sentados no tapete, adulto e criança rolam uma bola leve um para o outro, a curta distância.","Alcance, coordenação de mãos e tronco, ajuste quando a bola chega de outro lado."],
["Pé no caminho livre","Se já anda, siga com ela até um brinquedo em piso plano e acompanhe uma curva larga.","Base, contato aparente dos pés, balanço dos braços, apoio e estabilidade na curva."],
["Apoio ao brincar","Observe como distribui o peso sentada ao pegar e devolver a bola, sem alongar ou corrigir a postura.","Inclinação, base, ajustes e diferenças entre lados na mesma condição."],
["Transportar o que já usa","A criança pode levar um brinquedo leve e familiar até uma caixa baixa, apenas se o deslocamento estiver estável.","Uso de uma ou duas mãos, organização do tronco e se pediu ajuda, sem usar o resultado como medida de força."]]],
["4–5 anos","Explique em brincadeira. Use cadeira e mesa compatíveis com o tamanho da criança e sem assento instável.",[
["Um caminho no papel","Peça para traçar um caminho curto e largo ligando duas figuras. Se desenho for pouco familiar, ofereça atividade de encaixe.","Traço dentro e fora do caminho, pressão aparente, apoio do antebraço e posição do papel."],
["Pegar e devolver a bola","Sentada ou em pé se estável, devolve bola macia de curta distância, sem correr atrás.","Tempo de preparo, uso das duas mãos e ajustes de tronco para pegar e soltar."],
["Passeio com parada","Em piso plano e livre, caminhe com a criança até um local indicado e pare antes de retornar.","Mudança entre andar e parar, simetria aparente e passos na curva; mantenha a mesma ajuda."],
["Postura na mesa e na bola","Compare como se organiza sentada ao desenhar e ao manejar a bola no tapete, com apoio registrado.","Se cruza o centro do corpo, sustenta a postura ou usa apoio nas duas tarefas. São condições distintas."],
["Levantar de assento habitual","Observe levantar de uma cadeira firme, com pés apoiados, somente se for movimento habitual e seguro.","Se apoia as mãos, como transfere o peso e se há dor ou cansaço. Não repita até fadiga."]]],
["6–9 anos","Atividades de sala e recreio, sem confundir produção escrita, leitura, compreensão e desempenho motor. Pode substituir escrita por tarefa manual familiar.",[
["Copiar um trajeto, manusear o estojo","Faça cópia de formas simples com modelo ao lado, ou abra o estojo e organize lápis na mesa.","Registro do gesto, reposicionamento do papel, precisão e uso da mão auxiliar; não julgue ortografia."],
["Mirar um alvo próximo","A partir de posição estável, lance bola macia para alvo baixo, sem corrida e sem saltos.","Preparação, coordenação mão–tronco, ajuste da direção e ajuda usada."],
["Ir e voltar em ritmo habitual","Observe saída, trecho curto plano e volta em curva aberta, com supervisão conforme risco.","Regularidade dos passos, posição dos pés, balanço dos braços, dor e necessidade de apoio."],
["Ajustar o tronco à tarefa","Na mesa, observe enquanto alcança um objeto ao lado e retorna à posição de trabalho.","Base e inclinação, apoio de mão ou antebraço, simetria na mesma condição. Não infira tônus."],
["Sentar, levantar e arrumar","Use uma cadeira firme, da altura habitual, e material leve da própria mesa, quando seguro.","Transferência de peso, recurso às mãos e compensações. Registre dor e esforço referido sem graduar força."]]],
["10–13 anos","Pergunte qual atividade da escola, esporte ou rotina importa para a pessoa. Evite comparar com colegas e não solicite esforço máximo.",[
["Fecho, nó ou montagem simples","Peça que escolha abrir um fecho familiar, fazer um nó habitual ou montar poucas peças em uma mesa.","Coordenação entre mãos, precisão, sequência, pausas e ajuda; registre se a tarefa era conhecida."],
["Sequência curta com bola","Em posição estável, organize uma sequência simples: receber uma bola macia e direcioná-la a um alvo próximo.","Separar entendimento da sequência de coordenação e equilíbrio. Se mudar a ajuda, registrar."],
["Um trajeto conhecido","Observe percurso curto, plano, com curva ampla e parada em ponto combinado. Use o dispositivo habitual, se houver.","Início, ritmo espontâneo, simetria, estratégia de curva e queixa. Sem pressa ou obstáculos."],
["Alinhamento ao alcançar e voltar","Observe em tarefa sentada e conhecida, com a altura da mesa e dos pés registrada.","Mudança do tronco, apoio dos membros superiores e assimetria persistente na mesma posição; sem inferir tônus."],
["Manusear material cotidiano leve","Transfira um objeto leve entre duas superfícies próximas e de altura confortável, sem cargas extras.","Lado que sustenta, compensação, pausas e limitação referida. Não é dinamometria."]]],
["14–19 anos","Use tarefas compatíveis com interesses e autonomia. Combine antes apoios, privacidade, calçado e limites.",[
["Uma tarefa de precisão escolhida","Organizar objetos, manusear fecho ou escrever trecho breve são opções; escolha uma que já faça.","Ajustes de pega, controle de abertura e soltura, uso das mãos e queixa, sem confundir destreza com treino."],
["Mover e reorganizar","Escolha deslocar-se para uma bancada livre e ali reorganizar objetos leves, com sequência breve e sem obstáculos.","Transições, ajustes de tronco, tempo espontâneo e condição de apoio. Use versão sentada quando adequado."],
["Mobilidade que usa no dia a dia","Observe trecho regular e curva ampla com calçado, órtese ou dispositivo habitual.","Contato aparente, comprimento relativo dos passos, estabilidade e desconforto. Se usa cadeira, descreva mobilidade com ela, sem tentar classificar marcha."],
["Postura funcional na bancada","Durante uma tarefa escolhida, observe variação de posição, uso de apoio e alinhamento do tronco.","Em qual momento o ajuste ocorre e se é diferente entre lados, sem concluir sobre resistência passiva."],
["Transferência funcional habitual","Observe sentar e levantar, ou transferência que já execute com segurança e apoio habitual.","Estratégia, compensação, dor, cansaço e ajuda. Não acrescente resistência."]]],
["20+ anos","Recorte adulto de observação funcional, sem referência normativa. Escolha contexto de autonomia, ocupação ou lazer informado pela pessoa.",[
["Objetos da rotina","Manipule chaves grandes, organize um fecho habitual ou transfira documentos sobre a mesa, à escolha.","Pinça, manipulação dentro da mão quando observável, soltura, coordenação bimanual e ajustes."],
["Uma transição da rotina","Da cadeira habitual a uma bancada próxima, ou atividade equivalente adaptada, quando houver segurança.","Organização da sequência, apoios, postura durante a transição e dificuldade referida."],
["Corredor livre e curva aberta","Observe deslocamento em piso regular, no ritmo e com os recursos habituais.","Início, regularidade aparente, simetria, curva, dor ou pausas. Se não andar, descreva a forma efetiva de deslocamento."],
["Apoios durante uma tarefa conhecida","Em posição habitual, observe como ajusta a postura para trazer um objeto leve à sua frente.","Apoio, alinhamento, qualidade do movimento e relação com dor ou posição relatada, sem graduar tônus."],
["Mover um objeto leve","Passe um objeto leve e familiar entre dois lugares próximos, com opção de permanecer sentado.","Compensações, lado escolhido, esforço e tolerância. Força formal, se indicada, fica para exame presencial."]]]
];
const ages=document.getElementById("ages");
const cards=document.getElementById("routes");
function draw(i){
 const [band,note,items]=data[i];
 Array.from(ages.children).forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
 document.getElementById("band-name").textContent=band;
 document.getElementById("band-note").textContent=note;
 cards.replaceChildren(...items.map(([title,doit,observe],j)=>{
  const card=document.createElement("article");card.className="card";
  const k=document.createElement("div");k.className="kicker";k.textContent=String(j+1).padStart(2,"0")+" · "+domains[j];
  const h=document.createElement("h3");h.textContent=title;
  const p=document.createElement("p");const b=document.createElement("b");b.textContent="Proponha: ";p.append(b,doit);
  const q=document.createElement("p");const s=document.createElement("b");s.textContent="Registre: ";q.append(s,observe);
  card.append(k,h,p,q);return card;
 }));
}
data.forEach(([band],i)=>{
 const b=document.createElement("button");b.type="button";b.className="age";b.dataset.band=band;b.textContent=band;b.setAttribute("aria-controls","routes");b.addEventListener("click",()=>draw(i));ages.append(b);
});
draw(0);
