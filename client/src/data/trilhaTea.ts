/**
 * OBSERVA-TEA-2A6 · Trilha de Observação TEA (2 a 6 anos) — roteiro autoral qualitativo.
 *
 * Registro observacional, não teste psicométrico: nenhuma marca é somada,
 * ponderada ou convertida em escore, ponto de corte ou classificação.
 * Não reproduz tarefas, códigos ou algoritmos de instrumentos licenciados.
 * Módulo puro (sem React) para ser testado em Node.
 */

export const TRILHA_TEA_TITLE = "OBSERVA-TEA-2A6 · Trilha de Observação TEA (2 a 6 anos)";
export const TRILHA_TEA_SHORT = "OBSERVA-TEA-2A6";
export const TRILHA_TEA_INSTRUMENT_ID = "observa-tea-2a6";
export const TRILHA_TEA_VERSION = "observa-tea-2a6-v1";
export const TRILHA_STATUS =
  "Roteiro autoral não validado · registro observacional qualitativo · sem escore, ponto de corte ou classificação automática";

export type TrilhaMark = "E" | "C" | "A" | "N" | "I" | "NA";
export type TrilhaVariant = 0 | 1;
export type TrilhaSource = "observacao" | "familia" | "escola";

export const TRILHA_MARKS: ReadonlyArray<{ code: TrilhaMark; short: string; long: string }> = [
  { code: "E", short: "Espontâneo", long: "espontâneo" },
  { code: "C", short: "Após convite", long: "após convite verbal" },
  { code: "A", short: "Com apoio", long: "com gesto, modelo ou outro apoio" },
  { code: "N", short: "Não ocorreu", long: "não ocorreu apesar de oportunidade adequada" },
  { code: "I", short: "Inconclusivo", long: "inconclusivo ou sem oportunidade" },
  { code: "NA", short: "Não se aplica", long: "não aplicável" },
];

export const TRILHA_VARIANTS: readonly [string, string] = [
  "Pouca fala · 2–3 anos",
  "Fala funcional · 4–6 anos",
];

export const TRILHA_SOURCES: ReadonlyArray<{ id: TrilhaSource; label: string }> = [
  { id: "observacao", label: "Observação direta" },
  { id: "familia", label: "Família" },
  { id: "escola", label: "Escola/creche" },
];

export const TRILHA_KIT = [
  "Carrinho grande",
  "Boneco",
  "Copo de brinquedo",
  "Pote transparente com tampa",
  "Blocos grandes",
  "Bola macia",
  "Duas figuras grandes com ação visível",
  "CAA ou apoio habitual da criança",
] as const;

export const TRILHA_GOLDEN_RULES = [
  "Observe antes de instruir: espere, convide e só então modele.",
  "Escolha a variante pela compreensão, comunicação e brincadeira, não só pela idade.",
  "Aceite fala, gestos, sinais, figuras e CAA. Não retire a CAA nem exija contato ocular.",
  "Ajuste a ordem e ofereça pausas. Não provoque frustração nem desconforto sensorial para testar.",
  "Não conseguir observar não equivale a encontrar uma dificuldade: marque I.",
] as const;

export interface TrilhaTarget {
  id: string;
  text: string;
}

export interface TrilhaStation {
  id: number;
  name: string;
  chip: string;
  minutes: string;
  materials: readonly string[];
  setup: string;
  say: string;
  variants: readonly [string, string];
  targets: readonly [TrilhaTarget, TrilhaTarget];
  caution: string;
  ifRefuses: string;
  why: string;
}

