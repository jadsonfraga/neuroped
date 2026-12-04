/** EON Digital — material autoral experimental, não equivalente a instrumento licenciado. */
export const EON_VERSION = "EON Digital 1.0 — experimental";
export type EonAge = 2 | 3 | 4 | 5;
export type EonKind = "turn" | "reveal" | "request" | "wrong" | "hidden" | "choice" | "sequence" | "scene" | "switch" | "trace" | "build";
export type EonOption = { art: string; label: string };
export type EonMission = {
  id: string; age: EonAge; title: string; domain: string; kind: EonKind;
  invite: string; guide: string; support: string; prompt: string; scene: string;
  stagePrompts?: readonly [first: string, second: string];
  options: EonOption[]; second: EonOption[]; indicators: string[];
};
export const EON_MISSIONS: EonMission[] = [
  {
    "id": "eon-2-social",
    "age": 2,
    "domain": "interação social",
    "title": "Torre dos amigos",
    "kind": "turn",
    "invite": "Vamos montar uma torre juntos?",
    "guide": "Coloque o tablet entre vocês. Convide a criança a escolher um bloco; observe se inclui você. Depois, faça a sua vez.",
    "support": "Observe iniciativa sem pedir olhar. Na pausa, escolha seu bloco e devolva a vez.",
    "prompt": "Escolha um bloco. Agora é a minha vez.",
    "scene": "🧱 Torre compartilhada",
    "options": [
      {
        "art": "🔵",
        "label": "Bloco azul"
      },
      {
        "art": "🟨",
        "label": "Bloco amarelo"
      },
      {
        "art": "🟥",
        "label": "Bloco vermelho"
      }
    ],
    "second": [
      {
        "art": "🟩",
        "label": "Bloco verde"
      },
      {
        "art": "🟪",
        "label": "Bloco roxo"
      }
    ],
    "indicators": [
      "Inicia ou aceita a interação",
      "Alterna ações com a assistente",
      "Compartilha interesse ou prazer durante a construção"
    ]
  },
  {
    "id": "eon-2-attention",
    "age": 2,
    "domain": "atenção compartilhada",
    "title": "Animal escondido",
    "kind": "reveal",
    "invite": "Tem uma surpresa neste jardim!",
    "guide": "Mostre o jardim neutro. Antes de revelar, observe a exploração. Acione a revelação e aguarde a reação antes de comentar.",
    "support": "Aponte para o animal na tela e diga: “Olha ali!”. Não exija contato visual.",
    "prompt": "Olha ali!",
    "scene": "🌿 Jardim silencioso",
    "options": [
      {
        "art": "🐰",
        "label": "Coelho"
      },
      {
        "art": "🌼",
        "label": "Flor"
      },
      {
        "art": "🌳",
        "label": "Árvore"
      }
    ],
    "second": [
      {
        "art": "🐰",
        "label": "Coelho apareceu"
      }
    ],
    "indicators": [
      "Orienta-se para o estímulo visual",
      "Acompanha a indicação da assistente",
      "Compartilha a descoberta por gesto, olhar, fala ou outro recurso"
    ]
  },
  {
    "id": "eon-2-communication",
    "age": 2,
    "domain": "comunicação funcional",
    "title": "Baú misterioso",
    "kind": "request",
    "invite": "Vamos descobrir o que tem no baú?",
    "guide": "Apresente o baú. Um toque não o abre. Observe brevemente, sem prolongar a espera ou exigir uma modalidade de comunicação.",
    "support": "Ofereça ajuda prontamente e abra o baú diante de solicitação ou desconforto, ou se não houver interesse.",
    "prompt": "Precisa de ajuda?",
    "scene": "🏝️ Baú fechado",
    "options": [
      {
        "art": "🧰",
        "label": "Tocar no baú"
      }
    ],
    "second": [
      {
        "art": "⭐",
        "label": "Estrela encontrada"
      }
    ],
    "indicators": [
      "Comunica necessidade de ajuda",
      "Direciona comunicação à assistente",
      "Utiliza gesto, vocalização, fala ou comunicação alternativa"
    ]
  },
  {
    "id": "eon-2-language",
    "age": 2,
    "domain": "linguagem",
    "title": "Entrega dos bichinhos",
    "kind": "choice",
    "invite": "Vamos fazer uma entrega?",
    "guide": "Diga: “Toque no gato”. Depois de registrar a oportunidade, avance para a segunda tela e diga: “Toque na bola”.",
    "support": "Se necessário, repita uma vez e aponte para a área de opções, sem mostrar a resposta.",
    "prompt": "Toque no gato. Depois: toque na bola.",
    "stagePrompts": ["Toque no gato.", "Agora toque na bola."],
    "scene": "📦 Escolha o objeto",
    "options": [
      {
        "art": "🐱",
        "label": "Gato"
      },
      {
        "art": "🐶",
        "label": "Cachorro"
      },
      {
        "art": "🚗",
        "label": "Carro"
      }
    ],
    "second": [
      {
        "art": "⚽",
        "label": "Bola"
      },
      {
        "art": "🍎",
        "label": "Maçã"
      },
      {
        "art": "🧸",
        "label": "Urso"
      }
    ],
    "indicators": [
      "Identifica o primeiro objeto solicitado",
      "Identifica o segundo objeto solicitado",
      "Comunica-se durante a tarefa"
    ]
  },
  {
    "id": "eon-2-symbolic",
    "age": 2,
    "domain": "cognição social e simbolismo",
    "title": "O lanche do coelho",
    "kind": "scene",
    "invite": "O coelho está com fome. Vamos cuidar dele?",
    "guide": "Mostre o coelho e os objetos. Observe o que a criança faz espontaneamente; convide a brincar de dar comida.",
    "support": "Demonstre a seleção de uma opção sem insistir na repetição.",
    "prompt": "O coelho está com fome.",
    "scene": "🐰 Coelho esperando o lanche",
    "options": [
      {
        "art": "🥕",
        "label": "Cenoura"
      },
      {
        "art": "🧸",
        "label": "Brinquedo"
      },
      {
        "art": "🧣",
        "label": "Cachecol"
      }
    ],
    "second": [],
    "indicators": [
      "Reconhece o objeto ou personagem em contexto",
      "Realiza ação simbólica de cuidado",
      "Imita ou amplia a brincadeira"
    ]
  },
  {
    "id": "eon-2-flexibility",
    "age": 2,
    "domain": "flexibilidade",
    "title": "Outro jardim",
    "kind": "switch",
    "invite": "Vamos passear pelo jardim?",
    "guide": "Convide a escolher um animal no primeiro cenário. Avise que aparecerá outro jardim; só mude após a criança concluir ou aceitar.",
    "support": "Se necessário, mostre a nova cena sem retirar abruptamente a anterior; encerre se houver desconforto.",
    "prompt": "Agora vamos visitar outro jardim.",
    "scene": "🌳 Primeiro jardim",
    "options": [
      {
        "art": "🐝",
        "label": "Abelha"
      },
      {
        "art": "🦋",
        "label": "Borboleta"
      }
    ],
    "second": [
      {
        "art": "🐢",
        "label": "Tartaruga"
      },
      {
        "art": "🐌",
        "label": "Caracol"
      }
    ],
    "indicators": [
      "Aceita ou comunica reação à mudança",
      "Explora o novo cenário",
      "Mantém ou recupera o engajamento"
    ]
  },
  {
    "id": "eon-2-motor",
    "age": 2,
    "domain": "coordenação visuomotora",
    "title": "Pegadas coloridas",
    "kind": "trace",
    "invite": "Vamos tocar e passear pelas pegadas?",
    "guide": "Mostre três alvos grandes no caminho. Observe aproximação, toques e movimentos da mão no tablet; deixe o dedo livre para traçar.",
    "support": "Demonstre um toque e depois um movimento curto. Não guie a mão fisicamente.",
    "prompt": "Toque numa pegada ou passe o dedo pelo caminho.",
    "scene": "🐾 Caminho de pegadas",
    "options": [],
    "second": [],
    "indicators": [
      "Toca ou alcança alvos na tela",
      "Realiza movimento digital intencional",
      "Coordena aproximação e contato com a tela"
    ]
  },
  {
    "id": "eon-2-cognition",
    "age": 2,
    "domain": "cognição e resolução de problemas",
    "title": "Casas das formas",
    "kind": "build",
    "invite": "Onde podemos colocar estas formas?",
    "guide": "Mostre um modelo de duas formas grandes. Convide a escolher peças para montar uma cópia; observe as tentativas.",
    "support": "Demonstre a colocação de uma peça e registre o apoio.",
    "prompt": "Vamos montar algo parecido?",
    "scene": "🔷 Modelo: círculo e quadrado",
    "options": [
      {
        "art": "🔵",
        "label": "Círculo azul"
      },
      {
        "art": "🟨",
        "label": "Quadrado amarelo"
      },
      {
        "art": "🔺",
        "label": "Triângulo vermelho"
      }
    ],
    "second": [
      {
        "art": "🔵",
        "label": "Círculo azul"
      },
      {
        "art": "🟨",
        "label": "Quadrado amarelo"
      }
    ],
    "indicators": [
      "Explora as opções",
      "Reproduz parte do modelo",
      "Modifica a estratégia quando necessário"
    ]
  },
  {
    "id": "eon-3-social",
    "age": 3,
    "domain": "interação social",
    "title": "Pintura em dupla",
    "kind": "turn",
    "invite": "Vamos pintar juntos?",
    "guide": "A criança escolhe uma cor para o mural. Faça sua vez na tela e observe se ela aguarda ou convida a próxima ação.",
    "support": "Mostre novamente a alternância sem retirar o tablet nem exigir espera longa.",
    "prompt": "Agora é a sua vez.",
    "scene": "🎨 Mural compartilhado",
    "options": [
      {
        "art": "🔴",
        "label": "Vermelho"
      },
      {
        "art": "🔵",
        "label": "Azul"
      },
      {
        "art": "🟡",
        "label": "Amarelo"
      }
    ],
    "second": [
      {
        "art": "🟢",
        "label": "Verde"
      },
      {
        "art": "🟣",
        "label": "Roxo"
      },
      {
        "art": "🟠",
        "label": "Laranja"
      }
    ],
    "indicators": [
      "Aceita a atividade compartilhada",
      "Participa de alternância de turnos",
      "Inicia ou mantém trocas com a assistente"
    ]
  },
  {
    "id": "eon-3-attention",
    "age": 3,
    "domain": "atenção compartilhada",
    "title": "Detetive da floresta",
    "kind": "reveal",
    "invite": "Será que tem algo escondido na floresta?",
    "guide": "Apresente a cena neutra e revele o animal quando houver oportunidade. Observe se aponta, mostra ou comenta antes de perguntar.",
    "support": "Pergunte o que encontrou e, se necessário, aponte para a região.",
    "prompt": "O que você encontrou?",
    "scene": "🌲 Floresta",
    "options": [
      {
        "art": "🦉",
        "label": "Coruja"
      },
      {
        "art": "🍄",
        "label": "Cogumelo"
      },
      {
        "art": "🌙",
        "label": "Lua"
      }
    ],
    "second": [
      {
        "art": "🦉",
        "label": "Coruja na árvore"
      }
    ],
    "indicators": [
      "Mostra, aponta ou comenta uma descoberta",
      "Comunica seu interesse",
      "Compartilha a experiência com a assistente"
    ]
  },
  {
    "id": "eon-3-communication",
    "age": 3,
    "domain": "comunicação funcional",
    "title": "Pedido trocado",
    "kind": "wrong",
    "invite": "Qual brinquedo você quer escolher?",
    "guide": "Após uma escolha inequívoca, a tela mostra uma opção diferente uma única vez. Observe a reação. Se a criança não escolher, não simule o equívoco.",
    "support": "Corrija prontamente pelo controle da assistente. Não repita o equívoco; não exija fala.",
    "prompt": "Era esse que você queria?",
    "scene": "🎁 Loja de brinquedos",
    "options": [
      {
        "art": "🚗",
        "label": "Carro"
      },
      {
        "art": "🧸",
        "label": "Urso"
      },
      {
        "art": "⚽",
        "label": "Bola"
      }
    ],
    "second": [],
    "indicators": [
      "Comunica a diferença entre escolha e objeto recebido",
      "Direciona a correção à assistente",
      "Esclarece a preferência por sua modalidade habitual"
    ]
  },
  {
    "id": "eon-3-language",
    "age": 3,
    "domain": "linguagem",
    "title": "Duas entregas",
    "kind": "sequence",
    "invite": "Temos uma missão de entrega!",
    "guide": "Diga: “Escolha o carro e depois a caixa”. Em seguida, converse sobre o que fez. Não leia as opções antes da primeira tentativa.",
    "support": "Divida a instrução em duas ações e repita uma vez.",
    "prompt": "Escolha o carro e depois a caixa.",
    "scene": "🚚 Caminho de entrega",
    "options": [
      {
        "art": "📦",
        "label": "Caixa"
      },
      {
        "art": "🚗",
        "label": "Carro"
      },
      {
        "art": "⚽",
        "label": "Bola"
      }
    ],
    "second": [],
    "indicators": [
      "Compreende a instrução verbal",
      "Executa a sequência solicitada",
      "Comunica o que fez ou o que deseja"
    ]
  },
  {
    "id": "eon-3-symbolic",
    "age": 3,
    "domain": "cognição social e simbolismo",
    "title": "Ajuda ao ursinho",
    "kind": "scene",
    "invite": "O ursinho tropeçou. O que podemos fazer?",
    "guide": "Mostre a cena fictícia e aguarde. Apresente as opções sem explicar qual usar. Aceite também soluções faladas ou gestuais.",
    "support": "Diga: “Podemos cuidar dele?”. Não ensine uma emoção obrigatória.",
    "prompt": "O ursinho tropeçou.",
    "scene": "🧸 Ursinho sentado após tropeçar",
    "options": [
      {
        "art": "🩹",
        "label": "Curativo"
      },
      {
        "art": "🚗",
        "label": "Carrinho"
      },
      {
        "art": "💧",
        "label": "Água"
      }
    ],
    "second": [],
    "indicators": [
      "Reconhece a situação apresentada",
      "Expressa uma reação pertinente ao contexto",
      "Propõe ou executa ação de cuidado simbólico"
    ]
  },
  {
    "id": "eon-3-flexibility",
    "age": 3,
    "domain": "flexibilidade",
    "title": "Pista alternativa",
    "kind": "switch",
    "invite": "Vamos escolher um caminho para o carro?",
    "guide": "Deixe a criança escolher um percurso. Depois avise que existe uma segunda rota; avance para mostrar novas opções, sem dizer que a primeira está errada.",
    "support": "Demonstre que ambas são possíveis e respeite a preferência.",
    "prompt": "Existe outro caminho para o carro.",
    "scene": "🚗 Pista do parque",
    "options": [
      {
        "art": "⬅️",
        "label": "Caminho à esquerda"
      },
      {
        "art": "⬆️",
        "label": "Caminho em frente"
      }
    ],
    "second": [
      {
        "art": "➡️",
        "label": "Novo caminho à direita"
      },
      {
        "art": "⬅️",
        "label": "Caminho à esquerda"
      }
    ],
    "indicators": [
      "Considera a nova possibilidade",
      "Experimenta ou comunica outra estratégia",
      "Mantém ou recupera a regulação"
    ]
  },
  {
    "id": "eon-3-motor",
    "age": 3,
    "domain": "coordenação visuomotora",
    "title": "Estrada dos animais",
    "kind": "trace",
    "invite": "Vamos levar o animal até a casa?",
    "guide": "Mostre o caminho curvo largo. Convide a deslizar o dedo de um extremo ao outro, sem cronometrar para a criança.",
    "support": "Demonstre uma passagem, sem assistência física. Aceite tentativa alternativa.",
    "prompt": "Passe o dedo pela estrada.",
    "scene": "🐶 Caminho curvo até a casa",
    "options": [],
    "second": [],
    "indicators": [
      "Realiza tentativa de traçado",
      "Coordena deslocamento digital em direção ao alvo",
      "Imita o movimento demonstrado quando necessário"
    ]
  },
  {
    "id": "eon-3-cognition",
    "age": 3,
    "domain": "cognição e resolução de problemas",
    "title": "Loja organizada",
    "kind": "sequence",
    "invite": "Vamos separar as frutas?",
    "guide": "Mostre as figuras e diga: “Escolha as frutas”. Permita que organize as escolhas na faixa de montagem.",
    "support": "Demonstre uma seleção e deixe a criança prosseguir.",
    "prompt": "Escolha as frutas.",
    "scene": "🛒 Cesta da loja",
    "options": [
      {
        "art": "🚗",
        "label": "Carro"
      },
      {
        "art": "🍌",
        "label": "Banana"
      },
      {
        "art": "⚽",
        "label": "Bola"
      },
      {
        "art": "🍎",
        "label": "Maçã"
      }
    ],
    "second": [],
    "indicators": [
      "Identifica semelhanças",
      "Agrupa figuras por uma categoria",
      "Modifica escolhas quando necessário"
    ]
  },
  {
    "id": "eon-4-social",
    "age": 4,
    "domain": "interação social",
    "title": "Arquiteto em dupla",
    "kind": "turn",
    "invite": "Como vamos montar nossa cidade?",
    "guide": "Peça à criança que proponha uma construção. Alterne inserção de elementos e observe se ela negocia ou incorpora a ideia do outro.",
    "support": "Apresente uma ideia sem impor a solução; convide a continuar.",
    "prompt": "Qual peça podemos colocar agora?",
    "scene": "🏙️ Cidade compartilhada",
    "options": [
      {
        "art": "🏠",
        "label": "Casa"
      },
      {
        "art": "🌳",
        "label": "Árvore"
      },
      {
        "art": "🚗",
        "label": "Carro"
      },
      {
        "art": "🏢",
        "label": "Prédio"
      }
    ],
    "second": [
      {
        "art": "🌉",
        "label": "Ponte"
      },
      {
        "art": "🌼",
        "label": "Jardim"
      },
      {
        "art": "🚏",
        "label": "Parada"
      }
    ],
    "indicators": [
      "Comunica uma proposta",
      "Coopera durante a construção",
      "Considera a contribuição da assistente"
    ]
  },
  {
    "id": "eon-4-attention",
    "age": 4,
    "domain": "atenção compartilhada",
    "title": "O detalhe curioso",
    "kind": "reveal",
    "invite": "Existe algo curioso nessa cena!",
    "guide": "Revele a figura do cachorro com botas. Aguarde comentários espontâneos, depois pergunte o que chamou atenção.",
    "support": "Aponte para a figura sem antecipar o detalhe nem exigir reação de humor.",
    "prompt": "O que chamou sua atenção?",
    "scene": "🌦️ Cena de chuva",
    "options": [
      {
        "art": "🐶",
        "label": "Cachorro"
      },
      {
        "art": "👢",
        "label": "Botas"
      },
      {
        "art": "☂️",
        "label": "Guarda-chuva"
      }
    ],
    "second": [
      {
        "art": "🐶",
        "label": "Cachorro usando botas: 🐶 👢👢"
      }
    ],
    "indicators": [
      "Identifica o elemento incomum",
      "Comunica a descoberta",
      "Compartilha a reação com a assistente"
    ]
  },
  {
    "id": "eon-4-communication",
    "age": 4,
    "domain": "comunicação funcional",
    "title": "Objeto secreto",
    "kind": "hidden",
    "invite": "Escolha uma figura e depois me explique qual foi.",
    "guide": "A assistente desvia o olhar enquanto a criança escolhe. Acione ocultar figura antes da descrição. Aceite gesto, fala ou CAA. Se a escolha não foi inequívoca, não conclua sobre reparação.",
    "support": "Pergunte uma característica por vez e revele a escolha para conferir, sem nota.",
    "prompt": "Como você pode me mostrar ou contar qual escolheu?",
    "scene": "🕵️ Cartões secretos",
    "options": [
      {
        "art": "🚲",
        "label": "Bicicleta"
      },
      {
        "art": "🚌",
        "label": "Ônibus"
      },
      {
        "art": "🚒",
        "label": "Caminhão de bombeiros"
      },
      {
        "art": "🚀",
        "label": "Foguete"
      }
    ],
    "second": [],
    "indicators": [
      "Comunica a escolha",
      "Acrescenta informação relevante",
      "Esclarece a comunicação quando necessário"
    ]
  },
  {
    "id": "eon-4-language",
    "age": 4,
    "domain": "linguagem",
    "title": "História em três cenas",
    "kind": "sequence",
    "invite": "Vamos organizar e contar esta história?",
    "guide": "Mostre as cenas embaralhadas: planta crescida, semente, rega. Convide a ordenar e narrar. Não dê feedback de acerto durante a aplicação.",
    "support": "Peça para observar uma cena de cada vez.",
    "prompt": "O que aconteceu primeiro? E depois?",
    "scene": "📖 História do jardim",
    "options": [
      {
        "art": "🌻",
        "label": "Planta crescida"
      },
      {
        "art": "🌱",
        "label": "Semente brotando"
      },
      {
        "art": "🚿",
        "label": "Regar a planta"
      }
    ],
    "second": [],
    "indicators": [
      "Identifica os acontecimentos",
      "Organiza uma sequência narrativa",
      "Comunica relações entre os eventos"
    ]
  },
  {
    "id": "eon-4-symbolic",
    "age": 4,
    "domain": "cognição social e simbolismo",
    "title": "Consultório digital",
    "kind": "scene",
    "invite": "Você pode cuidar dos personagens?",
    "guide": "Apresente um personagem com dor fictícia de barriga. Ofereça ícones de cuidado e convide a criança a assumir um papel na brincadeira.",
    "support": "Demonstre uma ação de faz de conta sem prescrever conduta real.",
    "prompt": "Como podemos cuidar do personagem?",
    "scene": "🧸 Personagem com dor de barriga fictícia",
    "options": [
      {
        "art": "💬",
        "label": "Conversar"
      },
      {
        "art": "🛏️",
        "label": "Descansar"
      },
      {
        "art": "🩺",
        "label": "Brincar de examinar"
      },
      {
        "art": "📚",
        "label": "Contar história"
      }
    ],
    "second": [],
    "indicators": [
      "Representa um papel",
      "Cria ações simbólicas pertinentes",
      "Inclui a assistente na brincadeira"
    ]
  },
  {
    "id": "eon-4-flexibility",
    "age": 4,
    "domain": "flexibilidade",
    "title": "Camaleão das regras",
    "kind": "switch",
    "invite": "Vamos organizar as figuras?",
    "guide": "Primeiro diga: “Escolha as figuras azuis”. Confirme compreensão sem pontuar. Depois anuncie: “Agora escolha os círculos”, mantendo as mesmas alternativas.",
    "support": "Demonstre a nova regra apenas se necessário; registre o apoio e compreensão da primeira regra.",
    "prompt": "Primeiro por cor. Depois por forma.",
    "stagePrompts": ["Escolha as figuras azuis.", "Agora escolha os círculos."],
    "scene": "🔷 Figuras para organizar",
    "options": [
      {
        "art": "🔵",
        "label": "Círculo azul"
      },
      {
        "art": "🟥",
        "label": "Quadrado vermelho"
      },
      {
        "art": "🟦",
        "label": "Quadrado azul"
      },
      {
        "art": "🔴",
        "label": "Círculo vermelho"
      }
    ],
    "second": [
      {
        "art": "🟥",
        "label": "Quadrado vermelho"
      },
      {
        "art": "🔵",
        "label": "Círculo azul"
      },
      {
        "art": "🔴",
        "label": "Círculo vermelho"
      },
      {
        "art": "🟦",
        "label": "Quadrado azul"
      }
    ],
    "indicators": [
      "Compreende a regra inicial",
      "Adapta o critério quando compreende a mudança",
      "Mantém ou recupera o engajamento"
    ]
  },
  {
    "id": "eon-4-motor",
    "age": 4,
    "domain": "coordenação visuomotora",
    "title": "Desenho das estrelas",
    "kind": "trace",
    "invite": "Vamos fazer um desenho seguindo o caminho?",
    "guide": "Mostre um caminho triangular no tablet e peça que faça o contorno. A criança pode usar dedo ou seu recurso habitual.",
    "support": "Demonstre o início do contorno sem conduzir a mão.",
    "prompt": "Contorne o desenho como conseguir.",
    "scene": "🔺 Caminho triangular",
    "options": [],
    "second": [],
    "indicators": [
      "Inicia o traçado intencionalmente",
      "Organiza deslocamentos e mudanças de direção",
      "Reproduz elementos da forma apresentada"
    ]
  },
  {
    "id": "eon-4-cognition",
    "age": 4,
    "domain": "cognição e resolução de problemas",
    "title": "Engenheiro de figuras",
    "kind": "build",
    "invite": "Vamos copiar esta pequena construção?",
    "guide": "Mostre o modelo de quatro peças acima das alternativas. Deixe a criança escolher as peças em sequência. Observe planejamento e autocorreção.",
    "support": "Indique a posição inicial, sem montar o restante.",
    "prompt": "Escolha peças para construir algo parecido.",
    "scene": "🏗️ Modelo de quatro peças",
    "options": [
      {
        "art": "🟦",
        "label": "Quadrado azul"
      },
      {
        "art": "🔺",
        "label": "Triângulo vermelho"
      },
      {
        "art": "🟨",
        "label": "Quadrado amarelo"
      },
      {
        "art": "🔵",
        "label": "Círculo azul"
      }
    ],
    "second": [
      {
        "art": "🟨",
        "label": "Quadrado amarelo"
      },
      {
        "art": "🟦",
        "label": "Quadrado azul"
      },
      {
        "art": "🔺",
        "label": "Triângulo vermelho"
      },
      {
        "art": "🔵",
        "label": "Círculo azul"
      }
    ],
    "indicators": [
      "Analisa o modelo",
      "Organiza as peças em sequência",
      "Revisa tentativas quando necessário"
    ]
  },
  {
    "id": "eon-5-social",
    "age": 5,
    "domain": "interação social",
    "title": "Equipe do mapa",
    "kind": "turn",
    "invite": "Vamos planejar uma viagem juntos?",
    "guide": "Convide a criança a escolher um elemento para o mapa. Alterne as escolhas com a assistente, discutindo o próximo local.",
    "support": "Relembre a alternância sem corrigir preferências.",
    "prompt": "Onde podemos ir depois?",
    "scene": "🗺️ Mapa compartilhado",
    "options": [
      {
        "art": "🏞️",
        "label": "Parque"
      },
      {
        "art": "🏠",
        "label": "Casa"
      },
      {
        "art": "🏖️",
        "label": "Praia"
      },
      {
        "art": "🏫",
        "label": "Escola"
      }
    ],
    "second": [
      {
        "art": "🌳",
        "label": "Floresta"
      },
      {
        "art": "🏰",
        "label": "Castelo"
      },
      {
        "art": "🌉",
        "label": "Ponte"
      }
    ],
    "indicators": [
      "Propõe ou negocia escolhas",
      "Alterna ações de maneira compartilhada",
      "Sustenta trocas durante o planejamento"
    ]
  },
  {
    "id": "eon-5-attention",
    "age": 5,
    "domain": "atenção compartilhada",
    "title": "Repórter das pistas",
    "kind": "reveal",
    "invite": "Você será o repórter das descobertas!",
    "guide": "Revele a cena do parque com um elemento inesperado. Aguarde a comunicação da criança e acrescente um comentário próprio relacionado.",
    "support": "Faça uma pergunta aberta adicional sem sugerir resposta.",
    "prompt": "O que você descobriu?",
    "scene": "🏞️ Parque",
    "options": [
      {
        "art": "🛸",
        "label": "Disco voador"
      },
      {
        "art": "🚲",
        "label": "Bicicleta"
      },
      {
        "art": "🌳",
        "label": "Árvore"
      },
      {
        "art": "🐕",
        "label": "Cachorro"
      }
    ],
    "second": [
      {
        "art": "🛸",
        "label": "Disco voador perto da árvore"
      }
    ],
    "indicators": [
      "Compartilha uma descoberta por iniciativa própria ou convite",
      "Acrescenta informação pertinente",
      "Sustenta troca sobre o foco compartilhado"
    ]
  },
  {
    "id": "eon-5-communication",
    "age": 5,
    "domain": "comunicação funcional",
    "title": "Comandante da missão",
    "kind": "hidden",
    "invite": "Você vai me ensinar a montar um desenho secreto.",
    "guide": "A assistente desvia o olhar e a criança escolhe um modelo. Oculte o modelo e peça instruções. A assistente pode reproduzir as escolhas na área de montagem conforme a criança orientar.",
    "support": "Peça uma informação específica quando a instrução não for suficiente. Revele o modelo apenas no final.",
    "prompt": "Qual peça vem primeiro? Onde ela deve ficar?",
    "scene": "🧩 Escolha um modelo secreto",
    "options": [
      {
        "art": "🔵 🔺 🟨",
        "label": "Círculo, triângulo, quadrado"
      },
      {
        "art": "🟨 🔵 🔺",
        "label": "Quadrado, círculo, triângulo"
      },
      {
        "art": "🔺 🟨 🔵",
        "label": "Triângulo, quadrado, círculo"
      }
    ],
    "second": [
      {
        "art": "🔵",
        "label": "Círculo azul"
      },
      {
        "art": "🔺",
        "label": "Triângulo vermelho"
      },
      {
        "art": "🟨",
        "label": "Quadrado amarelo"
      }
    ],
    "indicators": [
      "Transmite instruções compreensíveis",
      "Organiza uma sequência comunicativa",
      "Esclarece a instrução quando não é compreendida"
    ]
  },
  {
    "id": "eon-5-language",
    "age": 5,
    "domain": "linguagem",
    "title": "Inventor de finais",
    "kind": "scene",
    "invite": "Como esta história pode terminar?",
    "guide": "Apresente a situação: a criança prepara uma mochila para ir ao parque, mas começa a chover. Pergunte o que aconteceu e quais finais seriam possíveis.",
    "support": "Se necessário, convide a descrever cada elemento. Não marque uma resposta como certa.",
    "prompt": "O que pode acontecer depois?",
    "scene": "🎒 → 🌳 → 🌧️",
    "options": [
      {
        "art": "☂️",
        "label": "Usar guarda-chuva"
      },
      {
        "art": "🏠",
        "label": "Brincar em casa"
      },
      {
        "art": "⏳",
        "label": "Esperar a chuva passar"
      }
    ],
    "second": [],
    "indicators": [
      "Organiza os acontecimentos",
      "Formula uma possibilidade de desfecho",
      "Comunica uma relação causal ou justificativa"
    ]
  },
  {
    "id": "eon-5-symbolic",
    "age": 5,
    "domain": "cognição social e simbolismo",
    "title": "Dois amigos, um brinquedo",
    "kind": "scene",
    "invite": "Dois amigos querem o mesmo brinquedo. O que podemos fazer?",
    "guide": "Apresente o conflito fictício. Pergunte como cada personagem pode se sentir e explore opções. Aceite soluções não previstas.",
    "support": "Reformule a situação com linguagem simples sem atribuir sentimentos obrigatórios.",
    "prompt": "Como cada um pode estar se sentindo?",
    "scene": "🧒 🚂 🧒 Dois amigos e um trem",
    "options": [
      {
        "art": "🔄",
        "label": "Alternar as vezes"
      },
      {
        "art": "🤝",
        "label": "Brincar juntos"
      },
      {
        "art": "💬",
        "label": "Combinar uma solução"
      }
    ],
    "second": [],
    "indicators": [
      "Reconhece o conflito apresentado",
      "Expressa possibilidade emocional em contexto",
      "Propõe uma alternativa de resolução"
    ]
  },
  {
    "id": "eon-5-flexibility",
    "age": 5,
    "domain": "flexibilidade",
    "title": "Mestre das mudanças",
    "kind": "switch",
    "invite": "Vamos brincar com duas regras?",
    "guide": "Diga: “Quando eu falar sol, toque na lua; quando eu falar lua, toque no sol” somente na segunda etapa. Na primeira, diga sol e lua pedindo o correspondente. Registre se compreendeu a primeira regra antes de mudar.",
    "support": "Reapresente ou demonstre a regra quando necessário. Não interprete inversão sem compreensão prévia.",
    "prompt": "Primeiro toque no que eu disser. Agora toque no outro.",
    "stagePrompts": ["Toque na figura que a assistente disser.", "Agora toque na outra figura."],
    "scene": "☀️ e 🌙 Jogo de comandos",
    "options": [
      {
        "art": "☀️",
        "label": "Sol"
      },
      {
        "art": "🌙",
        "label": "Lua"
      }
    ],
    "second": [
      {
        "art": "🌙",
        "label": "Lua"
      },
      {
        "art": "☀️",
        "label": "Sol"
      }
    ],
    "indicators": [
      "Compreende e executa a regra inicial",
      "Adapta a resposta à nova regra",
      "Inibe a resposta da regra anterior quando aplicável"
    ]
  },
  {
    "id": "eon-5-motor",
    "age": 5,
    "domain": "coordenação visuomotora",
    "title": "Labirinto dos exploradores",
    "kind": "trace",
    "invite": "Vamos seguir a trilha até o farol?",
    "guide": "Mostre um caminho com mudanças de direção. Convide a traçar livremente até o fim e observe o uso da mão, pausas e revisão.",
    "support": "Demonstre o início, sem guiar fisicamente nem exigir velocidade.",
    "prompt": "Siga o caminho como conseguir.",
    "scene": "🗺️ Trilha com mudanças de direção",
    "options": [],
    "second": [],
    "indicators": [
      "Realiza deslocamento digital direcionado",
      "Coordena mudanças de direção",
      "Revisa o traçado ou solicita ajuda"
    ]
  },
  {
    "id": "eon-5-cognition",
    "age": 5,
    "domain": "cognição e resolução de problemas",
    "title": "Construtor de pontes",
    "kind": "build",
    "invite": "Vamos construir uma ponte para o carro passar?",
    "guide": "Mostre o modelo de ponte em três posições: base, cobertura, base. Peça que planeje e escolha as peças na ordem. Depois pergunte como a ponte funciona.",
    "support": "Sugira examinar o modelo e a posição das bases sem entregar a solução completa.",
    "prompt": "Que peças precisamos colocar?",
    "scene": "🚗 Modelo de ponte",
    "options": [
      {
        "art": "🟦",
        "label": "Pilar azul"
      },
      {
        "art": "🟫",
        "label": "Tabuleiro da ponte"
      },
      {
        "art": "🔵",
        "label": "Roda"
      },
      {
        "art": "🟨",
        "label": "Pilar amarelo"
      }
    ],
    "second": [
      {
        "art": "🟦",
        "label": "Pilar azul"
      },
      {
        "art": "🟫",
        "label": "Tabuleiro da ponte"
      },
      {
        "art": "🟨",
        "label": "Pilar amarelo"
      }
    ],
    "indicators": [
      "Antecipa ou organiza etapas",
      "Comunica ou testa a funcionalidade do modelo",
      "Revisa a estratégia quando necessário"
    ]
  }
];
export const EON_RESPONSES = [
  "Observado espontaneamente", "Observado após solicitação", "Observado com apoio",
  "Não observado em oportunidade adequada", "Sem oportunidade adequada", "Preferiu parar",
] as const;
export type EonResponse = typeof EON_RESPONSES[number];
export type EonEvent = { actor: "tela compartilhada" | "assistente"; action: string; elapsedMs: number };
export type EonRecord = {
  opened: boolean; ended: boolean; interrupted: boolean; answers: Partial<Record<number, EonResponse>>;
  notes: string; events: EonEvent[];
};
export const freshEonRecord = (): EonRecord => ({ opened: false, ended: false, interrupted: false, answers: {}, notes: "", events: [] });
export function eonAgeForMonths(months: number): EonAge | undefined {
  if (!Number.isInteger(months) || months < 24 || months > 71) return undefined;
  return Math.floor(months / 12) as EonAge;
}
export const eonMissionsForAge = (age: EonAge) => EON_MISSIONS.filter(m => m.age === age);
export const eonNeedsContext = (record: EonRecord) => Object.values(record.answers).some(v =>
  v === "Observado com apoio" || v === "Não observado em oportunidade adequada" || v === "Sem oportunidade adequada" || v === "Preferiu parar");
