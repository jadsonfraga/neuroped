import { z } from "zod";

/**
 * NeuroPed COGNITIVA — bateria digital de observação neurocognitiva.
 *
 * Contrato compartilhado entre cliente e Functions: catálogo das atividades
 * (núcleo, faixa etária mínima, mecânica), faixas etárias, esquema da sessão
 * gravada no prontuário e resumo de processo calculado a partir dos ensaios.
 *
 * VERDADE CLÍNICA (travada em tests/unit/cognitiva-engine.test.ts):
 * - atividades autorais, inspiradas em paradigmas da literatura aberta
 *   (atenção sustentada, go/no-go, alternância de regra, amplitude espacial),
 *   sem itens, estímulos, nomes ou telas de baterias protegidas;
 * - o resumo é contagem de processo (acertos, erros, omissões, respostas
 *   indevidas, tempos, autocorreções, perseverações, auxílio, curva). Nunca
 *   QI, percentil, escore normativo, ponto de corte, idade equivalente ou
 *   diagnóstico;
 * - abaixo de 36 meses não há medida de desempenho em tela: a atividade é
 *   observação mediada pelo profissional;
 * - toda sessão leva o selo "não validado psicometricamente" e as faixas
 *   etárias e textos aguardam revisão clínica do responsável técnico.
 */
export const COGNITIVA_VERSION = "0.1.0" as const;
export const COGNITIVA_VALIDATION = "nao_validado_psicometricamente" as const;
export const COGNITIVA_STATUS_LABEL =
  "Registro observacional de processo · não validado psicometricamente · sem escore, percentil ou diagnóstico";
export const COGNITIVA_REVIEW_LABEL =
  "Textos, níveis e faixas etárias propostos em 17/12/2026 aguardam revisão clínica do responsável técnico.";
/** Menor idade com tarefa em tela; abaixo dela a atividade é só observação mediada. */
export const COGNITIVA_SCREEN_MIN_MONTHS = 36;
export const COGNITIVA_MAX_MONTHS = 239;
/** Prefixo do identificador idempotente de gravação no prontuário. */
export const COGNITIVA_SOURCE_PREFIX = "npcg-save-v1-";

export const cognitivaNucleusIds = [
  "inicial",
  "atencao",
  "inibicao",
  "memoria",
  "visuoespacial",
  "linguagem",
  "academico",
  "executivas",
] as const;
export type CognitivaNucleus = (typeof cognitivaNucleusIds)[number];

export const cognitivaNuclei: Readonly<Record<CognitivaNucleus, { label: string; short: string }>> = Object.freeze({
  inicial: { label: "Desenvolvimento inicial e interação mediada", short: "Interação inicial" },
  atencao: { label: "Percepção, atenção e velocidade de processamento", short: "Atenção e velocidade" },
  inibicao: { label: "Controle inibitório e flexibilidade cognitiva", short: "Inibição e flexibilidade" },
  memoria: { label: "Memória e aprendizagem", short: "Memória" },
  visuoespacial: { label: "Raciocínio visuoespacial e planejamento", short: "Visuoespacial e planejamento" },
  linguagem: { label: "Linguagem, pragmática e cognição social", short: "Linguagem e cognição social" },
  academico: { label: "Leitura, fonologia e matemática", short: "Leitura e números" },
  executivas: { label: "Funções executivas ecológicas e metacognição", short: "Executivas do dia a dia" },
});

/**
 * As mesmas 17 faixas do Circuito Amanda 60 (rótulos idênticos), com limites
 * em meses. As 9 primeiras (até 35 meses) são só de observação mediada.
 */