export const TRILHA_STATIONS: readonly TrilhaStation[] = [
  {
    id: 1, name: "Escolher e incluir alguém", chip: "Incluir", minutes: "3–5 min",
    materials: ["carrinho", "blocos"],
    setup: "Deixe os dois materiais à vista e espere. Observe a criança com o cuidador antes de você participar.",
    say: "Você pode escolher com o que quer brincar.",
    variants: [
      "Permita brincar no chão ou junto do cuidador; só se aproxime depois de observar.",
      "Depois da escolha, pergunte: “Tem espaço para eu brincar também?”",
    ],
    targets: [
      { id: "1a", text: "Inicia uma ação com o material" },
      { id: "1b", text: "Inclui alguém ou responde à entrada do outro" },
    ],
    caution: "Timidez inicial não equivale a ausência de reciprocidade. Compare cuidador e examinador quando houver oportunidade.",
    ifRefuses: "Deixe a criança no colo do cuidador e brinque em paralelo, sem convite direto, por um ou dois minutos.",
    why: "Iniciativa, resposta à aproximação e prazer compartilhado.",
  },
  {
    id: 2, name: "Pedir ajuda e tentar de novo", chip: "Pedir", minutes: "2–4 min",
    materials: ["pote transparente", "brinquedo escolhido dentro"],
    setup: "Entregue o pote fácil de manipular. Abra assim que houver pedido claro ou sinal de desconforto.",
    say: "Quer ajuda?",
    variants: [
      "Observe se entrega o pote, aponta, vocaliza ou usa outra forma de pedir.",
      "Se o pedido genuinamente não estiver claro, diga uma vez: “Me mostra o que você precisa.”",
    ],
    targets: [
      { id: "2a", text: "Dirige o pedido a alguém" },
      { id: "2b", text: "Esclarece ou muda a estratégia quando não é entendida" },
    ],
    caution: "Se o primeiro pedido foi claro, 2b = I. Não finja não entender e não retenha objetos para produzir frustração.",
    ifRefuses: "Use um pote que ela mesma consiga abrir e observe pedidos em outra dificuldade natural da sessão.",
    why: "Função e destinatário da comunicação; integração de gesto, expressão, olhar, fala ou CAA.",
  },
  {
    id: 3, name: "Compartilhar e seguir o interesse do outro", chip: "Mostrar", minutes: "2–4 min",
    materials: ["duas figuras ou objetos interessantes"],
    setup: "Deixe a criança descobrir o primeiro objeto sem instrução. Em outro momento, olhe para o segundo e chame.",
    say: "Olha lá!",
    variants: [
      "Aceite mostrar trazendo o objeto, apontando ou vocalizando.",
      "Use algo de que ela goste; observe se chama a atenção do adulto para um detalhe.",
    ],
    targets: [
      { id: "3a", text: "Mostra ou comenta para compartilhar, não só para obter" },
      { id: "3b", text: "Localiza o que o outro mostrou" },
    ],
    caution: "Registre se seguiu o olhar, o gesto ou outra pista. Separe iniciar de responder. Não exija contato ocular.",
    ifRefuses: "Aproveite uma descoberta espontânea de qualquer casa e registre aqui.",
    why: "Atenção compartilhada: mostrar para compartilhar é diferente de apontar para obter.",
  },
  {
    id: 4, name: "Fazer junto e alternar turnos", chip: "Turnos", minutes: "3–4 min",
    materials: ["bola macia", "blocos"],
    setup: "Comece com uma rodada e pare para dar espaço à resposta.",
    say: "Sua vez.",
    variants: [
      "Role a bola uma vez e espere a devolução.",
      "Coloquem um bloco cada um; depois deixe a criança escolher o próximo passo.",
    ],
    targets: [
      { id: "4a", text: "Alterna ações com o parceiro" },
      { id: "4b", text: "Convida a continuar ou incorpora a ideia do parceiro" },
    ],
    caution: "Anote se a troca se mantém sem lembrete a cada turno. Seguir instrução não é o mesmo que participar de uma troca.",
    ifRefuses: "Peça ao cuidador para fazer a rodada com a criança e observe de perto.",
    why: "Reciprocidade e participação conjunta; competência com pares exige informação da escola.",
  },
  {
    id: 5, name: "Imitar e brincar de faz de conta", chip: "Faz de conta", minutes: "3–5 min",
    materials: ["boneco", "copo", "bloco"],
    setup: "Diga que pode brincar e observe primeiro. Depois modele uma ação simples, como dar de beber ao boneco.",
    say: "Pode brincar.",
    variants: [
      "Veja se repete a ação ou faz outra ação de cuidado com o boneco.",
      "Pergunte “E depois, o que acontece?” ou ofereça um bloco que possa virar outro objeto.",
    ],
    targets: [
      { id: "5a", text: "Imita a ação que viu" },
      { id: "5b", text: "Cria uma ação de faz de conta ou acrescenta algo à cena" },
    ],
    caution: "Repetir o modelo não é criar uma ação nova. Considere familiaridade, compreensão e demanda motora antes de interpretar ausência.",
    ifRefuses: "Troque por objetos da rotina da criança trazidos pelo cuidador.",
    why: "Diferencia uso funcional, imitação, faz de conta espontâneo e faz de conta após modelo.",
  },
  {
    id: 6, name: "Comentar e manter uma troca", chip: "Conversa", minutes: "2–4 min",
    materials: ["figura com ação visível"],
    setup: "Mostre a figura e espere antes de perguntar.",
    say: "O que está acontecendo?",
    variants: [
      "Aceite apontar a ação, imitá-la ou comentá-la por gesto, som ou CAA.",
      "Depois da primeira resposta, faça uma pergunta relacionada: “E aí, o que aconteceu?”",
    ],
    targets: [
      { id: "6a", text: "Comunica algo além de pedir ou recusar" },
      { id: "6b", text: "Responde de modo relacionado e mantém a troca" },
    ],
    caution: "Anote o que foi comunicado; não avalie pela quantidade de palavras. Separe linguagem estrutural de uso social da comunicação.",
    ifRefuses: "Use foto familiar trazida pela família ou comente o que a criança está fazendo naquele momento.",
    why: "Trocas de ida e volta, comunicação além de pedidos e ajuste ao ouvinte.",
  },
  {
    id: 7, name: "Mudar uma coisa de modo previsível", chip: "Mudança", minutes: "2–4 min",
    materials: ["atividade preferida", "outra opção acessível"],
    setup: "Avise antes, ofereça duas opções. Se houver sofrimento, reduza a demanda ou encerre.",
    say: "Mais uma vez e depois vamos trocar.",
    variants: [
      "Mostre a próxima atividade e deixe que escolha.",
      "Proponha mudar um detalhe da construção ou trocar papéis; aceite alternativa negociada.",
    ],
    targets: [
      { id: "7a", text: "Comunica aceitação, recusa ou alternativa" },
      { id: "7b", text: "Transita ou retoma com o apoio disponível" },
    ],
    caution: "Descreva reação, duração e apoio. Se houver repetição motora, de fala ou de uso de objeto, anote forma, contexto e se interferiu.",
    ifRefuses: "Encerre com previsibilidade (mostrar o fim) e registre o apoio que ajudou.",
    why: "Flexibilidade, reação à mudança e função aparente das repetições.",
  },
  {
    id: 8, name: "Observar o que regula ou incomoda", chip: "Regulação", minutes: "toda a sessão",
    materials: ["nenhum material adicional"],
    setup: "Ao longo da sessão, observe reações a sons, toque, textura ou movimento que surjam naturalmente. Ofereça pausa ou alternativa se houver incômodo.",
    say: "Quer que eu mude alguma coisa?",
    variants: [
      "Observe sinais corporais e confira com o cuidador como a criança costuma indicar desconforto.",
      "Pergunte, se útil, o que incomoda ou ajuda; ofereça escolha de material, local ou pausa.",
    ],
    targets: [
      { id: "8a", text: "Sinaliza incômodo ou procura estímulo específico" },
      { id: "8b", text: "O ajuste favorece a retomada" },
    ],
    caution: "Sem estímulo relevante ou sem necessidade de ajuste, marque I. Nunca provoque ruído, toque ou desconforto. Reatividade sensorial isolada não estabelece TEA.",
    ifRefuses: "Não se aplica: esta casa é só observação.",
    why: "Gatilho, resposta, recuperação e efeito do apoio.",
  },
];

