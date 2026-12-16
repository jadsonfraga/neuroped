/**
 * Circuito Amanda 60 — cobertura autoral das lacunas da matriz 17×5.
 *
 * Decisão do Dr. Jadson (2026-12-15 20:00 -03): "não quero decidir nada…
 * preencha as lacunas de forma automática, sem depender de mim". As células
 * que viviam como "aguardando decisão clínica" ganham atividades autorais
 * completas, criadas para este instrumento, inspiradas em práticas mundiais
 * de observação mediada e brincadeira guiada (observação do brincar livre e
 * mediado, atividades de vida prática com material concreto, faz de conta a
 * dois) — sem copiar conteúdo protegido e sem importar escala padronizada.
 *
 * Limites do instrumento, preservados: observação estruturada descritiva;
 * nada de escore, corte, diagnóstico, classificação automática, estimativa
 * de idade de desenvolvimento, marco normativo ou equivalência entre
 * atividades. Abaixo de 24 meses, tudo é observação mediada pelo cuidador,
 * sem estímulo digital à criança (childScreen sempre false aqui: nenhuma
 * estação de cobertura é de tela). O domínio é o da atividade criada, nunca
 * o do slot: "História em três cenas" continua sendo Linguagem e NÃO é
 * usada como cobertura social.
 */
import type { CircuitoDomain } from "./circuito60";

export const COVERAGE_SOURCE = "Circuito Amanda 60 · cobertura autoral de lacuna (2026-12-15)";

export type GapFillerSpec = {
  domain: CircuitoDomain;
  /** Faixa de meses completos em que a cobertura se aplica (inclusivo). */
  minMonths: number;
  maxMonths: number;
  title: string;
  minutes: number;
  material: string;
  needsMaterialBox: boolean;
  /** Preparo (o que preparar) — a alternativa acessível entra no cartão. */
  setup: string;
  /** Instrução literal para a assistente dizer/fazer (o que dizer). */
  prompt: string;
  /** Comportamento observável a registrar (o que observar). */
  observe: string;
  /** Condições de interrupção e limite da estação. */
  limit: string;
  /** Alternativa acessível quando o material principal falta. */
  alternative: string;
};

