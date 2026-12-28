import { supportsEmbeddedEon } from "./eonEmbedding";
import { examBandForCompletedMonths } from "@/data/assistantAgeRouting";
import { tabletExamCards, type TabletExamCard } from "@/data/assistantTabletExam";
import { eonAgeForMonths, eonMissionsForAge, type EonMission } from "@/features/eon-digital/protocol";
import { tasksForDirect5Age, type Task } from "@/features/direct5/bank";

import { defaultArtStyle, eligibleItems, makeTrial, type Trial } from "@/features/visual-recognition/model";

export const AMANDA_VERSION = "Amanda v1.9 · curadoria observacional não validada";
export const AMANDA_LIMIT_SECONDS = 45 * 60;
export type NeonatalBand = "" | "early" | "later";
export const amandaDomains = {
  interacao: "Interação e comunicação",
  visual: "Reconhecimento e pareamento visual",
  linguagem: "Linguagem e compreensão",
  aprendizagem: "Letras, leitura e aprendizagem",
  raciocinio: "Raciocínio e planejamento",
  motor: "Movimento e coordenação",
} as const;
export type AmandaFocus = keyof typeof amandaDomains;
const domains: Partial<Record<string, AmandaFocus>> = {
  social: "interacao", "early-interaction": "interacao", visual: "visual",
  learning: "aprendizagem", numeral: "aprendizagem", quantity: "raciocinio", planning: "raciocinio",
  motor: "motor",
};


const eonDomain: Partial<Record<string, AmandaFocus>> = {
  "atenção compartilhada": "interacao", "cognição social e simbolismo": "interacao",
  "comunicação funcional": "interacao", "interação social": "interacao",
  "linguagem": "linguagem", "coordenação visuomotora": "motor",
  "cognição e resolução de problemas": "raciocinio", "flexibilidade": "raciocinio",
};
const directDomain: Partial<Record<string, AmandaFocus>> = {
  "Motricidade": "motor", "Social": "interacao", "Cognição": "raciocinio",
  "Linguagem verbal": "linguagem", "Comunicação não verbal": "interacao",
};
/** Curadoria de navegação da Amanda, não classificação do instrumento nem escore. */
const tabletDomains: Record<AmandaFocus, readonly string[]> = {
  interacao: ["A mão que se abre", "Uma voz familiar", "Olá e um silêncio", "O rosto na conversa", "Gesto ao alcance do olhar",
    "Turno de voz", "Dois gestos do cuidador", "Tchau e pausa", "É a vez de quem?", "O gesto e a pausa",
    "Desenho em turnos", "Escolher seu modo de responder", "Pedir que expliquem de outro jeito"],
  visual: ["Uma mão perto do rosto"],
  linguagem: ["História contada na voz", "Quem fez au-au?", "Inventar com garrafa e copo", "Uma manhã inventada",
    "Ensinar um jogo a alguém novo", "Orientar alguém no primeiro dia", "Uma instrução, dois formatos"],
  aprendizagem: [],
  raciocinio: ["Gesto de pôr junto", "Um personagem vai descansar",
    "Dois lugares para passear", "Objetos da mochila", "Mapa com dois caminhos", "Organizar uma tarefa fictícia",
    "Dois passos no intervalo", "Compromisso fictício em duas etapas"],
  motor: ["Mãos no colo", "Pés no campo de visão", "Minha marca no tablet", "Um risco de referência", "Reto ou ondulado"],
};
const tabletDomainByTitle = new Map<string, AmandaFocus>(
  (Object.entries(tabletDomains) as [AmandaFocus, readonly string[]][]).flatMap(([domain, titles]) => titles.map(title => [title, domain])),
);