export const TRILHA_HISTORY_PROMPTS: readonly [string, string] = [
  "Marcos, gestos, brincadeira com pares, eventual perda de habilidades e exemplos da creche.",
  "Recreio, mudanças de rotina, conversas e relações com pares, além do histórico dos primeiros anos.",
];

export interface TrilhaDomain {
  id: string;
  name: string;
  targets: readonly string[];
  where: string;
}

export const TRILHA_DOMAINS: readonly TrilhaDomain[] = [
  { id: "A1", name: "Reciprocidade socioemocional", targets: ["1b", "3a", "4b", "6b"], where: "Casas 1, 3, 4 e 6; iniciativas e respostas nos ambientes habituais." },
  { id: "A2", name: "Comunicação não verbal na interação", targets: ["2a", "3a", "3b", "6a"], where: "Casas 2, 3 e 6; integração dos canais, sem reduzir ao contato ocular." },
  { id: "A3", name: "Desenvolver, manter e compreender relações", targets: ["4a", "4b", "5b"], where: "Casas 4 e 5 e história; oportunidades reais com pares." },
  { id: "B1", name: "Movimentos, fala ou uso de objetos repetitivos", targets: [], where: "Notas literais das casas 1, 5, 6 e 7 e história: forma, contexto, impacto." },
  { id: "B2", name: "Inflexibilidade, rotinas ou rituais", targets: ["7a", "7b"], where: "Casa 7 e história; efeito da previsibilidade." },
  { id: "B3", name: "Interesses restritos ou fixos", targets: [], where: "Notas das casas 1 e 7 e história: intensidade, diversidade, repercussão." },
  { id: "B4", name: "Reatividade ou interesses sensoriais incomuns", targets: ["8a", "8b"], where: "Casa 8 e história: estímulo, resposta, impacto." },
];

