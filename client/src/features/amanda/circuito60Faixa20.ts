/**
 * Faixa de 20 anos (240–251 meses completos) do Circuito Amanda 60.
 *
 * Lote AM20 aprovado integralmente pelo Dr. Jadson em 2026-12-14 ("EU APROVO
 * TUDO, QUERO TUDO NO AR"): sete pares de estações autorais (Pré/Sala) do lote
 * `lote-20-anos-propostas.md`, transcritos sem alterar fala, repetição única,
 * conta/não-conta, via sem fala e segurança. 240 meses NÃO é arredondado para
 * a faixa anterior: abaixo de 240 vale a rota legada (buildRoute) e a partir de
 * 252 não há rota. As duas candidatas de reaproveitamento (Entre Contextos 20+
 * e Foco em Ação 20+, de Atividades Guiadas) entram como estações
 * "aguardando-decisao": reuso aprovado, mas só contam como segundo contexto
 * depois da verificação de mesma habilidade/mesmo comportamento que o próprio
 * lote exige — candidata nunca é cobertura.
 *
 * Nenhuma estação deste lote usa tela infantil: os materiais são cartões
 * fictícios de revisão, papel e mesa (o lote veda telas publicadas). A
 * apresentação é sempre confirmada fora da tela pela aplicadora.
 */
import {
  defaultCircuitoResources,
  type CircuitoResources, type CircuitoRoute, type CircuitoRouteInput, type CircuitoStation,
} from "./circuito60";

const AUTORIA = "SuperNeuroPed — atividade autoral";

type Am20Spec = {
  id: string;
  area: string;
  domain: CircuitoStation["domain"];
  title: string;
  phase: "pre" | "sala";
  setup: string;
  prompt: string;
  repetition: string;
  observe: string;
  limit: string;
  material: string;
};