export type AmandaChoiceMode = "single" | "multiple";
/** Oportunidade de observação com anotação própria; não é item de teste nem gera escore. */
export type AmandaProbe = { id: string; label: string; invite: string };
export type AmandaStep = {
  id: string; source: string; title: string; minutes: number;
  mode: "mediated" | "tablet" | "mixed";
  prompt: string; observe: string; limit: string; setup: string; domain?: AmandaFocus; adult?: boolean;
  purpose: string; material: string; response: string; requiredResources: readonly string[];
  model?: string; spokenPrompt?: string; visualTrial?: Trial;
  probes?: readonly AmandaProbe[]; focusAlso?: readonly AmandaFocus[]; recordsDrawing?: boolean;
  href?: string; card?: TabletExamCard;
  stimulus?: readonly string[]; choiceMode?: AmandaChoiceMode; mission?: EonMission; directTask?: Task;
};
export type AmandaPlan = { months: number; band: string; minutes: number; steps: AmandaStep[] };
const TABLET_RESOURCE = "Tablet carregado, com brilho confortável";
const step = (id: string, source: string, title: string, minutes: number, mode: AmandaStep["mode"],
  prompt: string, observe: string, limit: string, extra: Partial<Pick<AmandaStep, "href" | "card" | "domain" | "stimulus" | "choiceMode" | "mission" | "directTask" | "model" | "spokenPrompt" | "probes" | "focusAlso" | "visualTrial" | "recordsDrawing">> = {}): AmandaStep =>
  ({ id, source, title, minutes, mode, prompt, observe, limit,
    purpose: observe,
    material: mode === "tablet" ? TABLET_RESOURCE :
      /cuidador/i.test(prompt) ? "Cuidador presente" : "Nenhum material adicional indispensável",
    response: id === "motor" ? "Movimento espontâneo observado; sem resposta solicitada" :
      id === "learning" ? "Leitura e explicação em amostras distintas; registre a via usada" :
      id === "numeral" ? "Apontar e nomear são respostas distintas" :
      id === "quantity" ? "Contar, associar e explicar são respostas distintas" :
      extra.mission || extra.directTask || extra.stimulus || extra.visualTrial ? "Toque da criança ou indicação mediada: identifique a autoria; fala e CAA só quando a tarefa permitir" :
      "Fala, gesto, olhar, escrita ou CAA conforme o convite; registre a via efetiva, sem presumir equivalência",
    requiredResources: mode === "tablet" ? [TABLET_RESOURCE] :
      /cuidador/i.test(prompt) ? ["Cuidador presente"] : [],
    domain: extra.mission ? eonDomain[extra.mission.domain]
    : extra.directTask ? directDomain[extra.directTask.domain]
    : extra.card ? tabletDomainByTitle.get(extra.card.title) : domains[id],
    setup: extra.card?.prepare ?? (extra.mission
      ? "Compartilhe um tablet com a criança e combine os turnos; a tela não distingue quem tocou."
      : extra.directTask
      ? "Abra somente esta tarefa e confirme se a instrução foi compreendida antes de observar a resposta."
      : extra.stimulus
      ? "Deixe o estímulo visível sem indicar a resposta. Aceite a via habitual da criança quando a proposta permitir."
      : id === "motor"
      ? "Mantenha a posição e o apoio habituais. Não use a tela como estímulo."
      : mode === "mediated"
      ? "Sem tela para a criança. Use a interação habitual e aguarde uma oportunidade confortável."
      : "Apresente a situação oralmente ou na via habitual, sem antecipar a solução."),
    ...extra });

function tablet(card: TabletExamCard, minutes: number, id = "tablet") {
  return step(id, "Só tablet", card.title, minutes, card.audience === "adult" ? "mediated" : "tablet",
    card.say, card.observe, card.limit, { card });
}

function spontaneous(minutes: number, infant: boolean) {
  return step("motor", "Observação Motora", "Movimento no apoio habitual", minutes, "mediated",
    infant ? "Enquanto o cuidador interage, observe o movimento que já acontece." : "Observe o movimento espontâneo durante uma troca de atividade.",
    "Descreva posição, apoio habitual, lateralidade visível e movimento que realmente ocorreu.",
    "Não retire apoio, não peça esforço e não faça manobras. Tônus e cutâneo-plantar não são examinados aqui.",
    { href: "/observacao-motora" });
}

function infantSteps(cards: readonly [TabletExamCard, TabletExamCard], months: number): AmandaStep[] {
  if (months < 12) return [tablet(cards[0], 4), spontaneous(5, true), tablet(cards[1], 5, "tablet-second")];
  // Conteúdo autoral novo (18–23 meses), para revisão médica: situações mediadas, sem tela para a criança.
  const mediated = months >= 18;
  return [tablet(cards[0], 5), spontaneous(6, true), tablet(cards[1], 6, "tablet-second"),
    step("early-interaction", "Sonda 10 · observação mediada", "Uma troca com o cuidador", 5, "mediated",
      mediated
        ? "Peça ao cuidador que crie, uma por vez, quatro situações do dia a dia: esperar um pedido, oferecer algo para mostrar, aceitar uma recusa e voltar à brincadeira, sem pedir que a criança toque no tablet."
        : "Peça ao cuidador que use um convite familiar e espere, sem pedir que a criança toque no tablet.",
      mediated
        ? "Registre, para cada situação, o gesto, olhar ou som que ocorreu, quem iniciou e se o cuidador apoiou. Situação que não aconteceu fica sem registro."
        : "Registre o gesto, olhar ou som que ocorreu e se já havia iniciativa antes do convite.",
      mediated
        ? "Oportunidade que não ocorreu não é dificuldade: não insista, não provoque recusa e pare se a criança não estiver disponível."
        : "Não houve oportunidade se a criança não estava confortável ou disponível; não insista.",
      { href: "/testes-diretos" })];
}