export const TRILHA_DSM_NOTE =
  "No raciocínio segundo o DSM-5, verificar evidência persistente nos três domínios A e em pelo menos dois dos quatro B, por história ou observação, com início no desenvolvimento, impacto clinicamente significativo e ausência de explicação melhor por deficiência intelectual ou atraso global isoladamente. É regra de critérios diagnósticos, não pontuação deste roteiro. Investigar audição, linguagem, desenvolvimento global e ansiedade conforme o caso.";

export interface TrilhaStationRecord {
  note: string;
  support: string;
  sources: Record<TrilhaSource, boolean>;
  pause: boolean;
}

export interface TrilhaDomainRecord {
  supports: string;
  contrasts: string;
  missing: string;
}

export interface TrilhaState {
  id: { code: string; ageMonths: string; date: string; observer: string; communication: string; languages: string; caregiver: string };
  variant: TrilhaVariant;
  kit: Record<string, boolean>;
  marks: Record<string, TrilhaMark | undefined>;
  stations: TrilhaStationRecord[];
  history: { family: string; school: string; loss: string; pending: string };
  domains: Record<string, TrilhaDomainRecord>;
}

/** Faixa da trilha: 2 a 6 anos, ou seja, de 24 a 83 meses completos. */
export const TRILHA_AGE_MIN_MONTHS = 24;
export const TRILHA_AGE_MAX_MONTHS = 83;

/** "ok" dentro da faixa, "vazio" sem idade, "fora" fora da faixa de 24 a 83 meses. */
export function trilhaAgeStatus(ageMonths: string): "ok" | "vazio" | "fora" {
  const text = ageMonths.trim();
  if (!text) return "vazio";
  const n = Number(text);
  if (!Number.isInteger(n)) return "fora";
  return n >= TRILHA_AGE_MIN_MONTHS && n <= TRILHA_AGE_MAX_MONTHS ? "ok" : "fora";
}

export function emptyTrilhaState(today: string): TrilhaState {
  return {
    id: { code: "", ageMonths: "", date: today, observer: "", communication: "", languages: "", caregiver: "" },
    variant: 0,
    kit: {},
    marks: {},
    stations: TRILHA_STATIONS.map(() => ({
      note: "", support: "", pause: false,
      sources: { observacao: true, familia: false, escola: false },
    })),
    history: { family: "", school: "", loss: "", pending: "" },
    domains: Object.fromEntries(TRILHA_DOMAINS.map((d) => [d.id, { supports: "", contrasts: "", missing: "" }])),
  };
}

export function hasTrilhaDraft(state: TrilhaState, baseline: TrilhaState): boolean {
  return JSON.stringify({ ...state, kit: Object.fromEntries(Object.entries(state.kit).filter(([, checked]) => checked)) })
    !== JSON.stringify(baseline);
}