export const cognitivaBands = [
  { id: "b00", label: "Nascimento a 27 dias", min: 0, max: 0 },
  { id: "b01", label: "28 dias a 2 meses", min: 1, max: 2 },
  { id: "b02", label: "3 a 5 meses", min: 3, max: 5 },
  { id: "b03", label: "6 a 8 meses", min: 6, max: 8 },
  { id: "b04", label: "9 a 11 meses", min: 9, max: 11 },
  { id: "b05", label: "12 a 14 meses", min: 12, max: 14 },
  { id: "b06", label: "15 a 17 meses", min: 15, max: 17 },
  { id: "b07", label: "18 a 23 meses", min: 18, max: 23 },
  { id: "b08", label: "2 anos", min: 24, max: 35 },
  { id: "b09", label: "3 anos", min: 36, max: 47 },
  { id: "b10", label: "4 anos", min: 48, max: 59 },
  { id: "b11", label: "5 anos", min: 60, max: 71 },
  { id: "b12", label: "6 a 8 anos", min: 72, max: 107 },
  { id: "b13", label: "9 a 11 anos", min: 108, max: 143 },
  { id: "b14", label: "12 a 14 anos", min: 144, max: 179 },
  { id: "b15", label: "15 a 17 anos", min: 180, max: 215 },
  { id: "b16", label: "18 a 19 anos", min: 216, max: 239 },
] as const;
export type CognitivaBandId = (typeof cognitivaBands)[number]["id"];
export const cognitivaBandIds = cognitivaBands.map((band) => band.id) as [CognitivaBandId, ...CognitivaBandId[]];

export function cognitivaBandForMonths(months: number): (typeof cognitivaBands)[number] | null {
  if (!Number.isInteger(months) || months < 0 || months > COGNITIVA_MAX_MONTHS) return null;
  return cognitivaBands.find((band) => months >= band.min && months <= band.max) ?? null;
}

/** Índice 0..7 das faixas com tela (3 anos → 0 … 18–19 anos → 7); -1 abaixo de 36 meses. */
export function cognitivaScreenLevel(months: number): number {
  const band = cognitivaBandForMonths(months);
  if (!band || band.min < COGNITIVA_SCREEN_MIN_MONTHS) return -1;
  return cognitivaBandIds.indexOf(band.id) - 9;
}

export const cognitivaMechanics = [
  "observe",
  "stream",
  "search",
  "choice",
  "switch",
  "span",
  "recall",
  "sequence",
  "shelves",
] as const;
export type CognitivaMechanic = (typeof cognitivaMechanics)[number];

export interface CognitivaActivityMeta {
  id: string;
  name: string;
  nucleus: CognitivaNucleus;
  mechanic: CognitivaMechanic;
  priority: "P0";
  minMonths: number;
  maxMonths: number;
  /** Construto observado, em linguagem clínica curta. */
  construct: string;
  /** Módulo do NeuroPed que serviu de base ou que complementa a atividade. */
  reuse: string;
}

/**
 * Núcleo P0 (21 atividades). A matriz completa de 40 atividades não foi
 * localizada no repositório nem no Drive em 17/12/2026; esta lista foi
 * reconstruída a partir do resumo colado pelo titular (8 núcleos, P0 = 21)
 * e fica marcada para revisão clínica.
 */