const preschool = {
  2: { eon: "social", direct: "d5-24-06", tablet: 1, visual: "Ache a figura igual", items: ["🐶", "🐱", "🐰"], observe: "Pareamento visual; não exigir nomeação." },
  // 🥛 podia ser lido como "leite"; as três figuras abaixo não têm leitura dupla (proposta para revisão clínica).
  3: { eon: "attention", direct: "d5-36-06", tablet: 0, visual: "Mostre o sapato", items: ["🪥", "👟", "🧸"], observe: "Identificação receptiva; anote se o adulto tocou pelo apontamento da criança." },
  // Base derivada pelo Circuito Amanda 60, que tem curadoria própria; na rota /amanda, 48–59 meses usa `fourYearSteps`.
  4: { eon: "language", direct: "d5-48-06", tablet: 1, visual: "O que está acontecendo nesta figura?", items: ["🧒 💧 🌱"], observe: "Descrição ou indicação de uma ação; mantenha reconhecimento e nomeação separados." },
  5: { eon: "social", direct: "d5-60-06", tablet: 0, visual: "Quais duas coisas você usaria para pentear e olhar o cabelo?", items: ["🪞", "🍎", "🪮", "⚽"], observe: "Registre a relação que a criança mostrou ou explicou; não complete a resposta." },
} as const;

type PreschoolAge = keyof typeof preschool;
type ResourceBanks = {
  missions: (age: PreschoolAge) => readonly EonMission[];
  tasks: (months: number) => readonly Task[];
};
const defaultBanks: ResourceBanks = { missions: eonMissionsForAge, tasks: tasksForDirect5Age };
type PlanPreparation = { plan: AmandaPlan | null; issue?: "AMANDA_EON_UNAVAILABLE" | "AMANDA_DIRECT_UNAVAILABLE" };

/**
 * "Onde estava?" (DIRECT-5 d5-24-06) mostrava o gato sempre à esquerda. Na Amanda, o lado alterna
 * por mês completo (par: esquerda; ímpar: direita), de forma reproduzível, e o critério cita o lado efetivo.
 */
export function balancedDirectTask(task: Task, months: number): Task {
  if (task.id !== "d5-24-06" || months % 2 === 0) return task;
  return {
    ...task,
    preview: task.preview ? [...task.preview].reverse() : task.preview,
    criterion: task.criterion.replace("(esquerda)", "(direita)"),
  };
}

const PRESCHOOL_TRIAL = "Ensaio à parte, fora do registro. Depois anote se a resposta veio na primeira tentativa, repetição ou após demonstração; toque do adulto não é resposta da criança.";
const PRESCHOOL_PICTURE = "Se a figura não for reconhecível para a criança, use o objeto real ou desenho; não dependa de cor.";
const withTrial = (item: AmandaStep, extra = ""): AmandaStep => ({ ...item, setup: `${item.setup} ${extra ? extra + " " : ""}${PRESCHOOL_TRIAL}` });

function preschoolSteps(cards: readonly [TabletExamCard, TabletExamCard], age: PreschoolAge, eon: EonMission, rawTask: Task, months: number): AmandaStep[] {
  const pick = preschool[age];
  const task = balancedDirectTask(rawTask, months);
  return [
    step("warmup", "Roteiro Amanda", "Combinar como responder", 5, "mediated",
      "Uma coisa por vez. Mostre duas opções e diga só: “Qual você quer?”",
      "Anote fala, gesto, olhar, toque, escrita ou CAA habitual, e se a instrução ficou clara.",
      "Não use essa escolha como teste; não ensine a resposta da estação seguinte."),
    withTrial(step("eon", "EON Digital", eon.title, 9, "tablet", eon.invite, eon.guide,
      "Use só esta missão do módulo etário. O tempo do tablet não é medida clínica normativa.",
      { href: "/eon-digital", mission: eon })),
    tablet(cards[pick.tablet], 7),
    withTrial(step("visual", "Reconhecimento Visual", pick.visual, 7, "tablet", pick.visual, pick.observe,
      "Confirme familiaridade, acesso visual e compreensão. Estímulos autorais inspirados no modo de reconhecimento; não use como norma.",
      { href: "/testes-reconhecimento", stimulus: pick.items, ...(age === 2 ? { model: "🐱" } : {}),
        choiceMode: age === 4 ? undefined : age === 5 ? "multiple" : "single", ...(age === 4 ? { domain: "linguagem" as const } : {}) }), PRESCHOOL_PICTURE),
    withTrial(step("direct", "DIRECT-5", task.title, 9, task.mode === "touch" ? "tablet" : "mediated",
      task.prompt, task.criterion, "É uma amostra da estação Cognição, não o DIRECT-5 completo. Registre a estratégia, sem classificação.",
      { href: "/direct5", directTask: task })),
    spontaneous(8, false),
  ];
}