const SPECS: readonly GapFillerSpec[] = [
  // ——— Linguagem de bebês: troca mediada com o cuidador ———
  {
    domain: "linguagem", minMonths: 0, maxMonths: 11,
    title: "Troca de sons e olhares com o cuidador",
    minutes: 3,
    material: "Sem material — interação mediada pelo cuidador",
    needsMaterialBox: false,
    setup: "Cuidador com o bebê no colo ou deitado de frente para ele, em ambiente calmo; a assistente observa ao lado, sem intervir na troca.",
    prompt: "Diga ao cuidador: “Converse com ele pertinho do rostinho, como você faz em casa, e espere ele responder do jeitinho dele.”",
    observe: "Vocalizações do bebê durante a troca, direção do olhar para o cuidador, pausas e retomadas da interação, sons que o cuidador reconhece como habituais. Descreva o que aconteceu; não compare com nenhuma régua.",
    limit: "Interrompa diante de choro, desconforto ou sono; a troca é do cuidador com o bebê, a assistente não substitui a voz do cuidador.",
    alternative: "Se o cuidador preferir, a mesma troca acontece durante a amamentação/alimentação ou com o bebê no carrinho, de frente para ele.",
  },
  {
    domain: "linguagem", minMonths: 12, maxMonths: 23,
    title: "Livro de figuras com o cuidador",
    minutes: 3,
    material: "Livro de figuras de páginas grossas da caixa de material",
    needsMaterialBox: true,
    setup: "Cuidador com a criança no colo e o livro de figuras aberto entre os dois; assistente ao lado, observando.",
    prompt: "Diga ao cuidador: “Olhem o livro juntos, do jeito de vocês. Pode apontar, nomear e esperar ele mostrar o que quiser.”",
    observe: "Gestos de apontar ou mostrar, vocalizações e palavras como surgirem, troca de olhares entre criança, cuidador e livro, quem inicia a virada de página. Registre exemplos literais quando houver.",
    limit: "Pare quando a criança perder o interesse ou se incomodar; não transforme o livro em perguntas em sequência nem corrija nomes.",
    alternative: "Sem o livro, use três objetos conhecidos da caixa sobre a mesa e deixe o cuidador conversar sobre eles com a criança.",
  },
  {
    domain: "linguagem", minMonths: 216, maxMonths: 239,
    title: "Contar um plano, passo a passo",
    minutes: 4,
    material: "Sem material — conversa estruturada",
    needsMaterialBox: false,
    setup: "Conversa sentada, em tom respeitoso de jovem adulto; o tema é um plano real escolhido pela pessoa (um projeto, uma viagem, montar algo, organizar um evento).",
    prompt: "“Me conta, passo a passo, como você faria para levar adiante [o plano que ele escolheu]. Quero entender a ordem que você imagina.”",
    observe: "Como organiza a sequência ao contar, quanto detalha sem ser perguntado, como retoma o fio quando se perde, como responde a um pedido de esclarecimento. Descreva a conversa; não avalie o plano.",
    limit: "Um único pedido de esclarecimento, sem interrogatório; encerre se a pessoa não quiser falar do tema e registre a recusa como tal.",
    alternative: "Se preferir escrever, ofereça papel e lápis e depois peça que leia e comente o que escreveu.",
  },
  // ——— Cognição de bebês: descoberta mediada ———
  {
    domain: "cognicao", minMonths: 0, maxMonths: 11,
    title: "Esconder e reaparecer com o cuidador",
    minutes: 3,
    material: "Brinquedo macio e paninho da caixa de material",
    needsMaterialBox: true,
    setup: "Bebê de frente para o cuidador; cuidador com o brinquedo macio e o paninho à mão; assistente observa sem tocar no bebê.",
    prompt: "Diga ao cuidador: “Brinque com ele de esconder o brinquedo embaixo do paninho, devagar, e depois mostre de novo — do jeito que vocês brincam em casa.”",
    observe: "Para onde vai o olhar quando o brinquedo some e reaparece, movimentos em direção ao paninho, vocalizações e mudanças de expressão durante a brincadeira. Só descreva o que foi visto.",
    limit: "Interrompa diante de choro ou desconforto; nunca esconda o rosto do cuidador se isso assustar o bebê — pare no brinquedo.",
    alternative: "Sem o paninho, o cuidador esconde o brinquedo atrás da própria mão, no ritmo do bebê.",
  },
  {
    domain: "cognicao", minMonths: 12, maxMonths: 23,
    title: "Pôr, tirar e descobrir com o cuidador",
    minutes: 3,
    material: "Pote de boca larga com tampa e objetos grandes da caixa de material",
    needsMaterialBox: true,
    setup: "Criança ao lado do cuidador, pote e três objetos grandes sobre a mesa ou o tapete; assistente observa e não demonstra a solução.",
    prompt: "Diga ao cuidador: “Deixe ele explorar o pote do jeito dele. Se ele te entregar algo, receba e devolva, sem apressar.”",
    observe: "Como explora o pote e a tampa, se põe e tira objetos, se tenta de novo diante de dificuldade, se envolve o cuidador na brincadeira. Registre as estratégias vistas, sem concluir capacidade.",
    limit: "Pare diante de frustração crescente ou perda de interesse; nada de transformar em tarefa repetida nem de fazer pela criança.",
    alternative: "Sem o pote, use uma caixa de papelão aberta e os mesmos objetos grandes.",
  },
  // ——— Motricidade fina: do alcançar do bebê à montagem do jovem ———
  {
    domain: "motor-fino", minMonths: 0, maxMonths: 11,
    title: "Alcançar e segurar com o cuidador",
    minutes: 3,
    material: "Argola ou chocalho macio da caixa de material",
    needsMaterialBox: true,
    setup: "Bebê sustentado pelo cuidador (colo ou superfície segura); cuidador oferece a argola na linha média, sem colocá-la na mão do bebê.",
    prompt: "Diga ao cuidador: “Ofereça a argola pertinho dele, na frente do corpinho, e espere ele fazer do jeitinho dele.”",
    observe: "Movimentos dos braços em direção ao objeto, como segura quando alcança, se passa de uma mão a outra, se solta por vontade ou por escape. Descreva; não force a pegada.",
    limit: "Interrompa diante de choro ou cansaço; nunca puxe o objeto da mão do bebê nem repita em sequência como exercício.",
    alternative: "Sem a argola, o cuidador oferece o próprio dedo ou um paninho macio para o bebê alcançar.",
  },
  {
    domain: "motor-fino", minMonths: 12, maxMonths: 23,
    title: "Guardar e tirar peças grandes",
    minutes: 3,
    material: "Recipiente de boca larga e peças grandes da caixa de material",
    needsMaterialBox: true,
    setup: "Criança sentada com apoio do cuidador, recipiente e quatro peças grandes ao alcance; assistente observa sem montar por ela.",
    prompt: "“Vamos guardar as peças aqui dentro? Pode pôr do seu jeito.” Ao cuidador: “Se ele te der uma peça, receba e deixe ele continuar.”",
    observe: "Como pega e solta as peças, uso das duas mãos, ajustes quando a peça não entra, persistência e pedido de ajuda. Registre o modo de fazer, não um resultado esperado.",
    limit: "Pare se a criança dispersar ou se incomodar; peças grandes apenas — retire qualquer peça pequena do alcance.",
    alternative: "Sem o recipiente, empilhar as peças grandes sobre o tapete, no ritmo da criança.",
  },
  {
    domain: "motor-fino", minMonths: 60, maxMonths: 71,
    title: "Recorte livre e colagem",
    minutes: 4,
    material: "Tesoura sem ponta, tiras de papel e cola bastão da caixa de material",
    needsMaterialBox: true,
    setup: "Mesa na altura da criança, tiras de papel já separadas, tesoura sem ponta e cola à frente; assistente ao lado, sem segurar a mão da criança.",
    prompt: "“Você pode cortar as tiras do seu jeito e colar os pedaços para montar o que quiser.”",
    observe: "Como segura a tesoura e o papel, uso da outra mão para apoiar, abertura e fechamento da tesoura, como espalha a cola e organiza os pedaços. Descreva o processo, não a beleza do produto.",
    limit: "Tesoura sem ponta e sempre supervisionada; pare diante de cansaço ou frustração e guarde a tesoura ao encerrar.",
    alternative: "Sem tesoura, rasgar as tiras com as mãos e colar — o registro é do mesmo processo manual.",
  },
  {
    domain: "motor-fino", minMonths: 72, maxMonths: 107,
    title: "Dobrar e montar papel",
    minutes: 4,
    material: "Folhas de papel da caixa de material",
    needsMaterialBox: true,
    setup: "Folhas de papel sobre a mesa; a criança escolhe o que montar (um barco, um avião ou uma forma inventada).",
    prompt: "“Com essa folha, monta o que você quiser dobrando o papel. Se travar numa dobra, tenta do seu jeito antes de eu mostrar.”",
    observe: "Como alinha bordas e marca vincos, uso combinado das duas mãos, sequência das dobras, o que faz quando a dobra sai diferente do plano. Registre estratégias, não capricho.",
    limit: "No máximo uma demonstração de dobra, se a criança pedir; pare diante de frustração e valorize a tentativa ao encerrar.",
    alternative: "Sem papel de dobrar, montar uma construção livre com as peças de encaixe da caixa.",
  },
  {
    domain: "motor-fino", minMonths: 108, maxMonths: 143,
    title: "Construção livre com peças de encaixe",
    minutes: 4,
    material: "Kit de peças de encaixe da caixa de material",
    needsMaterialBox: true,
    setup: "Kit aberto sobre a mesa; a criança decide o que construir, sem modelo para copiar.",
    prompt: "“Constrói o que você imaginar com essas peças. Vou só acompanhar; se precisar de uma peça, pode procurar no kit.”",
    observe: "Planejamento visível da construção, precisão dos encaixes, ajustes quando a estrutura cai, uso das duas mãos e persistência. Descreva o processo e as soluções que ela criou.",
    limit: "Não sugira o que construir nem corrija a estrutura; encerre no tempo da estação mesmo com a construção inacabada — inacabado não é falha.",
    alternative: "Sem o kit, desenhar no papel o projeto de uma construção e explicar as partes — registra-se o planejamento manual no papel.",
  },
  {
    domain: "motor-fino", minMonths: 144, maxMonths: 239,
    title: "Montagem precisa com kit de peças",
    minutes: 4,
    material: "Kit de montagem com peças e ferramenta simples da caixa de material",
    needsMaterialBox: true,
    setup: "Kit de montagem sobre a mesa, linguagem sóbria e respeitosa; a pessoa escolhe montar, desmontar ou ajustar uma parte do objeto.",
    prompt: "“Com esse kit, monta ou ajusta a parte que você escolher. Trabalho no seu ritmo; vou registrar como você faz.”",
    observe: "Sequência de montagem escolhida, manuseio da ferramenta, precisão ao encaixar e apertar, como diagnostica um encaixe que não fecha. Descreva o fazer; não cronometre desempenho.",
    limit: "Ferramenta simples e supervisionada; pare diante de frustração ou desinteresse e registre como tal, sem insistir.",
    alternative: "Sem o kit, a mesma observação vale para desmontar e remontar um objeto simples e seguro disponível na sala (ex.: uma lanterna de rosca).",
  },
  // ——— Interação social aos 4 anos: observação DIRETA no faz de conta ———
  {
    domain: "social", minMonths: 48, maxMonths: 59,
    title: "Faz de conta a dois: cuidar e conversar",
    minutes: 4,
    material: "Boneca e telefone de brinquedo da caixa de material",
    needsMaterialBox: true,
    setup: "Boneca e telefone de brinquedo sobre a mesa ou o tapete; assistente sentada ao lado da criança, como parceira de brincadeira — é observação direta da interação com a assistente, não atividade mediada por terceiros.",
    prompt: "“Vamos brincar que a boneca está com fome e precisa de cuidado. Você pode me ajudar? O que a gente faz primeiro?” Durante a brincadeira, faça convites simples (“Ela chorou, e agora?”) e espere a resposta.",
    observe: "Se aceita um papel na brincadeira, como responde aos convites da assistente, se inicia propostas próprias, turnos de fala e de ação, uso do telefone de brinquedo para 'conversar'. Registre exemplos literais de falas e gestos; é observação da interação ao vivo, nesta oportunidade.",
    limit: "Se a criança recusar o faz de conta, registre a recusa e siga a rota — nunca insista nem troque a recusa por outra tarefa disfarçada. Pare diante de desconforto.",
    alternative: "Sem a boneca, o mesmo faz de conta acontece com o telefone de brinquedo e dois 'personagens' combinados na hora (ex.: ligar para a vovó).",
  },
];

/** Cobertura autoral de um domínio numa idade, ou null quando o plano já cobre. */
export function gapFillerFor(domain: CircuitoDomain, months: number): GapFillerSpec | null {
  return SPECS.find((spec) => spec.domain === domain && months >= spec.minMonths && months <= spec.maxMonths) ?? null;
}

/** Todas as coberturas autorais criadas (para a documentação e os testes). */
export const GAP_FILLERS: readonly GapFillerSpec[] = SPECS;
