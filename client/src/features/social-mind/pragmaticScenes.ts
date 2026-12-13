// Cenas animadas de pragmática por faixa etária (ordem do Dr. Jadson, 12/12/2026).
//
// CONTEÚDO APROVADO PARA PILOTO pelo Dr. Jadson em 13/12/2026 (enredos, alvos
// pragmáticos por idade e perguntas). Aprovação clínica não é validação
// psicométrica: não é norma validada, não gera escore e não
// diagnostica. Compreender a cena é registrado como indício de pragmática
// minimamente preservada para a faixa — observação estruturada para o médico.
// Não compreender nesta oportunidade não conclui déficit isoladamente.
import { socialMindAgeBands } from "@shared/social-mind-contract";

export const PRAGMATIC_SCENES_VERSION = "pragmatica-cenas-1.1-proposta-48";
export const PRAGMATIC_SCENES_APPROVAL = "aprovada-piloto-2026-12-13" as const;

/**
 * Piloto ligado por padrão no build de produção (ordem do Dr. Jadson,
 * 13/12/2026). Reversível sem novo código: VITE_PRAGMATICA_CENAS="0" (ou
 * "false") no build desliga; "1"/"true" ligam em qualquer ambiente. Fora de
 * produção e sem flag explícita, permanece desligado.
 */
export function pragmaticScenesEnabled(value: unknown, production = false): boolean {
  if (value === "0" || value === "false") return false;
  if (value === "1" || value === "true") return true;
  return production === true;
}

/**
 * Tela da criança só a partir de 24 meses e em cena não mediada. Abaixo de
 * 24 meses a observação é mediada pelo cuidador, sem estímulo digital ao bebê.
 */
export function pragmaticChildScreenAllowed(
  scene: Pick<PragmaticScene, "mediated" | "minMonths">,
): boolean {
  return !scene.mediated && scene.minMonths >= 24;
}

/** Animação de cada tempo da cena, executada em SVG/CSS no próprio app. */
export type SceneAction =
  | "point" | "reach" | "wave" | "give" | "hide" | "turn-away" | "laugh"
  | "shrug" | "think" | "speak" | "wait" | "help" | "rain" | "phone" | "group";

export interface SceneBeat {
  /** Legenda narrada/mostrada à criança neste tempo da cena. */
  caption: string;
  action: SceneAction;
  /** Símbolo no balão de fala/pensamento, sem texto clínico. */
  bubble?: string;
}

export interface PragmaticScene {
  id: string;
  minMonths: number;
  maxMonths: number;
  title: string;
  /** Alvo pragmático da faixa (painel da assistente; nunca na tela da criança). */
  target: string;
  /** 12–23 meses: observação mediada pelo cuidador, sem estímulo direto ao bebê. */
  mediated: boolean;
  beats: readonly SceneBeat[];
  /** Roteiro literal para a assistente perguntar ao fim da cena. */
  question: string;
  followUps: readonly string[];
  /** O que conta como compreensão nesta cena (só painel da assistente). */
  expectedUnderstanding: string;
  approval: typeof PRAGMATIC_SCENES_APPROVAL;
}

type SceneSeed = Omit<PragmaticScene, "minMonths" | "maxMonths" | "approval">;

