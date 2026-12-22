import type { InteractiveScaleDef } from "./interactiveScaleItems";

export const j26Bloco1Items: Record<string, InteractiveScaleDef> = {
  "j26-001": {
    gradient: "from-blue-500 to-indigo-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Motor 0-6m",
    domains: [
      {
        name: "Controle postural",
        items: [
          { text: "Sustenta a cabeça por pelo menos 3 segundos quando colocado de brucos", emoji: "🚶", example: "Ex.: de barriguinha para baixo, ele levanta e segura a cabeça por alguns segundos?" },
          { text: "Levanta a cabeça a 45 graus quando de brucos", emoji: "🚶", example: "Ex.: deitado de bruços, ele ergue a cabeça formando um anguluzinho com o chão?" },
          { text: "Levanta a cabeça a 90 graus quando de brucos", emoji: "🚶", example: "Ex.: de bruços, ele levanta bem a cabeça e olha para frente?" },
          { text: "Mantem a cabeça na linha do corpo quando puxado sentado", emoji: "🚶", example: "Ex.: ao puxá-lo pelas mãos para sentar, a cabeça acompanha sem pender?" },
          { text: "Sustenta a cabeça sem cabeça caindo pra trás quando seguro sentado", emoji: "🚶", example: "Ex.: no colo sentado, a cabeça fica firme sem tombar para trás?" },
          { text: "Controla a cabeça ao ser virado devagar de lado a lado", emoji: "🚶", example: "Ex.: ao girá-lo devagar deitado, a cabeça acompanha o movimento?" },
        ],
      },
      {
        name: "Movimentos ativos",
        items: [
          { text: "Chuta as pernas alternadamente quando deitado de costas", emoji: "🚶", example: "Ex.: deitado de costas, ele pedala as perninhas uma de cada vez?" },
          { text: "Leva as mãos em direção a objetos proximos", emoji: "🧩", example: "Ex.: quando você mostra um brinquedo perto, ele estica os bracinhos para pegar?" },
          { text: "Brinca com as próprias mãos na linha média", emoji: "🧩", example: "Ex.: ele junta as mãozinhas no meio do corpo e brinca com elas?" },
          { text: "Vira o corpo parcialmente de costas pra barriga", emoji: "🚶", example: "Ex.: deitado de costas, ele começa a rolar para o lado tentando virar de bruços?" },
          { text: "Vira de barriga pra costas", emoji: "🚶", example: "Ex.: de bruços, ele consegue rolar sozinho e ficar de barriga para cima?" },
          { text: "Aguenta o peso nas pernas por segundos quando segurado de pé", emoji: "🚶", example: "Ex.: segurando-o em pé, ele firma as perninhas e apoia o peso por instantes?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-002": {
    gradient: "from-blue-500 to-indigo-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Motor 6-12m",
    domains: [
      {
        name: "Sentar e transferencias",
        items: [
          { text: "Senta com apoio por pelo menos 1 minuto", emoji: "🚶", example: "Ex.: apoiado em almofadas, ele fica sentado por cerca de um minuto?" },
          { text: "Senta sem apoio por pelo menos 30 segundos", emoji: "🚶", example: "Ex.: sentado no chão, ele se equilibra sozinho por meio minuto?" },
          { text: "Senta sem apoio por 1 minuto ou mais", emoji: "🚶", example: "Ex.: ele fica sentado firme sem apoio por um minuto ou mais?" },
          { text: "Passa de deitado pra sentado com pouco apoio", emoji: "🚶", example: "Ex.: deitado, ele consegue se sentar quase sozinho, com pouca ajuda?" },
          { text: "Passa de sentado pra de brucos sozinho", emoji: "🚶", example: "Ex.: sentado, ele se joga para frente e fica de bruços sem ajuda?" },
          { text: "Transfere objetos de uma mão pra outra sentado", emoji: "🧩", example: "Ex.: sentado, ele passa o brinquedo de uma mão para a outra?" },
          { text: "Pega objetos do chão sem cair enquanto sentado", emoji: "🧩", example: "Ex.: sentado, ele se inclina para pegar um brinquedo no chão sem tombar?" },
        ],
      },
      {
        name: "Engatinhar e bipedestação",
        items: [
          { text: "Arrasta o corpo no chão pra frente", emoji: "🚶", example: "Ex.: de bruços, ele se arrasta para frente para alcançar um brinquedo?" },
          { text: "Engatinha com barriga erguida do chão", emoji: "🚶", example: "Ex.: ele engatinha apoiado nas mãos e joelhos, com a barriga longe do chão?" },
          { text: "Puxa pra ficar de pé segurando em móvel", emoji: "🚶", example: "Ex.: ele se segura no sofá e se puxa para ficar de pé?" },
          { text: "Fica de pé apoiado por 10 segundos", emoji: "🚶", example: "Ex.: apoiado num móvel, ele fica em pé por uns dez segundos?" },
          { text: "Anda de lado segurando em móvel (cruzando passo)", emoji: "🚶", example: "Ex.: ele anda de ladinho segurando na beirada do sofá?" },
          { text: "Da passos com apoio das duas mãos do adulto", emoji: "🚶", example: "Ex.: segurando as duas mãos dele, ele dá passos para frente?" },
          { text: "Da um ou dois passos sozinho", emoji: "🚶", example: "Ex.: ele solta o apoio e dá um ou dois passinhos sozinho?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-003": {
    gradient: "from-green-500 to-teal-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Linguagem 0-24m",
    domains: [
      {
        name: "Linguagem receptiva",
        items: [
          { text: "Para de chorar ou se acalma ao ouvir a voz da mãe", emoji: "👂", example: "Ex.: quando você fala com ele chorando, ele se acalma ao ouvir sua voz?" },
          { text: "Vira a cabeça na direção de um som forte do lado", emoji: "👂", example: "Ex.: ao ouvir um barulho do lado, ele vira a cabeça procurando?" },
          { text: "Responde ao próprio nome chamado pela mãe", emoji: "👂", example: "Ex.: quando você chama o nome dele, ele para e olha para você?" },
          { text: "Para o que está fazendo quando o adulto fala não", emoji: "👂", example: "Ex.: ao ouvir um \"não\" firme, ele interrompe o que estava fazendo?" },
          { text: "Entende e executa um comando simples com gesto (pega, da)", emoji: "👂", example: "Ex.: você pede \"me dá\" mostrando a mão e ele entrega o objeto?" },
          { text: "Aponta ou olha pra objeto quando o adulto nomeia", emoji: "👀", example: "Ex.: você pergunta \"cadê o cachorro?\" e ele olha na direção certa?" },
          { text: "Entende dois comandos simples seguidos sem gesto", emoji: "👂", example: "Ex.: você diz \"pega a bola e me dá\" sem gestos e ele faz os dois?" },
          { text: "Identifica pelo menos 3 partes do corpo quando perguntado", emoji: "👂", example: "Ex.: você pergunta \"cadê o nariz?\" e ele aponta corretamente?" },
        ],
      },
      {
        name: "Linguagem expressiva",
        items: [
          { text: "Emite sons de vogais (aa, ee) nas primeiras semanas", emoji: "🗣️", example: "Ex.: nos primeiros meses, ele solta sons de vogais como \"aa\" e \"ee\"?" },
          { text: "Balbucia consoante-vogal (ba, ma, da) repetidamente", emoji: "🗣️", example: "Ex.: ele repete sons como \"ba-ba\" e \"da-da\" brincando?" },
          { text: "Usa sílabas duplicadas com intenção (mama, dada, baba)", emoji: "🗣️", example: "Ex.: ele fala \"mama\" ou \"papa\" parecendo chamar você?" },
          { text: "Diz pelo menos 1 palavra com significado antes de 12 meses", emoji: "🗣️", example: "Ex.: antes de um ano, ele já diz alguma palavra com sentido?" },
          { text: "Usa pelo menos 5 palavras diferentes com sentido", emoji: "🗣️", example: "Ex.: ele já usa cinco palavrinhas diferentes no dia a dia?" },
          { text: "Usa pelo menos 10 palavras com sentido", emoji: "🗣️", example: "Ex.: ele já fala umas dez palavras que a família entende?" },
          { text: "Combina duas palavras diferentes (mais água, mama vai)", emoji: "🗣️", example: "Ex.: ele junta duas palavras como \"quer água\" ou \"mamãe vem\"?" },
          { text: "Usa combinações de 2 palavras regularmente no dia a dia", emoji: "🗣️", example: "Ex.: ele já monta frasezinhas de duas palavras com frequência?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-004": {
    gradient: "from-purple-500 to-violet-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Cognição 0-18m",
    domains: [
      {
        name: "Permanência do objeto e causalidade",
        items: [
          { text: "Olha na direção onde objeto desapareceu (4-6m)", emoji: "👀", example: "Ex.: quando o brinquedo cai da mão dele, ele olha para onde sumiu?" },
          { text: "Procura objeto parcialmente coberto com pano", emoji: "🧩", example: "Ex.: você cobre metade do brinquedo com um pano e ele o puxa para pegar?" },
          { text: "Procura objeto completamente escondido sob pano", emoji: "🧩", example: "Ex.: você esconde o brinquedo todo sob o pano e ele levanta para achar?" },
          { text: "Procura objeto em dois lugares possíveis alternados", emoji: "🧩", example: "Ex.: você esconde o brinquedo ora num pano ora noutro e ele procura no lugar certo?" },
          { text: "Encontra objeto escondido sob um de tres panos", emoji: "🧩", example: "Ex.: entre três panos, ele levanta justamente o que esconde o brinquedo?" },
          { text: "Usa objeto como ferramenta pra alcancar outro (pau, cordao)", emoji: "🧩", example: "Ex.: ele puxa um cordão ou usa um objeto para alcançar o brinquedo longe?" },
        ],
      },
      {
        name: "Imitação e resolução de problemas",
        items: [
          { text: "Imita batida de palmas já demonstrada", emoji: "🧩", example: "Ex.: você bate palmas e ele tenta bater também?" },
          { text: "Imita nova ação não vista antes no mesmo dia", emoji: "🧩", example: "Ex.: você mostra um gesto novo e ele copia na hora?" },
          { text: "Imita ação nova após um dia de intervalo", emoji: "🧩", example: "Ex.: ele repete no dia seguinte um gesto que viu você fazer ontem?" },
          { text: "Empurra barreira pra pegar brinquedo atrás", emoji: "🧩", example: "Ex.: ele afasta um obstáculo para alcançar o brinquedo que está atrás?" },
          { text: "Vira recipiente de cabeça pra baixo pra pegar o que está dentro", emoji: "🧩", example: "Ex.: ele vira o potinho de boca para baixo para tirar o que tem dentro?" },
          { text: "Resolve problema de caixa com abertura lateral", emoji: "🧩", example: "Ex.: ele descobre que precisa pegar o brinquedo pela abertura do lado da caixa?" },
        ],
      },
      {
        name: "Exploração e jogo",
        items: [
          { text: "Explora objeto de varias formas (bate, lambe, chacoalha)", emoji: "🧩", example: "Ex.: ele examina o brinquedo batendo, chacoalhando e levando à boca?" },
          { text: "Coloca objeto dentro de recipiente e retira", emoji: "🧩", example: "Ex.: ele coloca os brinquedos dentro de um pote e depois tira?" },
          { text: "Empilha dois objetos grandes", emoji: "🧩", example: "Ex.: ele coloca um bloco grande em cima do outro?" },
          { text: "Encaixa objeto simples em buraco correspondente", emoji: "🧩", example: "Ex.: ele encaixa a peça redonda no furo redondo do brinquedo?" },
          { text: "Faz torres de dois cubos", emoji: "🧩", example: "Ex.: ele empilha dois cubinhos sem derrubar?" },
          { text: "Faz torres de tres a quatro cubos", emoji: "🧩", example: "Ex.: ele monta uma torre de três ou quatro cubinhos?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-005": {
    gradient: "from-cyan-500 to-sky-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Sensorial neonatal",
    domains: [
      {
        name: "Regulação visual e auditiva",
        items: [
          { text: "Fixa o olhar num rosto humano por pelo menos 5 segundos", emoji: "👀", example: "Ex.: perto do rosto dele, ele te encara por alguns segundos?" },
          { text: "Segue rosto humano em arco de 60 graus", emoji: "👀", example: "Ex.: ele acompanha seu rosto com os olhos quando você se move de um lado ao outro?" },
          { text: "Interrompe o choro ao escutar voz calmante suave", emoji: "👂", example: "Ex.: chorando, ele se acalma quando você fala baixinho com ele?" },
          { text: "Franze a testa ou pisca ao som alto repentino", emoji: "👂", example: "Ex.: um barulho forte de repente faz ele piscar ou se assustar?" },
          { text: "Orienta os olhos para fonte de luz difusa", emoji: "👀", example: "Ex.: ele vira os olhos em direção a uma luz suave no ambiente?" },
          { text: "Mostra preferência por voz humana sobre som mecânico", emoji: "👂", example: "Ex.: ele reage mais à sua voz do que a um barulho de aparelho?" },
          { text: "Segue objeto vermelho-branco em movimento lento", emoji: "👀", example: "Ex.: ele acompanha com os olhos um brinquedo colorido movido devagar?" },
        ],
      },
      {
        name: "Regulação tátil e vestibular",
        items: [
          { text: "Acalma com embalo suave rítmico", emoji: "❤️", example: "Ex.: ele se acalma quando você o embala com um balanço suave?" },
          { text: "Acalma ao ser segurado firmemente (contenedor)", emoji: "❤️", example: "Ex.: ele relaxa quando você o segura bem aconchegado no colo?" },
          { text: "Responde ao toque suave na bochecha com busca (rooting)", emoji: "🍽️", example: "Ex.: ao tocar a bochecha dele, ele vira a boca procurando o peito?" },
          { text: "Reage de forma exagerada a toque leve não esperado", emoji: "❤️", example: "Ex.: um toque leve de surpresa faz ele se assustar muito?" },
          { text: "Habituase ao estímulo tátil repetido (não reage mais após 3-4 vezes)", emoji: "❤️", example: "Ex.: depois de tocar o mesmo lugar algumas vezes, ele para de reagir?" },
          { text: "Acalma ao ser colocado em posição de brucos sobre o adulto", emoji: "❤️", example: "Ex.: ele sossega quando você o coloca de bruços sobre o seu peito?" },
          { text: "Mostra preferência pelo odor da mãe", emoji: "❤️", example: "Ex.: ele parece se acalmar ao sentir o cheiro da mãe?" },
        ],
      },
      {
        name: "Estado comportamental",
        items: [
          { text: "Apresenta ciclos alternados de sono-vigilia reconhecíveis", emoji: "😴", example: "Ex.: ele tem momentos claros de sono e de despertar ao longo do dia?" },
          { text: "Consegue ser trazido ao estado de alerta pelo adulto", emoji: "👀", example: "Ex.: você fala e mexe com ele e ele fica atento e acordado?" },
          { text: "Sustenta estado de alerta quieto por pelo menos 2 minutos", emoji: "👀", example: "Ex.: ele fica acordado e calmo, prestando atenção, por alguns minutos?" },
          { text: "Retorna ao sono após estímulo leve sem choro prolongado", emoji: "😴", example: "Ex.: depois de um barulhinho, ele volta a dormir sem chorar muito?" },
          { text: "Mostra sinais de saciedade após mamada (relaxamento, sono)", emoji: "🍽️", example: "Ex.: depois de mamar, ele relaxa e pega no sono satisfeito?" },
          { text: "Consolado em menos de 3 minutos de choro com uma estrategia", emoji: "❤️", example: "Ex.: chorando, ele se acalma em poucos minutos com colo ou embalo?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-007": {
    gradient: "from-rose-500 to-pink-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Socioemocional 0-36m",
    domains: [
      {
        name: "Vinculo e reciprocidade",
        items: [
          { text: "Sorri de volta quando o adulto sorri (sorriso social)", emoji: "❤️", example: "Ex.: quando você sorri para ele, ele sorri de volta?" },
          { text: "Reconhece o rosto da mãe e demonstra preferência", emoji: "❤️", example: "Ex.: ele fica mais animado e calmo ao ver o rosto da mãe?" },
          { text: "Estranha pessoas desconhecidas (ansiedade do estranho)", emoji: "❤️", example: "Ex.: ele fica desconfiado ou chora perto de pessoas que não conhece?" },
          { text: "Busca o adulto de referência quando assustado ou machucado", emoji: "❤️", example: "Ex.: ao se assustar, ele corre ou estende os braços para você?" },
          { text: "Demonstra alegria ao ver o cuidador principal", emoji: "❤️", example: "Ex.: ele se ilumina e se agita de alegria quando você chega?" },
          { text: "Aceita ser consolado pelo cuidador quando chora", emoji: "❤️", example: "Ex.: chorando, ele se acalma quando você o pega no colo?" },
        ],
      },
      {
        name: "Comunicação social",
        items: [
          { text: "Mantem contato de olho durante interação face a face", emoji: "👀", example: "Ex.: durante a brincadeira frente a frente, ele te olha nos olhos?" },
          { text: "Imita expressões faciais do adulto (lingua, boca aberta)", emoji: "❤️", example: "Ex.: você faz careta ou põe a língua para fora e ele imita?" },
          { text: "Vocaliza em turno com o adulto (protoconversa)", emoji: "🗣️", example: "Ex.: você fala, ele responde com sons, como um bate-papo de bebê?" },
          { text: "Aponta para objetos pra mostrar pro adulto", emoji: "❤️", example: "Ex.: ele aponta um cachorro na rua só para você ver junto?" },
          { text: "Olha para onde o adulto aponta", emoji: "👀", example: "Ex.: quando você aponta algo, ele olha na direção que você indicou?" },
          { text: "Compartilha interesse em objetos olhando pro adulto e pro objeto alternadamente", emoji: "👀", example: "Ex.: ele olha o brinquedo, olha para você e volta ao brinquedo, dividindo o interesse?" },
        ],
      },
      {
        name: "Regulação emocional precoce",
        items: [
          { text: "Acalma com estrategias do cuidador (voz, embalo)", emoji: "❤️", example: "Ex.: ele se acalma quando você fala com carinho ou o embala?" },
          { text: "Usa o adulto como base segura pra explorar", emoji: "❤️", example: "Ex.: ele explora o ambiente mas volta a olhar para você de tempos em tempos?" },
          { text: "Aceita separação breve sem choro excessivo (após 18 meses)", emoji: "❤️", example: "Ex.: ele fica um tempinho com outra pessoa sem chorar demais?" },
          { text: "Demonstra empatia básica (tenta confortar criança que chora)", emoji: "❤️", example: "Ex.: ao ver outra criança chorando, ele se aproxima ou tenta confortar?" },
          { text: "Espera breve por comida ou brinquedo sem crise (24-36m)", emoji: "❤️", example: "Ex.: ele consegue esperar um pouquinho pela comida sem fazer birra?" },
          { text: "Nomeia pelo menos 2 emoções básicas em si ou em outros (24-36m)", emoji: "❤️", example: "Ex.: ele diz \"tá triste\" ou \"tá feliz\" para si mesmo ou para alguém?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-008": {
    gradient: "from-orange-500 to-amber-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Motor fino 12-36m",
    domains: [
      {
        name: "Preensão e manipulação",
        items: [
          { text: "Pega objeto pequeno com pincer grip (polegar e indicador)", emoji: "🧩", example: "Ex.: ele pega uma migalha ou uvinha usando a ponta do polegar e do indicador?" },
          { text: "Solta objeto voluntariamente dentro de recipiente", emoji: "🧩", example: "Ex.: ele solta os brinquedos de propósito dentro de um balde?" },
          { text: "Empilha 2 cubos de 2.5 cm", emoji: "🧩", example: "Ex.: ele coloca um cubinho em cima do outro sem cair?" },
          { text: "Empilha 4 cubos sem cair", emoji: "🧩", example: "Ex.: ele monta uma torre de quatro cubos que fica em pé?" },
          { text: "Empilha 6 cubos sem cair", emoji: "🧩", example: "Ex.: ele consegue empilhar seis cubos numa torre firme?" },
          { text: "Coloca 10 pinos em tabuleiro em menos de 3 minutos", emoji: "🧩", example: "Ex.: ele encaixa vários pininhos no tabuleiro de forma rápida?" },
          { text: "Encaixa formas geométricas simples no tabuleiro", emoji: "🧩", example: "Ex.: ele coloca o círculo e o quadrado nos furos certos do brinquedo?" },
          { text: "Vira paginas de livro grosso uma de cada vez", emoji: "🧩", example: "Ex.: ele folheia um livro de páginas grossas virando uma por vez?" },
        ],
      },
      {
        name: "Grafismo e atividades bimanuais",
        items: [
          { text: "Segura lapis ou giz grosso e faz marca no papel", emoji: "🧩", example: "Ex.: ele segura o giz e faz riscos no papel?" },
          { text: "Imita risco vertical no papel", emoji: "🧩", example: "Ex.: você faz um risco de cima para baixo e ele tenta copiar?" },
          { text: "Imita risco horizontal no papel", emoji: "🧩", example: "Ex.: você faz um risco deitado e ele tenta imitar?" },
          { text: "Faz garatuja circular espontaneamente", emoji: "🧩", example: "Ex.: ele rabisca formas arredondadas sozinho no papel?" },
          { text: "Passa objetos pequenos de um recipiente pra outro com colher", emoji: "🧩", example: "Ex.: ele usa a colher para passar grãos de um pote para outro?" },
          { text: "Desembrulha objeto envolto em papel", emoji: "🧩", example: "Ex.: ele consegue tirar o papel que envolve um brinquedo?" },
          { text: "Abre e fecha potinhos com tampa de rosca simples", emoji: "🧩", example: "Ex.: ele gira a tampa para abrir e fechar um potinho?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-009": {
    gradient: "from-yellow-500 to-orange-500",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Atenção conjunta 9-18m",
    domains: [
      {
        name: "Atenção conjunta iniciada pela criança",
        items: [
          { text: "Aponta com o dedo indicador pra mostrar algo interessante (apontamento declarativo)", emoji: "👀", example: "Ex.: ele aponta um avião no céu só para dividir a descoberta com você?" },
          { text: "Leva objeto ao adulto pra mostrar (não só pra pedir)", emoji: "❤️", example: "Ex.: ele traz um brinquedo até você só para mostrar, não para pedir?" },
          { text: "Vocaliza e olha pro adulto ao mesmo tempo pra chamar atenção", emoji: "🗣️", example: "Ex.: ele faz sons e olha para você ao mesmo tempo para chamar sua atenção?" },
          { text: "Olha pro adulto depois de ver algo interessante (checagem social)", emoji: "👀", example: "Ex.: ao ver algo novo, ele olha para você como que perguntando o que acha?" },
          { text: "Mostra objeto ao adulto erguendo-o na direção dele", emoji: "❤️", example: "Ex.: ele levanta o brinquedo na sua direção para você ver?" },
          { text: "Alterna olhar entre adulto e objeto de interesse", emoji: "👀", example: "Ex.: ele fica olhando ora para você, ora para o brinquedo interessante?" },
        ],
      },
      {
        name: "Atenção conjunta respondida pela criança",
        items: [
          { text: "Segue o apontamento do adulto pra objeto distante", emoji: "👀", example: "Ex.: você aponta algo longe e ele olha na direção certa?" },
          { text: "Segue o olhar do adulto quando ele olha pra algo", emoji: "👀", example: "Ex.: quando você fixa o olhar em algo, ele segue seu olhar?" },
          { text: "Para o que está fazendo quando adulto chama nome", emoji: "👂", example: "Ex.: você chama o nome dele e ele para para olhar você?" },
          { text: "Olha pra onde o adulto olha quando ele muda a direção do olhar", emoji: "👀", example: "Ex.: você vira o olhar para o lado e ele acompanha para ver o que você viu?" },
          { text: "Responde ao gesto de 'vem ca' do adulto", emoji: "❤️", example: "Ex.: você faz sinal de \"vem cá\" com a mão e ele se aproxima?" },
          { text: "Participa de brincadeira de dar e receber objeto com adulto", emoji: "🧩", example: "Ex.: ele entra na brincadeira de entregar e receber o brinquedo de volta?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-010": {
    gradient: "from-indigo-500 to-blue-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Global 24-36m",
    domains: [
      {
        name: "Motor grosso",
        items: [
          { text: "Sobe escada alternando os pés com apoio", emoji: "🚶", example: "Ex.: segurando no corrimão, ele sobe a escada trocando os pés?" },
          { text: "Chuta bola grande pra frente sem cair", emoji: "🚶", example: "Ex.: ele chuta a bola para frente sem perder o equilíbrio?" },
          { text: "Corre sem cair na maioria das vezes", emoji: "🚶", example: "Ex.: ele corre pela casa sem cair na maior parte das vezes?" },
          { text: "Pula com os dois pés saindo do chão", emoji: "🚶", example: "Ex.: ele dá pulinhos tirando os dois pés do chão ao mesmo tempo?" },
          { text: "Sobe e desce moveis baixos com segurança", emoji: "🚶", example: "Ex.: ele sobe e desce do sofá com segurança?" },
          { text: "Anda em ponta de pé por pelo menos 3 passos quando pedido", emoji: "🚶", example: "Ex.: você pede e ele anda na ponta dos pés por alguns passos?" },
        ],
      },
      {
        name: "Motor fino",
        items: [
          { text: "Faz torre de 6 cubos ou mais", emoji: "🧩", example: "Ex.: ele empilha seis cubos ou mais numa torre firme?" },
          { text: "Imita tracos no papel (vertical e horizontal)", emoji: "🧩", example: "Ex.: você faz riscos em pé e deitados e ele copia?" },
          { text: "Passa micangas ou massinha em cordao grosso", emoji: "🧩", example: "Ex.: ele enfia contas grandes num cordão para fazer colar?" },
          { text: "Vira paginas de livro fino uma a uma", emoji: "🧩", example: "Ex.: ele folheia um livro comum virando uma página por vez?" },
          { text: "Abre e fecha fecho de correr", emoji: "🧩", example: "Ex.: ele consegue puxar o zíper para abrir e fechar?" },
          { text: "Desenha circulo imitando o adulto", emoji: "🧩", example: "Ex.: você desenha um círculo e ele tenta fazer um parecido?" },
        ],
      },
      {
        name: "Linguagem expressiva",
        items: [
          { text: "Usa pelo menos 50 palavras diferentes com sentido", emoji: "🗣️", example: "Ex.: ele já usa umas cinquenta palavras diferentes no dia a dia?" },
          { text: "Combina 2 palavras regularmente (mais suco, mama não)", emoji: "🗣️", example: "Ex.: ele junta duas palavras como \"quer suco\" ou \"mamãe não\"?" },
          { text: "Faz frases de 3 palavras (quero água fria)", emoji: "🗣️", example: "Ex.: ele já monta frases de três palavras como \"quero água fria\"?" },
          { text: "Usa pronomes eu e meu de forma consistente", emoji: "🗣️", example: "Ex.: ele fala \"eu quero\" ou \"é meu\" corretamente?" },
          { text: "Conta o que aconteceu com frases simples", emoji: "🗣️", example: "Ex.: ele conta com frases simples o que fez no parquinho?" },
          { text: "Nomeia pelo menos 5 figuras comuns em livro", emoji: "🗣️", example: "Ex.: mostrando figuras no livro, ele nomeia pelo menos cinco delas?" },
        ],
      },
      {
        name: "Linguagem receptiva",
        items: [
          { text: "Segue instrução de 2 partes sem gesto (pega a bola e coloca na caixa)", emoji: "👂", example: "Ex.: você diz \"pega a bola e põe na caixa\" sem gestos e ele faz os dois?" },
          { text: "Entende conceitos de tamanho grande e pequeno", emoji: "👂", example: "Ex.: você pede a bola grande e ele escolhe a maior?" },
          { text: "Identifica 6 partes do corpo quando nomeadas", emoji: "👂", example: "Ex.: você pergunta cadê o pé, a mão, a orelha e ele aponta certo?" },
          { text: "Entende perguntas simples com onde e o que", emoji: "👂", example: "Ex.: você pergunta \"onde está o papai?\" e ele responde ou aponta?" },
          { text: "Segue instrução negativa simples (não pega isso)", emoji: "👂", example: "Ex.: você diz \"não pega isso\" e ele obedece?" },
          { text: "Aponta pra figuras de ações simples em livro (menino correndo)", emoji: "👀", example: "Ex.: você pergunta \"quem está correndo?\" no livro e ele aponta a figura?" },
        ],
      },
      {
        name: "Social e autocuidado",
        items: [
          { text: "Come com colher com pouco derramamento", emoji: "🍽️", example: "Ex.: ele come sozinho com a colher derramando pouca comida?" },
          { text: "Bebe em copo sem tampa", emoji: "🍽️", example: "Ex.: ele bebe no copo comum sem entornar tudo?" },
          { text: "Tenta tirar roupa simples (meias, sapatos)", emoji: "🧩", example: "Ex.: ele tenta tirar as meias ou os sapatos sozinho?" },
          { text: "Brinca do lado de outras crianças (jogo paralelo)", emoji: "🧩", example: "Ex.: ele brinca ao lado de outras crianças, mesmo cada um no seu?" },
          { text: "Imita atividades domésticas em brincar simbólico", emoji: "🧩", example: "Ex.: ele finge varrer, cozinhar ou falar ao telefone brincando?" },
          { text: "Pede pra usar o banheiro ou avisa quando já foi", emoji: "🧩", example: "Ex.: ele avisa que quer fazer xixi ou que já fez?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-011": {
    gradient: "from-violet-500 to-purple-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Global 36-60m",
    domains: [
      {
        name: "Motor e coordenação",
        items: [
          { text: "Sobe escada alternando os pés sem apoio", emoji: "🚶", example: "Ex.: ele sobe a escada trocando os pés sem se segurar?" },
          { text: "Pula num só pé por pelo menos 2 saltos", emoji: "🚶", example: "Ex.: ele consegue pular em um pé só duas ou mais vezes?" },
          { text: "Anda sobre linha reta sem cair", emoji: "🚶", example: "Ex.: ele anda sobre uma linha no chão mantendo o equilíbrio?" },
          { text: "Chuta bola com precisão em direção determinada", emoji: "🚶", example: "Ex.: ele chuta a bola mirando para onde quer?" },
          { text: "Anda de triciclo ou bicicleta com rodinhas", emoji: "🚶", example: "Ex.: ele pedala o triciclo ou a bicicleta com rodinhas?" },
          { text: "Pula de um degrau baixo com os dois pés", emoji: "🚶", example: "Ex.: ele pula de um degrau baixo caindo com os dois pés juntos?" },
        ],
      },
      {
        name: "Motor fino e grafismo",
        items: [
          { text: "Recorta papel com tesoura de ponta arredondada", emoji: "🧩", example: "Ex.: ele corta o papel com a tesourinha sem cortes de ponta?" },
          { text: "Copia um circulo reconhecível", emoji: "🧩", example: "Ex.: você desenha um círculo e ele copia um que dá para reconhecer?" },
          { text: "Copia uma cruz reconhecível", emoji: "🧩", example: "Ex.: você faz uma cruz e ele consegue copiar?" },
          { text: "Desenha figura humana com pelo menos 3 partes", emoji: "🧩", example: "Ex.: ele desenha uma pessoa com cabeça, corpo e pernas, por exemplo?" },
          { text: "Escreve algumas letras do próprio nome com modelo", emoji: "🧩", example: "Ex.: com o nome à vista, ele copia algumas letras dele?" },
          { text: "Encaixa pecas de quebra-cabeça de 6-8 pecas", emoji: "🧩", example: "Ex.: ele monta um quebra-cabeça de seis a oito peças?" },
        ],
      },
      {
        name: "Linguagem e comunicação",
        items: [
          { text: "Faz perguntas com por que e como", emoji: "🗣️", example: "Ex.: ele pergunta \"por que?\" e \"como?\" com frequência?" },
          { text: "Conta história de livro com suas próprias palavras", emoji: "🗣️", example: "Ex.: ele reconta a historinha do livro do jeito dele?" },
          { text: "Usa plural e passado na maioria das vezes corretamente", emoji: "🗣️", example: "Ex.: ele fala \"os cachorros\" e \"eu comi\" corretamente na maioria das vezes?" },
          { text: "Diz seu nome completo quando perguntado", emoji: "🗣️", example: "Ex.: você pergunta o nome dele e ele diz o nome completo?" },
          { text: "Descreve função de objetos comuns (pra que serve o garfo)", emoji: "🗣️", example: "Ex.: você pergunta para que serve o garfo e ele explica?" },
          { text: "Mantem conversa de 3 ou mais trocas de turno", emoji: "🗣️", example: "Ex.: ele mantém um papo de ida e volta por várias falas?" },
        ],
      },
      {
        name: "Cognição e aprendizagem pre-escolar",
        items: [
          { text: "Conta de 1 a 10 de memória", emoji: "🧩", example: "Ex.: ele conta de um a dez de cor?" },
          { text: "Identifica pelo menos 4 cores básicas", emoji: "🧩", example: "Ex.: você aponta e ele nomeia vermelho, azul, amarelo e verde?" },
          { text: "Identifica algumas letras do próprio nome", emoji: "🧩", example: "Ex.: ele reconhece algumas letras do próprio nome?" },
          { text: "Compreende conceitos espaciais básicos (em cima, embaixo, dentro, fora)", emoji: "🧩", example: "Ex.: você pede para pôr o brinquedo embaixo da mesa e ele faz?" },
          { text: "Entende o conceito de igual e diferente em objetos", emoji: "🧩", example: "Ex.: ele aponta qual objeto é igual e qual é diferente?" },
          { text: "Forma categorias simples (animais, comidas, brinquedos)", emoji: "🧩", example: "Ex.: ele separa as figuras em grupos de animais, comidas e brinquedos?" },
        ],
      },
      {
        name: "Social e autonomia",
        items: [
          { text: "Usa banheiro de forma independente durante o dia", emoji: "🧩", example: "Ex.: ele vai ao banheiro sozinho durante o dia?" },
          { text: "Lava mãos sozinho com supervisão", emoji: "🧩", example: "Ex.: ele lava as mãos sozinho, só com você por perto?" },
          { text: "Veste roupas simples com pouca ajuda", emoji: "🧩", example: "Ex.: ele veste uma camiseta ou short com pouca ajuda?" },
          { text: "Brinca em grupo com crianças da mesma idade", emoji: "❤️", example: "Ex.: ele brinca junto com outras crianças da idade dele?" },
          { text: "Espera sua vez em jogo simples", emoji: "❤️", example: "Ex.: num joguinho de revezar, ele espera a vez dele?" },
          { text: "Demonstra empatia ao ver colega machucado", emoji: "❤️", example: "Ex.: ao ver um coleguinha se machucar, ele se preocupa ou tenta ajudar?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },


  "j26-013": {
    gradient: "from-sky-500 to-blue-600",
    instruction: "Marque o que a criança já demonstra de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Triagem auditiva 0-24m",
    domains: [
      {
        name: "Resposta a sons",
        items: [
          { text: "Para de mamar ou movimenta os olhos ao ouvir som novo", emoji: "👂", example: "Ex.: durante a mamada, ele para ou mexe os olhos ao ouvir um som novo?" },
          { text: "Vira a cabeça em direção a um chocalho ou sino fora do campo visual", emoji: "👂", example: "Ex.: um chocalho ao lado, fora da vista, faz ele virar a cabeça?" },
          { text: "Para de chorar ou muda o comportamento ao ouvir música calma", emoji: "👂", example: "Ex.: chorando, ele se acalma ao ouvir uma música suave?" },
          { text: "Reage com susto a barulhos altos e inesperados", emoji: "👂", example: "Ex.: um barulho forte de repente faz ele se assustar?" },
          { text: "Reconhece e reage diferente a sons familiares versus desconhecidos", emoji: "👂", example: "Ex.: ele reage diferente à sua voz e a um som estranho?" },
        ],
      },
      {
        name: "Desenvolvimento auditivo-linguístico",
        items: [
          { text: "Localiza a voz da mãe ou cuidador principal pelo som", emoji: "👂", example: "Ex.: ao ouvir a mãe falar, ele vira para achar de onde vem a voz?" },
          { text: "Responde ao próprio nome chamado de longe", emoji: "👂", example: "Ex.: você chama o nome dele de outro cômodo e ele responde?" },
          { text: "Imita sons ou sílabas que o adulto fez", emoji: "🗣️", example: "Ex.: você faz \"ba-ba\" e ele tenta repetir?" },
          { text: "Entende pelo menos 3 palavras sem precisar de gesto", emoji: "👂", example: "Ex.: ele entende palavras como \"mamá\", \"não\" e \"tchau\" sem gestos?" },
          { text: "Demonstra prazer ao ouvir musicas infantis conhecidas", emoji: "👂", example: "Ex.: ele fica animado ao ouvir uma cantiga que já conhece?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-014": {
    gradient: "from-amber-500 to-yellow-600",
    instruction: "Marque o que a criança já demonstra de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Visual funcional 0-12m",
    domains: [
      {
        name: "Fixação e rastreio visual",
        items: [
          { text: "Fixa o olhar em rosto humano a 30 cm por pelo menos 5 segundos", emoji: "👀", example: "Ex.: com seu rosto a um palmo dele, ele te encara por alguns segundos?" },
          { text: "Segue rosto humano em arco de 90 graus lateralmente", emoji: "👀", example: "Ex.: ele acompanha seu rosto com os olhos quando você se move para o lado?" },
          { text: "Segue objeto vermelho em movimento lento em arco de 180 graus", emoji: "👀", example: "Ex.: ele acompanha um brinquedo vermelho de um lado ao outro?" },
          { text: "Fixa o olhar em objeto colorido e brilhante a distância de 1 metro", emoji: "👀", example: "Ex.: ele fixa o olhar num brinquedo colorido a mais ou menos um metro?" },
          { text: "Rastreia objeto que se move verticalmente", emoji: "👀", example: "Ex.: ele acompanha com os olhos um brinquedo que sobe e desce?" },
          { text: "Mantem fixação visual em objeto que para e recomeca a mover", emoji: "👀", example: "Ex.: ele continua olhando o brinquedo mesmo quando ele para e volta a se mover?" },
        ],
      },
      {
        name: "Resposta visual social e ao ambiente",
        items: [
          { text: "Sorri para rosto humano em resposta ao sorriso do adulto", emoji: "❤️", example: "Ex.: quando você sorri para ele, ele sorri de volta?" },
          { text: "Demonstra reconhecimento visual da mãe em relação a estranho", emoji: "👀", example: "Ex.: ele reage diferente ao ver a mãe e ao ver alguém estranho?" },
          { text: "Explora objetos com os olhos antes de pegar", emoji: "👀", example: "Ex.: ele observa o brinquedo com os olhos antes de esticar a mão?" },
          { text: "Olha para própria mão quando levantada diante dos olhos", emoji: "👀", example: "Ex.: ele fica olhando a própria mãozinha à frente do rosto?" },
          { text: "Procura visualmente objeto que caiu do campo visual", emoji: "👀", example: "Ex.: quando o brinquedo cai, ele procura com os olhos para onde foi?" },
          { text: "Demonstra preferência visual por rostos versus objetos inanimados", emoji: "👀", example: "Ex.: ele olha mais para rostos do que para objetos parados?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-015": {
    gradient: "from-fuchsia-500 to-pink-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Autonomia 2-5 anos",
    domains: [
      {
        name: "Alimentação e higiene",
        items: [
          { text: "Come com colher sem derramar a maior parte da comida", emoji: "🍽️", example: "Ex.: ela come com a colher sem derramar quase nada?" },
          { text: "Bebe em copo comum sem ajuda", emoji: "🍽️", example: "Ex.: ela bebe no copo sozinha sem entornar?" },
          { text: "Come com garfo de forma funcional", emoji: "🍽️", example: "Ex.: ela espeta e leva a comida à boca com o garfo?" },
          { text: "Lava as mãos quando mandado com pouca ajuda", emoji: "🧩", example: "Ex.: você pede e ela lava as mãos quase sozinha?" },
          { text: "Escova os dentes com supervisão (move a escova sozinho)", emoji: "🧩", example: "Ex.: ela escova os dentes sozinha, só com você acompanhando?" },
          { text: "Assoa o nariz quando pedido", emoji: "🧩", example: "Ex.: você oferece o lenço e ela assoa o nariz?" },
        ],
      },
      {
        name: "Vestuário e mobilidade",
        items: [
          { text: "Tira meias e sapatos sem ajuda", emoji: "🧩", example: "Ex.: ela tira as meias e os sapatos sozinha?" },
          { text: "Coloca meias sem ajuda", emoji: "🧩", example: "Ex.: ela veste as meias sozinha?" },
          { text: "Tira calcinha ou cueca sem ajuda", emoji: "🧩", example: "Ex.: ela abaixa e tira a roupa de baixo sozinha, por exemplo para o banheiro?" },
          { text: "Coloca roupas largas sem ajuda (sem boto ou fecho)", emoji: "🧩", example: "Ex.: ela veste uma camiseta ou short largo sem ajuda?" },
          { text: "Coloca calcado sem amarrar", emoji: "🧩", example: "Ex.: ela calça o sapato sozinha, mesmo sem amarrar?" },
          { text: "Sobe e desce escada com alternância e sem apoio", emoji: "🚶", example: "Ex.: ela sobe e desce a escada trocando os pés sem se segurar?" },
        ],
      },
      {
        name: "Controle esfincteriano e rotina",
        items: [
          { text: "Pede pra usar o banheiro antes de fazer xixi", emoji: "🧩", example: "Ex.: ela avisa que quer fazer xixi antes de escapar?" },
          { text: "Usa o banheiro sem ajuda durante o dia (só supervisão)", emoji: "🧩", example: "Ex.: ela usa o banheiro durante o dia só com você por perto?" },
          { text: "Vai ao banheiro sozinho sem precisar que o adulto leve", emoji: "🧩", example: "Ex.: ela vai ao banheiro por conta própria sem você levar?" },
          { text: "Dorme sem fralda de noite sem molhar a cama na maioria das vezes", emoji: "😴", example: "Ex.: ela dorme sem fralda e acorda seca na maioria das noites?" },
          { text: "Segue rotina da manha com lembretes minimos", emoji: "🧩", example: "Ex.: ela cumpre a rotina da manhã com pouquíssimos lembretes?" },
          { text: "Guarda brinquedos no lugar com pouca orientação", emoji: "🧩", example: "Ex.: ela guarda os brinquedos no lugar com pouca ajuda?" },
        ],
      },
    ],
    bands: [
      { minPct: 85, classification: "Desenvolvimento adequado", color: "emerald", description: "Desenvolvimento adequado" },
      { minPct: 65, classification: "Em desenvolvimento - vigiar", color: "amber", description: "Em desenvolvimento - vigiar" },
      { minPct: 45, classification: "Sinais de alerta", color: "orange", description: "Sinais de alerta" },
      { minPct: 0, classification: "Atraso provável", color: "red", description: "Atraso provável" },
    ],
  },

  "j26-020": {
    gradient: "from-violet-500 to-red-600",
    instruction: "Com que frequência você observa esses comportamentos na criança?",
    labels: ["Nunca", "Às vezes", "Frequentemente"],
    scoreDirection: "higher_worse",
    totalLabel: "Linguagem pragmática TEA",
    domains: [
      {
        name: "Função comunicativa",
        items: [
          { text: "Usa a comunicação apenas para pedir objetos ou ações (função instrumental)", emoji: "🗣️", example: "Ex.: ele só fala para pedir coisas, quase nunca para conversar ou comentar?" },
          { text: "Não usa linguagem para comentar ou compartilhar observações", emoji: "🗣️", example: "Ex.: ele deixa de comentar \"olha o cachorro\" só para dividir com você?" },
          { text: "Não chama o adulto para mostrar algo interessante", emoji: "❤️", example: "Ex.: ele acha algo legal e não chama você para ver junto?" },
          { text: "Repete frases ouvidas em outros contextos fora do lugar (ecolalia)", emoji: "🗣️", example: "Ex.: ele repete falas de desenho ou propaganda em momentos que não combinam?" },
          { text: "Usa frases prontas sem adaptar ao contexto da conversa", emoji: "🗣️", example: "Ex.: ele usa frases decoradas que não encaixam no assunto da conversa?" },
          { text: "Responde a perguntas com a mesma frase usada na pergunta (ecolalia imediata)", emoji: "🗣️", example: "Ex.: você pergunta \"quer suco?\" e ele responde \"quer suco?\" em vez de sim ou não?" },
          { text: "Não faz perguntas espontâneas sobre o mundo ou as pessoas", emoji: "🗣️", example: "Ex.: ele quase nunca pergunta \"por que?\" ou \"o que é isso?\"?" },
          { text: "Usa linguagem muito formal ou robótica para a idade", emoji: "🗣️", example: "Ex.: ele fala de um jeito adulto ou mecânico demais para a idade?" },
          { text: "Não usa linguagem para protestar ou recusar de forma convencional", emoji: "🗣️", example: "Ex.: em vez de dizer \"não quero\", ele chora ou se joga no chão?" },
          { text: "Tem dificuldade de usar pronomes eu e você corretamente", emoji: "🗣️", example: "Ex.: ele troca \"eu\" por \"você\", falando \"você quer\" quando quer algo?" },
        ],
      },
      {
        name: "Pragmatica e reciprocidade conversacional",
        items: [
          { text: "Fala sobre o tema de interesse sem perceber que o outro perdeu o interesse", emoji: "🗣️", example: "Ex.: ele fala sem parar do assunto favorito sem notar que o outro cansou?" },
          { text: "Não espera a vez do outro na conversa (interrompe ou se sobrepos)", emoji: "🗣️", example: "Ex.: ele interrompe e fala por cima sem esperar a vez na conversa?" },
          { text: "Não ajusta o volume ou tom de voz conforme o contexto", emoji: "🗣️", example: "Ex.: ele fala alto demais em lugares onde precisaria falar baixo?" },
          { text: "Interpreta tudo de forma literal (não entende piada, ironia, metafora)", emoji: "🗣️", example: "Ex.: você diz \"tá chovendo canivete\" e ele entende ao pé da letra?" },
          { text: "Não mantem topico de conversa iniciado pelo outro", emoji: "🗣️", example: "Ex.: o outro começa um assunto e ele logo muda para o que ele quer?" },
          { text: "Não usa linguagem corporal e gestos pra apoiar a fala", emoji: "🗣️", example: "Ex.: ele fala quase sem gestos ou expressão para acompanhar?" },
          { text: "Não responde a perguntas indiretas ou dicas sociais na conversa", emoji: "❤️", example: "Ex.: você diz \"que frio\" esperando fechar a janela e ele não capta a deixa?" },
          { text: "Não percebe quando o interlocutor está entediado ou quer mudar de assunto", emoji: "❤️", example: "Ex.: ele não nota quando a pessoa dá sinais de tédio ou quer encerrar?" },
          { text: "Usa contato visual inadequado na conversa (muito intenso ou quase ausente)", emoji: "👀", example: "Ex.: ele quase não olha nos olhos ou fixa o olhar de forma intensa demais?" },
          { text: "Não pede esclarecimento quando não entende o que foi dito", emoji: "🗣️", example: "Ex.: ele não entende algo mas não pergunta e segue perdido?" },
        ],
      },
    ],
    bands: [
      { minPct: 70, classification: "Perfil sensorial intenso", color: "red", description: "Perfil sensorial intenso" },
      { minPct: 50, classification: "Perfil sensorial moderado", color: "orange", description: "Perfil sensorial moderado" },
      { minPct: 25, classification: "Perfil sensorial leve", color: "amber", description: "Perfil sensorial leve" },
      { minPct: 0, classification: "Sem alteração sensorial relevante", color: "emerald", description: "Sem alteração sensorial relevante" },
    ],
  },

  "j26-021": {
    gradient: "from-red-500 to-violet-600",
    instruction: "Com que frequência você observa esses comportamentos na criança?",
    labels: ["Nunca", "Às vezes", "Frequentemente"],
    scoreDirection: "higher_worse",
    totalLabel: "Atenção conjunta TEA expandida",
    domains: [
      {
        name: "Atenção conjunta iniciada",
        items: [
          { text: "Não aponta para mostrar objetos ao adulto (apontamento declarativo ausente)", emoji: "👀", example: "Ex.: ele deixa de apontar coisas interessantes só para você ver junto?" },
          { text: "Não traz objetos ao adulto para mostrar sem querer pedir nada", emoji: "❤️", example: "Ex.: ele nunca traz um brinquedo só para mostrar, sem estar pedindo algo?" },
          { text: "Não olha para o adulto depois de ver algo interessante", emoji: "👀", example: "Ex.: ao ver algo novo, ele não olha para você para dividir a reação?" },
          { text: "Não vocaliza para chamar atenção do adulto para algo no ambiente", emoji: "🗣️", example: "Ex.: ele vê algo e não faz sons nem chama para você reparar?" },
          { text: "Não alterna o olhar entre adulto e objeto de interesse", emoji: "👀", example: "Ex.: ele não fica olhando ora para você, ora para o brinquedo?" },
          { text: "Não gesticula para compartilhar experiencias", emoji: "❤️", example: "Ex.: ele não usa gestos para dividir o que está sentindo ou vendo?" },
          { text: "Não busca validação do adulto em situações novas ou ambiguas", emoji: "❤️", example: "Ex.: diante de algo novo, ele não te olha buscando aprovação?" },
          { text: "Não demonstra orgulho ao mostrar uma conquista para o adulto", emoji: "❤️", example: "Ex.: ele faz algo difícil e não corre para mostrar a você todo orgulhoso?" },
        ],
      },
      {
        name: "Atenção conjunta respondida",
        items: [
          { text: "Não segue o dedo quando o adulto aponta para objeto distante", emoji: "👀", example: "Ex.: você aponta algo longe e ele olha para o seu dedo, não para o objeto?" },
          { text: "Não olha para onde o adulto está olhando", emoji: "👀", example: "Ex.: você fixa o olhar em algo e ele não acompanha para ver o quê?" },
          { text: "Não responde ao próprio nome de forma consistente", emoji: "👂", example: "Ex.: você chama o nome dele e muitas vezes ele não reage?" },
          { text: "Não para o que está fazendo quando o adulto chama para ver algo", emoji: "👂", example: "Ex.: você o chama para ver algo e ele não interrompe o que faz?" },
          { text: "Não participa de brincadeira de dar e receber com adulto", emoji: "🧩", example: "Ex.: ele não entra na brincadeira de entregar e receber o brinquedo de volta?" },
          { text: "Não responde ao sorriso social do adulto com sorriso", emoji: "❤️", example: "Ex.: você sorri para ele e ele não retribui o sorriso?" },
          { text: "Não imita ações simples demonstradas pelo adulto", emoji: "🧩", example: "Ex.: você bate palmas ou dá tchau e ele não imita?" },
          { text: "Não reage ao desapontamento ou aprovação expressados pelo adulto", emoji: "❤️", example: "Ex.: ele não percebe quando você mostra alegria ou chateação com algo?" },
        ],
      },
    ],
    bands: [
      { minPct: 70, classification: "Perfil sensorial intenso", color: "red", description: "Perfil sensorial intenso" },
      { minPct: 50, classification: "Perfil sensorial moderado", color: "orange", description: "Perfil sensorial moderado" },
      { minPct: 25, classification: "Perfil sensorial leve", color: "amber", description: "Perfil sensorial leve" },
      { minPct: 0, classification: "Sem alteração sensorial relevante", color: "emerald", description: "Sem alteração sensorial relevante" },
    ],
  },

  "j26-022": {
    gradient: "from-indigo-500 to-purple-600",
    instruction: "Avalie o desempenho da criança em cada tarefa.",
    labels: ["Não realiza", "Parcialmente", "Realiza adequadamente"],
    scoreDirection: "higher_better",
    totalLabel: "Teoria da mente TEA",
    domains: [
      {
        name: "Reconhecimento emocional e perspectiva",
        items: [
          { text: "Identifica emoções básicas em fotos de rostos (alegria, tristeza, raiva, medo)", emoji: "❤️", example: "Ex.: mostrando uma foto, ela diz se o rosto está feliz, triste ou com raiva?" },
          { text: "Identifica emoções mais complexas em fotos ou historias (orgulho, vergonha, ciume)", emoji: "❤️", example: "Ex.: ela reconhece numa história quando alguém está com vergonha ou ciúme?" },
          { text: "Explica por que um personagem de história ficou triste ou bravo", emoji: "❤️", example: "Ex.: ela explica por que o personagem do livro ficou bravo?" },
          { text: "Reconhece a diferenca entre o que e real e o que e fantasia em história", emoji: "🧩", example: "Ex.: ela sabe dizer o que é de verdade e o que é faz de conta na história?" },
          { text: "Entende que pessoas diferentes podem gostar de coisas diferentes", emoji: "❤️", example: "Ex.: ela entende que o amigo pode gostar de algo que ela não gosta?" },
          { text: "Percebe quando alguem está fingindo uma emoção que não sente", emoji: "❤️", example: "Ex.: ela nota quando alguém finge estar feliz mas não está?" },
          { text: "Entende que informações diferentes levam a conclusões diferentes", emoji: "🧩", example: "Ex.: ela entende que quem não viu o que aconteceu pode pensar diferente?" },
          { text: "Adapta o que fala conforme o que o interlocutor já sabe ou não sabe", emoji: "🗣️", example: "Ex.: ela explica mais detalhes para quem não sabe do assunto?" },
          { text: "Explica intenção por trás de uma ação (fez de proposito ou sem querer)", emoji: "❤️", example: "Ex.: ela diz se o personagem fez de propósito ou sem querer?" },
          { text: "Entende que machucar sem querer e diferente de machucar com raiva", emoji: "❤️", example: "Ex.: ela distingue esbarrar sem querer de bater de propósito?" },
        ],
      },
      {
        name: "Falsa crenca e atribuição de estados mentais",
        items: [
          { text: "Passa na tarefa clássica de falsa crenca de 1a ordem (onde Sally vai procurar a bola)", emoji: "🧩", example: "Ex.: na história da bola escondida, ela acerta onde a personagem vai procurar?" },
          { text: "Explica que Sally vai procurar onde ela deixou porque ela não sabe que mudou", emoji: "🧩", example: "Ex.: ela explica que a personagem procura no lugar antigo porque não viu a mudança?" },
          { text: "Passa na tarefa de falsa crenca com conteudo inesperado (caixa de chocolate com lapis)", emoji: "🧩", example: "Ex.: numa caixa de bombom cheia de lápis, ela diz o que outra criança pensaria ter dentro?" },
          { text: "Entende que um personagem pode ter crenca errada sobre o que outro personagem pensa (2a ordem)", emoji: "🧩", example: "Ex.: ela entende que um personagem pode se enganar sobre o que o outro pensa?" },
          { text: "Identifica gafe social em história (disse algo que não devia)", emoji: "❤️", example: "Ex.: ela percebe quando um personagem falou algo que magoou sem querer?" },
          { text: "Entende humor e piada simples com duplo sentido", emoji: "🗣️", example: "Ex.: ela ri e entende uma piadinha de duplo sentido?" },
          { text: "Identifica mentira branca versus mentira maliciosa em história", emoji: "❤️", example: "Ex.: ela diferencia uma mentirinha para agradar de uma mentira para enganar?" },
          { text: "Entende o que e sarcasmo em contexto simples", emoji: "🗣️", example: "Ex.: ela percebe quando alguém diz \"que ótimo\" de forma irônica?" },
          { text: "Explica a diferenca entre o que um personagem disse e o que quis dizer", emoji: "🗣️", example: "Ex.: ela explica que o personagem falou uma coisa mas quis dizer outra?" },
          { text: "Compreende que duas pessoas podem ter intenção diferente no mesmo comportamento", emoji: "❤️", example: "Ex.: ela entende que a mesma atitude pode ter intenções diferentes em cada pessoa?" },
        ],
      },
    ],
    bands: [
      { minPct: 80, classification: "Teoria da mente presente", color: "emerald", description: "Teoria da mente presente" },
      { minPct: 60, classification: "TM parcialmente desenvolvida", color: "amber", description: "TM parcialmente desenvolvida" },
      { minPct: 40, classification: "TM comprometida", color: "orange", description: "TM comprometida" },
      { minPct: 0, classification: "TM muito comprometida", color: "red", description: "TM muito comprometida" },
    ],
  },

  "j26-026": {
    gradient: "from-green-500 to-emerald-600",
    instruction: "Marque o que a criança já realiza de forma consistente.",
    labels: ["Ainda não", "Às vezes / começando", "Sim, já faz"],
    scoreDirection: "higher_better",
    totalLabel: "Habilidades de brincar TEA",
    domains: [
      {
        name: "Brincar funcional e exploratório",
        items: [
          { text: "Usa brinquedos da forma convencional (carro anda, colher mexe comida)", emoji: "🧩", example: "Ex.: ela faz o carrinho andar e a colher mexer a comida do jeito certo?" },
          { text: "Explora brinquedos novos de formas variadas", emoji: "🧩", example: "Ex.: com um brinquedo novo, ela testa de várias maneiras o que ele faz?" },
          { text: "Combina dois brinquedos em brincadeira simples (bota boneca no carrinho)", emoji: "🧩", example: "Ex.: ela coloca a boneca dentro do carrinho, juntando os brinquedos?" },
          { text: "Brinca de forma independente por pelo menos 10 minutos", emoji: "🧩", example: "Ex.: ela brinca sozinha, entretida, por uns dez minutos?" },
          { text: "Faz sequencias de ações com brinquedos (da comida, faz dormir, cobre)", emoji: "🧩", example: "Ex.: ela dá comida à boneca, depois faz dormir e cobre, em sequência?" },
          { text: "Usa objetos cotidianos como se fossem brinquedos de forma funcional", emoji: "🧩", example: "Ex.: ela usa uma panela e uma colher de verdade para brincar de cozinhar?" },
          { text: "Varia as brincadeiras ao longo do dia", emoji: "🧩", example: "Ex.: ela muda de brincadeira durante o dia em vez de repetir sempre a mesma?" },
        ],
      },
      {
        name: "Brincar simbólico e social",
        items: [
          { text: "Faz de conta que objeto e outra coisa (caixa vira carro, pau vira espada)", emoji: "🧩", example: "Ex.: ela finge que a caixa é um carro ou o cabo de vassoura é um cavalo?" },
          { text: "Usa boneca ou bicho de pelucia como personagem com vida própria", emoji: "🧩", example: "Ex.: ela faz a boneca falar e agir como se tivesse vida?" },
          { text: "Cria enredos de história com brinquedos de forma espontânea", emoji: "🧩", example: "Ex.: ela inventa historinhas com os brinquedos sozinha?" },
          { text: "Brinca de faz de conta envolvendo papeis (medico, mãe, professor)", emoji: "🧩", example: "Ex.: ela brinca de ser médica, mãe ou professora?" },
          { text: "Adapta o enredo da brincadeira quando o adulto sugere algo diferente", emoji: "🧩", example: "Ex.: você sugere uma novidade na brincadeira e ela incorpora à história?" },
          { text: "Inicia brincadeiras temáticas de forma espontânea", emoji: "🧩", example: "Ex.: ela mesma começa uma brincadeira com tema, como escolinha ou mercado?" },
          { text: "Usa linguagem durante o brincar pra construir enredo", emoji: "🗣️", example: "Ex.: ela vai narrando e dando falas aos personagens enquanto brinca?" },
        ],
      },
      {
        name: "Interação no brincar",
        items: [
          { text: "Brinca perto de outras crianças sem fugir ou ignorar (brincar paralelo)", emoji: "❤️", example: "Ex.: ela brinca ao lado de outras crianças sem se afastar ou ignorar?" },
          { text: "Entra na brincadeira de outra criança seguindo as regras já estabelecidas", emoji: "❤️", example: "Ex.: ela entra numa brincadeira em andamento respeitando as regras?" },
          { text: "Convida outra criança para brincar de forma funcional", emoji: "❤️", example: "Ex.: ela chama um coleguinha para brincar junto?" },
          { text: "Aceita a vez do outro em jogo alternado (da e recebe)", emoji: "❤️", example: "Ex.: num jogo de revezar, ela espera e aceita a vez do outro?" },
          { text: "Divide brinquedos durante a brincadeira sem crise", emoji: "❤️", example: "Ex.: ela empresta os brinquedos aos colegas sem fazer birra?" },
          { text: "Mantem brincadeira cooperativa por pelo menos 5 minutos", emoji: "❤️", example: "Ex.: ela brinca junto com outra criança de forma cooperativa por alguns minutos?" },
        ],
      },
    ],
    bands: [
      { minPct: 80, classification: "Habilidades de brincar adequadas", color: "emerald", description: "Habilidades de brincar adequadas" },
      { minPct: 60, classification: "Em desenvolvimento", color: "amber", description: "Em desenvolvimento" },
      { minPct: 40, classification: "Habilidades limitadas", color: "orange", description: "Habilidades limitadas" },
      { minPct: 0, classification: "Habilidades muito limitadas", color: "red", description: "Habilidades muito limitadas" },
    ],
  },

  "j26-027": {
    gradient: "from-teal-500 to-cyan-600",
    instruction: "Avalie o nível atual de cada habilidade comunicativa.",
    labels: ["Ausente", "Emergente", "Presente"],
    scoreDirection: "higher_better",
    totalLabel: "CAA necessidades",
    domains: [
      {
        name: "Intenção comunicativa e recepção",
        items: [
          { text: "Demonstra intenção de comunicar mesmo sem linguagem oral (gestos, choro, olhar)", emoji: "🗣️", example: "Ex.: mesmo sem falar, ele mostra o que quer com gestos, choro ou olhar?" },
          { text: "Olha para o adulto quando quer algo", emoji: "👀", example: "Ex.: quando quer algo, ele olha para você pedindo ajuda?" },
          { text: "Usa o corpo ou mão do adulto para pedir (leva pela mão)", emoji: "🗣️", example: "Ex.: ele pega sua mão e leva até o que quer alcançar?" },
          { text: "Aponta para objetos desejados mesmo sem falar", emoji: "🗣️", example: "Ex.: ele aponta para o que quer mesmo sem dizer o nome?" },
          { text: "Entende instruções simples com apoio de gesto ou imagem", emoji: "👂", example: "Ex.: ele entende \"vem cá\" quando você faz o gesto ou mostra a figura?" },
          { text: "Presta atenção em figuras ou imagens em livros ou pranchas", emoji: "👀", example: "Ex.: ele olha com atenção as figuras de um livro ou prancha?" },
          { text: "Olha e segura figuras de prancha ou aplicativo de CAA quando oferecidas", emoji: "👀", example: "Ex.: ele pega e observa as figuras da prancha ou do aplicativo?" },
          { text: "Imita ações ou sons quando demonstrado pelo adulto", emoji: "🗣️", example: "Ex.: você faz um gesto ou som e ele tenta imitar?" },
          { text: "Demonstra compreensão de pelo menos 20 palavras sem produzi-las", emoji: "👂", example: "Ex.: ele entende muitas palavras do dia a dia mesmo sem falá-las?" },
        ],
      },
      {
        name: "Funções comunicativas atuais",
        items: [
          { text: "Pede objetos ou ações desejados de forma funcional", emoji: "🗣️", example: "Ex.: ele consegue pedir água ou colo de um jeito que você entende?" },
          { text: "Recusa ou protesta de forma reconhecível sem crise", emoji: "🗣️", example: "Ex.: ele mostra que não quer algo empurrando ou balançando a cabeça, sem crise?" },
          { text: "Chama atenção do adulto de forma intencional", emoji: "🗣️", example: "Ex.: ele te toca ou faz som de propósito para chamar sua atenção?" },
          { text: "Comenta ou mostra algo de interesse ao adulto", emoji: "❤️", example: "Ex.: ele aponta ou mostra algo interessante só para dividir com você?" },
          { text: "Responde a perguntas simples com gesto, olhar ou sinalização", emoji: "🗣️", example: "Ex.: você pergunta \"quer?\" e ele responde com gesto, olhar ou sinal?" },
          { text: "Cumprimenta ou se despede de forma reconhecível", emoji: "🗣️", example: "Ex.: ele dá tchau ou acena ao chegar e sair?" },
          { text: "Expressa emoções básicas de forma reconhecível", emoji: "❤️", example: "Ex.: dá para perceber quando ele está feliz, bravo ou com medo?" },
          { text: "Pede ajuda quando não consegue algo", emoji: "🗣️", example: "Ex.: quando não consegue abrir algo, ele busca sua ajuda?" },
          { text: "Faz escolhas entre duas opções quando oferecidas", emoji: "🗣️", example: "Ex.: você oferece dois brinquedos e ele escolhe um?" },
        ],
      },
    ],
    bands: [
      { minPct: 75, classification: "Boa base para CAA", color: "emerald", description: "Boa base para CAA" },
      { minPct: 50, classification: "CAA pode apoiar o desenvolvimento", color: "amber", description: "CAA pode apoiar o desenvolvimento" },
      { minPct: 25, classification: "CAA indicada como suporte principal", color: "orange", description: "CAA indicada como suporte principal" },
      { minPct: 0, classification: "CAA urgente - comunicação muito limitada", color: "red", description: "CAA urgente - comunicação muito limitada" },
    ],
  },

  "j26-030": {
    gradient: "from-emerald-500 to-green-600",
    instruction: "Compare o comportamento atual da criança com o período anterior a avaliação.",
    labels: ["Regrediu", "Igual", "Melhorou um pouco", "Melhorou bastante"],
    optionPoints: [0, 1, 2, 3],
    scoreDirection: "higher_better",
    totalLabel: "Evolução clínica TEA",
    domains: [
      {
        name: "Comunicação e linguagem",
        items: [
          { text: "Fala ou se comunica com mais frequência no dia a dia", emoji: "🗣️", example: "Ex.: comparado a antes, ele fala ou se comunica mais vezes no dia?" },
          { text: "Vocabulário ou formas de comunicar aumentaram", emoji: "🗣️", example: "Ex.: ele aprendeu palavras novas ou novas formas de se comunicar?" },
          { text: "Faz pedidos de forma mais clara e eficiente", emoji: "🗣️", example: "Ex.: hoje ele consegue pedir o que quer de um jeito mais claro?" },
          { text: "Compreende instruções ou conversas com mais facilidade", emoji: "👂", example: "Ex.: ele entende o que você pede com mais facilidade do que antes?" },
          { text: "Usa comunicação de forma mais espontânea e menos reativa", emoji: "🗣️", example: "Ex.: ele começa a se comunicar sozinho, sem esperar você iniciar?" },
        ],
      },
      {
        name: "Social e brincar",
        items: [
          { text: "Demonstra mais interesse em outras crianças ou adultos", emoji: "❤️", example: "Ex.: ele tem procurado mais outras crianças ou adultos do que antes?" },
          { text: "Aceita melhor brincadeiras ou atividades com outra pessoa", emoji: "❤️", example: "Ex.: ele aceita melhor brincar junto com outra pessoa agora?" },
          { text: "Consegue brincar por mais tempo de forma mais variada", emoji: "🧩", example: "Ex.: ele brinca por mais tempo e de maneiras mais variadas?" },
          { text: "Faz mais contato de olho de forma mais natural", emoji: "👀", example: "Ex.: ele olha nos seus olhos com mais naturalidade do que antes?" },
          { text: "Compartilha mais interesse com outras pessoas", emoji: "❤️", example: "Ex.: ele divide mais suas descobertas mostrando coisas às pessoas?" },
        ],
      },
      {
        name: "Comportamento e regulação",
        items: [
          { text: "Tem menos crises de agressividade ou automutilação", emoji: "❤️", example: "Ex.: ele tem tido menos crises de bater ou se machucar do que antes?" },
          { text: "As crises duram menos tempo ou são menos intensas", emoji: "❤️", example: "Ex.: quando tem crise, ela passa mais rápido ou é mais branda?" },
          { text: "Aceita melhor mudancas de rotina", emoji: "❤️", example: "Ex.: ele lida melhor quando a rotina precisa mudar?" },
          { text: "Comportamentos repetitivos incomodam menos o cotidiano", emoji: "❤️", example: "Ex.: os comportamentos repetitivos atrapalham menos o dia a dia?" },
          { text: "Se acalma mais rápido após crise", emoji: "❤️", example: "Ex.: depois de uma crise, ele volta ao normal mais depressa?" },
        ],
      },
      {
        name: "Autonomia e funcionalidade",
        items: [
          { text: "Faz mais coisas sozinho no dia a dia", emoji: "🧩", example: "Ex.: ele tem feito mais tarefas do dia sozinho do que antes?" },
          { text: "Come uma variedade maior de alimentos", emoji: "🍽️", example: "Ex.: ele aceita comer mais tipos de alimentos agora?" },
          { text: "Dorme melhor ou com menos resistência", emoji: "😴", example: "Ex.: ele tem dormido melhor ou resistido menos na hora de dormir?" },
          { text: "Participa mais de atividades da família", emoji: "❤️", example: "Ex.: ele participa mais dos momentos e passeios em família?" },
          { text: "Realiza mais etapas de autocuidado sem ajuda", emoji: "🧩", example: "Ex.: ele faz mais partes do banho, da roupa ou da comida sem ajuda?" },
        ],
      },
    ],
    bands: [
      { minPct: 75, classification: "Evolução muito boa", color: "emerald", description: "Evolução muito boa" },
      { minPct: 50, classification: "Evolução parcial", color: "amber", description: "Evolução parcial" },
      { minPct: 25, classification: "Pouca evolução", color: "orange", description: "Pouca evolução" },
      { minPct: 0, classification: "Sem evolução ou regressão", color: "red", description: "Sem evolução ou regressão" },
    ],
  },

  "j26-051": {
    instruction: "Marque com que frequência você observa cada comportamento nas últimas 4 semanas. Responda com base no que realmente acontece, não no que acha que deveria acontecer.",
    labels: ["Nunca", "Às vezes", "Frequentemente"],
    scoreDirection: "higher_worse",
    totalLabel: "Total de sintomas — escore mais alto indica maior carga",
    bands: [
      { minPct: 70, classification: "Alteração importante", color: "red", description: "Pontuação elevada. Requer correlação clínica e conduta conforme o quadro." },
      { minPct: 45, classification: "Sinais moderados", color: "orange", description: "Há sinais moderados. Reavalie contexto e considere intervenção." },
      { minPct: 25, classification: "Sinais leves", color: "amber", description: "Há sinais leves. Acompanhe e oriente a família." },
      { minPct: 0, classification: "Sem alteração relevante", color: "emerald", description: "Pontuação baixa. Mantenha vigilância clínica." },
    ],
    domains: [
      {
        name: "Rigidez diante de mudancas",
        items: [
          { text: "Tem crise quando a rotina muda mesmo que avisado com antecedência", emoji: "❤️", example: "Ex.: mesmo avisado antes, ele tem crise quando a rotina muda?" },
          { text: "Insiste em fazer as coisas sempre do mesmo jeito e não aceita variação", emoji: "❤️", example: "Ex.: ele exige fazer tudo sempre da mesma forma e não aceita mudar?" },
          { text: "Fica muito perturbado quando regras de um jogo são modificadas", emoji: "🧩", example: "Ex.: ele fica muito bravo se alguém muda a regra de um jogo?" },
          { text: "Exige que as coisas fiquem sempre no mesmo lugar e reage quando são movidas", emoji: "❤️", example: "Ex.: ele se incomoda quando um objeto sai do lugar de sempre?" },
          { text: "Não aceita soluções alternativas quando o plano original não funciona", emoji: "❤️", example: "Ex.: se o plano falha, ele não aceita tentar de outro jeito?" },
          { text: "Fica em loop pensando numa situação ruim e não consegue mudar o foco", emoji: "❤️", example: "Ex.: ele fica remoendo algo ruim e não consegue pensar em outra coisa?" },
          { text: "Repete sempre o mesmo caminho e fica agitado se o trajeto mudar", emoji: "❤️", example: "Ex.: ele quer sempre o mesmo caminho e se agita se você mudar a rota?" },
          { text: "Insiste na mesma atividade ou assunto mesmo quando o ambiente muda", emoji: "❤️", example: "Ex.: ele insiste na mesma brincadeira ou assunto mesmo mudando o contexto?" },
        ],
      },
      {
        name: "Dificuldade de adaptação a situações novas",
        items: [
          { text: "Tem dificuldade de lidar com professores ou cuidadores novos", emoji: "❤️", example: "Ex.: ele estranha muito professores ou cuidadores novos?" },
          { text: "Fica agitado ou ansioso ao conhecer novos ambientes", emoji: "❤️", example: "Ex.: ele fica agitado ou ansioso ao chegar a um lugar desconhecido?" },
          { text: "Não consegue adaptar o comportamento a diferentes contextos sociais", emoji: "❤️", example: "Ex.: ele age igual em casa e na festa, sem ajustar ao ambiente?" },
          { text: "Reage de forma intensa a surpresas mesmo que positivas", emoji: "❤️", example: "Ex.: até uma surpresa boa causa reação exagerada nele?" },
          { text: "Precisa de muito tempo para se adaptar a mudancas mesmo que positivas", emoji: "❤️", example: "Ex.: ele demora muito para se acostumar com mudanças, mesmo boas?" },
          { text: "Tem dificuldade de aceitar que há mais de uma resposta certa", emoji: "🧩", example: "Ex.: ele insiste que só existe um jeito certo de fazer algo?" },
          { text: "Não consegue usar uma estrategia diferente quando a habitual não funciona", emoji: "🧩", example: "Ex.: quando o jeito de sempre falha, ele não tenta uma alternativa?" },
          { text: "Fica preso numa forma de resolver conflitos mesmo quando claramente não funciona", emoji: "❤️", example: "Ex.: ele repete a mesma reação num conflito mesmo vendo que não resolve?" },
        ],
      },
    ],
  },
};