/** Roteiro de 48 a 59 meses: cada bloco separa iniciativa, compreensão, modalidade e apoio, sem classificar a criança. */
function fourYearSteps(card: TabletExamCard, eon: EonMission, task: Task, months: number): AmandaStep[] {
  const style = defaultArtStyle(months);
  const pictures = eligibleItems(months, "receptivo", style).filter(item => ["caneca", "bola", "escova"].includes(item.id));
  const trial = makeTrial("caneca", "receptivo", pictures, 3, months * 307, 0, style);
  const story: EonMission = { ...eon,
    invite: "Olhe as três cenas. Mostre a que vem primeiro e continue a história.",
    prompt: "Escolha uma cena por vez. Depois, conte ou mostre o que aconteceu.",
    guide: "Abra as cenas em ordem embaralhada. Aguarde a primeira escolha. Depois da sequência, ofereça tempo para contar ou mostrar a história.",
    options: [
      { art: "🌰", label: "Plantar a semente" },
      { art: "🚿", label: "Regar a terra" },
      { art: "🌻", label: "Planta crescida" },
    ],
  };
  const movement = "Descreva como inicia, para, muda de direção e usa o apoio habitual. Se surgirem, anote coordenação bilateral e como planejou o movimento.";
  return [
    step("warmup", "Roteiro Amanda", "Combinar como responder", 5, "mediated",
      "Ofereça duas opções familiares. Depois convide: “Vamos fazer um pouco cada um?” e aguarde.",
      "Descreva a via de resposta, iniciativas espontâneas, pedidos de ajuda e como a criança compartilha interesse ou alterna a vez.",
      "Aceite fala, gesto, apontamento, olhar interpretado com cautela ou CAA habitual. Não peça contato visual. Registre se não houve oportunidade.", {
        domain: "interacao",
        probes: [
          { id: "initiative", label: "Iniciativa espontânea ou pedido de ajuda", invite: "Antes de sugerir uma resposta, aguarde e observe se inicia contato, mostra algo ou pede ajuda." },
          { id: "turns", label: "Reciprocidade, alternância e interesse compartilhado", invite: "Ofereça sua vez e devolva a vez. Observe como a criança participa na modalidade que já usa." },
        ],
      }),
    withTrial(step("eon", "EON Digital · adaptação Amanda", story.title, 9, "tablet", story.invite,
      "Observe separadamente a ordem das escolhas, a compreensão temporal e a narrativa espontânea. Aceite organizar ou contar por gesto, apontamento, fala ou CAA.",
      "Registre repetições, demonstração e quem tocou. Não corrija a sequência na hora nem trate a ausência de fala como falha temporal.",
      { href: "/eon-digital", mission: story, domain: "linguagem",
        probes: [
          { id: "temporal", label: "Compreensão temporal observada", invite: "Descreva o que a criança mostrou sobre o que vem antes e depois, na via de resposta que usou." },
          { id: "narrative", label: "Narrativa espontânea", invite: "Depois da sequência, ofereça tempo e anote o que contou ou mostrou, sem completar a história." },
        ] })),
    { ...tablet(card, 7), recordsDrawing: true,
      limit: "A aplicadora pode registrar o rascunho nesta sessão. Descreva o que ocorreu. O traçado digital não mede pega, pressão, precisão em papel ou dominância.",
      probes: [
        { id: "digital", label: "Coordenação visuomotora no tablet", invite: "Anote o traço escolhido e o que a criança fez, inclusive se indicou sem desenhar." },
        { id: "bimanual", label: "Manipulação em atividade habitual", invite: "Se for confortável e houver papel e lápis familiares, observe se uma mão firma o papel enquanto a outra desenha. Sem forçar a mão nem comparar com o traço digital." },
      ] },
    { ...withTrial(step("visual", "Amanda · figuras verificadas do Reconhecimento Visual", "Mostre o que usamos para beber", 7, "mixed",
      "Com a prancha, diga: “Mostre o que usamos para beber.” Aceite apontar, tocar, gesticular ou falar. Faça a proposta sem gesto de referência primeiro.",
      "Separe a compreensão do pedido falado da resposta ao gesto. Observe se a criança indica algo para dividir interesse, inclusive sem falar.",
      "Uma escolha isolada não mede acuidade visual nem estabelece compreensão geral. Familiaridade, acesso e apoio devem constar do registro.", {
        href: "/testes-reconhecimento", domain: "linguagem", focusAlso: ["interacao"], visualTrial: trial,
        probes: [
          { id: "receptive", label: "Compreensão do pedido falado", invite: "Anote o que indicou e se precisou repetir, descrever as figuras ou oferecer outro acesso." },
          { id: "gesture", label: "Comunicação não verbal e referência compartilhada", invite: "Em outro momento e sem nomear, aponte para um objeto familiar próximo e aguarde. Depois ofereça uma oportunidade de a criança mostrar, apontar, imitar um gesto ou usar CAA. Anote o que foi espontâneo e o que veio depois do modelo." },
        ],
      }), PRESCHOOL_PICTURE), material: TABLET_RESOURCE, requiredResources: [TABLET_RESOURCE] },
    withTrial(step("direct", "DIRECT-5 · oportunidade isolada", task.title, 9, "tablet", task.prompt, task.criterion,
      "Observe as duas condições sem pontuar. Ausência de toque não confirma ausência de compreensão.",
      { href: "/direct5", directTask: task,
        probes: [
          { id: "rule-1", label: "Observação e apoio na condição 1", invite: "Descreva a resposta à primeira regra e o apoio oferecido, sem pontuar." },
          { id: "rule-2", label: "Observação e apoio na condição 2", invite: "Descreva a resposta depois que a aplicadora apresentou a segunda regra. Se não foi apresentada, anote o motivo." },
        ] })),
    { ...spontaneous(8, false),
      prompt: "Observe no espaço habitual, durante uma brincadeira ou transição que já ia acontecer.",
      observe: movement, purpose: movement,
      limit: "Não retire apoio, não provoque desequilíbrio, saltos ou apoio unipodal. Registre apenas oportunidades espontâneas e seguras. Não substitui avaliação motora completa.",
      probes: [
        { id: "balance", label: "Equilíbrio e deslocamento no apoio habitual", invite: "Se já acontecerem, descreva deslocamento, paradas, mudanças de direção e apoios usados." },
        { id: "coordination", label: "Coordenação e planejamento no movimento espontâneo", invite: "Em uma atividade familiar, observe alternância de lados, coordenação das duas mãos ou dos dois pés e ajustes espontâneos. Se não ocorrerem, anote a ausência de oportunidade." },
      ] },
  ];
}