export const cognitivaCatalog: ReadonlyArray<CognitivaActivityMeta> = Object.freeze([
  { id: "olhar-sorriso", name: "Olhar e Sorriso", nucleus: "inicial", mechanic: "observe", priority: "P0", minMonths: 0, maxMonths: 11, construct: "Orientação a rosto e voz, sorriso social, seguimento visual", reuse: "Circuito Amanda 60 (observação mediada por faixa)" },
  { id: "caixa-descobertas", name: "Caixa de Descobertas", nucleus: "inicial", mechanic: "observe", priority: "P0", minMonths: 6, maxMonths: 23, construct: "Exploração de objetos, imitação de gesto, busca de objeto escondido", reuse: "Circuito Amanda 60 (estações com material físico)" },
  { id: "brincar-junto", name: "Brincar Junto", nucleus: "inicial", mechanic: "observe", priority: "P0", minMonths: 12, maxMonths: 35, construct: "Atenção compartilhada, resposta ao nome, compreensão de pedido simples", reuse: "Circuito Amanda 60 e OBS-10 (observação mediada)" },
  { id: "patrulha-espacial", name: "Patrulha Espacial", nucleus: "atencao", mechanic: "stream", priority: "P0", minMonths: 48, maxMonths: 239, construct: "Atenção sustentada e seletiva, omissões e respostas indevidas", reuse: "Paradigma de atenção contínua do Laboratório Cognitivo" },
  { id: "caca-estrelas", name: "Caça às Estrelas", nucleus: "atencao", mechanic: "search", priority: "P0", minMonths: 36, maxMonths: 239, construct: "Atenção seletiva visual e busca organizada", reuse: "Busca visual do Laboratório Cognitivo" },
  { id: "corrida-iguais", name: "Corrida dos Iguais", nucleus: "atencao", mechanic: "choice", priority: "P0", minMonths: 60, maxMonths: 239, construct: "Velocidade de processamento visual com decisão simples", reuse: "Tempo de reação de escolha do Laboratório Cognitivo" },
  { id: "pega-vagalume", name: "Pega-Vagalume", nucleus: "atencao", mechanic: "stream", priority: "P0", minMonths: 36, maxMonths: 239, construct: "Tempo de reação simples e sua variabilidade", reuse: "Tempo de reação simples do Laboratório Cognitivo" },
  { id: "cidade-movimento", name: "Cidade em Movimento", nucleus: "inibicao", mechanic: "stream", priority: "P0", minMonths: 48, maxMonths: 239, construct: "Controle inibitório de resposta motora (fazer e segurar)", reuse: "Go/No-Go do Laboratório Cognitivo" },
  { id: "fabrica-pocoes", name: "Fábrica de Poções", nucleus: "inibicao", mechanic: "switch", priority: "P0", minMonths: 48, maxMonths: 239, construct: "Flexibilidade cognitiva: desempenho antes e depois da mudança de regra", reuse: "Troca de regras do Laboratório Cognitivo" },
  { id: "troca-ceu", name: "Troca-Troca do Céu", nucleus: "inibicao", mechanic: "choice", priority: "P0", minMonths: 48, maxMonths: 143, construct: "Inibição de resposta dominante (responder o contrário)", reuse: "Autoral; paradigma de conflito da literatura aberta" },
  { id: "ilha-tesouro", name: "Ilha do Tesouro", nucleus: "memoria", mechanic: "span", priority: "P0", minMonths: 48, maxMonths: 239, construct: "Memória visuoespacial imediata e operacional (ordem inversa a partir de 9 anos)", reuse: "Lógica de amplitude espacial do Laboratório Cognitivo" },
  { id: "cesta-feira", name: "Cesta da Feira", nucleus: "memoria", mechanic: "recall", priority: "P0", minMonths: 60, maxMonths: 239, construct: "Aprendizagem por repetição: curva em três tentativas com a mesma lista", reuse: "Autoral" },
  { id: "historias-perdidas", name: "Histórias Perdidas", nucleus: "memoria", mechanic: "choice", priority: "P0", minMonths: 48, maxMonths: 239, construct: "Memória episódica e compreensão de sequência narrativa", reuse: "Autoral; complementa a Pragmática animada" },
  { id: "arquiteto-formas", name: "Arquiteto de Formas", nucleus: "visuoespacial", mechanic: "choice", priority: "P0", minMonths: 48, maxMonths: 239, construct: "Raciocínio visual: completar padrões inéditos", reuse: "Autoral; sem itens de matrizes protegidas" },
  { id: "oficina-robos", name: "Oficina de Robôs", nucleus: "visuoespacial", mechanic: "sequence", priority: "P0", minMonths: 60, maxMonths: 239, construct: "Planejamento: ordenar etapas, autocorreções e tentativas", reuse: "Torre do Laboratório Cognitivo (planejamento)" },
  { id: "detetive-social", name: "Detetive Social", nucleus: "linguagem", mechanic: "choice", priority: "P0", minMonths: 48, maxMonths: 239, construct: "Reconhecimento de emoção, inferência e pragmática em cenas", reuse: "Pragmática animada e Social Mind (complementares)" },
  { id: "ordens-capitao", name: "Ordens do Capitão", nucleus: "linguagem", mechanic: "choice", priority: "P0", minMonths: 36, maxMonths: 143, construct: "Compreensão de instruções de complexidade crescente", reuse: "DIRECT-5 e Reconhecimento Visual (complementares)" },
  { id: "oceano-rimas", name: "Oceano das Rimas", nucleus: "academico", mechanic: "choice", priority: "P0", minMonths: 48, maxMonths: 239, construct: "Consciência fonológica e leitura de frases curtas", reuse: "Testes cognitivos por faixa etária (leitura) como complemento" },
  { id: "ilha-numeros", name: "Ilha dos Números", nucleus: "academico", mechanic: "choice", priority: "P0", minMonths: 36, maxMonths: 239, construct: "Quantidade, comparação numérica e cálculo por idade", reuse: "Testes cognitivos por faixa etária (aritmética) como complemento" },
  { id: "supermercado", name: "Supermercado Virtual", nucleus: "executivas", mechanic: "shelves", priority: "P0", minMonths: 72, maxMonths: 239, construct: "Memória prospectiva, planejamento e atenção dividida em tarefa do cotidiano", reuse: "Autoral; inspirado em avaliação ecológica" },
  { id: "como-fui", name: "Como Eu Fui?", nucleus: "executivas", mechanic: "choice", priority: "P0", minMonths: 72, maxMonths: 239, construct: "Metacognição: confiança declarada em cada resposta e previsão do próprio desempenho", reuse: "Autoral" },
].map((entry) => Object.freeze(entry as CognitivaActivityMeta)));

