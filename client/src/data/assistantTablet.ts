// Atividades descritivas autorais. As idades organizam a interface; não são normas.
export const tabletVersion = "tablet-1.0";
type Kind = "team" | "scene" | "draw" | "choice" | "order";
export type TabletTask = {
  id: string; kind: Kind; title: string; say: string; art: string[];
  how: string; observe: string; limit: string;
};
const t = (id:string, kind:Kind, title:string, say:string, art:string[], how:string, observe:string, limit:string): TabletTask =>
  ({id, kind, title, say, art, how, observe, limit});
export const tabletTasks: Record<string, readonly [TabletTask, TabletTask]> = {
  "Nascimento a 27 dias": [
    t("n01","team","Presença do cuidador","Fique como está. Diga olá uma vez, em tom habitual.",["Rosto","Pausa"],"Tablet voltado só para a equipe. Observe no colo habitual, sem mudar a posição nem acordar.","Descreva o estado antes da voz e se houve abertura dos olhos, movimento ou nenhuma mudança visível.","Não mede audição, acuidade visual ou resposta neurológica."),
    t("n02","team","Mãos em repouso","Vamos observar sem tocar.",["Mão","Pausa"],"Se as mãos já estiverem visíveis, observe em repouso. Não abra os punhos.","Registre posição e movimentos espontâneos, com o lado apenas se estiver claro.","Não avalia tônus, força nem reflexo de preensão."),
  ],
  "28 dias a 2 meses": [
    t("b01","team","Uma voz, uma pausa","Oi. Agora vamos esperar.",["Voz","Pausa"],"Cuidador fala uma vez quando o bebê estiver confortável. Não use o som do tablet.","Anote a direção inicial do rosto e eventuais mudanças na pausa.","Sem mudança visível não é falha auditiva."),
    t("b02","team","Pés em movimento livre","Não precisamos mover os pés.",["Pés","Pausa"],"Se já estiverem visíveis, observe na posição habitual. Não retire roupa nem toque para provocar.","Descreva o movimento espontâneo, de um lado ou dos dois, se visível.","Não compara força, reflexos ou amplitude articular."),
  ],
  "3 a 5 meses": [
    t("c01","team","Rosto à frente","Estou aqui.",["Rosto","Olhar"],"Cuidador permanece à frente, sem reposicionar a cabeça. Use a tela apenas como guia.","Descreva se o olhar já estava voltado para o rosto ou mudou durante o convite.","Não equivale a testar seguimento ocular, visão ou campo visual."),
    t("c02","team","Sorriso e intervalo","Oi, tudo bem? Vamos dar um tempo.",["Sorriso","Pausa"],"Use uma expressão habitual do cuidador e aguarde; não insista se houver cansaço.","Descreva expressão, vocalização ou desvio, na ordem em que apareceram.","Não classifica reciprocidade social por um episódio."),
  ],
  "6 a 8 meses": [
    t("d01","team","Mãos do cuidador","Quer ver minha mão?",["Mão","Olhar"],"Com o apoio habitual, o cuidador mantém a própria mão visível em distância confortável; sem conduzir o braço.","Anote olhar, movimento do braço ou mudança de posição, se espontâneos.","Não substitui alcançar, agarrar ou transferir um brinquedo."),
    t("d02","team","Troca de sons","Ouvi você.",["Voz","Pausa"],"Quando houver som espontâneo, o cuidador pode repeti-lo uma vez em volume habitual e fazer pausa.","Anote o som inicial, a ação do adulto e a reação seguinte.","Não mede audição, linguagem ou discriminação fonêmica."),
  ],
  "9 a 11 meses": [
    t("e01","team","Escolher uma cantiga","Você prefere esta ou aquela?",["Voz","Escolha"],"O cuidador oferece duas cantigas conhecidas pela própria voz, sem reproduzir som no tablet.","Registre gesto, olhar ou vocalização, com o contexto; se ambíguo, não marque escolha.","Não equivale à escolha entre dois objetos visíveis."),
    t("e02","team","Tchau e pausa","Tchau!",["Mão","Pausa"],"Cuidador mostra o aceno habitual uma vez. Não segure a mão da criança.","Descreva se houve gesto, olhar, som ou nenhuma mudança visível.","Não use o gesto isolado como marco cumprido ou ausente."),
  ],
  "12 a 14 meses": [
    t("f01","team","Mão aparece e espera","Olha aqui.",["Mão","Olhar"],"Cuidador abre a própria mão à vista e espera. A criança pode não se envolver.","Descreva o olhar, aproximação espontânea ou recusa, e o que o adulto fez.","Não substitui colocar um objeto dentro de um recipiente."),
    t("f02","team","Do rosto ao gesto","Quer olhar comigo?",["Rosto","Mão"],"Cuidador sinaliza com a própria mão uma vez, sem pegar a mão da criança.","Registre a direção do olhar, se clara, antes e depois do gesto.","Um olhar não comprova atenção compartilhada."),
  ],
  "15 a 17 meses": [
    t("g01","team","Turno de gestos","Minha vez. Você quer continuar?",["Mão","Pausa"],"Cuidador faz um gesto simples, como acenar, e abre espaço para o próximo turno.","Registre se houve gesto diferente, imitação, som ou interrupção.","Não substitui rolar ou devolver uma bola."),
    t("g02","team","Escolha entre gestos","Qual você quer que eu faça de novo?",["Sorriso","Mão"],"Cuidador oferece dois gestos familiares, um de cada vez; não repete em sequência insistente.","Registre como a criança sinalizou se queria repetir e se foi necessário explicitá-lo.","Não use o resultado para pontuar linguagem."),
  ],
  "18 a 23 meses": [
    t("h01","team","Gesto inteiro","Pode mostrar do seu jeito?",["Mão","Rosto"],"Adulto demonstra uma ação curta com as próprias mãos, sem guiar a criança.","Descreva movimento ou som observado antes e depois da demonstração.","Não substitui encaixe, coordenação fina com peças ou imitação padronizada."),
    t("h02","team","Onde está minha mão?","Pode mostrar onde está a minha mão?",["Rosto","Mão"],"A tela fica com a equipe. Faça um convite único e aceite apontar, olhar claro ou falar.","Descreva o que indicou e qualquer pista dada.","Não substitui compreensão de figuras nem avaliação formal de linguagem."),
  ],
  "2 anos": [
    t("i01","scene","Uma cena para cuidar","O personagem quer descansar. O que você faria?",["Rosto","Abrigo","Lua"],"Apresente personagem e cenário, um de cada vez. Aceite gesto, fala ou CAA.","Anote o que propôs e se apareceu após uma pista.","Responder a uma cena não é o mesmo que brincar de faz de conta com um boneco."),
    t("i02","draw","Minha marca","Quer deixar uma marca do seu jeito?",["Marca"],"Mostre a área vazia. Pode tocar, riscar com o dedo, indicar onde fazer ou passar.","Descreva marcas visíveis, quem tocou e o apoio recebido.","Não avalia preensão do lápis nem escrita."),
  ],
  "3 anos": [
    t("j01","draw","Traço de referência","Este é um traço reto. Quer fazer um do seu jeito?",["Linha"],"Mostre o traço de referência; ofereça a área vazia ao lado. Não guie a mão.","Registre o traço observado e se o modelo foi reapresentado.","As marcas digitais não substituem desenho com lápis."),
    t("j02","choice","Escolher um passeio","Para onde o personagem vai primeiro?",["Praça","Casa"],"Mostre ambos os destinos; aceite toque, olhar inequívoco, indicação ou fala.","Anote o destino indicado e como a criança comunicou a escolha.","Não há destino correto; uma escolha não mede flexibilidade."),
  ],
  "4 anos": [
    t("k01","scene","Dois desenhos, uma história","Que história dá para imaginar com estas figuras?",["Garrafa","Copo"],"Mostre as duas cenas progressivamente. Não dê modelo de história; deixe voltar à anterior se pedir.","Descreva relação entre as figuras se expressa, e a pista recebida.","Não é teste padronizado de narrativa ou pragmática."),
    t("k02","draw","Reto ou ondulado","Qual destes traços você quer tentar?",["Linha","Onda"],"Mantenha as duas referências visíveis; aceite indicar em vez de copiar.","Anote qual escolheu, o que desenhou ou indicou e o suporte.","Não conclua dificuldade grafomotora a partir de um traço."),
  ],
  "5 anos": [
    t("l01","draw","Desenho em dois turnos","Eu começo ou você prefere começar?",["Marca"],"Use uma área compartilhada. Cada pessoa pode marcar ou passar; avise antes de alternar.","Anote quem começou, o que aconteceu na troca e se quis retomar.","Não use turnos como escore social."),
    t("l02","order","Mochila de passeio","O que você levaria primeiro e o que viria depois?",["Garrafa","Livro","Pipa"],"Indique até dois cartões, por toque ou verbalmente. Não dê feedback de acerto.","Registre a ordem proposta e a justificativa, se surgir.","A ordem não tem gabarito e não mede autonomia na vida real."),
  ],
  "6 a 8 anos": [
    t("m01","draw","Escolher um caminho","Escolha um caminho e me mostre como seguir.",["Trajeto"],"A área tem dois caminhos desenhados. Pode riscar com o dedo ou indicar a rota.","Anote onde começou, se mudou de direção e qual ajuda pediu.","Não equivale a um labirinto normatizado; mão, tela e experiência interferem."),
    t("m02","choice","Uma notícia inventada","Escolha uma figura para começar uma notícia inventada, ou escolha outro tema.",["Sol","Livro","Pipa"],"A figura é um ponto de partida, não uma exigência. Aceite gesto, fala, CAA ou pausa.","Descreva como começou a contar e quais apoios foram usados.","Não pontue leitura, memória ou qualidade da linguagem."),
  ],
  "9 a 11 anos": [
    t("o01","scene","Ensinar um jogo inventado","O personagem tem três cartões. Como você ensinaria uma regra simples?",["Jogo","Regra","Turno"],"Passe uma cena por vez conforme a pessoa pedir. Não sugira a regra.","Anote se apresentou uma regra inicial e como esclareceu o exemplo.","Não infere função executiva a partir de uma explicação isolada."),
    t("o02","order","Organizar uma entrega escolar","Qual seria seu primeiro passo? E o seguinte?",["Ler","Organizar","Revisar"],"Mostre as três ações juntas. Aceite uma ação diferente das figuras.","Registre a ordem e, se espontâneo, o motivo da escolha.","Escolaridade, compreensão e familiaridade mudam a resposta."),
  ],
  "12 a 14 anos": [
    t("p01","choice","Escolher como responder","Você prefere falar, indicar, escrever na CAA ou passar?",["Falar","Indicar","Passar"],"Mostre as opções e respeite outra forma preferida. Não peça conteúdo pessoal.","Registre a modalidade escolhida e se mudou durante a atividade.","Não é medida de competência comunicativa."),
    t("p02","order","Planejar um intervalo","Num intervalo fictício, o que faria primeiro e depois?",["Descanso","Conversa","Atividade"],"Mostre os três cartões; pode escolher dois, indicar outra ação ou interromper.","Anote as etapas e o apoio, sem rotular a lógica.","Preferências não medem maturidade, humor ou adaptação."),
  ],
  "15 a 17 anos": [
    t("q01","order","Primeiro dia fictício","Que dois passos ajudariam alguém a se localizar no primeiro dia?",["Mapa","Horário","Pedir ajuda"],"A pessoa pode selecionar cartões ou elaborar a própria sequência. Não solicite detalhes reais.","Descreva passos expressos e o suporte que escolheu.","Não mede independência ou capacidade escolar."),
    t("q02","scene","Comparar dois formatos","Em texto ou ouvido: qual versão ajudaria mais a começar?",["Texto","Voz"],"Use a mesma frase: “Escolha um símbolo e explique o motivo.” Leia em tom habitual; não grave voz.","Anote a preferência e a razão, se quiser explicar.","Preferência não é diagnóstico de processamento ou aprendizagem."),
  ],
  "18 a 19 anos": [
    t("r01","order","Preparar um compromisso inventado","O que você faria antes de sair para uma oficina fictícia?",["Horário","Mapa","Checklist"],"Use cartões, fala ou CAA. Não peça endereço, horários reais ou outras informações pessoais.","Registre ordem e ajustes propostos, com o meio de resposta.","Não avalia capacidade civil, função executiva global ou autonomia real."),
    t("r02","choice","Pedir uma explicação diferente","Como você prefere que eu explique: exemplo, passos curtos ou de outro jeito?",["Exemplo","Passos","Outra forma"],"Mostre as opções. Se for escolhido um formato, reapresente uma instrução neutra nesse formato.","Anote o ajuste solicitado e se a pessoa quis continuar.","Não interprete pedir esclarecimento como déficit."),
  ],
};