function schoolSteps(cards: readonly [TabletExamCard, TabletExamCard], band: string, months: number): AmandaStep[] {
  const earlySchool = months < 108;
  const laterSchool = months < 144;
  const youngerTeen = months < 180;
  const adult = months >= 216;
  const social = earlySchool
    ? ["Reparar um mal-entendido", "Se a pessoa entendeu a regra errada, como você explicaria de outro jeito?", "Observe se esclarece o que mudou, por fala, gesto ou demonstração."]
    : laterSchool
    ? ["Explicar a pista que faltava", "Seu colega conhece o jogo, mas não viu o começo. O que ele precisa saber?", "Descreva se ajustou a informação ao que o outro já sabia."]
    : youngerTeen
    ? ["Duas leituras de um mesmo pedido", "Alguém diz: ‘Você pode ver isso depois?’. Que interpretações fariam sentido e como você confirmaria?", "Observe se propõe alternativas e busca esclarecer o contexto."]
    : adult
    ? ["Pedir ajuste em uma situação nova", "Você recebeu duas orientações diferentes para o mesmo compromisso. Como confirmaria qual vale?", "Descreva como identifica a divergência, pede esclarecimento e confirma o próximo passo."]
    : ["Negociar uma mudança de plano", "Dois colegas receberam prioridades diferentes. Como você explicaria o conflito e tentaria combinar um plano?", "Observe se diferencia intenções, regras e informações que ainda faltam."];
  const learning: [string, string, string, string, string[]] = earlySchool
    ? ["Letras fora de ordem", "Aponte a letra M. Em outra rodada, diga o nome ou o som da letra que eu mostrar.", "Registre apontamento, nome e som separadamente.", "/alfabeto", ["S", "M", "P", "A", "G", "V"]]
    : laterSchool
    ? ["Leitura e instrução escrita", "Leia uma instrução curta e explique o primeiro passo, sem executar.", "Registre a leitura e o que explicou. A execução da instrução não é observada nesta amostra.", "/testes-cognitivos", ["Abra o caderno na página indicada. Depois, desenhe duas formas diferentes."]]
    : youngerTeen
    ? ["Leitura funcional", "Leia um aviso curto e explique o que ele pede e qual informação está faltando.", "Registre leitura, localização da informação e explicação sem misturar os resultados.", "/testes-cognitivos", ["A oficina foi adiada para sexta, na mesma sala. O horário será informado amanhã."]]
    : adult
    ? ["Leitura de uma orientação prática", "Leia uma instrução de quatro passos e mostre qual passo depende de confirmar uma informação.", "Descreva o que localizou, o que inferiu e se precisou reler.", "/testes-cognitivos", ["Confira a sala. Verifique se o horário mudou. Avise o grupo quando confirmar. Depois, reúna os materiais."]]
    : ["Orientação escrita e falada", "Leia uma instrução curta e explique-a; depois ouça uma segunda instrução curta e indique os passos.", "Descreva separadamente cada amostra e o apoio; não trate as duas como formas equivalentes de teste.", "/testes-cognitivos", ["Separe a lista dos materiais. Depois, confira o horário e destaque o que depende de confirmação."]];
  const quantitative: [string, string, string, string[]] = earlySchool
    ? ["Quantos, não qual número", "Qual grupo tem três pontos? Depois: “Conte os pontos deste grupo, indicando cada um”.", "Registre associação a conjunto e contagem separadamente, sem concluir cardinalidade com um único item.", ["● ●", "● ● ●", "● ● ● ●"]]
    : laterSchool
    ? ["Comparar quantidades com uma justificativa", "Cada círculo é uma ficha. Qual grupo tem mais e como você organizaria para comparar?", "Observe contagem, pareamento e a justificativa usada.", ["● ● ● ●", "● ● ● ● ●", "● ● ●"]]
    : youngerTeen
    ? ["Planejar com quantidades", "Estas seis fichas serão divididas igualmente entre três pessoas. Mostre um jeito de dividir e explique.", "Registre estratégia, organização e revisão, além da resposta. O estímulo não mostra a divisão pronta.", ["● ● ● ● ● ●"]]
    : adult
    ? ["Conferir distribuição", "Você tem três compromissos de 15 minutos e uma janela de 40. Explique o que precisaria ajustar.", "Descreva como compara o total com o tempo disponível e como verifica a solução.", ["15 min", "15 min", "15 min", "40 min"]]
    : ["Resolver um imprevisto de horário", "Duas etapas levam 12 e 18 minutos. Se você tem 25, o que muda no plano e por quê?", "Separe cálculo, leitura da restrição e estratégia para ajustar o plano.", ["12 min", "18 min", "25 min"]];
  return [
    step("start", "Roteiro Amanda", "Combinar o formato", 5, "mediated", "Prefere responder apontando, falando, escrevendo ou de outro jeito?",
      "Registre a modalidade habitual e se a instrução inicial foi compreendida.", "A via de resposta não mede capacidade nem precisa ser única."),
    step("social", adult ? "Roteiro Amanda · comunicação funcional" : "Amanda · referência Pragmática / Social Mind", social[0], 8, "mixed",
      social[1], social[2], adult ? "Amostra descritiva Amanda. O banco de Pragmática termina aos 215 meses."
        : "Convite autoral da Amanda. Usa a mesma finalidade descritiva, sem reproduzir o banco ou mudar as permissões de Pragmática.",
      adult ? {} : { href: "/pragmatica" }),
    tablet(cards[0], 7),
    step("learning", earlySchool ? "Alfabeto" : "Testes Cognitivos por Faixa Etária", learning[0], 8, "tablet",
      learning[1], learning[2], "Amostra dependente da escolarização e da exposição; não tire conclusões normativas.",
      { href: learning[3], stimulus: learning[4], choiceMode: earlySchool ? "single" : undefined, ...(months >= 180 && months < 216 ? {
        spokenPrompt: "Guarde a ficha na pasta. Depois, confira a sala e avise se o local ainda não foi confirmado.",
      } : {}) }),
    earlySchool
      ? step("numeral", "Números", "Identificar um numeral", 6, "tablet", "Mostre o 3 entre os cartões. Em outro momento, se pertinente, convide a nomeá-lo.",
        "Registre reconhecimento de símbolo e nomeação como respostas diferentes.", "Reconhecer um numeral não demonstra compreensão de quantidade.", { href: "/numeros", stimulus: ["6", "3", "8", "1", "0", "5"], choiceMode: "single" })
      // O cartão mantém o próprio título e domínio: aos 15–19 anos ele observa formato de resposta
      // ou pedido de esclarecimento, não planejamento.
      : step("planning", "Só tablet", cards[1].title, 6, "tablet",
        cards[1].say, cards[1].observe, cards[1].limit, { card: cards[1] }),
    step("quantity", "Roteiro Amanda · raciocínio", quantitative[0], 7, "tablet",
      quantitative[1], quantitative[2], "Amostra descritiva; adapte à escolarização e registre a ajuda.",
      { stimulus: quantitative[3], choiceMode: earlySchool || laterSchool ? "single" : undefined }),
    spontaneous(4, false),
  ];
}

