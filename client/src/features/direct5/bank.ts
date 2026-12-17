// DIRECT-5 · protocolo observacional autoral, sem normas psicométricas.
export const DIRECT5_VERSION = "direct5-2026-v1";
export const direct5Stations = [
  { domain: "Motricidade", name: "Motor Lab", focus: "Coordenação, precisão, imitação e equilíbrio" },
  { domain: "Social", name: "Social Lab", focus: "Reciprocidade, cooperação e interação" },
  { domain: "Cognição", name: "Cognitive Lab", focus: "Memória, raciocínio e flexibilidade" },
  { domain: "Linguagem verbal", name: "Language Lab", focus: "Compreensão, expressão e narrativa" },
  { domain: "Comunicação não verbal", name: "Nonverbal Lab", focus: "Gestos, intenção e atenção compartilhada" },
] as const;
export type Direct5Domain = typeof direct5Stations[number]["domain"];
export type Task = { id: string; minMonths: number; domain: string; title: string; mode: "touch" | "observe"; stimulus: string[]; choices: string[]; prompt: string; childCue: string; criterion: string; preview?: string[] };
export const direct5Bank: readonly Task[] = [
  {
    "id": "d5-24-01",
    "minMonths": 24,
    "domain": "Motricidade",
    "title": "Toque dirigido",
    "mode": "touch",
    "stimulus": [
      "🔵"
    ],
    "choices": [
      "🔵",
      "🟠",
      "🟢"
    ],
    "prompt": "Mostre a bola de referência e diga: toque na igual. Se a criança não compreender, demonstre em tentativa separada.",
    "childCue": "Veja a bola. Toque na bola igual.",
    "criterion": "Observe se localiza o alvo e realiza toque intencional; registre mão, precisão, tentativas e compensações. A dificuldade de pareamento visual não é evidência isolada de dificuldade motora."
  },
  {
    "id": "d5-24-02",
    "minMonths": 24,
    "domain": "Motricidade",
    "title": "Imitação corporal",
    "mode": "observe",
    "stimulus": [
      "🙌"
    ],
    "choices": [],
    "prompt": "Faça assim comigo. Eleve os dois braços e depois abaixe-os.",
    "childCue": "Vamos brincar de fazer igual. Veja o movimento da pessoa que está com você.",
    "criterion": "Imita o movimento bilateral; observar amplitude, simetria e necessidade de apoio."
  },
  {
    "id": "d5-24-03",
    "minMonths": 24,
    "domain": "Social",
    "title": "Interesse compartilhado",
    "mode": "observe",
    "stimulus": [
      "🐶",
      "🎈"
    ],
    "choices": [],
    "prompt": "Mostre a cena em silêncio; depois diga: Olha! Aguarde sem conduzir o olhar.",
    "childCue": "Veja as figuras. Você pode mostrar algo para a pessoa que está com você.",
    "criterion": "Registra se mostra, aponta, vocaliza ou alterna atenção entre cena e pessoa para compartilhar."
  },
  {
    "id": "d5-24-04",
    "minMonths": 24,
    "domain": "Social",
    "title": "Minha vez, sua vez",
    "mode": "observe",
    "stimulus": [
      "🔵",
      "🟡"
    ],
    "choices": [],
    "prompt": "Toque uma figura e ofereça à criança a vez dela. Repita uma vez.",
    "childCue": "Uma vez para cada pessoa. Escolha uma figura quando for sua vez.",
    "criterion": "Participa da alternância, aguarda ou solicita outra vez; não exigir contato ocular."
  },
  {
    "id": "d5-24-05",
    "minMonths": 24,
    "domain": "Cognição",
    "title": "Encontre o igual",
    "mode": "touch",
    "stimulus": [
      "🐱"
    ],
    "choices": [
      "🐶",
      "🐱",
      "🐟"
    ],
    "prompt": "Mostre o igual.",
    "childCue": "Veja o desenho de cima. Mostre o igual.",
    "criterion": "Pareia a figura de referência (gato) por semelhança visual. Registre escolhas e necessidade de pista, sem exigir nomeação."
  },
  {
    "id": "d5-24-06",
    "minMonths": 24,
    "domain": "Cognição",
    "title": "Onde estava?",
    "mode": "touch",
    "stimulus": [
      "⬜",
      "⬜"
    ],
    "choices": [
      "Esquerda",
      "Direita"
    ],
    "prompt": "Mostre a posição do gato, depois oculte. Pergunte: Onde estava? A criança toca um dos dois cartões, sem exigir leitura.",
    "childCue": "Toque ou aponte onde a figura estava.",
    "criterion": "Localiza a posição previamente apresentada (esquerda). Registre se observou o estímulo antes da ocultação, se houve repetição e eventual interferência de atenção.",
    "preview": [
      "🐱",
      "⬜"
    ]
  },
  {
    "id": "d5-24-07",
    "minMonths": 24,
    "domain": "Linguagem verbal",
    "title": "Nomeie",
    "mode": "observe",
    "stimulus": [
      "🍌",
      "🐶"
    ],
    "choices": [],
    "prompt": "O que é isto? Aponte um desenho de cada vez.",
    "childCue": "Mostre ou diga o que você vê.",
    "criterion": "Registra nomeação espontânea após convite, aproximações e palavras em qualquer língua familiar."
  },
  {
    "id": "d5-24-08",
    "minMonths": 24,
    "domain": "Linguagem verbal",
    "title": "Comando simples",
    "mode": "touch",
    "stimulus": [],
    "choices": [
      "🐶",
      "🚗",
      "🍌"
    ],
    "prompt": "Mostre o cachorro.",
    "childCue": "Mostre o cachorro.",
    "criterion": "Observe se seleciona o cachorro sem pista gestual. Registre compreensão auditiva, familiaridade com a figura e forma de resposta."
  },
  {
    "id": "d5-24-09",
    "minMonths": 24,
    "domain": "Comunicação não verbal",
    "title": "Escolha comunicativa",
    "mode": "observe",
    "stimulus": [
      "🐶",
      "🚗"
    ],
    "choices": [],
    "prompt": "Qual você quer ver de novo? Aguarde sem oferecer modelo de resposta.",
    "childCue": "Qual figura você quer ver de novo? Mostre a sua escolha.",
    "criterion": "Comunica preferência por apontar, gesto, olhar dirigido ou comunicação alternativa; não exige fala."
  },
  {
    "id": "d5-24-10",
    "minMonths": 24,
    "domain": "Comunicação não verbal",
    "title": "Seguir o gesto",
    "mode": "observe",
    "stimulus": [
      "🐱",
      "🐶"
    ],
    "choices": [],
    "prompt": "Sem nomear, aponte uma das figuras e observe a reação; depois alterne.",
    "childCue": "Veja o gesto da pessoa que está com você. Você pode mostrar o que percebeu.",
    "criterion": "Acompanha o apontar da aplicadora até o referente, sem confundir com seguir somente a mão."
  },
  {
    "id": "d5-36-01",
    "minMonths": 36,
    "domain": "Motricidade",
    "title": "Dois alvos",
    "mode": "touch",
    "stimulus": [
      "🔴",
      "🔵"
    ],
    "choices": [
      "🔵",
      "🟢",
      "🔴"
    ],
    "prompt": "Toque primeiro no vermelho e depois no azul.",
    "childCue": "Toque no vermelho e depois no azul.",
    "criterion": "Observe sequência vermelho → azul, precisão, mão utilizada e compensações. Se necessário, apresente o modelo visual; registre o apoio e separe compreensão verbal de execução."
  },
  {
    "id": "d5-36-02",
    "minMonths": 36,
    "domain": "Motricidade",
    "title": "Salto com os dois pés",
    "mode": "observe",
    "stimulus": [
      "⬆️",
      "👣"
    ],
    "choices": [],
    "prompt": "Observe: demonstre um salto com os dois pés e convide a criança a imitar em espaço seguro.",
    "childCue": "Veja o salto da pessoa ao seu lado. Você pode tentar se quiser.",
    "criterion": "Impulsão bilateral, aterrissagem e equilíbrio; sem insistir se houver limitação."
  },
  {
    "id": "d5-36-03",
    "minMonths": 36,
    "domain": "Social",
    "title": "Imitação social",
    "mode": "observe",
    "stimulus": [
      "👋"
    ],
    "choices": [],
    "prompt": "Acene naturalmente e faça uma breve pausa. Depois convide a criança a acenar.",
    "childCue": "Veja o gesto da pessoa que está com você. Vocês podem fazer juntos.",
    "criterion": "Resposta ao gesto social, espontaneidade, reciprocidade e apoio necessário."
  },
  {
    "id": "d5-36-04",
    "minMonths": 36,
    "domain": "Social",
    "title": "Faz de conta",
    "mode": "observe",
    "stimulus": [
      "🧸",
      "🥣"
    ],
    "choices": [],
    "prompt": "O ursinho está com fome. Mostre a cena e convide a criança a fingir alimentá-lo na tela.",
    "childCue": "O ursinho está com fome. Mostre como você poderia dar comida a ele.",
    "criterion": "Atribui significado simbólico à ação e envolve a aplicadora; registrar gesto ou fala."
  },
  {
    "id": "d5-36-05",
    "minMonths": 36,
    "domain": "Cognição",
    "title": "Agrupar por forma",
    "mode": "touch",
    "stimulus": [
      "🔺"
    ],
    "choices": [
      "🟦",
      "🔺",
      "🟢"
    ],
    "prompt": "Qual tem a mesma forma?",
    "childCue": "Olhe a figura. Qual tem a mesma forma?",
    "criterion": "Identifica o triângulo de referência sem exigir nomeá-lo; registre se usou o modelo visual."
  },
  {
    "id": "d5-36-06",
    "minMonths": 36,
    "domain": "Cognição",
    "title": "Para que serve?",
    "mode": "touch",
    "stimulus": [
      "🦷"
    ],
    "choices": [
      "🧸",
      "🪥",
      "🚗"
    ],
    "prompt": "Qual você usa para escovar os dentes?",
    "childCue": "Mostre o que você usa para escovar os dentes.",
    "criterion": "Observe seleção da escova de dentes; considerar familiaridade com o objeto e compreensão do pedido."
  },
  {
    "id": "d5-36-07",
    "minMonths": 36,
    "domain": "Linguagem verbal",
    "title": "Descreva a ação",
    "mode": "observe",
    "stimulus": [
      "👧",
      "🍎"
    ],
    "choices": [],
    "prompt": "O que a menina está fazendo com a maçã? Se a cena for ambígua, peça o que poderia fazer.",
    "childCue": "Veja a menina e a maçã. O que ela pode estar fazendo?",
    "criterion": "Expressão verbal de ação possível, combinação de palavras e inteligibilidade; não exigir resposta única."
  },
  {
    "id": "d5-36-08",
    "minMonths": 36,
    "domain": "Linguagem verbal",
    "title": "Comando de duas etapas",
    "mode": "touch",
    "stimulus": [],
    "choices": [
      "🐱",
      "🚗",
      "🐶"
    ],
    "prompt": "Mostre o gato e depois o carro.",
    "childCue": "Mostre o gato e depois o carro.",
    "criterion": "Observe seleção do gato seguida do carro, sem gesto adicional. Registre separadamente se compreendeu cada etapa."
  },
  {
    "id": "d5-36-09",
    "minMonths": 36,
    "domain": "Comunicação não verbal",
    "title": "Imitação gestual",
    "mode": "observe",
    "stimulus": [
      "📞"
    ],
    "choices": [],
    "prompt": "Sem falar, faça gesto de telefonar; aguarde e depois repita uma vez.",
    "childCue": "Veja o gesto. Você pode fazer do seu jeito.",
    "criterion": "Imitação de gesto convencional e representação da ação."
  },
  {
    "id": "d5-36-10",
    "minMonths": 36,
    "domain": "Comunicação não verbal",
    "title": "Comunicar sem falar",
    "mode": "observe",
    "stimulus": [
      "💧",
      "🍎"
    ],
    "choices": [],
    "prompt": "Convide a criança a mostrar qual quer, por qualquer gesto ou comunicação alternativa.",
    "childCue": "Qual figura você quer? Mostre a sua escolha do seu jeito.",
    "criterion": "Intencionalidade, direção da comunicação e possibilidade de escolha não verbal."
  },
  {
    "id": "d5-48-01",
    "minMonths": 48,
    "domain": "Motricidade",
    "title": "Caminho de três alvos",
    "mode": "touch",
    "stimulus": [
      "🔴",
      "🟡",
      "🔵"
    ],
    "choices": [
      "🟡",
      "🔵",
      "🔴"
    ],
    "prompt": "Toque vermelho, amarelo e azul, nesta ordem.",
    "childCue": "Vamos fazer um caminho de toques. Toque no vermelho, no amarelo e no azul, nessa ordem.",
    "criterion": "Observe a ordem vermelho → amarelo → azul, precisão, mão e compensações; não atribua dificuldade verbal ao motor."
  },
  {
    "id": "d5-48-02",
    "minMonths": 48,
    "domain": "Motricidade",
    "title": "Equilíbrio em movimento",
    "mode": "observe",
    "stimulus": [
      "👣",
      "➡️"
    ],
    "choices": [],
    "prompt": "Demonstre quatro passos lentos colocando um pé à frente do outro; peça que imite em piso livre.",
    "childCue": "Veja a pessoa andar. Se quiser, faça os passos no chão com ela.",
    "criterion": "Equilíbrio dinâmico, coordenação e ajustes posturais; não realizar se houver risco de queda."
  },
  {
    "id": "d5-48-03",
    "minMonths": 48,
    "domain": "Social",
    "title": "Construção compartilhada",
    "mode": "observe",
    "stimulus": [
      "🏠",
      "🧱"
    ],
    "choices": [],
    "prompt": "Vamos construir uma casa imaginária juntos. Convide a criança a escolher uma parte e depois escolha outra.",
    "childCue": "Vamos fazer uma casa de conta. Escolha uma parte. Depois, a outra pessoa escolhe.",
    "criterion": "Cooperação, alternância e resposta às contribuições da aplicadora."
  },
  {
    "id": "d5-48-04",
    "minMonths": 48,
    "domain": "Social",
    "title": "Quem precisa de ajuda?",
    "mode": "observe",
    "stimulus": [
      "🧒",
      "📚",
      "⬇️"
    ],
    "choices": [],
    "prompt": "Conte: os livros caíram da mão da criança. O que podemos fazer? Aceite fala, gesto ou encenação.",
    "childCue": "Os livros caíram. Mostre ou conte o que vocês podem fazer.",
    "criterion": "Reconhece necessidade e propõe ação de ajuda; considerar compreensão do enredo."
  },
  {
    "id": "d5-48-05",
    "minMonths": 48,
    "domain": "Cognição",
    "title": "Complete o padrão",
    "mode": "touch",
    "stimulus": [
      "🔵",
      "🟡",
      "🔵",
      "🟡",
      "?"
    ],
    "choices": [
      "🟢",
      "🔵",
      "🟡"
    ],
    "prompt": "Qual vem agora?",
    "childCue": "Veja a sequência de figuras. Mostre qual vem agora.",
    "criterion": "Observe se seleciona azul para continuar a alternância azul–amarelo. Registre a estratégia, não só a escolha."
  },
  {
    "id": "d5-48-06",
    "minMonths": 48,
    "domain": "Cognição",
    "title": "Mude a regra",
    "mode": "touch",
    "stimulus": [
      "🔴",
      "🔵",
      "🔴"
    ],
    "choices": [
      "🔴",
      "🔵",
      "🟡"
    ],
    "prompt": "Primeiro toque o vermelho. Depois diga: agora toque o azul, mesmo se o vermelho aparecer.",
    "childCue": "Escute o combinado de cada rodada. Toque na cor que a pessoa pedir agora.",
    "criterion": "Registre separadamente as seleções sob a primeira regra (vermelho) e a segunda (azul). Confirme distinção visual e compreensão das duas instruções; não conclua rigidez por um item isolado."
  },
  {
    "id": "d5-48-07",
    "minMonths": 48,
    "domain": "Linguagem verbal",
    "title": "Conte o que vê",
    "mode": "observe",
    "stimulus": [
      "🌧️",
      "🧒",
      "☂️"
    ],
    "choices": [],
    "prompt": "Conte o que pode estar acontecendo nesta cena.",
    "childCue": "Veja a cena. Mostre ou conte o que pode estar acontecendo.",
    "criterion": "Organização de frases, relações entre elementos e inteligibilidade."
  },
  {
    "id": "d5-48-08",
    "minMonths": 48,
    "domain": "Linguagem verbal",
    "title": "Explique a função",
    "mode": "observe",
    "stimulus": [
      "🔑",
      "🚪"
    ],
    "choices": [],
    "prompt": "Para que serve uma chave?",
    "childCue": "Veja a chave. Mostre ou conte para que ela serve.",
    "criterion": "Explicação funcional com vocabulário e relações semânticas."
  },
  {
    "id": "d5-48-09",
    "minMonths": 48,
    "domain": "Comunicação não verbal",
    "title": "Mímica de ação",
    "mode": "observe",
    "stimulus": [
      "🤫"
    ],
    "choices": [],
    "prompt": "Faça gesto de silêncio sem verbalizar. Pergunte apenas: o que estou mostrando? Aceite gesto.",
    "childCue": "Veja o gesto da pessoa que está com você. O que ela quer mostrar?",
    "criterion": "Interpretação de gesto convencional, sem exigir nomeação verbal."
  },
  {
    "id": "d5-48-10",
    "minMonths": 48,
    "domain": "Comunicação não verbal",
    "title": "Expressão facial",
    "mode": "touch",
    "stimulus": [
      "🎂",
      "🎁"
    ],
    "choices": [
      "🙂",
      "😢",
      "😮"
    ],
    "prompt": "Como a pessoa poderia se sentir ao receber um presente? Pode mostrar uma figura.",
    "childCue": "Uma pessoa recebeu um presente. Mostre como ela poderia se sentir.",
    "criterion": "Associa expressão ao contexto. Mais de uma reação pode ser plausível; explorar justificativa sem julgar."
  },
  {
    "id": "d5-60-01",
    "minMonths": 60,
    "domain": "Motricidade",
    "title": "Sequência visuomotora",
    "mode": "touch",
    "stimulus": [
      "🔵",
      "🟢",
      "🟡",
      "🔴"
    ],
    "choices": [
      "🔴",
      "🟡",
      "🔵",
      "🟢"
    ],
    "prompt": "Toque azul, verde, amarelo e vermelho nesta ordem.",
    "childCue": "Toque no azul, no verde, no amarelo e no vermelho, nessa ordem.",
    "criterion": "Observe ordem azul → verde → amarelo → vermelho, precisão, mão e compensações. Confirme compreensão e não use tempo como norma."
  },
  {
    "id": "d5-60-02",
    "minMonths": 60,
    "domain": "Motricidade",
    "title": "Apoio unipodal",
    "mode": "observe",
    "stimulus": [
      "🦶"
    ],
    "choices": [],
    "prompt": "Demonstre ficar em um pé e convide a criança a tentar de cada lado, sem fechar os olhos.",
    "childCue": "Veja a pessoa que está com você ficar em um pé. Se quiser, tente no chão ao lado dela.",
    "criterion": "Equilíbrio estático, assimetria e estratégias de apoio; interromper se houver instabilidade."
  },
  {
    "id": "d5-60-03",
    "minMonths": 60,
    "domain": "Social",
    "title": "Perspectivas diferentes",
    "mode": "observe",
    "stimulus": [
      "🧒",
      "⚽",
      "👧",
      "📚"
    ],
    "choices": [],
    "prompt": "Duas crianças querem fazer coisas diferentes. Como podemos brincar juntos?",
    "childCue": "Cada pessoa quer uma brincadeira diferente. Como elas podem brincar juntas?",
    "criterion": "Reconhece interesses diferentes e propõe negociação; aceitar gesto ou fala."
  },
  {
    "id": "d5-60-04",
    "minMonths": 60,
    "domain": "Social",
    "title": "Conflito de turnos",
    "mode": "observe",
    "stimulus": [
      "🧒",
      "🧸",
      "👧"
    ],
    "choices": [],
    "prompt": "As duas crianças querem o mesmo brinquedo. O que fariam? Convide a criança a encenar com você.",
    "childCue": "Duas pessoas querem o mesmo brinquedo. Mostre ou encene uma ideia para elas brincarem.",
    "criterion": "Gera alternativa de cooperação e responde à proposta da aplicadora; sem resposta moral obrigatória."
  },
  {
    "id": "d5-60-05",
    "minMonths": 60,
    "domain": "Cognição",
    "title": "Organize a sequência",
    "mode": "touch",
    "stimulus": [
      "🪥",
      "🦷",
      "🚰"
    ],
    "choices": [
      "🚰",
      "🦷",
      "🪥"
    ],
    "prompt": "Toque na ordem em que usaria os itens para escovar os dentes. Conte ou mostre se faria de outro jeito.",
    "childCue": "Toque nos itens na ordem em que você usaria para escovar os dentes.",
    "criterion": "Planejamento sequencial; aceitar ordens funcionais justificadas, sem correção automática."
  },
  {
    "id": "d5-60-06",
    "minMonths": 60,
    "domain": "Cognição",
    "title": "Causa e consequência",
    "mode": "touch",
    "stimulus": [
      "🌧️",
      "🧒"
    ],
    "choices": [
      "☂️",
      "🧸",
      "🪥"
    ],
    "prompt": "Vai chover. Qual objeto ajudaria a pessoa a não se molhar?",
    "childCue": "Vai chover. Mostre o que ajudaria a pessoa a não se molhar.",
    "criterion": "Observe a seleção do guarda-chuva ou alternativa funcional justificada. Considere compreensão do contexto."
  },
  {
    "id": "d5-60-07",
    "minMonths": 60,
    "domain": "Linguagem verbal",
    "title": "História curta",
    "mode": "observe",
    "stimulus": [
      "🌱",
      "💧",
      "🌻"
    ],
    "choices": [],
    "prompt": "Conte uma história usando estas três figuras.",
    "childCue": "Veja as três figuras. Conte ou mostre uma história com elas.",
    "criterion": "Organização temporal, conectivos, manutenção temática e inteligibilidade."
  },
  {
    "id": "d5-60-08",
    "minMonths": 60,
    "domain": "Linguagem verbal",
    "title": "Pergunta causal",
    "mode": "observe",
    "stimulus": [
      "🧊",
      "☀️",
      "💧"
    ],
    "choices": [],
    "prompt": "O gelo ficou no sol e virou água. Por que aconteceu isso?",
    "childCue": "O gelo ficou no sol e virou água. Por que isso aconteceu?",
    "criterion": "Compreensão causal e capacidade de explicar verbalmente; não pressupõe conhecimento escolar."
  },
  {
    "id": "d5-60-09",
    "minMonths": 60,
    "domain": "Comunicação não verbal",
    "title": "Pista gestual",
    "mode": "observe",
    "stimulus": [
      "🚪",
      "🪑"
    ],
    "choices": [],
    "prompt": "Sem falar, faça um gesto claro de sentar. Observe se a criança identifica ou realiza a ação.",
    "childCue": "Veja o gesto que a pessoa ao lado vai fazer. Mostre o que entendeu.",
    "criterion": "Interpretação da intenção por gesto; considerar mobilidade e acesso."
  },
  {
    "id": "d5-60-10",
    "minMonths": 60,
    "domain": "Comunicação não verbal",
    "title": "Intenção de ajudar",
    "mode": "observe",
    "stimulus": [
      "🧒",
      "🎒",
      "⬇️"
    ],
    "choices": [],
    "prompt": "Represente sem falar a tentativa de alcançar a mochila caída. Observe o que a criança comunica ou faz.",
    "childCue": "Veja a cena que a pessoa ao lado vai representar. Você pode responder do seu jeito.",
    "criterion": "Interpretação contextual de intenção e resposta não verbal; não confundir ausência de ação com ausência de empatia."
  }
];
export function tasksForDirect5Age(months: number): readonly Task[] {
  return Number.isInteger(months) && months >= 24 && months <= 71 ? direct5Bank.filter(task => months >= task.minMonths && months < task.minMonths + 12) : [];
}
export function pendingDirect5Tasks(months: number, records: Readonly<Record<string, Observation>>, domain?: Direct5Domain): readonly Task[] {
  return tasksForDirect5Age(months).filter(task => (!domain || task.domain === domain) && !Object.hasOwn(records, task.id));
}
export const outcomes = ["Após convite inicial", "Após pista ou demonstração adicional", "Não demonstrado nesta oportunidade", "Não avaliável", "Preferiu não realizar ou parar", "Espontaneamente, antes do convite"] as const;
export const accessOptions = ["Acesso e compreensão suficientes para esta tarefa", "Acesso ou compreensão não confirmados", "Não foi possível verificar"] as const;
export const modalities = ["Toque direto pela criança", "Escolha da criança registrada pela aplicadora", "Fala", "Gesto, olhar ou comunicação alternativa", "Ação corporal", "Combinação de modalidades", "Sem resposta"] as const;
export type Observation = { outcome: string; access: string; modality: string; taps: string[]; notes: string; presented: boolean };
export function canRecord(task: Task, entry: Observation): boolean {
  if (!outcomes.some(value => value === entry.outcome) || !accessOptions.some(value => value === entry.access) || !modalities.some(value => value === entry.modality)) return false;
  if (entry.taps.length > 24 || entry.notes.length > 1000 || entry.taps.some(value => !task.choices.includes(value))) return false;
  const evaluable = outcomes.slice(0,3).some(value => value === entry.outcome) || entry.outcome === outcomes[5];
  if (evaluable && !entry.presented) return false;
  if (evaluable && entry.access !== accessOptions[0]) return false;
  if (entry.outcome === outcomes[0] || entry.outcome === outcomes[1] || entry.outcome === outcomes[5]) {
    if (entry.modality === modalities[6]) return false;
  }
  if (entry.modality === modalities[0] && task.mode !== "touch") return false;
  if (entry.modality === modalities[0] && !entry.taps.length && entry.outcome !== outcomes[2]) return false;
  return Boolean(entry.notes.trim() || (entry.taps.length && entry.modality === modalities[0] && entry.outcome === outcomes[0]));
}
export function direct5Rows(months: number, records: Readonly<Record<string, Observation>>) {
  return [
    { id: "direct5-context", kind: "context" as const, question: "Natureza e versão", answer: DIRECT5_VERSION + " · Registro observacional autoral sem validação psicométrica. Idade cronológica: " + months + " meses completos. Interpretar exclusivamente com a avaliação médica." },
    ...tasksForDirect5Age(months).map(task => {
      const candidate = records[task.id];
      const entry = candidate && canRecord(task, candidate) ? candidate : undefined;
      return { id: task.id, question: task.domain + " — " + task.title, answer: entry ? [entry.outcome, "Estímulo aberto: " + (entry.presented ? "sim" : "não"), "Controle: " + entry.access, "Modalidade: " + entry.modality, "Seleções registradas: " + (entry.taps.join(" → ") || "nenhuma"), "Observação: " + (entry.notes.trim() || "sem observação adicional")].join("; ") : "Não aplicado nesta sessão", ...(entry ? {} : { kind: "not_applied" as const }) };
    }),
  ];
}
