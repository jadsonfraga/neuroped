// DIRECT-5 · protocolo observacional autoral, sem normas psicométricas.
export const DIRECT5_VERSION = "direct5-2026-v1";
export type Task = { id: string; minMonths: number; domain: string; title: string; mode: "touch" | "observe"; stimulus: string[]; choices: string[]; prompt: string; criterion: string; preview?: string[] };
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
    "prompt": "Toque na bola azul.",
    "criterion": "Localiza o alvo e realiza toque intencional; observar mão, precisão e compensações."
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
    "criterion": "Pareia a figura de referência por semelhança visual."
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
    "criterion": "Localiza a posição previamente apresentada. Registrar interferência de atenção.",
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
    "criterion": "Registra nomeação espontânea após convite, aproximações e palavras em qualquer língua familiar."
  },
  {
    "id": "d5-24-08",
    "minMonths": 24,
    "domain": "Linguagem verbal",
    "title": "Comando simples",
    "mode": "touch",
    "stimulus": [
      "🐶",
      "🚗",
      "🍌"
    ],
    "choices": [
      "🐶",
      "🚗",
      "🍌"
    ],
    "prompt": "Mostre o cachorro.",
    "criterion": "Compreende uma instrução verbal simples sem pista gestual."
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
    "criterion": "Coordenação visuomotora e sequência de dois toques; separar compreensão verbal de execução."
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
    "criterion": "Discrimina a forma sem exigir nomeá-la."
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
    "criterion": "Associação funcional; considerar familiaridade com o objeto."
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
    "criterion": "Expressão verbal de ação possível, combinação de palavras e inteligibilidade; não exigir resposta única."
  },
  {
    "id": "d5-36-08",
    "minMonths": 36,
    "domain": "Linguagem verbal",
    "title": "Comando de duas etapas",
    "mode": "touch",
    "stimulus": [
      "🐶",
      "🐱",
      "🚗"
    ],
    "choices": [
      "🐱",
      "🚗",
      "🐶"
    ],
    "prompt": "Mostre o gato e depois o carro.",
    "criterion": "Registra ordem e compreensão de duas etapas sem gesto adicional."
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
    "criterion": "Precisão do toque, planejamento de sequência e compensações; não atribuir dificuldade verbal ao motor."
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
    "criterion": "Identifica padrão alternado de duas figuras."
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
    "criterion": "Registra escolhas nas duas instruções e flexibilidade; checar compreensão de cores."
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
    "criterion": "Coordenação fina e organização sequencial; checar compreensão, não usar tempo como norma."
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
    "criterion": "Associação causal funcional considerando o contexto e compreensão."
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
    "criterion": "Interpretação contextual de intenção e resposta não verbal; não confundir ausência de ação com ausência de empatia."
  }
];
export function tasksForDirect5Age(months: number): readonly Task[] {
  return Number.isInteger(months) && months >= 24 && months <= 71 ? direct5Bank.filter(task => months >= task.minMonths && months < task.minMonths + 12) : [];
}
export const outcomes = ["Após convite inicial", "Após pista ou demonstração adicional", "Não demonstrado nesta oportunidade", "Não avaliável", "Preferiu não realizar ou parar", "Espontaneamente, antes do convite"] as const;
export const accessOptions = ["Acesso e compreensão suficientes para esta tarefa", "Acesso ou compreensão não confirmados", "Não foi possível verificar"] as const;
export const modalities = ["Toque direto pela criança", "Escolha da criança registrada pela aplicadora", "Fala", "Gesto, olhar ou comunicação alternativa", "Ação corporal", "Combinação de modalidades", "Sem resposta"] as const;
export type Observation = { outcome: string; access: string; modality: string; taps: string[]; notes: string; presented: boolean };
export function canRecord(task: Task, entry: Observation): boolean {
  if (!outcomes.some(value => value === entry.outcome) || !accessOptions.some(value => value === entry.access) || !modalities.some(value => value === entry.modality)) return false;
  if (entry.taps.some(value => !task.choices.includes(value))) return false;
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
    { id: "direct5-context", question: "Natureza e versão", answer: DIRECT5_VERSION + " · Registro observacional autoral sem validação psicométrica. Idade cronológica: " + months + " meses completos. Interpretar exclusivamente com a avaliação médica." },
    ...tasksForDirect5Age(months).map(task => {
      const entry = records[task.id];
      return { id: task.id, question: task.domain + " — " + task.title, answer: entry ? [entry.outcome, "Estímulo aberto: " + (entry.presented ? "sim" : "não"), "Controle: " + entry.access, "Modalidade: " + entry.modality, "Seleções registradas: " + (entry.taps.join(" → ") || "nenhuma"), "Observação: " + (entry.notes.trim() || "sem observação adicional")].join("; ") : "Não aplicado nesta sessão" };
    }),
  ];
}
