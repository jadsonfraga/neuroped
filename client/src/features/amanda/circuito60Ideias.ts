/**
 * Circuito Amanda 60 — três ideias de maior impacto (atrás da mesma flag).
 *
 * 1) Pergunta que nasce da observação: sugestões por regras transparentes
 *    sobre registros reais da sessão; cada sugestão cita a estação e o
 *    desfecho que a gerou. Rotulada "sugestão", editável/ignorável pelo
 *    médico. Sem diagnóstico, conclusão ou fato não registrado.
 * 2) Botão de episódio: toque único carimba estação, tempo ativo e contexto
 *    do dia; completar depois gatilho, duração, intensidade observável e
 *    recuperação. Linha do tempo descritiva, sem rótulo da criança.
 * 3) Dois contextos, mesmo domínio: pareamento só entre estações ativas do
 *    mesmo domínio (equivalência declarada em nível de domínio, derivada da
 *    atividade de origem) em contextos diferentes (tablet × mediado/misto).
 *    Usa estações já planejadas: não duplica estação nem passa de 60 minutos.
 *    Mapa mostra consistência/variação descritiva, sem escore.
 *
 * Nada persiste: mesma sessão temporária em memória do Circuito Amanda 60.
 */
import {
  CIRCUITO_LIMIT_MINUTES, circuitoDomainLabels, circuitoOutcomeLabels, elapsedMs,
  type CircuitoDomain, type CircuitoRoute, type CircuitoSession, type CircuitoStation,
} from "./circuito60";

// ---------------------------------------------------------- 2) episódio

export const EPISODE_TRIGGERS = [
  "espera", "transicao", "frustracao-na-tarefa", "pedido-negado",
  "barulho-ou-ambiente", "cansaco-observado", "outro", "nao-identificado",
] as const;
export type EpisodeTrigger = (typeof EPISODE_TRIGGERS)[number];
export const episodeTriggerLabels: Record<EpisodeTrigger, string> = {
  espera: "Espera",
  transicao: "Transição entre estações",
  "frustracao-na-tarefa": "Frustração na tarefa",
  "pedido-negado": "Pedido negado",
  "barulho-ou-ambiente": "Barulho ou ambiente",
  "cansaco-observado": "Cansaço observado",
  outro: "Outro (descrever na nota)",
  "nao-identificado": "Não identificado",
};

export const EPISODE_INTENSITIES = ["leve", "moderada", "intensa"] as const;
export type EpisodeIntensity = (typeof EPISODE_INTENSITIES)[number];
export const episodeIntensityLabels: Record<EpisodeIntensity, string> = {
  leve: "Leve (observável, seguiu na estação)",
  moderada: "Moderada (interrompeu a estação por instantes)",
  intensa: "Intensa (interrompeu a estação; precisou de pausa)",
};

export const EPISODE_RECOVERIES = [
  "recuperou-sozinho", "recuperou-com-apoio-do-adulto",
  "nao-recuperou-na-sessao", "nao-observado",
] as const;
export type EpisodeRecovery = (typeof EPISODE_RECOVERIES)[number];
export const episodeRecoveryLabels: Record<EpisodeRecovery, string> = {
  "recuperou-sozinho": "Recuperou sozinho(a)",
  "recuperou-com-apoio-do-adulto": "Recuperou com apoio do adulto",
  "nao-recuperou-na-sessao": "Não recuperou durante a sessão",
  "nao-observado": "Recuperação não observada",
};

export type CircuitoEpisode = {
  id: string;
  stationId: string;
  stationTitle: string;
  domain: CircuitoDomain | null;
  /** Tempo ativo da sessão no toque, em ms (relógio do circuito, pausa congela). */
  activeMs: number;
  /** Contexto do dia declarado na entrada, copiado no carimbo. */
  dayContext: string[];
  trigger?: EpisodeTrigger;
  durationSeconds?: number;
  intensity?: EpisodeIntensity;
  recovery?: EpisodeRecovery;
  note: string;
};

export const episodeComplete = (episode: CircuitoEpisode): boolean =>
  Boolean(episode.trigger && episode.intensity && episode.recovery);