const seeds: Record<number, readonly [SceneSeed, SceneSeed]> = {
  12: [
    {
      id: "pc-12-aviao", title: "Olha o avião!", mediated: true,
      target: "Atenção compartilhada: seguir e compartilhar o olhar para o mesmo foco.",
      beats: [
        { caption: "A cuidadora e o bebê estão no quintal.", action: "wave" },
        { caption: "Um avião passa lá no céu.", action: "point", bubble: "✈" },
        { caption: "A cuidadora aponta e olha para o avião.", action: "point", bubble: "!" },
        { caption: "Ela olha de volta para o bebê, sorrindo.", action: "laugh", bubble: "♥" },
      ],
      question: "Pergunte ao cuidador: o bebê seguiu o olhar ou o apontar? Ele olhou de volta para compartilhar?",
      followUps: ["Ele apontou para mostrar alguma coisa?", "Ele alternou o olhar entre o objeto e você?"],
      expectedUnderstanding: "Segue o apontar/olhar, alterna o olhar ou aponta para compartilhar o interesse.",
    },
    {
      id: "pc-12-bolha", title: "A bolha longe", mediated: true,
      target: "Intenção comunicativa: pedir com gesto, olhar ou vocalização dirigida ao adulto.",
      beats: [
        { caption: "Uma bolha de sabão flutua perto do bebê.", action: "reach", bubble: "○" },
        { caption: "A bolha sobe e fica longe da mão dele.", action: "reach" },
        { caption: "O cuidador está ao lado, olhando.", action: "wait" },
        { caption: "O cuidador sopra outra bolha bem pertinho.", action: "laugh", bubble: "○" },
      ],
      question: "Pergunte ao cuidador: o bebê pediu ajuda ou outra bolha? Como ele pediu?",
      followUps: ["Ele olhou para você esperando ajuda?", "Ele vocalizou, apontou ou estendeu a mão para pedir?"],
      expectedUnderstanding: "Dirige gesto, olhar ou som ao adulto para pedir, esperando a resposta dele.",
    },
  ],
  24: [
    {
      id: "pc-24-caixa", title: "A caixa que não abre", mediated: false,
      target: "Pedir ajuda: reconhecer que não consegue sozinho e chamar o outro.",
      beats: [
        { caption: "Lia quer o brinquedo dentro da caixa.", action: "reach", bubble: "★" },
        { caption: "Ela puxa a tampa… e não abre.", action: "shrug", bubble: "?" },
        { caption: "Lia olha para o adulto e mostra a caixa.", action: "give", bubble: "!" },
        { caption: "O adulto abre e Lia pega o brinquedo.", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O que a Lia fez quando não conseguiu abrir a caixa?",
      followUps: ["Por que ela mostrou a caixa para o adulto?", "O que você faria se não conseguisse abrir?"],
      expectedUnderstanding: "Conta que Lia pediu ajuda ao adulto porque não conseguia abrir sozinha.",
    },
    {
      id: "pc-24-chapeu", title: "Não quero o chapéu!", mediated: false,
      target: "Recusa e brincadeira: dizer não e perceber a brincadeira do outro.",
      beats: [
        { caption: "O adulto coloca um chapéu engraçado no Theo.", action: "give", bubble: "🎩" },
        { caption: "Theo tira o chapéu e balança a cabeça: não!", action: "turn-away", bubble: "✕" },
        { caption: "O adulto coloca o chapéu nele mesmo e faz careta.", action: "laugh" },
        { caption: "Theo ri e coloca o chapéu no adulto de novo.", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Por que o Theo tirou o chapéu? E por que ele riu depois?",
      followUps: ["O Theo estava bravo ou brincando?", "Como você sabe?"],
      expectedUnderstanding: "Percebe a recusa do Theo e que depois virou brincadeira compartilhada.",
    },
  ],
  36: [
    {
      id: "pc-36-bola", title: "Minha vez, sua vez", mediated: false,
      target: "Turnos de conversa e de brincadeira: esperar e passar a vez.",
      beats: [
        { caption: "Bia joga a bola para o Rafa.", action: "give", bubble: "●" },
        { caption: "Rafa segura a bola e espera Bia olhar.", action: "wait" },
        { caption: "Rafa joga a bola de volta para Bia.", action: "give", bubble: "●" },
        { caption: "Agora Bia espera a vez dela sorrindo.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? Como eles brincaram com a bola?",
      followUps: ["O que acontece se um deles não devolver a bola?", "Por que esperar a vez é importante na brincadeira?"],
      expectedUnderstanding: "Descreve a troca de turnos: um joga, o outro espera e devolve.",
    },
    {
      id: "pc-36-troca", title: "Troca comigo?", mediated: false,
      target: "Negociar e pedir: propor troca em vez de tomar.",
      beats: [
        { caption: "Caio quer o carrinho vermelho do amigo.", action: "reach", bubble: "🚗" },
        { caption: "Caio mostra o carrinho azul dele.", action: "give", bubble: "?" },
        { caption: "O amigo pensa um pouquinho…", action: "think", bubble: "…" },
        { caption: "Eles trocam os carrinhos e brincam juntos.", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O que o Caio fez para brincar com o carrinho vermelho?",
      followUps: ["Ele tomou o carrinho ou pediu?", "O que você diria para pedir uma troca?"],
      expectedUnderstanding: "Conta que Caio propôs uma troca e esperou o amigo aceitar.",
    },
  ],
  48: [
    {
      id: "pc-48-presente", title: "O presente escondido", mediated: false,
      target: "Inferência de intenção: perceber que o outro quer fazer surpresa.",
      beats: [
        { caption: "Duda esconde uma caixinha atrás das costas.", action: "hide", bubble: "🎁" },
        { caption: "A mãe pergunta: o que você tem aí?", action: "speak", bubble: "?" },
        { caption: "Duda sorri e diz: nadaaa…", action: "shrug", bubble: "♪" },
        { caption: "Duda entrega a caixinha: surpresa!", action: "give", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Por que a Duda disse “nada” se tinha uma caixinha?",
      followUps: ["Ela estava mentindo para enganar ou fazendo surpresa?", "Como você percebeu?"],
      expectedUnderstanding: "Infere a intenção de surpresa e distingue da mentira para enganar.",
    },
    {
      id: "pc-48-banana", title: "Alô, banana!", mediated: false,
      target: "Faz de conta e humor: entender a brincadeira simbólica.",
      beats: [
        { caption: "Enzo pega uma banana e põe na orelha.", action: "phone", bubble: "🍌" },
        { caption: "Ele diz: alô? Quem fala?", action: "speak", bubble: "♪" },
        { caption: "A amiga ri e responde com uma cenoura.", action: "laugh", bubble: "🥕" },
        { caption: "Os dois conversam rindo no telefone de fruta.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? A banana é um telefone de verdade?",
      followUps: ["Por que eles estão rindo?", "O que mais pode virar telefone na brincadeira?"],
      expectedUnderstanding: "Reconhece o faz de conta compartilhado e o humor da cena.",
    },
  ],
  60: [
    {
      id: "pc-60-nuvens", title: "Cabeça nas nuvens", mediated: false,
      target: "Linguagem figurada simples: sentido não literal de uma expressão.",
      beats: [
        { caption: "Felipe olha pela janela, pensando longe.", action: "think", bubble: "☁" },
        { caption: "A professora chama: Felipe? Felipe!", action: "speak", bubble: "!" },
        { caption: "Ela sorri: você está com a cabeça nas nuvens!", action: "point", bubble: "☁" },
        { caption: "Felipe ri e volta a prestar atenção.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? A cabeça do Felipe estava nas nuvens de verdade?",
      followUps: ["O que a professora quis dizer?", "Quando você fica “com a cabeça nas nuvens”?"],
      expectedUnderstanding: "Explica que a expressão quer dizer distraído, pensando em outra coisa.",
    },
    {
      id: "pc-60-biblioteca", title: "Fala baixinho", mediated: false,
      target: "Adequação ao contexto: ajustar volume e jeito de falar ao lugar.",
      beats: [
        { caption: "Gabi entra na biblioteca falando alto.", action: "speak", bubble: "!!" },
        { caption: "As pessoas olham e fazem: shhh…", action: "wait", bubble: "🤫" },
        { caption: "Gabi percebe e cochicha com a amiga.", action: "speak", bubble: "…" },
        { caption: "Elas leem juntas em silêncio.", action: "laugh", bubble: "📖" },
      ],
      question: "Você entendeu o que aconteceu? Por que a Gabi começou a cochichar?",
      followUps: ["Onde pode falar alto? E onde precisa falar baixinho?", "Como ela percebeu que devia mudar?"],
      expectedUnderstanding: "Liga a mudança de volume à regra do lugar e à reação das pessoas.",
    },
  ],
  72: [
    {
      id: "pc-72-chuva", title: "Que legal, chuva!", mediated: false,
      target: "Ironia simples: dizer o contrário do que se sente, com pista do contexto.",
      beats: [
        { caption: "Hoje era o dia do passeio no parque.", action: "wave", bubble: "☀" },
        { caption: "De repente, começa a chover forte.", action: "rain", bubble: "🌧" },
        { caption: "Heitor olha a chuva e diz: que legal, chuva!", action: "shrug", bubble: "…" },
        { caption: "Ele guarda a mochila, chateado.", action: "turn-away" },
      ],
      question: "Você entendeu o que aconteceu? O Heitor achou a chuva legal de verdade?",
      followUps: ["Como você sabe o que ele sentiu?", "Por que ele disse o contrário?"],
      expectedUnderstanding: "Percebe a ironia: ele está chateado e disse o contrário do que sente.",
    },
    {
      id: "pc-72-frio", title: "Está frio aqui…", mediated: false,
      target: "Pedido indireto: entender o que o outro quer sem pedir diretamente.",
      beats: [
        { caption: "A janela está aberta e entra vento gelado.", action: "rain", bubble: "❄" },
        { caption: "A avó abraça os braços e diz: está frio aqui…", action: "speak", bubble: "…" },
        { caption: "Igor olha para a janela aberta.", action: "point", bubble: "!" },
        { caption: "Igor fecha a janela e a avó agradece.", action: "help", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? A avó só estava falando do frio ou queria alguma coisa?",
      followUps: ["Como o Igor percebeu?", "Que outro jeito indireto de pedir você conhece?"],
      expectedUnderstanding: "Infere o pedido indireto de fechar a janela a partir da fala e do contexto.",
    },
  ],
  84: [
    {
      id: "pc-84-desenho", title: "Que desenho… diferente", mediated: false,
      target: "Elogio duvidoso e sarcasmo leve: ler tom e expressão além das palavras.",
      beats: [
        { caption: "Júlia mostra o desenho que fez com capricho.", action: "give", bubble: "🎨" },
        { caption: "O colega olha de lado e diz: que desenho… diferente.", action: "turn-away", bubble: "…" },
        { caption: "Júlia abaixa o desenho, sem graça.", action: "wait" },
        { caption: "Outra colega diz: eu gostei das cores!", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O colega gostou do desenho de verdade?",
      followUps: ["O que entregou o que ele pensava: as palavras ou o jeito?", "Como a Júlia se sentiu?"],
      expectedUnderstanding: "Distingue o elogio duvidoso do elogio sincero usando tom, pausa e expressão.",
    },
    {
      id: "pc-84-recado", title: "O recado pela metade", mediated: false,
      target: "Inferência por contexto: completar informação que falta na conversa.",
      beats: [
        { caption: "Kaique diz: amanhã não esquece de trazer aquilo!", action: "speak", bubble: "!" },
        { caption: "A amiga pergunta: aquilo o quê?", action: "shrug", bubble: "?" },
        { caption: "Kaique lembra: o livro da biblioteca!", action: "think", bubble: "📖" },
        { caption: "A amiga anota para não esquecer.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? Por que a amiga não entendeu o recado no começo?",
      followUps: ["O que faltava na primeira fala do Kaique?", "Como ele consertou a conversa?"],
      expectedUnderstanding: "Percebe a referência vaga e o reparo quando ele especifica o objeto.",
    },
  ],
  96: [
    {
      id: "pc-96-professora", title: "Dois jeitos de pedir", mediated: false,
      target: "Adequação ao interlocutor: mudar o registro conforme com quem se fala.",
      beats: [
        { caption: "Lara quer sair um pouco da sala.", action: "wait", bubble: "🚪" },
        { caption: "Para a professora: posso ir ao banheiro, por favor?", action: "speak", bubble: "…" },
        { caption: "No recreio, para a amiga: bora, me espera aí!", action: "wave", bubble: "♪" },
        { caption: "A amiga espera e elas saem juntas.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? Por que a Lara falou de um jeito com a professora e de outro com a amiga?",
      followUps: ["O que mudaria se ela falasse igual com as duas?", "Com quem você fala mais formal? E mais solto?"],
      expectedUnderstanding: "Explica a adequação de registro ao interlocutor e à situação.",
    },
    {
      id: "pc-96-tempestade", title: "Depois da tempestade", mediated: false,
      target: "Linguagem figurada: provérbio simples aplicado a uma situação.",
      beats: [
        { caption: "O time perdeu o jogo e todos ficaram tristes.", action: "turn-away", bubble: "🌧" },
        { caption: "O treinador diz: depois da tempestade vem a calmaria.", action: "speak", bubble: "☀" },
        { caption: "No treino seguinte, o time joga melhor.", action: "group", bubble: "★" },
        { caption: "Eles comemoram a vitória juntos.", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O que o treinador quis dizer com “depois da tempestade vem a calmaria”?",
      followUps: ["Ele estava falando do tempo de verdade?", "Em que outra situação esse ditado serve?"],
      expectedUnderstanding: "Interpreta o provérbio como consolo: tempos difíceis passam.",
    },
  ],
  120: [
    {
      id: "pc-120-chat", title: "Só que não, né", mediated: false,
      target: "Ironia em conversa escrita: ler intenção sem tom de voz.",
      beats: [
        { caption: "No grupo, avisam: prova surpresa amanhã!", action: "phone", bubble: "!" },
        { caption: "Miguel responde: perfeito, era tudo que eu queria 🙄", action: "phone", bubble: "…" },
        { caption: "A colega manda: kkkk só que não, né", action: "laugh", bubble: "♪" },
        { caption: "Todos combinam de estudar juntos.", action: "group", bubble: "📚" },
      ],
      question: "Você entendeu o que aconteceu? O Miguel queria mesmo a prova surpresa?",
      followUps: ["Como dá para perceber ironia numa mensagem escrita?", "O emoji ajudou ou confundiu?"],
      expectedUnderstanding: "Lê a ironia na mensagem e o papel do contexto e do emoji.",
    },
    {
      id: "pc-120-reparo", title: "Não foi isso que eu quis dizer", mediated: false,
      target: "Reparo comunicativo: perceber o mal-entendido e corrigir a própria fala.",
      beats: [
        { caption: "Nina diz: seu trabalho ficou… rapidinho, né.", action: "speak", bubble: "…" },
        { caption: "O colega cruza os braços, ofendido.", action: "turn-away" },
        { caption: "Nina percebe: desculpa, quis dizer que você terminou antes do prazo!", action: "help", bubble: "♥" },
        { caption: "O colega relaxa e eles conversam.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? Por que o colega ficou ofendido e o que a Nina fez?",
      followUps: ["A primeira fala podia ser entendida de dois jeitos?", "Como consertar sem piorar?"],
      expectedUnderstanding: "Identifica o duplo sentido, a reação do outro e o reparo com pedido de desculpas.",
    },
  ],
  144: [
    {
      id: "pc-144-entrevista", title: "Na entrevista e no grupo", mediated: false,
      target: "Registro formal e informal: adequação fina ao papel social.",
      beats: [
        { caption: "Otávio vai se apresentar para um estágio.", action: "wait", bubble: "💼" },
        { caption: "Ele diz: bom dia, é um prazer conhecê-la.", action: "speak", bubble: "…" },
        { caption: "Depois, no grupo de amigos: e aí, galera!", action: "group", bubble: "♪" },
        { caption: "Os amigos perguntam como foi.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? Por que o Otávio mudou o jeito de falar?",
      followUps: ["O que aconteceria se ele trocasse os jeitos?", "Quem decide qual registro usar?"],
      expectedUnderstanding: "Relaciona registro, papel social e impressão causada em cada contexto.",
    },
    {
      id: "pc-144-convite", title: "O convite que não veio", mediated: false,
      target: "Inferência social sutil: perceber exclusão e intenções não ditas.",
      beats: [
        { caption: "O grupo combina a festa de sábado no chat.", action: "phone", bubble: "🎉" },
        { caption: "Paula lê tudo, mas ninguém a chama pelo nome.", action: "wait", bubble: "…" },
        { caption: "Uma colega percebe e escreve: Paula, você vem também?", action: "help", bubble: "♥" },
        { caption: "Paula responde feliz e entra na conversa.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? Como a Paula deve ter se sentido antes do convite?",
      followUps: ["O grupo excluiu de propósito ou esqueceu? Como saber?", "O que a colega fez que mudou a cena?"],
      expectedUnderstanding: "Infere sentimentos e intenções possíveis sem concluir certeza sobre o grupo.",
    },
  ],
  168: [
    {
      id: "pc-168-humor", title: "Humor com plateia", mediated: false,
      target: "Ironia e humor fino: perceber quando a piada funciona — e para quem.",
      beats: [
        { caption: "Na apresentação, o projetor falha.", action: "shrug", bubble: "!" },
        { caption: "Rafael diz: a tecnologia adora me testar ao vivo.", action: "speak", bubble: "♪" },
        { caption: "A turma ri e o clima relaxa.", action: "group", bubble: "♥" },
        { caption: "Ele continua a apresentação sem o projetor.", action: "laugh", bubble: "★" },
      ],
      question: "Você entendeu o que aconteceu? Por que a frase do Rafael fez a turma rir?",
      followUps: ["A piada seria igual se ele estivesse bravo?", "Quando humor ajuda e quando atrapalha?"],
      expectedUnderstanding: "Explica o humor como recurso social para aliviar tensão, dependente do contexto.",
    },
    {
      id: "pc-168-negociacao", title: "Negociar o prazo", mediated: false,
      target: "Persuasão e negociação: argumentar considerando o ponto de vista do outro.",
      beats: [
        { caption: "A entrega do trabalho é amanhã e falta metade.", action: "wait", bubble: "⏰" },
        { caption: "Sara diz: se entregarmos na sexta, entregamos completo.", action: "speak", bubble: "…" },
        { caption: "A professora pergunta: e o que garante isso?", action: "think", bubble: "?" },
        { caption: "Sara mostra o plano e elas combinam a sexta.", action: "help", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Como a Sara convenceu a professora?",
      followUps: ["Ela só pediu ou ofereceu algo em troca?", "O que a professora precisava ouvir?"],
      expectedUnderstanding: "Identifica argumento, antecipação da objeção e acordo negociado.",
    },
  ],
  192: [
    {
      id: "pc-192-subtexto", title: "O que não foi dito", mediated: false,
      target: "Subtexto: ler intenções implícitas em conversa adulta.",
      beats: [
        { caption: "No trabalho, Tiago entrega o relatório atrasado.", action: "give", bubble: "📄" },
        { caption: "A chefe diz: interessante o seu conceito de prazo.", action: "speak", bubble: "…" },
        { caption: "Tiago percebe a crítica e pede desculpas.", action: "help" },
        { caption: "Ele propõe um novo cronograma e ela aceita.", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O que a chefe realmente quis dizer?",
      followUps: ["Por que ela não disse diretamente?", "A resposta do Tiago foi adequada? Por quê?"],
      expectedUnderstanding: "Decodifica o subtexto crítico e avalia a reparação profissional.",
    },
    {
      id: "pc-192-adequacao", title: "Mensagem para cada um", mediated: false,
      target: "Adequação profissional e digital: tom, canal e destinatário.",
      beats: [
        { caption: "Vera precisa avisar que vai se atrasar.", action: "phone", bubble: "⏰" },
        { caption: "Para a chefe: bom dia, chegarei 20 minutos depois do previsto.", action: "speak", bubble: "…" },
        { caption: "Para a amiga: vou atrasar um pouquinho, me espera!", action: "phone", bubble: "♪" },
        { caption: "As duas respondem: tudo bem.", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Por que as duas mensagens são diferentes se o aviso é o mesmo?",
      followUps: ["O que mudaria se ela trocasse as mensagens?", "Canal também comunica? Como?"],
      expectedUnderstanding: "Explica adequação de tom e forma ao destinatário e ao canal.",
    },
  ],
};

// Ampliação autorizada pelo Dr. Jadson em 12/12/2026 ("várias animações em
// português, curtas, por faixa etária"): +2 cenas por faixa, 48 no total.
// Mesmo estatuto: conteúdo aprovado para piloto, sem norma/escore.
const extraSeeds: Record<number, readonly [SceneSeed, SceneSeed]> = {
  12: [
    {
      id: "pc-12-cadê", title: "Cadê? Achou!", mediated: true,
      target: "Atenção compartilhada e antecipação social na brincadeira de esconder o rosto.",
      beats: [
        { caption: "A cuidadora cobre o rosto com as mãos.", action: "hide", bubble: "?" },
        { caption: "Ela espera um pouquinho, quietinha.", action: "wait" },
        { caption: "Ela abre as mãos: achou!", action: "laugh", bubble: "♥" },
        { caption: "O bebê olha para ela e sorri de volta.", action: "laugh" },
      ],
      question: "Pergunte ao cuidador: o bebê antecipou a brincadeira? Ele procurou o rosto ou pediu para repetir?",
      followUps: ["Ele riu junto na hora do “achou”?", "Ele tentou puxar as mãos ou vocalizou para continuar?"],
      expectedUnderstanding: "Antecipa, procura o rosto, compartilha o riso ou pede repetição com gesto/som dirigido.",
    },
    {
      id: "pc-12-tchau", title: "Tchau, tchau!", mediated: true,
      target: "Gesto social convencional: imitar e usar o aceno para se despedir.",
      beats: [
        { caption: "A vovó está indo embora e acena da porta.", action: "wave", bubble: "♥" },
        { caption: "O cuidador acena também: tchau, vovó!", action: "wave" },
        { caption: "O bebê olha para a mão do cuidador.", action: "point", bubble: "!" },
        { caption: "A vovó sorri e manda um beijo de longe.", action: "laugh", bubble: "♥" },
      ],
      question: "Pergunte ao cuidador: o bebê acenou, tentou acenar ou respondeu de outro jeito à despedida?",
      followUps: ["Ele imitou o gesto na hora ou depois?", "Ele usa gestos sociais em outras rotinas, como mandar beijo?"],
      expectedUnderstanding: "Responde à despedida com aceno, tentativa de aceno ou gesto social dirigido.",
    },
  ],
  24: [
    {
      id: "pc-24-machucou", title: "Ai, meu joelho!", mediated: false,
      target: "Buscar conforto: mostrar onde dói e procurar o adulto.",
      beats: [
        { caption: "Malu tropeça no tapete e cai sentada.", action: "shrug", bubble: "!" },
        { caption: "Ela segura o joelho e faz beicinho.", action: "wait", bubble: "…" },
        { caption: "Malu estende os braços para o adulto.", action: "reach", bubble: "♥" },
        { caption: "O adulto abraça e ela se acalma.", action: "help", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O que a Malu fez quando se machucou?",
      followUps: ["Por que ela estendeu os braços?", "O que você faz quando se machuca?"],
      expectedUnderstanding: "Conta que Malu procurou o adulto para conforto mostrando onde doía.",
    },
    {
      id: "pc-24-meu", title: "É meu!", mediated: false,
      target: "Posse e protesto: defender o próprio brinquedo com palavras e gesto.",
      beats: [
        { caption: "Nico brinca com o tambor dele.", action: "laugh", bubble: "♪" },
        { caption: "Outra criança tenta pegar o tambor.", action: "reach", bubble: "!" },
        { caption: "Nico abraça o tambor e diz: é meu!", action: "hide", bubble: "✕" },
        { caption: "O adulto traz outro tambor e tocam juntos.", action: "group", bubble: "♪" },
      ],
      question: "Você entendeu o que aconteceu? Por que o Nico abraçou o tambor?",
      followUps: ["Ele bateu ou usou palavras?", "Como terminou a brincadeira?"],
      expectedUnderstanding: "Percebe o protesto de posse e a solução com outro brinquedo para cada um.",
    },
  ],
  36: [
    {
      id: "pc-36-espera", title: "Espera um pouquinho", mediated: false,
      target: "Esperar a vez de falar: perceber que o adulto está ocupado e aguardar sinal.",
      beats: [
        { caption: "Otto quer mostrar o desenho para a mãe.", action: "give", bubble: "🎨" },
        { caption: "A mãe está ao telefone e faz sinal de espera.", action: "phone", bubble: "✋" },
        { caption: "Otto segura o desenho e espera olhando.", action: "wait" },
        { caption: "A mãe desliga e diz: agora mostra!", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Por que o Otto esperou para mostrar o desenho?",
      followUps: ["Como ele soube que era para esperar?", "Esperar foi fácil ou difícil para ele?"],
      expectedUnderstanding: "Liga o sinal da mãe à espera e à retomada da conversa depois.",
    },
    {
      id: "pc-36-consola", title: "Não chora, amigo", mediated: false,
      target: "Empatia inicial: perceber a tristeza do outro e oferecer conforto.",
      beats: [
        { caption: "A torre de blocos da Pati desmorona.", action: "shrug", bubble: "!" },
        { caption: "Pati senta no chão e começa a chorar.", action: "wait", bubble: "…" },
        { caption: "O amigo traz um bloco e diz: a gente monta de novo.", action: "help", bubble: "♥" },
        { caption: "Eles montam a torre juntos, mais alta.", action: "group", bubble: "★" },
      ],
      question: "Você entendeu o que aconteceu? Por que a Pati chorou e o que o amigo fez?",
      followUps: ["Como o amigo percebeu que ela estava triste?", "O que você faria para consolar?"],
      expectedUnderstanding: "Identifica a causa da tristeza e a oferta de ajuda/conforto do amigo.",
    },
  ],
  48: [
    {
      id: "pc-48-segredo", title: "Um segredo bom", mediated: false,
      target: "Segredo e confiança: guardar uma informação para fazer surpresa.",
      beats: [
        { caption: "Ravi sussurra no ouvido da irmã.", action: "speak", bubble: "…" },
        { caption: "Ele diz: é segredo, não conta para a mamãe!", action: "hide", bubble: "🤫" },
        { caption: "A irmã faz sinal de boca fechada.", action: "wait", bubble: "✕" },
        { caption: "No aniversário, eles gritam juntos: surpresa!", action: "group", bubble: "🎉" },
      ],
      question: "Você entendeu o que aconteceu? Por que o Ravi pediu para a irmã não contar?",
      followUps: ["Segredo de surpresa é igual a segredo que faz mal?", "Para quem se conta um segredo que machuca?"],
      expectedUnderstanding: "Entende guardar o segredo da surpresa e distingue de segredo prejudicial.",
    },
    {
      id: "pc-48-fingir", title: "Fingindo dormir", mediated: false,
      target: "Fingimento e leitura do outro: perceber que o outro está fingindo.",
      beats: [
        { caption: "O pai deita no sofá e fecha os olhos.", action: "wait", bubble: "💤" },
        { caption: "Ele ronca bem alto, de brincadeira.", action: "speak", bubble: "♪" },
        { caption: "Sofia cutuca o pai rindo: você está fingindo!", action: "laugh", bubble: "!" },
        { caption: "O pai abre os olhos e faz cócegas nela.", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O pai estava dormindo de verdade?",
      followUps: ["Como a Sofia percebeu o fingimento?", "Fingir de brincadeira é mentir?"],
      expectedUnderstanding: "Reconhece o fingimento lúdico pelas pistas exageradas e pelo riso compartilhado.",
    },
  ],
  60: [
    {
      id: "pc-60-fila", title: "Furar a fila?", mediated: false,
      target: "Regra social e perspectiva do outro: entender por que a fila existe.",
      beats: [
        { caption: "A fila do escorregador está grande.", action: "group", bubble: "…" },
        { caption: "Téo tenta passar na frente de todos.", action: "reach", bubble: "!" },
        { caption: "Uma criança diz: ei, a gente estava esperando!", action: "speak", bubble: "✕" },
        { caption: "Téo volta para o fim da fila e espera.", action: "wait" },
      ],
      question: "Você entendeu o que aconteceu? Por que as crianças reclamaram com o Téo?",
      followUps: ["Como quem esperava se sentiu?", "Existe hora em que passar na frente é certo?"],
      expectedUnderstanding: "Explica a regra da fila pela perspectiva de quem esperava.",
    },
    {
      id: "pc-60-desculpa", title: "Desculpa de verdade", mediated: false,
      target: "Pedido de desculpas: reconhecer o erro e reparar, não só dizer a palavra.",
      beats: [
        { caption: "Uma esbarra e derruba o suco da amiga.", action: "shrug", bubble: "!" },
        { caption: "A amiga olha a roupa molhada, triste.", action: "wait", bubble: "…" },
        { caption: "Uma diz: desculpa, foi sem querer. Vou ajudar a limpar.", action: "help", bubble: "♥" },
        { caption: "Elas limpam juntas e voltam a brincar.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? O que a Uma fez além de dizer desculpa?",
      followUps: ["Dizer desculpa sem ajudar resolve?", "Como a amiga se sentiu no fim?"],
      expectedUnderstanding: "Distingue desculpa com reparação de desculpa só da boca para fora.",
    },
  ],
  72: [
    {
      id: "pc-72-sussurro", title: "O sussurro na sala", mediated: false,
      target: "Inclusão e exclusão: perceber o efeito de segredar na frente de quem ficou de fora.",
      beats: [
        { caption: "Duas amigas sussurram e riem olhando para Vini.", action: "speak", bubble: "…" },
        { caption: "Vini abaixa a cabeça, achando que riem dele.", action: "turn-away" },
        { caption: "Uma amiga percebe e chama: vem cá, era da festa surpresa!", action: "wave", bubble: "🎉" },
        { caption: "Vini sorri aliviado e entra na conversa.", action: "group", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Por que o Vini ficou triste antes de saber do que falavam?",
      followUps: ["As amigas queriam excluir ou foi sem querer?", "O que elas podiam ter feito diferente?"],
      expectedUnderstanding: "Infere o sentimento de exclusão e a reparação ao incluir Vini.",
    },
    {
      id: "pc-72-piada", title: "A piada que machuca", mediated: false,
      target: "Humor e limite: diferenciar piada compartilhada de zombaria.",
      beats: [
        { caption: "Um colega imita o jeito de falar de Xande.", action: "speak", bubble: "♪" },
        { caption: "Alguns riem, mas Xande fica quieto e vermelho.", action: "turn-away", bubble: "…" },
        { caption: "Outra colega diz: isso não é engraçado, para.", action: "help", bubble: "✕" },
        { caption: "O colega pede desculpa e muda de assunto.", action: "wait" },
      ],
      question: "Você entendeu o que aconteceu? Por que a imitação não foi uma piada boa?",
      followUps: ["Quem estava rindo e quem não estava?", "Como saber quando a piada passou do limite?"],
      expectedUnderstanding: "Distingue rir junto de rir de alguém, usando a reação de Xande.",
    },
  ],
  84: [
    {
      id: "pc-84-boato", title: "Ouvi dizer que…", mediated: false,
      target: "Boato e verificação: não repassar o que não se sabe se é verdade.",
      beats: [
        { caption: "No recreio, dizem que Yasmin colou na prova.", action: "group", bubble: "…" },
        { caption: "Um colega pergunta: quem viu? Ninguém sabe.", action: "shrug", bubble: "?" },
        { caption: "Yasmin ouve e fica muito triste.", action: "turn-away" },
        { caption: "O colega diz: sem prova, não vou espalhar.", action: "help", bubble: "✕" },
      ],
      question: "Você entendeu o que aconteceu? Por que o colega decidiu não espalhar a história?",
      followUps: ["O que um boato pode causar mesmo sendo mentira?", "Como verificar antes de contar?"],
      expectedUnderstanding: "Percebe o boato sem fonte, o dano possível e a decisão de não repassar.",
    },
    {
      id: "pc-84-convite2", title: "Não posso, mas queria", mediated: false,
      target: "Recusa educada: dizer não sem magoar e oferecer alternativa.",
      beats: [
        { caption: "Zeca convida o amigo para jogar bola sábado.", action: "wave", bubble: "⚽" },
        { caption: "O amigo lembra que tem compromisso com a família.", action: "think", bubble: "…" },
        { caption: "Ele diz: sábado não posso, mas domingo eu vou!", action: "speak", bubble: "♥" },
        { caption: "Zeca sorri: combinado, domingo!", action: "laugh", bubble: "★" },
      ],
      question: "Você entendeu o que aconteceu? O amigo recusou o convite ou recusou o Zeca?",
      followUps: ["O que a alternativa de domingo comunicou?", "Como recusar sem parecer desinteresse?"],
      expectedUnderstanding: "Distingue recusar o plano de rejeitar a pessoa, pelo cuidado e pela alternativa.",
    },
  ],
  96: [
    {
      id: "pc-96-grupo", title: "O trabalho em grupo", mediated: false,
      target: "Colaboração e crédito: reconhecer a contribuição de cada um.",
      beats: [
        { caption: "O grupo apresenta o cartaz para a turma.", action: "group", bubble: "🎨" },
        { caption: "A professora elogia: que desenho bonito!", action: "point", bubble: "★" },
        { caption: "Alana diz: o desenho foi do Bento, eu fiz o texto.", action: "speak", bubble: "♥" },
        { caption: "Bento sorri e agradece o reconhecimento.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? Por que a Alana corrigiu o elogio da professora?",
      followUps: ["O que aconteceria se ela aceitasse o elogio calada?", "Dar crédito muda o clima do grupo?"],
      expectedUnderstanding: "Entende o reconhecimento justo do trabalho do outro e seu efeito social.",
    },
    {
      id: "pc-96-critica", title: "Crítica que ajuda", mediated: false,
      target: "Feedback construtivo: separar crítica ao trabalho de ataque à pessoa.",
      beats: [
        { caption: "Caio lê o texto dele para a colega.", action: "speak", bubble: "📖" },
        { caption: "Ela diz: o começo está ótimo; o fim ficou confuso.", action: "think", bubble: "…" },
        { caption: "Caio relê o fim e percebe o problema.", action: "point", bubble: "!" },
        { caption: "Ele reescreve e agradece a ajuda.", action: "help", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? A colega criticou o Caio ou o texto dele?",
      followUps: ["O que fez a crítica ser fácil de ouvir?", "Como dar uma crítica sem magoar?"],
      expectedUnderstanding: "Distingue crítica específica ao trabalho de julgamento da pessoa.",
    },
  ],
  120: [
    {
      id: "pc-120-print", title: "O print da conversa", mediated: false,
      target: "Privacidade digital: não compartilhar conversa privada sem permissão.",
      beats: [
        { caption: "Davi conta um segredo para a amiga no chat.", action: "phone", bubble: "…" },
        { caption: "Ela tira print e pensa em mandar ao grupo.", action: "phone", bubble: "!" },
        { caption: "Ela lembra: ele confiou em mim. E apaga o print.", action: "think", bubble: "✕" },
        { caption: "Davi agradece a confiança no dia seguinte.", action: "help", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Por que ela apagou o print?",
      followUps: ["Print de conversa privada é igual a contar o segredo?", "Quando compartilhar pode ser necessário para proteger alguém?"],
      expectedUnderstanding: "Liga confiança, privacidade e a decisão de não compartilhar, com exceção de proteção.",
    },
    {
      id: "pc-120-silencio", title: "O silêncio no grupo", mediated: false,
      target: "Leitura de sinais sociais: interpretar silêncio e mudar de abordagem.",
      beats: [
        { caption: "Elisa conta uma novidade animada no grupo.", action: "group", bubble: "♪" },
        { caption: "Ninguém responde; o clima fica estranho.", action: "wait", bubble: "…" },
        { caption: "Um colega percebe e pergunta: conta mais!", action: "help", bubble: "?" },
        { caption: "Elisa sorri e continua a história.", action: "laugh", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O que o silêncio do grupo comunicou?",
      followUps: ["Silêncio sempre quer dizer desinteresse?", "O que o colega fez para reparar?"],
      expectedUnderstanding: "Interpreta o silêncio como sinal social possível e a reparação pela pergunta.",
    },
  ],
  144: [
    {
      id: "pc-144-limite", title: "Preciso de um tempo", mediated: false,
      target: "Limite pessoal: comunicar necessidade sem romper a relação.",
      beats: [
        { caption: "Fábio está sobrecarregado com mensagens.", action: "phone", bubble: "!!" },
        { caption: "Ele respira e pensa no que dizer.", action: "think", bubble: "…" },
        { caption: "Ele escreve: gosto de conversar, mas hoje preciso descansar.", action: "speak", bubble: "♥" },
        { caption: "A amiga responde: tudo bem, descansa!", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? O Fábio rejeitou a amiga ou cuidou de si?",
      followUps: ["O que na mensagem protegeu a amizade?", "Sumir sem avisar comunicaria o quê?"],
      expectedUnderstanding: "Distingue limite comunicado com cuidado de afastamento silencioso.",
    },
    {
      id: "pc-144-perspectiva", title: "Do outro lado", mediated: false,
      target: "Perspectiva e mediação: ouvir os dois lados antes de julgar.",
      beats: [
        { caption: "Dois colegas brigam pelo mesmo horário de quadra.", action: "group", bubble: "!" },
        { caption: "Gabi ouve um lado da história.", action: "wait", bubble: "…" },
        { caption: "Depois ouve o outro lado, bem diferente.", action: "think", bubble: "?" },
        { caption: "Ela propõe dividir o horário e eles aceitam.", action: "help", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Por que ouvir os dois lados mudou a solução?",
      followUps: ["Cada um estava mentindo ou vendo parte da história?", "Mediar é tomar partido?"],
      expectedUnderstanding: "Entende perspectivas parciais e mediação sem tomar partido.",
    },
  ],
  168: [
    {
      id: "pc-168-reputacao", title: "A foto fora de contexto", mediated: false,
      target: "Contexto e reputação: como recortes mudam o sentido do que se compartilha.",
      beats: [
        { caption: "Uma foto de Heitor rindo circula no grupo.", action: "phone", bubble: "📷" },
        { caption: "Fora de contexto, parece deboche do colega.", action: "group", bubble: "…" },
        { caption: "Heitor explica: era do ensaio da peça, todos riam.", action: "speak", bubble: "🎭" },
        { caption: "Quem postou apaga e pede desculpa.", action: "help", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? Por que a mesma foto parecia outra coisa?",
      followUps: ["Quem compartilha recorte tem responsabilidade?", "Como corrigir um mal-entendido público?"],
      expectedUnderstanding: "Relaciona contexto, interpretação e responsabilidade ao compartilhar.",
    },
    {
      id: "pc-168-feedback", title: "Discordar sem romper", mediated: false,
      target: "Discordância respeitosa: defender ideia sem atacar a pessoa.",
      beats: [
        { caption: "No debate, Íris discorda da proposta do colega.", action: "group", bubble: "…" },
        { caption: "Ela diz: entendo seu ponto, mas vejo outro risco.", action: "speak", bubble: "?" },
        { caption: "O colega ouve e ajusta a proposta.", action: "think", bubble: "!" },
        { caption: "A turma aprova a versão melhorada.", action: "laugh", bubble: "★" },
      ],
      question: "Você entendeu o que aconteceu? Como a Íris discordou sem criar briga?",
      followUps: ["Discordar da ideia é discordar da pessoa?", "O que o colega ganhou ouvindo?"],
      expectedUnderstanding: "Identifica discordância centrada na ideia e escuta que melhora a proposta.",
    },
  ],
  192: [
    {
      id: "pc-192-etica", title: "O atalho no trabalho", mediated: false,
      target: "Ética e comunicação: recusar pedido inadequado mantendo profissionalismo.",
      beats: [
        { caption: "Um colega pede para assinar presença por ele.", action: "speak", bubble: "…" },
        { caption: "Joana pensa nas consequências.", action: "think", bubble: "?" },
        { caption: "Ela diz: não posso fazer isso, mas te ajudo a falar com a chefia.", action: "help", bubble: "♥" },
        { caption: "O colega aceita e resolve do jeito certo.", action: "laugh" },
      ],
      question: "Você entendeu o que aconteceu? Como a Joana recusou sem humilhar o colega?",
      followUps: ["Ajudar sempre é dizer sim?", "O que a alternativa oferecida comunicou?"],
      expectedUnderstanding: "Distingue recusa ética com apoio de cumplicidade ou de rejeição seca.",
    },
    {
      id: "pc-192-escuta", title: "Escutar até o fim", mediated: false,
      target: "Escuta ativa: confirmar compreensão antes de responder ou julgar.",
      beats: [
        { caption: "Um cliente reclama, irritado, do atendimento.", action: "speak", bubble: "!!" },
        { caption: "Kléber ouve sem interromper e anota.", action: "wait", bubble: "…" },
        { caption: "Ele resume: se entendi, o problema foi o prazo. É isso?", action: "think", bubble: "?" },
        { caption: "O cliente confirma, mais calmo, e resolvem.", action: "help", bubble: "♥" },
      ],
      question: "Você entendeu o que aconteceu? O que mudou quando ele resumiu o que ouviu?",
      followUps: ["Responder rápido demais pode piorar o quê?", "Resumir é concordar com tudo?"],
      expectedUnderstanding: "Entende escuta ativa e confirmação de compreensão como reparo comunicativo.",
    },
  ],
};

export const pragmaticScenes: readonly PragmaticScene[] = socialMindAgeBands.flatMap((band) => {
  const bandSeeds = seeds[band.minMonths];
  if (!bandSeeds) throw new Error(`Cenas de pragmática sem faixa ${band.minMonths}.`);
  const more = extraSeeds[band.minMonths];
  if (!more) throw new Error(`Cenas de pragmática (ampliação) sem faixa ${band.minMonths}.`);
  return [...bandSeeds, ...more].map((seed) => ({
    ...seed,
    minMonths: band.minMonths,
    maxMonths: band.maxMonths,
    approval: PRAGMATIC_SCENES_APPROVAL,
  }));
});

export function pragmaticScenesForAge(months: number): readonly PragmaticScene[] {
  return pragmaticScenes.filter((scene) => scene.minMonths <= months && months <= scene.maxMonths);
}

/** Visual kawaii até 59 meses; sóbrio de 60 em diante. */
export function sceneStyleForAge(months: number): "kawaii" | "sober" {
  return months <= 59 ? "kawaii" : "sober";
}

export type Comprehension = "understood" | "partial" | "not-understood" | "no-response";

export const comprehensionLabels: Record<Comprehension, string> = {
  understood: "Entendeu",
  partial: "Entendeu parcialmente",
  "not-understood": "Não entendeu",
  "no-response": "Não respondeu",
};

export interface PragmaticSceneRecord {
  sceneId: string;
  comprehension: Comprehension;
  /** Resposta literal da criança, como foi dita/mostrada. */
  literalResponse: string;
  observation: string;
  recordedAt: string;
  recordedBy?: string;
}

/**
 * Leitura registrada da cena. Compreender é indício de pragmática minimamente
 * preservada para a faixa; não compreender não conclui déficit isoladamente.
 */
export function comprehensionReading(scene: PragmaticScene, comprehension: Comprehension): string {
  const band = `${scene.minMonths}–${scene.maxMonths} meses`;
  switch (comprehension) {
    case "understood":
      return `Compreendeu a cena: indício de pragmática minimamente preservada para a faixa (${band}) neste alvo — ${scene.target} Observação estruturada para o médico, sem norma validada.`;
    case "partial":
      return `Compreensão parcial nesta cena da faixa (${band}): registar o que foi captado e o que faltou para leitura do médico. Sem conclusão isolada.`;
    case "not-understood":
      return `Não compreendeu nesta oportunidade (faixa ${band}). Não entender uma cena não conclui déficit isoladamente; considerar atenção, linguagem, contexto e outras cenas.`;
    case "no-response":
      return `Sem resposta nesta oportunidade (faixa ${band}). Ausência de resposta não é ausência de habilidade; registar contexto e disposição.`;
  }
}

export function buildPragmaticSceneRows(
  months: number,
  records: readonly PragmaticSceneRecord[],
): { id: string; question: string; answer: string }[] {
  const byId = new Map(pragmaticScenes.map((scene) => [scene.id, scene]));
  const seen = new Set<string>();
  const rows = records.map((record, index) => {
    const scene = byId.get(record.sceneId);
    if (!scene || seen.has(record.sceneId)) throw new Error("Cena de pragmática incompatível ou repetida no registro.");
    if (months < scene.minMonths || months > scene.maxMonths) throw new Error("Cena fora da faixa etária do registro.");
    seen.add(scene.id);
    return {
      id: scene.id,
      question: [
        `Cena animada de pragmática · ${scene.title} · ${scene.id} · ordem ${index + 1}`,
        `Faixa: ${scene.minMonths}–${scene.maxMonths} meses. Alvo pragmático: ${scene.target}`,
        `Enredo: ${scene.beats.map((beat) => beat.caption).join(" ")}`,
        `Pergunta da assistente: ${scene.question}`,
      ].join("\n"),
      answer: [
        `Compreensão registrada: ${comprehensionLabels[record.comprehension]}.`,
        `Resposta literal: ${record.literalResponse.trim() || "Não registrada"}`,
        `Observação: ${record.observation.trim() || "Não registrada"}`,
        `Leitura: ${comprehensionReading(scene, record.comprehension)}`,
        `Registrado em: ${record.recordedAt}${record.recordedBy ? ` · por ${record.recordedBy}` : ""}.`,
        "Conteúdo da cena aprovado para piloto pelo Dr. Jadson em 13/12/2026. Sem escore, norma ou diagnóstico automático.",
      ].join("\n"),
    };
  });
  return [
    {
      id: "pragmatica-cenas-contexto",
      question: "Contexto do registro",
      answer: [
        "Cenas animadas de pragmática por faixa etária (aba Pragmática).",
        `Versão: ${PRAGMATIC_SCENES_VERSION}. Idade cronológica: ${months} meses completos.`,
        "Compreender a cena é indício de pragmática minimamente preservada para a faixa; não compreender nesta oportunidade não conclui déficit isoladamente.",
        "Instrumento autoral, observacional, em desenvolvimento e sem validação psicométrica. Conteúdo aprovado para piloto pelo Dr. Jadson em 13/12/2026.",
      ].join("\n"),
    },
    ...rows,
  ];
}