/** "circuito" conserva a base de 48–59 meses sobre a qual a curadoria do Circuito Amanda 60 foi feita. */
export type AmandaPlanBase = "amanda" | "circuito";
export function prepareAmandaPlan(input: string, neonatal: NeonatalBand = "", banks: ResourceBanks = defaultBanks, base: AmandaPlanBase = "amanda"): PlanPreparation {
  if (!/^\d{1,3}$/.test(input)) return { plan: null };
  const months = Number(input);
  const band = months === 0
    ? neonatal === "early" ? "Nascimento a 27 dias" : neonatal === "later" ? "28 dias a 2 meses" : null
    : examBandForCompletedMonths(input);
  if (!band) return { plan: null };
  const cards = tabletExamCards[band];
  if (!cards) return { plan: null };
  const age = eonAgeForMonths(months);
  let steps: AmandaStep[];
  if (age) {
    const pick = preschool[age];
    const eon = banks.missions(age).find(x => x.id === `eon-${age}-${pick.eon}` && x.age === age);
    if (!eon || !supportsEmbeddedEon(eon) || (age === 4 && base === "amanda" && eon.kind !== "sequence")) return { plan: null, issue: "AMANDA_EON_UNAVAILABLE" };
    const task = banks.tasks(months).find(x => x.id === pick.direct && x.minMonths === age * 12);
    if (!task) return { plan: null, issue: "AMANDA_DIRECT_UNAVAILABLE" };
    steps = age === 4 && base === "amanda" ? fourYearSteps(cards[1], eon, task, months) : preschoolSteps(cards, age, eon, task, months);
  } else {
    steps = months < 24 ? infantSteps(cards, months) : schoolSteps(cards, band, months);
  }
  // 18–19 anos: sem moldura infantil na tela compartilhada.
  // O cartão "Só tablet" desta faixa fala em "brincadeira"; aqui vira "jogo" (ajuste autoral, para revisão médica).
  if (months >= 216) steps = steps.map(item => ({ ...item, adult: true, prompt: item.prompt.replace("uma brincadeira", "um jogo") }));
  return { plan: { months, band, steps, minutes: steps.reduce((total, item) => total + item.minutes, 0) } };
}