const SPECS: readonly Am20Spec[] = [
  {
    id: "am20-mot", area: "motora", domain: "motor-grosso", title: "Mover material entre duas zonas", phase: "pre",
    setup: "Mesa livre. Ponha uma folha ao centro e marque uma zona lateral dentro do alcance habitual. Posição e apoio habituais; papel próximo, leve e sem extensão do tronco.",
    prompt: "“Mova a folha deste lugar para esta área, do jeito que preferir.”",
    repetition: "“Pode mover esta folha para a área que mostrei?”",
    observe: "Conta: mão própria desloca a folha; mão estabiliza o papel enquanto a outra desloca; folha chega à zona por ação própria (anotar trajetória e apoio). Não conta: examinadora move por ela; mão imóvel sobre a mesa como 'estabilização'; folha que escorrega com o movimento da mesa. Não exigir as duas mãos.",
    limit: "Indique só as duas zonas; não modele qual mão usar nem o alcance. Não puxar o braço nem aumentar a distância para 'testar força'. Parar à menor dor ou insegurança.",
    material: "Folha larga, leve e plana sobre a mesa",
  },
  {
    id: "am20-mot", area: "motora", domain: "motor-grosso", title: "Mover material entre duas zonas", phase: "sala",
    setup: "Dentro do alcance habitual, uma folha que deve ir para uma zona à frente. Manter distância, apoio e material comparáveis aos da Fase Pré.",
    prompt: "“Coloque esta folha na área à sua frente, como preferir.”",
    repetition: "“Pode mover esta folha para a área à sua frente?”",
    observe: "Conta: mão própria desloca a folha; mão estabiliza o papel enquanto a outra desloca; folha chega à zona por ação própria (anotar trajetória e apoio). Não conta: examinadora move por ela; mão imóvel sobre a mesa como 'estabilização'; folha que escorrega com o movimento da mesa. Não exigir as duas mãos.",
    limit: "Indique só as duas zonas; não modele qual mão usar nem o alcance. Não puxar o braço nem aumentar a distância para 'testar força'. Parar à menor dor ou insegurança.",
    material: "Folha larga, leve e plana sobre a mesa",
  },
  {
    id: "am20-ling", area: "linguagem", domain: "linguagem", title: "Mensagem que identifica o referente", phase: "pre",
    setup: "Mostre duas pastas fictícias do mesmo tamanho, uma com círculo e outra com faixa. A pessoa escolhe em particular qual pedir; o destinatário não viu a escolha.",
    prompt: "“Peça uma das duas pastas para alguém que não viu sua escolha. Use o jeito que preferir.”",
    repetition: "“Como você pediria essa pasta a essa pessoa?”",
    observe: "Conta: pedido identificável; inclui uma diferença suficiente na mensagem (palavra, escrita ou CAA); acrescenta detalhe espontaneamente se perceber dúvida neutra. Não conta: ecoar o convite sem pedir; dizer apenas 'essa' quando o destinatário não pode ver o gesto; repetir a diferença fornecida pela examinadora.",
    limit: "Não revelar o alvo, não sugerir a palavra descritiva, não completar a frase. Via sem fala: CAA, escrita ou combinação de símbolos; apontar direto para o alvo registra a função comunicativa, mas não é descrição referencial equivalente.",
    material: "Duas pastas fictícias (círculo e faixa)",
  },
  {
    id: "am20-ling", area: "linguagem", domain: "linguagem", title: "Mensagem que identifica o referente", phase: "sala",
    setup: "Mostre dois envelopes fictícios de aparência semelhante: um tem uma linha, outro tem duas. Mesmo arranjo da Fase Pré; destinatário sem acesso à escolha inicial.",
    prompt: "“Peça um dos envelopes de modo que a outra pessoa saiba qual é.”",
    repetition: "“Como você pediria esse envelope?”",
    observe: "Conta: pedido identificável; inclui uma diferença suficiente na mensagem (palavra, escrita ou CAA); acrescenta detalhe espontaneamente se perceber dúvida neutra. Não conta: ecoar o convite sem pedir; dizer apenas 'esse' quando o destinatário não pode ver o gesto; repetir a diferença fornecida pela examinadora.",
    limit: "Não revelar o alvo, não sugerir a palavra descritiva, não completar a frase. Via sem fala: CAA, escrita ou combinação de símbolos; apontar direto para o alvo registra a função comunicativa, mas não é descrição referencial equivalente.",
    material: "Dois envelopes fictícios (uma linha e duas linhas)",
  },
  {
    id: "am20-vis", area: "reconhecimento visual", domain: null, title: "Encontrar o mesmo símbolo", phase: "pre",
    setup: "Exiba o modelo e três placas monocromáticas com traços do mesmo tamanho. Só uma reproduz o contorno e a orientação. Contraste, tamanho e brilho combinados antes.",
    prompt: "“Mostre a opção que tem o mesmo desenho deste modelo.”",
    repetition: "“Pode indicar o desenho igual ao modelo?”",
    observe: "Conta: alterna o olhar ou explora o modelo e as opções; indica uma opção de forma confirmada; revê a indicação espontaneamente. Não conta: olhar apenas para o modelo; toque acidental, varredura ou olhar ambíguo; troca após reação de aprovação da aplicadora.",
    limit: "Não nomear a figura, não destacar a opção, não marcar acerto. Treino com símbolos diferentes é permitido antes da série; nenhuma dica nos itens da ficha. Se uma descrição sonora entregar a correspondência, registrar sem oportunidade nesse formato — não é pareamento visual.",
    material: "Modelo e três placas de símbolos (cartões de revisão)",
  },
  {
    id: "am20-vis", area: "reconhecimento visual", domain: null, title: "Encontrar o mesmo símbolo", phase: "sala",
    setup: "Outro conjunto de três pictogramas neutros de organização de mesa, com a mesma densidade gráfica, sem letras e com a posição do alvo diferente da Fase Pré.",
    prompt: "“Indique qual dessas placas tem exatamente o desenho do modelo.”",
    repetition: "“Pode mostrar a placa que repete o modelo?”",
    observe: "Conta: alterna o olhar ou explora o modelo e as opções; indica uma opção de forma confirmada; revê a indicação espontaneamente. Não conta: olhar apenas para o modelo; toque acidental, varredura ou olhar ambíguo; troca após reação de aprovação da aplicadora.",
    limit: "Não nomear a figura, não destacar a opção, não marcar acerto. Nenhuma dica nos itens da ficha. Se uma descrição sonora entregar a correspondência, registrar sem oportunidade nesse formato — não é pareamento visual.",
    material: "Modelo e três placas de pictogramas (cartões de revisão)",
  },
  {
    id: "am20-con", area: "conhecimentos gerais", domain: "cognicao", title: "Onde verifico esta informação?", phase: "pre",
    setup: "Cena oral ou ilustrada: a pessoa quer confirmar se uma sala comunitária está aberta. Disponibilize pictogramas neutros de horário na porta, decoração e cadeira.",
    prompt: "“Antes de voltar mais tarde, onde você verificaria se a sala estará aberta?”",
    repetition: "“Onde você buscaria o horário dessa sala?”",
    observe: "Conta: seleciona fonte plausível ou propõe outra de forma concreta; vincula a fonte à informação buscada, por fala ou CAA. Não conta: repetir o enunciado sem indicar fonte; escolher a figura só porque a reconhece. Registrar alternativas culturalmente pertinentes, não só as exibidas.",
    limit: "Não ler o aviso como pista, não exigir uma única fonte cultural, não confundir nomeação do ícone com conhecimento. Se o cenário é desconhecido e não pode ser adaptado sem ensinar a resposta, registrar sem oportunidade. Não pedir rotas reais, endereço ou telefone.",
    material: "Pictogramas neutros de fontes de informação (cartões de revisão)",
  },
  {
    id: "am20-con", area: "conhecimentos gerais", domain: "cognicao", title: "Onde verifico esta informação?", phase: "sala",
    setup: "Cena oral ou ilustrada: confirmar o ponto de encontro de uma atividade fictícia; opções de aviso oficial, objeto decorativo e material de uso pessoal.",
    prompt: "“Onde você verificaria o local combinado para esse encontro?”",
    repetition: "“Onde você procuraria o local combinado?”",
    observe: "Conta: seleciona fonte plausível ou propõe outra de forma concreta; vincula a fonte à informação buscada, por fala ou CAA. Não conta: repetir o enunciado sem indicar fonte; escolher a figura só porque a reconhece. Registrar alternativas culturalmente pertinentes, não só as exibidas.",
    limit: "Não ler o aviso como pista, não exigir uma única fonte cultural, não confundir nomeação do ícone com conhecimento. Se o cenário é desconhecido e não pode ser adaptado sem ensinar a resposta, registrar sem oportunidade. Não pedir rotas reais, endereço ou telefone.",
    material: "Pictogramas neutros de fontes de informação (cartões de revisão)",
  },
  {
    id: "am20-lei", area: "leitura", domain: "cognicao", title: "Recuperar dois dados de um aviso", phase: "pre",
    setup: "Aviso sintético, sem ícones sugestivos: “Encontro na sala 3. Leve a ficha azul.”",
    prompt: "“No aviso, mostre onde é o encontro e o que levar.”",
    repetition: "“Mostre no aviso o lugar e o item.”",
    observe: "Conta: localiza o trecho do lugar; localiza o item solicitado; consulta o texto novamente por estratégia própria. Não conta: responder dado ausente no texto; apontar outro trecho sem seleção confirmada; receber a posição da resposta da aplicadora.",
    limit: "Não ler o texto para 'destravar' e depois marcar leitura; não destacar trechos; sem cronômetro como critério. Se o texto for lido por terceiro, registrar compreensão oral separadamente — não declarar leitura.",
    material: "Cartão de aviso sintético (revisão)",
  },
  {
    id: "am20-lei", area: "leitura", domain: "cognicao", title: "Recuperar dois dados de um aviso", phase: "sala",
    setup: "Aviso comparável ao da Fase Pré: “Atividade na sala 2. Leve o cartão verde.”",
    prompt: "“No aviso, mostre o local da atividade e o material pedido.”",
    repetition: "“Mostre no aviso o lugar e o item.”",
    observe: "Conta: localiza o trecho do lugar; localiza o item solicitado; consulta o texto novamente por estratégia própria. Não conta: responder dado ausente no texto; apontar outro trecho sem seleção confirmada; receber a posição da resposta da aplicadora.",
    limit: "Não ler o texto para 'destravar' e depois marcar leitura; não destacar trechos; sem cronômetro como critério. Se o texto for lido por terceiro, registrar compreensão oral separadamente — não declarar leitura.",
    material: "Cartão de aviso sintético (revisão)",
  },
  {
    id: "am20-esc", area: "escrita", domain: "cognicao", title: "Deixar um recado para quem não ouviu", phase: "pre",
    setup: "Papel ou campo de texto sem sugestões automáticas. Cenário fictício: pediram para deixar uma pasta na mesa da entrada.",
    prompt: "“Deixe um recado escrito dizendo o que fazer com a pasta e onde.”",
    repetition: "“Escreva um recado curto com a ação e o lugar.”",
    observe: "Conta: produz texto próprio com ação; inclui local identificável; revisa o texto espontaneamente, se ocorrer. Não conta: copiar integralmente enunciado pronto; texto que depende de explicação oral que o destinatário não recebe; aplicadora corrigir e reescrever mantendo a autoria atribuída à pessoa.",
    limit: "Não preencher por ela, não oferecer texto preditivo sem registrar a mudança, não penalizar grafia; sem corretor avaliativo. Ditado integral ao adulto e montagem só por imagens não são a mesma evidência de escrita.",
    material: "Papel e caneta ou campo de texto sem sugestões",
  },
  {
    id: "am20-esc", area: "escrita", domain: "cognicao", title: "Deixar um recado para quem não ouviu", phase: "sala",
    setup: "Mesmo meio da Fase Pré sempre que possível. Cenário fictício: guardar o cartão na caixa da sala.",
    prompt: "“Escreva um recado para que outra pessoa saiba onde guardar o cartão.”",
    repetition: "“Deixe por escrito o que guardar e onde.”",
    observe: "Conta: produz texto próprio com ação; inclui local identificável; revisa o texto espontaneamente, se ocorrer. Não conta: copiar integralmente enunciado pronto; texto que depende de explicação oral que o destinatário não recebe; aplicadora corrigir e reescrever mantendo a autoria atribuída à pessoa.",
    limit: "Não preencher por ela, não oferecer texto preditivo sem registrar a mudança, não penalizar grafia; sem corretor avaliativo. Ditado integral ao adulto e montagem só por imagens não são a mesma evidência de escrita.",
    material: "Papel e caneta ou campo de texto sem sugestões",
  },
  {
    id: "am20-ari", area: "aritmética", domain: "cognicao", title: "Total e diferença em uma divisão prática", phase: "pre",
    setup: "Cartão neutro: dois envelopes com 4 e 3 fichas; são necessárias 9. Sem objetos pequenos.",
    prompt: "“Quantas fichas há juntas? Quantas faltam para ter nove?”",
    repetition: "“Mostre o total que já tem e quanto falta.”",
    observe: "Conta: combina os dois grupos ou explicita tentativa de fazê-lo; distingue o total disponível da diferença para a meta; usa estratégia identificável (desenhar, contar, calculadora habitual). Não conta: repetir um dos números sem indicar soma; dar o mesmo número para total e diferença sem indicar relação; adulto escolher e executar a operação. Registrar os números indicados, inclusive divergentes, sem transformar em escore.",
    limit: "Não escolher a operação, não confirmar a resposta durante a tarefa, não sondar rapidez; campos sem validação de acerto. Calculadora habitual é acesso declarado, não evidência de cálculo mental.",
    material: "Cartão neutro com envelopes e fichas desenhados",
  },
  {
    id: "am20-ari", area: "aritmética", domain: "cognicao", title: "Total e diferença em uma divisão prática", phase: "sala",
    setup: "Cartão equivalente: duas pilhas marcadas com 5 e 2 folhas; são necessárias 10.",
    prompt: "“Quantas folhas há juntas? Quantas faltam para ter dez?”",
    repetition: "“Mostre o total que já tem e quanto falta.”",
    observe: "Conta: combina os dois grupos ou explicita tentativa de fazê-lo; distingue o total disponível da diferença para a meta; usa estratégia identificável (desenhar, contar, calculadora habitual). Não conta: repetir um dos números sem indicar soma; dar o mesmo número para total e diferença sem indicar relação; adulto escolher e executar a operação. Registrar os números indicados, inclusive divergentes, sem transformar em escore.",
    limit: "Não escolher a operação, não confirmar a resposta durante a tarefa, não sondar rapidez; campos sem validação de acerto. Calculadora habitual é acesso declarado, não evidência de cálculo mental.",
    material: "Cartão neutro com pilhas de folhas marcadas",
  },
];