const MARK_LONG = Object.fromEntries(TRILHA_MARKS.map((m) => [m.code, m.long])) as Record<TrilhaMark, string>;

export function markLabel(mark: TrilhaMark | undefined): string {
  return mark ? MARK_LONG[mark] : "não marcado";
}

export function stationDone(state: TrilhaState, index: number): boolean {
  return TRILHA_STATIONS[index].targets.every((t) => Boolean(state.marks[t.id]));
}

export interface TrilhaClosingLine {
  title: string;
  items: string[];
}

/** Agrupa por modo de ocorrência. Lista descritiva: nada é contado ou pontuado. */
export function buildClosing(state: TrilhaState): TrilhaClosingLine[] {
  const spontaneous: string[] = [];
  const supported: string[] = [];
  const absent: string[] = [];
  const unclear: string[] = [];
  TRILHA_STATIONS.forEach((station, index) => {
    const support = state.stations[index]?.support.trim();
    for (const target of station.targets) {
      const mark = state.marks[target.id];
      const label = `${target.id} ${target.text.toLocaleLowerCase("pt-BR")}`;
      if (mark === "E") spontaneous.push(label);
      else if (mark === "C") supported.push(`${label} · após convite`);
      else if (mark === "A") supported.push(support ? `${label} · apoio: ${support}` : `${label} · com apoio`);
      else if (mark === "N") absent.push(label);
      else if (mark === "I") unclear.push(label);
    }
  });
  return [
    { title: "Apareceu espontaneamente", items: spontaneous },
    { title: "Apareceu com apoio · qual apoio", items: supported },
    { title: "Não ocorreu apesar de oportunidade adequada", items: absent },
    { title: "Não esclarecido · verificar em outro contexto", items: unclear },
  ];
}

function filled(value: string, fallback = "não registrado"): string {
  return value.trim() || fallback;
}

/** Parágrafo-modelo para o prontuário: só descreve; a conclusão fica para o médico. */
export function buildSynthesis(state: TrilhaState): string {
  const [spontaneous, supported, , unclear] = buildClosing(state);
  const list = (items: string[]) => (items.length ? items.join("; ") : "—");
  return [
    `Na sessão, observou-se espontaneamente: ${list(spontaneous.items)}.`,
    `Com apoio, a criança conseguiu: ${list(supported.items)}.`,
    `A família relata: ${filled(state.history.family)}. A escola descreve: ${filled(state.history.school)}.`,
    `Sem oportunidade suficiente para esclarecer: ${list(unclear.items)}.`,
    "As evidências sustentam ______, são insuficientes para ______ e precisam ser interpretadas considerando ______. O impacto identificado foi ______. O próximo passo é ______.",
  ].join(" ");
}

export function buildRecord(state: TrilhaState): string {
  const id = state.id;
  const lines: string[] = [
    `${TRILHA_TEA_TITLE} · código ${filled(id.code, "—")} · ${filled(id.ageMonths, "—")} meses · ${filled(id.date, "—")} · observador ${filled(id.observer, "—")}`,
    `Língua(s): ${filled(id.languages)} · comunicação habitual: ${filled(id.communication)} · cuidador presente: ${filled(id.caregiver)} · variante: ${TRILHA_VARIANTS[state.variant]}`,
  ];
  TRILHA_STATIONS.forEach((station, index) => {
    const rec = state.stations[index];
    const sources = TRILHA_SOURCES.filter((s) => rec.sources[s.id]).map((s) => s.label.toLocaleLowerCase("pt-BR")).join(", ") || "não indicada";
    lines.push("", `${station.id}. ${station.name} (fonte: ${sources})`);
    for (const target of station.targets) lines.push(`   ${target.id} ${target.text}: ${markLabel(state.marks[target.id])}`);
    if (rec.note.trim()) lines.push(`   Resposta literal: ${rec.note.trim()}`);
    if (rec.support.trim()) lines.push(`   Apoio que fez diferença: ${rec.support.trim()}`);
    if (rec.pause) lines.push("   Pausa ou adaptação oferecida nesta estação.");
  });
  lines.push("", "Fechamento");
  buildClosing(state).forEach((line, i) => lines.push(`${i + 1}. ${line.title}: ${line.items.length ? line.items.join("; ") : "—"}`));
  lines.push(
    "", "História e outros ambientes",
    `Família: ${filled(state.history.family)}`,
    `Escola/creche: ${filled(state.history.school)}`,
    `Perda de habilidade antes usada com regularidade: ${filled(state.history.loss)}`,
    `Ainda não verificado / como verificar: ${filled(state.history.pending)}`,
  );
  const domainLines = TRILHA_DOMAINS.filter((d) => {
    const r = state.domains[d.id];
    return r && (r.supports.trim() || r.contrasts.trim() || r.missing.trim());
  });
  if (domainLines.length) {
    lines.push("", "Matriz para a decisão clínica (sem pontuação)");
    for (const d of domainLines) {
      const r = state.domains[d.id];
      lines.push(`${d.id} ${d.name} · sustenta: ${filled(r.supports, "—")} · contrasta/limita: ${filled(r.contrasts, "—")} · falta esclarecer: ${filled(r.missing, "—")}`);
    }
  }
  lines.push("", "Síntese", buildSynthesis(state), "", `${TRILHA_STATUS}. Integrar à história do desenvolvimento e ao julgamento clínico.`);
  return lines.join("\n");
}