/** Dos 6 aos 17 anos várias idades usam a mesma estação: a tela não promete teste por idade. */
export function amandaSharedBandNote(plan: AmandaPlan): string {
  return plan.months >= 72 && plan.months < 216
    ? `Mesma sequência para toda a faixa ${plan.band}; não é um teste por idade. Adapte à escolarização e registre a ajuda.`
    : "";
}

export function amandaPlan(input: string, neonatal: NeonatalBand = ""): AmandaPlan | null {
  return prepareAmandaPlan(input, neonatal).plan;
}

export function amandaFocusOptions(plan: AmandaPlan): AmandaFocus[] {
  return [...new Set(plan.steps.slice(1).flatMap(s => s.domain ? [s.domain, ...(s.focusAlso ?? [])] : []))];
}

export function focusAmandaPlan(plan: AmandaPlan, focus: AmandaFocus | ""): AmandaPlan {
  if (!focus) return plan;
  const index = plan.steps.findIndex((s, i) => i > 0 && (s.domain === focus || s.focusAlso?.includes(focus)));
  if (index <= 1) return plan;
  return { ...plan, steps: [plan.steps[0], plan.steps[index], ...plan.steps.slice(1, index), ...plan.steps.slice(index + 1)] };
}

type AmandaSwap = { slot: string; alternative: AmandaStep };
const extraEon = { 2: "attention", 3: "communication", 4: "social", 5: "flexibility" } as const;

/** A partir de 6 anos a prancha ilustrada só oferecia nomear uma figura infantil ("bola"), trocando a finalidade do cartão. */
export const AMANDA_PICTURE_SWAP_MAX_MONTHS = 71;