/**
 * Toque único: carimba estação atual, tempo ativo e contexto do dia.
 * Não exige nenhum campo no momento — completar é depois, na revisão.
 */
export function stampEpisode(
  session: CircuitoSession, stationId: string, now: number, sequence: number,
): CircuitoEpisode | null {
  const station = session.route.stations.find((s) => s.id === stationId);
  if (!station || station.status === "aguardando-decisao") return null;
  return {
    id: `episodio-${sequence}`,
    stationId: station.id,
    stationTitle: station.title,
    domain: station.domain,
    activeMs: elapsedMs(session, now),
    dayContext: [...session.route.context],
    note: "",
  };
}

export type EpisodePatch = Partial<Pick<CircuitoEpisode,
  "trigger" | "durationSeconds" | "intensity" | "recovery" | "note">>;

/** Completar depois, com validação: valor fora das listas é ignorado. */
export function completeEpisode(
  episodes: readonly CircuitoEpisode[], id: string, patch: EpisodePatch,
): CircuitoEpisode[] {
  return episodes.map((episode) => {
    if (episode.id !== id) return episode;
    const next = { ...episode };
    if (patch.trigger && EPISODE_TRIGGERS.includes(patch.trigger)) next.trigger = patch.trigger;
    if (patch.intensity && EPISODE_INTENSITIES.includes(patch.intensity)) next.intensity = patch.intensity;
    if (patch.recovery && EPISODE_RECOVERIES.includes(patch.recovery)) next.recovery = patch.recovery;
    if (patch.durationSeconds !== undefined) {
      next.durationSeconds = Number.isFinite(patch.durationSeconds) && patch.durationSeconds >= 0
        ? Math.round(patch.durationSeconds) : undefined;
    }
    if (patch.note !== undefined) next.note = patch.note.slice(0, 400);
    return next;
  });
}

const formatActive = (ms: number) =>
  `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")}`;

/** Linha do tempo emocional descritiva: episódio concreto, nunca rótulo. */
export function renderEpisodeTimelineText(episodes: readonly CircuitoEpisode[]): string {
  if (!episodes.length) return "Episódios registrados: nenhum nesta sessão.";
  const lines = [
    "Episódios registrados (linha do tempo descritiva, sem rótulo):",
    ...[...episodes].sort((a, b) => a.activeMs - b.activeMs).map((episode) => {
      const parts = [
        `- ${formatActive(episode.activeMs)} de tempo ativo · estação "${episode.stationTitle}"` +
          (episode.domain ? ` (${circuitoDomainLabels[episode.domain]})` : ""),
      ];
      if (episode.dayContext.length) parts.push(`contexto do dia: ${episode.dayContext.join("; ")}`);
      parts.push(episode.trigger ? `gatilho registrado: ${episodeTriggerLabels[episode.trigger].toLowerCase()}` : "gatilho a completar");
      if (episode.durationSeconds !== undefined) parts.push(`duração aproximada: ${episode.durationSeconds}s`);
      parts.push(episode.intensity ? `intensidade observável: ${episode.intensity}` : "intensidade a completar");
      parts.push(episode.recovery ? episodeRecoveryLabels[episode.recovery].toLowerCase() : "recuperação a completar");
      if (episode.note) parts.push(`nota: ${episode.note}`);
      return parts.join(" · ") + ".";
    }),
  ];
  return lines.join("\n");
}

// ------------------------------------------- 1) pergunta da observação

export type ParentQuestionSuggestion = {
  id: string;
  /** Sempre "sugestao": quem decide perguntar é o médico. */
  kind: "sugestao";
  rule: string;
  /** Estação e desfecho registrados que geraram a sugestão (prova). */
  basedOn: string;
  question: string;
};