export const eonResponsesForRecord = (record: EonRecord | undefined): readonly EonResponse[] =>
  record?.opened ? EON_RESPONSES : ["Sem oportunidade adequada", "Preferiu parar"];
export const eonRecordComplete = (record: EonRecord | undefined) => !!record?.ended &&
  [0, 1, 2].every(i => eonResponsesForRecord(record).some(v => v === record.answers[i])) &&
  (!eonNeedsContext(record) || !!record.notes.trim());
export function eonReport(months: number, records: Record<string, EonRecord>, startedAt: string, context: string, moduleAge?: EonAge): string {
  const chronologicalAge = eonAgeForMonths(months);
  const age = moduleAge ?? chronologicalAge;
  if (!age || !chronologicalAge) return "";
  return [
    EON_VERSION, "Registro observacional mediado em tablet único — revisão médica necessária.",
    "Sem validação psicométrica; não é ADOS-2, rastreio validado ou diagnóstico.",
    "Idade cronológica: " + months + " meses completos. Módulo aplicado: " + age + " anos.",
    "Início: " + startedAt, "Contexto e adaptações: " + (context.trim() || "Não registrados."),
    "Ações da tela compartilhada não identificam automaticamente quem tocou. Tempos incluem mediação e pausas; não são medida normativa.",
    "Motricidade: coordenação visuomotora na tela; não substitui exame motor corporal.",
    ...eonMissionsForAge(age).map((m, i) => {
      const r = records[m.id];
      return [
        (i + 1) + ". " + m.title + " — " + m.domain,
        "Situação: " + m.guide,
        "Estado: " + (!r?.opened ? (r?.ended ? "Não aplicada" : "Não iniciada") : r.interrupted ? "Interrompida" : r.ended ? "Encerrada" : "Em aberto"),
        ...m.indicators.map((label, j) =>
          label + ": " + (eonResponsesForRecord(r).find(value => value === r?.answers[j]) ?? "Não registrado")),
        "Observações: " + (r?.notes.trim() || "Não registradas."),
        ...(r && eonNeedsContext(r) && !r.notes.trim() ? ["Contexto obrigatório pendente; não interpretar ausência de habilidade."] : []),
        "Eventos digitais: " + (r?.events.length ? r.events.map(e => e.elapsedMs + " ms · " + e.actor + " · " + e.action).join(" | ") : "Nenhum registrado."),
      ].join("\n");
    }),
  ].join("\n\n");
}