export const cognitivaActivityIds = cognitivaCatalog.map((entry) => entry.id) as [string, ...string[]];
const ACTIVITY_SET = new Set(cognitivaActivityIds);

export function cognitivaActivity(id: string): CognitivaActivityMeta | undefined {
  return cognitivaCatalog.find((entry) => entry.id === id);
}

export function cognitivaActivitiesForMonths(months: number): CognitivaActivityMeta[] {
  return cognitivaCatalog.filter((entry) => months >= entry.minMonths && months <= entry.maxMonths);
}

// ───────────────────────────── esquema da sessão ─────────────────────────────

const shortText = z.string().max(400);
const longText = z.string().max(2_000);
const ms = z.number().int().min(0).max(3_600_000);

export const cognitivaOutcomes = ["acerto", "erro", "omissao", "indevida", "inibicao_correta"] as const;
export type CognitivaOutcome = (typeof cognitivaOutcomes)[number];
export const cognitivaAssistance = ["nenhum", "repeticao", "demonstracao", "apoio_fisico"] as const;
export type CognitivaAssistance = (typeof cognitivaAssistance)[number];

export const cognitivaTrialSchema = z
  .object({
    index: z.number().int().min(0).max(299),
    /** Bloco/tentativa: base da curva de aprendizagem e do antes/depois da mudança de regra. */
    block: z.number().int().min(0).max(19),
    /** Fase da regra (0 = regra inicial; 1+ = após mudança). */
    rulePhase: z.number().int().min(0).max(19),
    item: z.string().trim().min(1).max(120),
    expected: z.string().max(120),
    response: z.string().max(120),
    outcome: z.enum(cognitivaOutcomes),
    rtMs: ms.nullable(),
    selfCorrections: z.number().int().min(0).max(50),
    perseveration: z.boolean(),
    assistance: z.enum(cognitivaAssistance),
    /** Confiança declarada (metacognição). */
    confidence: z.enum(["certeza", "acho", "chutei"]).optional(),
  })
  .strict();
export type CognitivaTrial = z.infer<typeof cognitivaTrialSchema>;

export const cognitivaObservationMarks = ["observado", "parcial", "nao_observado", "nao_avaliavel"] as const;
export type CognitivaObservationMark = (typeof cognitivaObservationMarks)[number];

export const cognitivaObservationSchema = z
  .object({
    item: z.string().trim().min(1).max(200),
    mark: z.enum(cognitivaObservationMarks),
    note: shortText,
  })
  .strict();

export const cognitivaAccessibilitySchema = z
  .object({
    responseMode: z.enum(["toque", "teclado", "apontar_adulto_registra", "caa"]),
    lowStimulation: z.boolean(),
    extendedTime: z.boolean(),
    audioInstructions: z.boolean(),
  })
  .strict();
export type CognitivaAccessibility = z.infer<typeof cognitivaAccessibilitySchema>;

export const cognitivaStopReasons = [
  "concluida",
  "recusa",
  "cansaco_ou_desregulacao",
  "nao_compreendeu",
  "interferencia_ambiente",
  "decisao_profissional",
] as const;
export type CognitivaStopReason = (typeof cognitivaStopReasons)[number];