function stationFromSpec(spec: Am20Spec, essential: boolean): CircuitoStation {
  return {
    id: `${spec.id}-${spec.phase}`,
    domain: spec.domain,
    title: spec.title,
    source: `${AUTORIA} · área da matriz: ${spec.area}`,
    minutes: 2,
    maxMinutes: 3,
    mode: "mediated",
    childScreen: false,
    prompt: spec.prompt,
    observe: spec.observe,
    limit: `Repetição única: ${spec.repetition} ${spec.limit}`,
    setup: spec.setup,
    material: spec.material,
    needsMaterialBox: false,
    essential,
    skippable: true,
    status: "ativa",
    phase: spec.phase,
  };
}

function candidateStation(id: string, domain: CircuitoStation["domain"], title: string, area: string, reason: string): CircuitoStation {
  return {
    id, domain, title,
    source: `Atividades Guiadas · área da matriz: ${area}`,
    minutes: 0, maxMinutes: 0, mode: "mediated", childScreen: false,
    prompt: "", observe: "", limit: "", setup: "",
    material: "Material da atividade de origem, quando a verificação for concluída",
    needsMaterialBox: false, essential: false, skippable: true,
    status: "aguardando-decisao", statusReason: reason,
  };
}

function fineMotorGap(): CircuitoStation {
  return {
    id: "lacuna-motor-fino-20", domain: "motor-fino",
    title: "Motricidade fina — aguardando decisão clínica",
    source: "Circuito Amanda 60 · lacuna declarada",
    minutes: 0, maxMinutes: 0, mode: "mediated", childScreen: false,
    prompt: "", observe: "", limit: "", setup: "",
    material: "A definir após decisão clínica", needsMaterialBox: false,
    essential: false, skippable: true, status: "aguardando-decisao",
    statusReason: "O lote de 20 anos aprovado cobre motricidade funcional ampla (mover material entre zonas), não motricidade fina; nenhuma estação fina foi aprovada para esta faixa. Lacuna declarada, sem invenção.",
  };
}