export function amandaSwaps(plan: AmandaPlan): AmandaSwap[] {
  if (plan.months < 24) return [];
  const swaps: AmandaSwap[] = [];
  const age = eonAgeForMonths(plan.months);
  const visual = plan.steps.find(s => s.id === (age ? "visual" : "tablet"));
  if (visual && plan.months <= AMANDA_PICTURE_SWAP_MAX_MONTHS) {
    const style = defaultArtStyle(plan.months);
    const mode = plan.months < 36 ? "pareamento" : plan.months < 48 ? "receptivo" : "nomeacao";
    const pool = eligibleItems(plan.months, mode, style)
      .filter(item => item.art === "symbol" && (plan.months < 60 ? item.category === "animais" : item.category === "objetos"));
    if (pool.length >= 3) {
      // Alvo varia por mês completo (reprodutível), em vez de sempre o primeiro item do banco.
      const sample = makeTrial(pool[plan.months % pool.length].id, mode, pool, 3, plan.months * 307, 0, style);
      swaps.push({ slot: visual.id, alternative: {
        ...step(visual.id, "Reconhecimento Visual · banco ilustrado", "Prancha de figuras", visual.minutes, "tablet",
          sample.question, "Descreva a resposta e a familiaridade com a figura. Aceite a via habitual na atividade de reconhecimento ou pareamento.",
          "Sem devolutiva de acerto. Não interprete dificuldade de acesso ou desconhecimento da imagem como incapacidade global."),
        setup: "Use as figuras verificadas do próprio app. Confirme visão funcional e familiaridade sem nomear a resposta antes da proposta.",
        visualTrial: sample, domain: mode === "nomeacao" ? "linguagem" : "visual",
      } });
    }
  }
  if (age) {
    const previousEon = plan.steps.find(s => s.id === "eon");
    const mission = eonMissionsForAge(age).find(m => m.id === `eon-${age}-${extraEon[age]}` && m.age === age);
    if (previousEon && mission && supportsEmbeddedEon(mission)) swaps.push({ slot: "eon", alternative: step("eon", "EON Digital", mission.title,
      previousEon.minutes, "tablet", mission.invite, mission.guide,
      "Apresente apenas esta missão. Não atribua toques à criança automaticamente.", { mission, href: "/eon-digital" }) });
    const previousDirect = plan.steps.find(s => s.id === "direct");
    const task = tasksForDirect5Age(plan.months).find(t => t.id === `d5-${age * 12}-${age <= 3 ? "08" : "07"}` && t.minMonths === age * 12);
    if (previousDirect && task) swaps.push({ slot: "direct", alternative: {
      ...step("direct", "DIRECT-5 · linguagem", task.title, previousDirect.minutes, "tablet", task.prompt, task.criterion,
        "Amostra isolada. Registre separadamente compreensão, forma de resposta e apoio; não use como classificação.", { directTask: task, href: "/direct5" }),
    } });
  }
  return swaps;
}

/** A alternativa logística preserva o que se observa e como a etapa é apresentada. */
export function amandaCompatibleSwaps(plan: AmandaPlan): AmandaSwap[] {
  return amandaSwaps(plan).filter(({ slot, alternative }) => {
    const original = plan.steps.find(item => item.id === slot);
    return original && alternative.domain === original.domain && alternative.mode === original.mode;
  });
}

export type AmandaAccess = { state: "ready" | "unknown" | "barrier"; reason: string };
export function amandaStageAccess(step: AmandaStep, available: readonly string[], unavailable: readonly string[], habitual: string): AmandaAccess {
  const required = [...step.requiredResources];
  if (habitual === "CAA habitual" && step.id !== "motor") required.push("Dispositivo de CAA habitual da criança");
  const absent = required.filter(resource => unavailable.includes(resource));
  if (absent.length) return { state: "barrier", reason: `Recurso informado como indisponível: ${absent.join(", ")}. Registre o que ainda é possível observar pela via efetiva.` };
  const unknown = required.filter(resource => !available.includes(resource));
  if (unknown.length) return { state: "unknown", reason: `Disponibilidade não informada: ${unknown.join(", ")}. Confirme antes de apresentar.` };
  return { state: "ready", reason: "Recursos indispensáveis informados como disponíveis." };
}

export function swapAmandaStage(plan: AmandaPlan, slot: string, choice: string): AmandaPlan {
  const swap = amandaSwaps(plan).find(x => x.slot === slot && x.alternative.title === choice);
  return swap ? { ...plan, steps: plan.steps.map(s => s.id === slot ? swap.alternative : s) } : plan;
}

export function amandaElapsed(accumulatedMs: number, runningSince: number | null, now: number, limitSeconds = AMANDA_LIMIT_SECONDS): number {
  return Math.min(limitSeconds * 1000, accumulatedMs + (runningSince === null ? 0 : Math.max(0, now - runningSince)));
}