const QUESTION_TEMPLATES: Record<string, (station: CircuitoStation) => string> = {
  recusou: (s) =>
    `Na estação "${s.title}", houve recusa registrada nesta sessão. Em casa ou na escola, em situações parecidas, como costuma ser? O que ajuda a retomar?`,
  "nao-demonstrou-nesta-oportunidade": (s) =>
    `Na estação "${s.title}", não demonstrou nesta oportunidade. No dia a dia, vocês observam algo parecido com o que essa estação propõe? Em que situações aparece?`,
  "demonstrou-com-apoio-verbal": (s) =>
    `Na estação "${s.title}", demonstrou com apoio verbal. Em casa, quanto de ajuda verbal costuma ser necessário em tarefas parecidas?`,
  "demonstrou-com-modelo-ou-gesto": (s) =>
    `Na estação "${s.title}", demonstrou com modelo ou gesto. Mostrar como se faz costuma ajudar em casa também?`,
  "demonstrou-com-ajuda-fisica": (s) =>
    `Na estação "${s.title}", demonstrou com ajuda física. Em casa, em que atividades a ajuda física ainda é necessária?`,
  "demonstrou-espontaneamente": (s) =>
    `Na estação "${s.title}", demonstrou espontaneamente. Esse é um ponto forte que vocês também veem em casa ou na escola?`,
  "sem-oportunidade": (s) =>
    `A estação "${s.title}" ficou sem oportunidade nesta sessão. Vale retomar esse tema na próxima visita ou vocês já observam isso no dia a dia?`,
};

const RULE_PRIORITY: Record<string, number> = {
  recusou: 0,
  "nao-demonstrou-nesta-oportunidade": 1,
  "demonstrou-com-ajuda-fisica": 2,
  "demonstrou-com-modelo-ou-gesto": 3,
  "demonstrou-com-apoio-verbal": 4,
  "sem-oportunidade": 5,
  "demonstrou-espontaneamente": 6,
};

/**
 * Sugestões só nascem de registro real: sem desfecho registrado na estação,
 * nenhuma pergunta é gerada. Episódio registrado gera pergunta sobre o
 * episódio concreto, citando estação e tempo ativo.
 */
export function suggestParentQuestions(
  session: CircuitoSession,
  episodes: readonly CircuitoEpisode[] = [],
  limit = 8,
): ParentQuestionSuggestion[] {
  const suggestions: (ParentQuestionSuggestion & { priority: number; order: number })[] = [];
  session.route.stations.forEach((station, order) => {
    const record = session.records[station.id];
    if (!record || station.status === "aguardando-decisao") return;
    const template = QUESTION_TEMPLATES[record.outcome];
    if (!template) return;
    suggestions.push({
      id: `pergunta-${station.id}`,
      kind: "sugestao",
      rule: `desfecho-registrado:${record.outcome}`,
      basedOn: `Estação "${station.title}" — ${circuitoOutcomeLabels[record.outcome].toLowerCase()} (registro da assistente nesta sessão).`,
      question: template(station),
      priority: RULE_PRIORITY[record.outcome] ?? 9,
      order,
    });
  });
  episodes.forEach((episode, index) => {
    suggestions.push({
      id: `pergunta-${episode.id}`,
      kind: "sugestao",
      rule: "episodio-registrado",
      basedOn: `Episódio registrado aos ${formatActive(episode.activeMs)} de tempo ativo, na estação "${episode.stationTitle}".`,
      question:
        `Durante a estação "${episode.stationTitle}", foi registrado um episódio` +
        (episode.trigger ? ` com gatilho de ${episodeTriggerLabels[episode.trigger].toLowerCase()}` : "") +
        `. Em casa, episódios parecidos acontecem? O que costuma ajudar a recuperar?`,
      priority: 1,
      order: 100 + index,
    });
  });
  return suggestions
    .sort((a, b) => a.priority - b.priority || a.order - b.order)
    .slice(0, Math.max(0, limit))
    .map(({ priority: _priority, order: _order, ...suggestion }) => suggestion);
}

// ------------------------------------------------- 3) dois contextos

export type StationContext = "tablet" | "mediado-ou-misto";
export const stationContext = (station: CircuitoStation): StationContext =>
  station.mode === "tablet" ? "tablet" : "mediado-ou-misto";
export const stationContextLabels: Record<StationContext, string> = {
  tablet: "no tablet",
  "mediado-ou-misto": "mediado/misto (com a assistente)",
};

export type ContextPair = {
  domain: CircuitoDomain;
  /** Equivalência declarada: mesmo domínio, contextos diferentes. */
  equivalence: string;
  first: { stationId: string; title: string; context: StationContext };
  second: { stationId: string; title: string; context: StationContext };
  /** Minutos já planejados das duas estações — nenhum minuto extra é criado. */
  plannedMinutes: number;
};