/** Rota da faixa de 20 anos; null fora de 240–251 meses completos. */
export function buildRoute20(input: CircuitoRouteInput): CircuitoRoute | null {
  const { months } = input;
  if (!Number.isInteger(months) || months < 240 || months > 251) return null;
  const resources: CircuitoResources = { ...defaultCircuitoResources, ...input.resources };
  const seen = new Set<string>();
  const stations: CircuitoStation[] = SPECS.map((spec) => {
    const key = spec.domain ?? "extra";
    const essential = spec.domain !== null && !seen.has(key);
    if (spec.domain !== null) seen.add(key);
    return stationFromSpec(spec, essential);
  });
  stations.push(candidateStation(
    "am20-cand-entre-contextos", "social", "Entre Contextos 20+", "habilidades gerais",
    "Reuso aprovado pelo Dr. Jadson em 2026-12-14, ainda sem prova: falta eleger, nas cenas existentes, a dupla de mesmo comportamento (preferência funcional e negociação) e o médico verificar a equivalência. Até lá é candidata registrada — não é cobertura social nem segundo contexto.",
  ));
  stations.push(candidateStation(
    "am20-cand-foco-em-acao", null, "Foco em Ação 20+", "comportamento",
    "Reuso aprovado pelo Dr. Jadson em 2026-12-14, ainda sem prova: falta selecionar no banco um segundo contexto da mesma exigência (espera e resposta sob regra explícita) e comprovar a captura Amanda deste material. Até lá é candidata registrada — não é cobertura de comportamento.",
  ));
  stations.push(fineMotorGap());
  const plannedMinutes = stations.filter(s => s.status === "ativa").reduce((sum, s) => sum + s.minutes, 0);
  return {
    months,
    band: "20 anos",
    neonatal: input.neonatal ?? "",
    visualStyle: "sobrio",
    mediatedOnly: false,
    stations,
    plannedMinutes,
    transitionMinutes: 2,
    totalWithTransitions: plannedMinutes + 2,
    substitutions: [],
    pictureSwapOffered: false,
    appliedSubstitutions: [],
    context: [...(input.context ?? [])],
    resources,
    focus: [...(input.focus ?? [])],
  };
}
