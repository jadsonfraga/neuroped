// Atividades autorais de observação, não padronizadas; não são normas por idade.
export const tabletIcons = [
  "person", "baby", "eye", "hand", "foot", "voice", "pause", "smile", "wave", "ball", "blocks",
  "book", "dog", "moon", "basket", "left", "right", "home", "tree", "line", "curve", "bottle", "cup",
  "pen", "bag", "sun", "kite", "map", "puzzle", "note", "talk", "group", "clock", "calendar", "door",
] as const;
export type TabletIcon = typeof tabletIcons[number];
type Frame = { caption: string; icons: readonly TabletIcon[] };
export type TabletExamCard = {
  title: string; prepare: string; say: string; observe: string; limit: string;
  audience: "adult" | "participant"; frames: readonly [Frame, Frame, ...Frame[]]; draw?: boolean;
};
const frame = (caption: string, ...icons: TabletIcon[]): Frame => ({ caption, icons });
const create = (audience: TabletExamCard["audience"]) =>
  (title: string, prepare: string, say: string, observe: string, limit: string,
    frames: TabletExamCard["frames"], draw = false): TabletExamCard => ({ title, prepare, say, observe, limit, audience, frames, draw });

const adult = create("adult");
const screen = create("participant");
type Pair = readonly [TabletExamCard, TabletExamCard];
export const tabletExamCards: Record<string, Pair> = {
  "Nascimento a 27 dias": [
    adult("Uma voz familiar", "A tela fica com a equipe. Mantenha o recém-nascido no colo habitual, sem acordá-lo e sem reposicionar sua cabeça.", "Pode falar com ele como costuma falar?", "Se estiver desperto, descreva o estado antes, a fala do cuidador e a reação visível, se houver.", "Esta observação não examina audição, visão ou reflexos neonatais.", [
      frame("Bebê confortável com o cuidador.", "person", "baby"),
      frame("O cuidador fala uma vez, em tom habitual.", "voice", "baby"),
      frame("A equipe espera, sem repetir o estímulo.", "pause", "eye"),
    ]),
    adult("Mãos no colo", "Sem tocar, abrir a mão ou remover a roupa, observe apenas o que já estiver visível na posição habitual.", "Vamos só observar um instante.", "Descreva se alguma mão se moveu espontaneamente e qual lado realmente estava visível.", "Não mede força, simetria provocada, tônus ou reflexo de preensão.", [
      frame("Observe no colo habitual.", "baby", "eye"),
      frame("Registre apenas o lado que estava visível.", "hand", "note"),
    ]),
  ],
  "28 dias a 2 meses": [
    adult("Olá e um silêncio", "Não apresente a tela ao bebê. Se estiver acordado e confortável, mantenha o cuidador à frente onde já está.", "Diga um oi e espere um pouquinho.", "Anote a direção do olhar antes e depois e qualquer vocalização espontânea, sem repetir para provocar.", "Mudança de olhar nesta situação não comprova acuidade ou localização sonora.", [
      frame("O cuidador fala em tom habitual.", "person", "voice"),
      frame("Faça uma pausa e observe o que muda.", "pause", "eye"),
    ]),
    adult("Pés no campo de visão", "Observe somente se os pés já estiverem à vista. Não tire o bebê do colo nem tente fazê-lo chutar.", "Deixe que ele continue à vontade.", "Descreva um movimento espontâneo, o lado visível e se o restante ficou encoberto.", "Sem estímulo ou mudança de posição; não conclua sobre tônus, marcha ou simetria ausente.", [
      frame("Bebê no apoio que já usava.", "baby", "person"),
      frame("Pés visíveis? Registre só o movimento observado.", "foot", "note"),
    ]),
  ],
  "3 a 5 meses": [
    adult("O rosto na conversa", "O cuidador permanece na posição habitual. A equipe usa o tablet como instrução, sem exibir imagem para o bebê.", "Oi, eu estou aqui.", "Se houver reação, escreva se mudou o olhar, a expressão ou a vocalização após a fala.", "Não há teste de campo visual, acuidade ou rastreio auditivo.", [
      frame("Cuidador à frente, sem mover a cabeça do bebê.", "person", "baby"),
      frame("Uma fala breve; depois, tempo para reagir.", "voice", "pause"),
    ]),
    adult("Uma mão perto do rosto", "Em vez de pano, o cuidador mantém a mão perto do próprio rosto, sem aproximá-la do bebê ou tocar.", "Olha aqui, se quiser.", "Anote se houve mudança de olhar ou expressão; pare se o bebê virar o rosto ou se incomodar.", "A reação aos gestos não equivale a procurar um objeto ou seguir um alvo clínico.", [
      frame("Mão parada junto ao rosto do cuidador.", "hand", "person"),
      frame("Espere sem aproximar, repetir ou tocar.", "pause", "eye"),
    ]),
  ],
  "6 a 8 meses": [
    adult("Gesto ao alcance do olhar", "Com apoio habitual, o cuidador pode levantar a própria mão uma vez, sem oferecer objeto e sem solicitar alcance.", "Quer ver o que eu fiz?", "Descreva olhar, sorriso ou gesto se ocorrerem; registre se a criança já olhava naquela direção.", "Não avalia alcançar, transferir ou manipular um brinquedo, nem controle de tronco.", [
      frame("Mantenha o apoio habitual, sem reposicionar.", "baby", "person"),
      frame("Um gesto breve da própria mão, sem toque.", "wave", "pause"),
    ]),
    adult("Turno de voz", "Se a criança vocalizar, o cuidador pode imitar o som uma vez em voz baixa; o tablet fica com a equipe.", "Ouvi você.", "Separe o som inicial, a reação do cuidador e o que aconteceu na pausa.", "Sem vocalização inicial, deixe sem oportunidade; a atividade não avalia audição ou linguagem global.", [
      frame("O cuidador espera um som espontâneo.", "baby", "pause"),
      frame("Se houve som, repete uma vez e pausa.", "voice", "pause"),
    ]),
  ],
  "9 a 11 meses": [
    adult("Dois gestos do cuidador", "Sem brinquedos, o cuidador, se a criança estiver receptiva, oferece mão aberta e aceno em momentos distintos.", "Quer ver mais um gesto?", "Anote para qual gesto olhou ou reagiu e em que ordem, sem interpretar a reação como escolha estável.", "Não equivale a escolher entre dois brinquedos reais nem a examinar alcance.", [
      frame("Mostre uma mão aberta.", "person", "hand"),
      frame("Em outro momento, faça um aceno habitual.", "person", "wave"),
    ]),
    adult("Tchau e pausa", "Use um aceno familiar de despedida uma vez. Não conduza a mão da criança e não exija que ela copie.", "Diga tchau uma vez.", "Descreva se a reação foi antes ou depois do gesto e se o cuidador acrescentou uma fala.", "Um gesto isolado não demonstra reciprocidade estável nem exclui dificuldades em outros ambientes.", [
      frame("O cuidador faz seu aceno habitual.", "person", "wave"),
      frame("Aguarde sem pedir que a criança repita.", "pause", "eye"),
    ]),
  ],
  "12 a 14 meses": [
    adult("Bola e cesto no roteiro", "A animação mostra o material apenas à equipe. Sem objetos, convide a observar a mão do cuidador se abrindo; não solicite encaixe.", "Vou abrir minha mão. Quer olhar?", "Descreva se voltou o olhar ou indicou o gesto; registre expressamente que não houve bola ou cesto na aplicação.", "Colocar a bola no cesto, preensão e soltura dirigidas ficam não avaliados.", [
      frame("Exemplo ilustrado para o adulto: bola perto do cesto.", "ball", "basket"),
      frame("Na aplicação sem objetos, mostre só a mão aberta.", "person", "hand"),
    ]),
    adult("História contada na voz", "A figura serve de lembrete para a equipe; o cuidador faz um som ou diz uma frase familiar, sem mostrar tela ou livro.", "O cachorro fez au-au.", "Anote se respondeu pelo meio habitual, voltou a atenção ou seguiu em outra atividade.", "Não observa virar páginas, localizar imagens ou nomear figuras.", [
      frame("A equipe vê o desenho, sem mostrá-lo à criança.", "book", "dog"),
      frame("O cuidador conta a cena de memória e espera.", "voice", "pause"),
    ]),
  ],
  "15 a 17 meses": [
    adult("É a vez de quem?", "Sem bola, o cuidador oferece um turno de voz ou gesto e faz uma pausa, sem pedir que a criança se levante.", "Minha vez... quer a sua?", "Descreva início, continuidade ou encerramento da troca, inclusive mudança de direção do olhar.", "Não observa rolar, segurar ou devolver uma bola, nem coordenação bilateral.", [
      frame("Um gesto do cuidador pode começar a troca.", "person", "hand"),
      frame("Tempo para a vez da criança, sem condução.", "pause", "baby"),
    ]),
    adult("O gesto e a pausa", "Use apenas um cuidador. Ele faz um gesto conhecido junto ao próprio rosto uma vez e espera, sem pedir uma escolha.", "Quer me mostrar de outro jeito?", "Descreva como respondeu ou seguiu fazendo outra coisa; diferencie o que ocorreu antes e depois do gesto.", "Não equivale à escolha de objetos e não permite inferir reconhecimento sem outras observações.", [
      frame("O cuidador faz um gesto conhecido, sem tocar.", "person", "hand"),
      frame("Uma pausa deixa espaço para a reação da criança.", "eye", "pause"),
    ]),
  ],
  "18 a 23 meses": [
    adult("Gesto de pôr junto", "A equipe vê a animação; o cuidador pode juntar as próprias mãos uma vez, sem pedir encaixe ou tocar na criança.", "Vou juntar minhas mãos.", "Se houver interesse, anote se observou ou tentou gesto próprio e se precisou de repetição.", "Encaixe, orientação de peças e motricidade fina com objetos ficam não avaliados.", [
      frame("Exemplo para a equipe: duas peças desenhadas.", "blocks", "puzzle"),
      frame("Para a criança: apenas um gesto do cuidador.", "person", "hand"),
    ]),
    adult("Quem fez au-au?", "Use a figura no roteiro do adulto, sem mostrá-la. O cuidador pode contar uma frase curta sobre um animal conhecido.", "O cachorro fez au-au. Quer me contar o que ouviu?", "Anote palavra, gesto, som ou continuidade espontânea; não complete a resposta.", "Sem figuras à criança, a atividade não avalia localizar o cachorro no livro ou reconhecimento visual.", [
      frame("O desenho lembra a cena à equipe.", "dog", "book"),
      frame("Conte uma vez e aceite qualquer modo de responder.", "voice", "pause"),
    ]),
  ],
  "2 anos": [
    screen("Um personagem vai descansar", "Aponte o desenho de um personagem e a lua sem sugerir a ação seguinte. Use fala curta e deixe a criança tocar ou indicar.", "Onde ele poderia descansar?", "Registre como indicou, o que propôs e se o adulto movimentou ou nomeou a figura.", "Não observa manipular boneco, vestir, cobrir ou realizar a ação física.", [
      frame("Aqui está nosso personagem.", "person", "moon"),
      frame("A casa é uma ideia. Pode inventar outra.", "home", "moon"),
    ]),
    screen("Minha marca no tablet", "Abra a prancha limpa sem tocar primeiro. Aceite gesto, toque opcional ou passar.", "Quer fazer uma marca sua aqui?", "Anote se a marca foi espontânea, depois de convite ou depois de ver demonstração.", "Rabiscar com o dedo não avalia pega, força, pressão ou escrita com lápis.", [
      frame("A tela está livre para sua marca.", "hand", "line"),
      frame("Você pode mostrar sem tocar ou fazer uma pausa.", "eye", "pause"),
    ], true),
  ],
  "3 anos": [
    screen("Um risco de referência", "Mostre um traço simples e deixe a prancha livre. Não guie a mão nem corrija a forma.", "Quer fazer um risco parecido ou do seu jeito?", "Descreva a marca, o suporte e se pediu que mostrasse novamente.", "A aproximação do traço é observação de tela, não avaliação da pega do giz ou controle gráfico em papel.", [
      frame("Olhe um risco simples.", "line"),
      frame("Agora há espaço para tentar do seu jeito.", "hand", "pen"),
    ], true),
    screen("Dois lugares para passear", "Apresente casa e árvore juntas, sem mover a figura nem indicar a primeira escolha.", "Por onde nosso personagem começa?", "Registre a direção indicada e o meio de resposta. Se o adulto interpretou um olhar, diga que foi interpretação.", "Não avalia manuseio de boneco nem orientação espacial fora da cena apresentada.", [
      frame("Nosso personagem pode começar em dois lugares.", "person", "map"),
      frame("Uma casa e uma árvore: mostre o destino, se quiser.", "home", "tree"),
    ]),
  ],
  "4 anos": [
    screen("Inventar com garrafa e copo", "Abra os dois desenhos lado a lado. Não modele servir, beber ou outra resposta possível.", "Que história você inventa com esses dois desenhos?", "Anote a ação contada ou mostrada e se precisou que nomeasse a figura.", "Uma narrativa ilustrada não avalia servir líquidos ou controlar o copo.", [
      frame("Veja uma garrafa e um copo.", "bottle", "cup"),
      frame("As duas figuras continuam disponíveis para inventar.", "bottle", "cup", "talk"),
    ]),
    screen("Reto ou ondulado", "Mostre ambos os traços. Ofereça desenho com dedo ou indicação sem toque; passe se não quiser.", "Qual traço você quer tentar?", "Registre qual escolheu e o que realmente fez no tablet, sem atribuir erro de coordenação.", "Não avalia a pega ou a precisão com lápis, nem define marco esperado.", [
      frame("Compare estes dois traços.", "line", "curve"),
      frame("Faça o traço na prancha só se quiser.", "hand", "pen"),
    ], true),
  ],
  "5 anos": [
    screen("Desenho em turnos", "Combine que cada pessoa pode acrescentar uma marca ou passar. Desenhem de fato na mesma prancha, se for possível.", "Quem prefere começar?", "Descreva como iniciou, aguardou, passou a vez ou retomou e se a regra foi lembrada.", "Não use a espera como medida global de atenção, e o dedo não informa pega.", [
      frame("Combinar quem começa já faz parte da brincadeira.", "person", "person"),
      frame("Cada pessoa pode desenhar uma marca ou passar.", "pen", "pause"),
    ], true),
    screen("Objetos da mochila", "Mostre as figuras juntas. O adulto não indica uma ordem certa nem precisa pegar uma mochila real.", "O que colocaria primeiro? Pode mostrar ou contar.", "Descreva a ordem ou a preferência oferecida, e se explicou espontaneamente.", "Ordenar figuras não garante organizar ou manusear os objetos em uma situação real.", [
      frame("Veja uma mochila, um livro e uma garrafa.", "bag", "book", "bottle"),
      frame("Conte ou indique por onde começaria.", "bag", "talk"),
    ]),
  ],
  "6 a 8 anos": [
    screen("Mapa com dois caminhos", "Ofereça representação simples de duas rotas e aceite traçar, apontar ou descrever; nenhuma rota é certa.", "Escolha uma rota e me mostre como seguir.", "Registre a rota indicada, mudança de ideia e apoios dados durante a proposta.", "Não avalia marchar, equilíbrio, navegar um percurso real ou executar com lápis.", [
      frame("No mapa, escolha a linha reta ou a ondulada.", "map", "line", "curve"),
      frame("Mostre como seguir com gesto, fala ou desenho.", "hand", "talk"),
    ], true),
    screen("Uma manhã inventada", "Mostre três pistas opcionais. Proponha manhã inventada, sem pedir que conte situações privadas.", "Quer usar uma figura para começar uma história de manhã?", "Descreva como organizou as cenas e se precisou de nomeação ou repetição.", "Narrar usando figuras não equivale a avaliar memória, leitura ou competência narrativa global.", [
      frame("Sol, livro e pipa podem começar a história.", "sun", "book", "kite"),
      frame("Use uma ou nenhuma figura: você escolhe.", "talk", "note"),
    ]),
  ],
  "9 a 11 anos": [
    screen("Ensinar um jogo a alguém novo", "Dê espaço para desenhar ou falar, sem sugerir regra. Pode usar um jogo inventado e não exigir leitura.", "Como você explicaria o começo do jogo para alguém novo?", "Registre o ponto de partida, sequência e algum esclarecimento que ofereceu quando perguntou.", "Uma explicação curta não define memória de trabalho, atenção global ou desempenho escolar.", [
      frame("Duas pessoas e um jogo novo para uma delas.", "group", "puzzle"),
      frame("Mostre a ideia com desenho, fala ou gesto.", "pen", "talk"),
    ], true),
    screen("Organizar uma tarefa fictícia", "Use as imagens de mochila, lápis e livro sem apresentá-las como passos obrigatórios.", "Qual seria o primeiro passo? Pode indicar outra ideia.", "Anote escolha, justificativa se oferecida e mediação; preserve respostas diferentes.", "Não presume organização de materiais na escola nem mede planejamento fora da tarefa.", [
      frame("Escolha entre as três imagens, se forem úteis.", "bag", "pen", "book"),
      frame("Diga ou indique por onde começaria.", "talk", "note"),
    ]),
  ],
  "12 a 14 anos": [
    screen("Escolher seu modo de responder", "Apresente opções equivalentes de fala, indicação, escrita na prancha ou passar. Reserve privacidade e não peça relato íntimo.", "Como prefere responder nesta atividade?", "Anote a modalidade escolhida e se mudou depois de ver as opções.", "Uma preferência nesta situação não é medida de capacidade comunicativa ou escrita.", [
      frame("Você pode falar, desenhar ou indicar.", "talk", "pen", "hand"),
      frame("Também é possível fazer uma pausa ou passar.", "pause", "door"),
    ], true),
    screen("Dois passos no intervalo", "Use uma situação imaginária, sem perguntar onde estuda. Marque dois espaços na prancha apenas se pedir apoio.", "Num intervalo imaginário, o que faria antes e depois?", "Registre a ordem apresentada e se usou desenho, opção apontada ou apoio verbal.", "A ordem na tela não demonstra planejamento em tempo real ou adaptação em ambiente escolar.", [
      frame("Primeira ideia para um intervalo fictício.", "clock", "note"),
      frame("O que poderia vir depois? Não há uma única ordem.", "clock", "right", "note"),
    ], true),
  ],
  "15 a 17 anos": [
    screen("Orientar alguém no primeiro dia", "Use somente um primeiro dia fictício e preserve a opção de responder sem escrever.", "Que dois passos você sugeriria a alguém que chega?", "Anote quais passos propôs e se precisou de uma pergunta adicional para organizá-los.", "Não conclua sobre memória, maturidade ou autonomia geral a partir de uma resposta.", [
      frame("Uma pessoa chega a um local novo.", "person", "door"),
      frame("Pense em dois passos para orientar a chegada.", "note", "right", "note"),
    ], true),
    screen("Uma instrução, dois formatos", "Mantenha a mesma frase nos dois formatos; leia sem explicar nem mudar palavras, apenas se a pessoa aceitar.", "Imagine um parque. Escolha onde começar e mostre a sua escolha.", "Diferencie o que houve por leitura e por escuta. Registre a preferência declarada e, se oferecida, a razão.", "Preferência não equivale a superioridade de compreensão ou a resultado de audição/leitura.", [
      frame("Imagine um parque. Escolha onde começar e mostre a sua escolha.", "note", "map"),
      frame("A equipe pode ler em voz alta a mesma instrução.", "voice", "map"),
    ]),
  ],
  "18 a 19 anos": [
    screen("Compromisso fictício em duas etapas", "Use um compromisso imaginário e peça que omita horários, nomes, locais e contatos reais. A prancha é opcional.", "O que você prepararia antes de sair?", "Registre a sequência apresentada e descreva a ajuda utilizada, sem importar dados pessoais.", "A sequência nesta cena não mede capacidade para cumprir compromissos reais por conta própria.", [
      frame("Imagine que há um compromisso no calendário.", "calendar", "clock"),
      frame("O que preparar primeiro? O que pode vir depois?", "bag", "right", "door"),
    ], true),
    screen("Pedir que expliquem de outro jeito", "Use a frase do convite sem sugerir uma resposta. Combine que a pessoa pode pedir explicação ou parar.", "Imagine que vai ensinar uma brincadeira. Mostre por onde começaria.", "Se pediu outro formato, registre o que pediu, o que foi oferecido e se resolveu prosseguir.", "Não pedir esclarecimento nesta oportunidade não demonstra falta dessa habilidade.", [
      frame("Uma instrução curta para uma situação inventada.", "note", "talk"),
      frame("Se preferir, peça outro modo de explicar.", "talk", "voice", "pen"),
    ]),
  ],
};

export function tabletReviewLines(card: TabletExamCard, lines: readonly string[]): string[] {
  return lines.length ? [
    card.audience === "adult" ? "Modo tablet: recurso apenas para a equipe; observação com o cuidador." : "Modo tablet: proposta virtual, registro observacional.",
    ...lines,
    "Limite da atividade: " + card.limit,
  ] : [];
}