export const cognitivaSessionSchema = z
  .object({
    version: z.literal(COGNITIVA_VERSION),
    validation: z.literal(COGNITIVA_VALIDATION),
    id: z.string().uuid(),
    activityId: z.string().refine((value) => ACTIVITY_SET.has(value), "Atividade fora do catálogo."),
    ageMonths: z.number().int().min(0).max(COGNITIVA_MAX_MONTHS),
    band: z.enum(cognitivaBandIds),
    mode: z.enum(["tela", "observacao_mediada"]),
    level: z.number().int().min(-1).max(7),
    accessibility: cognitivaAccessibilitySchema,
    startedAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
    revision: z.number().int().min(0).max(10_000),
    phase: z.enum(["concluida", "interrompida"]),
    stopReason: z.enum(cognitivaStopReasons),
    trials: z.array(cognitivaTrialSchema).max(300),
    observations: z.array(cognitivaObservationSchema).max(40),
    /** Previsão da criança antes da atividade (metacognição), quando houver. */
    prediction: z.enum(["facil", "medio", "dificil"]).optional(),
    pauses: z.number().int().min(0).max(100),
    confounders: z.array(z.string().trim().min(1).max(120)).max(12),
    professionalNote: longText,
  })
  .strict()
  .superRefine((session, ctx) => {
    const activity = cognitivaActivity(session.activityId);
    const band = cognitivaBandForMonths(session.ageMonths);
    if (!activity || !band) return;
    if (band.id !== session.band) ctx.addIssue({ code: "custom", path: ["band"], message: "Faixa não corresponde à idade." });
    if (session.ageMonths < activity.minMonths || session.ageMonths > activity.maxMonths) {
      ctx.addIssue({ code: "custom", path: ["ageMonths"], message: "Idade fora da faixa da atividade." });
    }
    const observational = activity.mechanic === "observe";
    if (observational !== (session.mode === "observacao_mediada")) {
      ctx.addIssue({ code: "custom", path: ["mode"], message: "Modo incompatível com a atividade." });
    }
    if (session.ageMonths < COGNITIVA_SCREEN_MIN_MONTHS && session.mode !== "observacao_mediada") {
      ctx.addIssue({ code: "custom", path: ["mode"], message: "Abaixo de 36 meses não há medida de desempenho em tela." });
    }
    if (session.mode === "observacao_mediada" && session.trials.length > 0) {
      ctx.addIssue({ code: "custom", path: ["trials"], message: "Observação mediada não registra ensaios em tela." });
    }
    if (session.mode === "tela" && session.observations.length > 0) {
      ctx.addIssue({ code: "custom", path: ["observations"], message: "Ensaios em tela não levam marcação observacional." });
    }
    if (session.phase === "concluida" && session.stopReason !== "concluida") {
      ctx.addIssue({ code: "custom", path: ["stopReason"], message: "Sessão concluída não leva motivo de interrupção." });
    }
    if (session.phase === "interrompida" && session.stopReason === "concluida") {
      ctx.addIssue({ code: "custom", path: ["stopReason"], message: "Informe o motivo da interrupção." });
    }
  });
export type CognitivaSession = z.infer<typeof cognitivaSessionSchema>;

export function cognitivaSourceReference(session: Pick<CognitivaSession, "id" | "revision">): string {
  return `${COGNITIVA_SOURCE_PREFIX}${session.id}-${session.revision}`;
}

// ───────────────────────────── resumo de processo ─────────────────────────────

export interface CognitivaSummary {
  trials: number;
  acertos: number;
  erros: number;
  omissoes: number;
  indevidas: number;
  inibicoesCorretas: number;
  tempoMedioMs: number | null;
  variabilidadeMs: number | null;
  autocorrecoes: number;
  perseveracoes: number;
  comAuxilio: number;
  /** Acertos/ensaios por fase de regra (antes e depois da mudança). */
  porRegra: Array<{ fase: number; acertos: number; ensaios: number }>;
  /** Acertos/ensaios por bloco/tentativa (curva de aprendizagem). */
  curva: Array<{ bloco: number; acertos: number; ensaios: number }>;
  confianca: { certezaAcerto: number; certezaErro: number; duvidaAcerto: number; duvidaErro: number } | null;
}

function mean(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function sampleSd(values: number[]): number | null {
  if (values.length < 2) return null;
  const average = mean(values) as number;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1));
}

function groupCounts(trials: CognitivaTrial[], key: "block" | "rulePhase") {
  const map = new Map<number, { acertos: number; ensaios: number }>();
  for (const trial of trials) {
    const entry = map.get(trial[key]) ?? { acertos: 0, ensaios: 0 };
    entry.ensaios += 1;
    if (trial.outcome === "acerto" || trial.outcome === "inibicao_correta") entry.acertos += 1;
    map.set(trial[key], entry);
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]);
}