/** Pares pergunta/resposta por extenso para salvar no prontuário como registro observacional. */
export function buildResponseItems(state: TrilhaState): { ids: string[]; items: Array<{ question: string; answer: string }> } {
  const ids: string[] = [];
  const items: Array<{ question: string; answer: string }> = [];
  const id = state.id;
  ids.push("contexto");
  items.push({
    question: "Contexto da aplicação",
    answer: `Data: ${filled(id.date)} · Observador: ${filled(id.observer)} · Língua(s): ${filled(id.languages)} · Comunicação habitual: ${filled(id.communication)} · Cuidador presente: ${filled(id.caregiver)}`,
  });
  TRILHA_STATIONS.forEach((station, index) => {
    const rec = state.stations[index];
    for (const target of station.targets) {
      ids.push(`alvo-${target.id}`);
      items.push({ question: `${target.id} · ${station.name} · ${target.text}`, answer: markLabel(state.marks[target.id]) });
    }
    if (rec.note.trim() || rec.support.trim()) {
      ids.push(`nota-${station.id}`);
      items.push({
        question: `Estação ${station.id} · resposta literal e apoio`,
        answer: [rec.note.trim() && `Resposta: ${rec.note.trim()}`, rec.support.trim() && `Apoio: ${rec.support.trim()}`].filter(Boolean).join(" · "),
      });
    }
    const sources = TRILHA_SOURCES.filter((s) => rec.sources[s.id]).map((s) => s.label.toLocaleLowerCase("pt-BR")).join(", ") || "não indicada";
    ids.push(`fonte-${station.id}`);
    items.push({
      question: `Estação ${station.id} · fonte${rec.pause ? " e pausa" : ""}`,
      answer: rec.pause ? `${sources} · pausa ou adaptação oferecida` : sources,
    });
  });
  ids.push("historia");
  items.push({
    question: "História e outros ambientes",
    answer: `Família: ${filled(state.history.family)} · Escola: ${filled(state.history.school)} · Perda de habilidade: ${filled(state.history.loss)}`,
  });
  ids.push("ainda-nao-verificado");
  items.push({ question: "Ainda não verificado / como verificar", answer: filled(state.history.pending) });
  for (const d of TRILHA_DOMAINS) {
    const r = state.domains[d.id];
    if (!r || !(r.supports.trim() || r.contrasts.trim() || r.missing.trim())) continue;
    ids.push(`matriz-${d.id}`);
    items.push({
      question: `Matriz ${d.id} · ${d.name}`,
      answer: `Sustenta: ${filled(r.supports, "—")} · Contrasta/limita: ${filled(r.contrasts, "—")} · Falta esclarecer: ${filled(r.missing, "—")}`,
    });
  }
  ids.push("variante");
  items.push({ question: "Variante aplicada", answer: TRILHA_VARIANTS[state.variant] });
  return { ids, items };
}