/**
 * Pareia, por domínio, uma estação ativa no tablet com uma ativa mediada/mista
 * já presentes na rota. Sem par no domínio, nenhum par é inventado.
 */
export function pairContexts(route: CircuitoRoute): ContextPair[] {
  const pairs: ContextPair[] = [];
  const domains = [...new Set(route.stations.map((s) => s.domain).filter(Boolean))] as CircuitoDomain[];
  for (const domain of domains) {
    const active = route.stations.filter((s) => s.domain === domain && s.status === "ativa");
    const tablet = active.find((s) => stationContext(s) === "tablet");
    const mediated = active.find((s) => stationContext(s) === "mediado-ou-misto");
    if (!tablet || !mediated) continue;
    pairs.push({
      domain,
      equivalence:
        `Equivalência declarada em nível de domínio (${circuitoDomainLabels[domain]}), ` +
        "derivada da atividade de origem; contextos diferentes, sem presumir mesma habilidade fina.",
      first: { stationId: tablet.id, title: tablet.title, context: "tablet" },
      second: { stationId: mediated.id, title: mediated.title, context: "mediado-ou-misto" },
      plannedMinutes: tablet.minutes + mediated.minutes,
    });
  }
  return pairs;
}

export type ContextPairReading = ContextPair & { reading: string };

/** Leitura descritiva do par: consistência/variação do registro, sem escore. */
export function readContextPairs(session: CircuitoSession): ContextPairReading[] {
  return pairContexts(session.route).map((pair) => {
    const describe = (stationId: string) => {
      const record = session.records[stationId];
      return record ? circuitoOutcomeLabels[record.outcome].toLowerCase() : "sem registro nesta sessão";
    };
    const first = session.records[pair.first.stationId];
    const second = session.records[pair.second.stationId];
    let reading: string;
    if (!first || !second) {
      reading = "Par incompleto nesta sessão: falta registro em um dos contextos; nenhuma leitura de consistência é feita.";
    } else if (first.outcome === second.outcome) {
      reading = "Mesmo desfecho registrado nos dois contextos nesta sessão (consistência observada hoje, sem conclusão).";
    } else {
      reading = "Desfechos diferentes entre os contextos nesta sessão (variação observada hoje; contexto, apoio e momento podem explicar — quem interpreta é o médico).";
    }
    return {
      ...pair,
      reading:
        `${circuitoDomainLabels[pair.domain]}: "${pair.first.title}" ${stationContextLabels[pair.first.context]} — ${describe(pair.first.stationId)}; ` +
        `"${pair.second.title}" ${stationContextLabels[pair.second.context]} — ${describe(pair.second.stationId)}. ${reading}`,
    };
  });
}

/** Bloco aditivo do mapa: episódios, dois contextos e perguntas sugeridas. */
export function renderIdeiasText(
  session: CircuitoSession,
  episodes: readonly CircuitoEpisode[] = [],
  questions: readonly ParentQuestionSuggestion[] = suggestParentQuestions(session, episodes),
): string {
  const pairs = readContextPairs(session);
  const lines = [
    "",
    "## Episódios, dois contextos e perguntas sugeridas (descritivo, sem escore)",
    renderEpisodeTimelineText(episodes),
    "",
    pairs.length
      ? ["Dois contextos, mesmo domínio (estações já planejadas; nenhum minuto extra além do teto de " +
          `${CIRCUITO_LIMIT_MINUTES} min):`,
          ...pairs.map((pair) => `- ${pair.reading} ${pair.equivalence}`)].join("\n")
      : "Dois contextos: nenhum domínio com estação ativa no tablet e mediada/mista nesta rota; nenhum par foi inventado.",
    "",
    questions.length
      ? ["Perguntas sugeridas para os pais (sugestão — o médico edita, ignora ou usa; nascem só de registro real):",
          ...questions.map((q) => `- ${q.question} [base: ${q.basedOn}]`)].join("\n")
      : "Perguntas sugeridas: nenhuma, porque ainda não há registro que as sustente.",
  ];
  return lines.join("\n");
}