/** Contagens descritivas. Nenhuma conversão normativa. */
export function summarizeCognitiva(trials: CognitivaTrial[]): CognitivaSummary {
  const count = (outcome: CognitivaOutcome) => trials.filter((trial) => trial.outcome === outcome).length;
  // Tempo de resposta só de respostas dadas (acerto ou erro), sem antecipações (<150 ms).
  const rts = trials
    .filter((trial) => trial.rtMs !== null && trial.rtMs >= 150 && (trial.outcome === "acerto" || trial.outcome === "erro"))
    .map((trial) => trial.rtMs as number);
  const rated = trials.filter((trial) => trial.confidence);
  const right = (trial: CognitivaTrial) => trial.outcome === "acerto";
  const round = (value: number | null) => (value === null ? null : Math.round(value));
  return {
    trials: trials.length,
    acertos: count("acerto"),
    erros: count("erro"),
    omissoes: count("omissao"),
    indevidas: count("indevida"),
    inibicoesCorretas: count("inibicao_correta"),
    tempoMedioMs: round(mean(rts)),
    variabilidadeMs: round(sampleSd(rts)),
    autocorrecoes: trials.reduce((sum, trial) => sum + trial.selfCorrections, 0),
    perseveracoes: trials.filter((trial) => trial.perseveration).length,
    comAuxilio: trials.filter((trial) => trial.assistance !== "nenhum").length,
    porRegra: groupCounts(trials, "rulePhase").map(([fase, value]) => ({ fase, ...value })),
    curva: groupCounts(trials, "block").map(([bloco, value]) => ({ bloco, ...value })),
    confianca: rated.length
      ? {
          certezaAcerto: rated.filter((t) => t.confidence === "certeza" && right(t)).length,
          certezaErro: rated.filter((t) => t.confidence === "certeza" && !right(t)).length,
          duvidaAcerto: rated.filter((t) => t.confidence !== "certeza" && right(t)).length,
          duvidaErro: rated.filter((t) => t.confidence !== "certeza" && !right(t)).length,
        }
      : null,
  };
}

const STOP_LABEL: Record<CognitivaStopReason, string> = {
  concluida: "concluída",
  recusa: "interrompida por recusa",
  cansaco_ou_desregulacao: "interrompida por cansaço ou desregulação",
  nao_compreendeu: "interrompida: não compreendeu a tarefa",
  interferencia_ambiente: "interrompida por interferência do ambiente",
  decisao_profissional: "interrompida por decisão profissional",
};

const MARK_LABEL: Record<CognitivaObservationMark, string> = {
  observado: "observado",
  parcial: "parcialmente observado",
  nao_observado: "não observado nesta sessão",
  nao_avaliavel: "não avaliável",
};

/** Texto literal gravado como valueText (até 1.000 caracteres). */
export function cognitivaValueText(session: CognitivaSession): string {
  const activity = cognitivaActivity(session.activityId);
  const band = cognitivaBandForMonths(session.ageMonths);
  const head = `COGNITIVA · ${activity?.name ?? session.activityId} · ${band?.label ?? ""} · ${STOP_LABEL[session.stopReason]}.`;
  let body: string;
  if (session.mode === "observacao_mediada") {
    body = session.observations.map((entry) => `${entry.item}: ${MARK_LABEL[entry.mark]}`).join("; ");
  } else {
    const s = summarizeCognitiva(session.trials);
    const parts = [
      `${s.trials} ensaios`,
      `${s.acertos} acertos`,
      `${s.erros} erros`,
      `${s.omissoes} omissões`,
      `${s.indevidas} respostas indevidas`,
    ];
    if (s.inibicoesCorretas) parts.push(`${s.inibicoesCorretas} inibições corretas`);
    if (s.tempoMedioMs !== null) parts.push(`tempo médio ${s.tempoMedioMs} ms`);
    if (s.variabilidadeMs !== null) parts.push(`variabilidade (DP) ${s.variabilidadeMs} ms`);
    if (s.autocorrecoes) parts.push(`${s.autocorrecoes} autocorreções`);
    if (s.perseveracoes) parts.push(`${s.perseveracoes} perseverações`);
    if (s.comAuxilio) parts.push(`${s.comAuxilio} com auxílio`);
    body = parts.join(", ");
  }
  return `${head} ${body}. Não validado psicometricamente.`.slice(0, 1_000);
}
