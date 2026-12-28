/**
 * Circuito Amanda 60 — motor puro de rota e sessão sobre a Amanda existente.
 *
 * Roteiro observacional autoral NÃO validado: sem diagnóstico, escore, norma,
 * percentil, corte, classificação ou idade equivalente. Usa somente atividades
 * já existentes/aprovadas no repo (plano Amanda: EON, DIRECT-5, Reconhecimento
 * Visual, Só tablet, observação motora/mediada). Domínio sem atividade do
 * plano na faixa recebe a cobertura autoral de lacuna (circuito60Lacunas.ts,
 * decisão do Dr. Jadson de 2026-12-15 20:00: preencher as lacunas de forma
 * automática); só resta "aguardando decisão clínica" se nem o plano nem a
 * cobertura alcançarem o domínio — pulável, sem roteiro inventado além das
 * coberturas criadas. Nada persiste: sem API, sem storage, sem mídia — a sessão
 * vive só na memória da aba até o Dr. Jadson decidir o destino do registro.
 */
import {
  AMANDA_PICTURE_SWAP_MAX_MONTHS, amandaSwaps, prepareAmandaPlan,
  type AmandaStep, type NeonatalBand,
} from "./plan";
import { supportsEmbeddedEon } from "./eonEmbedding";
import {
  amendInteraction, sequenceDisplayOrder,
  type InteractionEvent, type StepInteraction,
} from "./interaction";
import type { EonMission } from "../eon-digital/protocol";
import {
  comprehensionLabels, comprehensionReading, pragmaticChildScreenAllowed,
  pragmaticScenesForAge, type Comprehension, type PragmaticScene,
} from "../social-mind/pragmaticScenes";
import { pragmaticSceneNexus } from "../social-mind/pragmaticNexus";
import { COVERAGE_SOURCE, gapFillerFor, type GapFillerSpec } from "./circuito60Lacunas";

export const CIRCUITO_VERSION = "Circuito Amanda 60 · roteiro observacional autoral não validado";
export const CIRCUITO_LIMIT_MINUTES = 60;

/**
 * PILOTO REATIVADO (2026-12-14, ordem direta expressa do Dr. Jadson às
 * 20:44 -03: "DESTRAVE O AMANDA 60 E COLOQUE ELE NO AR IMEDIATAMENTE").
 * Histórico: o piloto foi suspenso por código em 2026-12-14 após o defeito
 * crítico de isolamento da tela infantil em be77009 — dois toques comuns
 * saíam da apresentação e abriam o painel da assistente. A correção desse
 * isolamento (PR 1842: saída só por gesto deliberado do adulto, segurando
 * ~1s) está provada em produção desde 798db457 e é a base de segurança
 * desta reativação. A ordem direta dispensou expressamente o novo teste
 * fictício prévio que havia sido combinado. Enquanto esta constante for
 * `false`, vale a flag do build (VITE_CIRCUITO_AMANDA_60). Voltar a
 * suspender é trocar para `true` (rollback de uma linha).
 */
export const CIRCUITO60_PILOT_SUSPENDED = false;

/** Flag desligada por padrão; só "1"/"true" (VITE_CIRCUITO_AMANDA_60) ligam — e nunca durante uma suspensão do piloto. */
export function circuito60Enabled(value: unknown): boolean {
  if (CIRCUITO60_PILOT_SUSPENDED) return false;
  return value === "1" || value === "true";
}

export const CIRCUITO_DOMAINS = ["linguagem", "social", "cognicao", "motor-grosso", "motor-fino"] as const;
export type CircuitoDomain = (typeof CIRCUITO_DOMAINS)[number];
export const circuitoDomainLabels: Record<CircuitoDomain, string> = {
  linguagem: "Linguagem",
  social: "Interação social",
  cognicao: "Cognição e conhecimento",
  "motor-grosso": "Motricidade grossa",
  "motor-fino": "Motricidade fina",
};

export const CIRCUITO_OUTCOMES = [
  "demonstrou-espontaneamente",
  "demonstrou-com-apoio-verbal",
  "demonstrou-com-modelo-ou-gesto",
  "demonstrou-com-ajuda-fisica",
  "nao-demonstrou-nesta-oportunidade",
  "recusou",
  "sem-oportunidade",
  "nao-alcancado",
] as const;
export type CircuitoOutcome = (typeof CIRCUITO_OUTCOMES)[number];
export const circuitoOutcomeLabels: Record<CircuitoOutcome, string> = {
  "demonstrou-espontaneamente": "Demonstrou espontaneamente",
  "demonstrou-com-apoio-verbal": "Demonstrou com apoio verbal",
  "demonstrou-com-modelo-ou-gesto": "Demonstrou com modelo ou gesto",
  "demonstrou-com-ajuda-fisica": "Demonstrou com ajuda física",
  "nao-demonstrou-nesta-oportunidade": "Não demonstrou nesta oportunidade",
  "recusou": "Recusou",
  "sem-oportunidade": "Sem oportunidade (material, tempo ou contexto)",
  "nao-alcancado": "Não alcançado",
};

export const CIRCUITO_CONTEXT_OPTIONS = [
  "Sono alterado", "Fome", "Doença ou mal-estar hoje", "Medicação hoje",
  "Humor diferente do habitual", "Acompanhante presente",
] as const;

export type CircuitoResources = {
  tablet: boolean; materialBox: boolean; grossSpace: boolean; caregiver: boolean;
};
export const defaultCircuitoResources: CircuitoResources = {
  tablet: true, materialBox: true, grossSpace: true, caregiver: true,
};

export type CircuitoStationStatus = "ativa" | "sem-oportunidade" | "aguardando-decisao";
export type CircuitoStation = {
  id: string;
  /** Deriva da atividade de origem, nunca do slot. null = abertura/combinado. */
  domain: CircuitoDomain | null;
  title: string;
  source: string;
  minutes: number;
  maxMinutes: number;
  mode: AmandaStep["mode"];
  /** true só quando há estímulo digital apresentado à criança (nunca <24m). */
  childScreen: boolean;
  prompt: string;
  observe: string;
  limit: string;
  setup: string;
  material: string;
  needsMaterialBox: boolean;
  essential: boolean;
  skippable: boolean;
  /** Meio de aplicação quando o recurso decide (desenho: tablet ou papel). */
  appliedMedium?: "tablet" | "papel e lápis";
  status: CircuitoStationStatus;
  statusReason?: string;
  /** Missão de origem apresentável nesta rota (EON Digital), quando houver. */
  mission?: EonMission;
  /** Cena animada de origem apresentável nesta rota (Pragmática), quando houver. */
  scene?: PragmaticScene;
  /** Fase designada pela ficha de origem (pares Pré/Sala), quando houver. */
  phase?: "pre" | "sala";
};

export type CircuitoSubstitution = { slot: string; title: string; source: string; domain: CircuitoDomain | null; pictureBoard: boolean };

export type CircuitoRoute = {
  months: number;
  band: string;
  neonatal: NeonatalBand;
  visualStyle: "kawaii" | "sobrio";
  mediatedOnly: boolean;
  stations: CircuitoStation[];
  /** Minutos ativos planejados das estações ativas (sem lacunas/sem-oportunidade). */
  plannedMinutes: number;
  transitionMinutes: number;
  totalWithTransitions: number;
  substitutions: CircuitoSubstitution[];
  pictureSwapOffered: boolean;
  appliedSubstitutions: string[];
  context: string[];
  resources: CircuitoResources;
  focus: CircuitoDomain[];
};

export type CircuitoRouteInput = {
  months: number;
  neonatal?: NeonatalBand;
  context?: readonly string[];
  resources?: Partial<CircuitoResources>;
  focus?: readonly CircuitoDomain[];
};

/** Domínio do circuito derivado do domínio da atividade de origem na Amanda. */
function circuitoDomainOf(step: AmandaStep): CircuitoDomain | null {
  if (step.source === "Observação Motora") return "motor-grosso";
  // Estes três cartões de origem descrevem explicitamente traço/marca. O campo
  // `draw` de outros cartões indica apenas uma via de resposta, não um domínio.
  if (step.source === "Só tablet" && step.card?.draw &&
    ["Minha marca no tablet", "Um risco de referência", "Reto ou ondulado"].includes(step.title)) return "motor-fino";
  switch (step.domain) {
    case "interacao": return "social";
    case "linguagem": return "linguagem";
    case "visual": return null;
    case "aprendizagem":
    case "raciocinio": return "cognicao";
    // `motor` agrega tarefas diferentes na Amanda legada. Sem origem explícita,
    // o circuito declara lacuna até a curadoria médica do cartão.
    case "motor": return null;
    default: return null;
  }
}

function materialOf(step: AmandaStep, domain: CircuitoDomain | null, resources?: CircuitoResources): { material: string; needsMaterialBox: boolean; appliedMedium?: "tablet" | "papel e lápis" } {
  if (step.card?.draw) {
    // Recurso anunciado, elegibilidade e meio concordam: sem a caixa, o
    // cartão não promete papel; sem tablet, o meio é o papel da caixa.
    if (resources && !resources.tablet) {
      return { material: "Papel e lápis da caixa de material (alternativa fora da tela ao tablet)", needsMaterialBox: true, appliedMedium: "papel e lápis" };
    }
    return { material: "Tablet (prancha de desenho)", needsMaterialBox: false, appliedMedium: "tablet" };
  }
  if (domain === "motor-grosso") return { material: "Espaço livre e seguro; apoio habitual", needsMaterialBox: false };
  if (step.mode === "tablet") return { material: "Tablet da clínica", needsMaterialBox: false };
  return { material: "Sem material — interação mediada", needsMaterialBox: false };
}

export function stationFromStep(step: AmandaStep, months: number, resources: CircuitoResources): CircuitoStation {
  const domain = circuitoDomainOf(step);
  const { material, needsMaterialBox, appliedMedium } = materialOf(step, domain, resources);
  let status: CircuitoStationStatus = "ativa";
  let statusReason: string | undefined;
  if (step.card?.draw && !resources.tablet && !resources.materialBox) {
    status = "sem-oportunidade";
    statusReason = "Sem tablet e sem caixa de material (papel e lápis): o desenho não pode ser aplicado hoje.";
  } else if (months < 24 && !resources.caregiver) {
    status = "sem-oportunidade";
    statusReason = "Sem cuidador disponível: abaixo de 24 meses a observação é mediada pelo cuidador.";
  } else if (step.mode === "tablet" && !resources.tablet && appliedMedium !== "papel e lápis") {
    status = "sem-oportunidade";
    statusReason = "Sem tablet disponível nesta sessão.";
  } else if (domain === "motor-grosso" && !resources.grossSpace && months >= 24) {
    status = "sem-oportunidade";
    statusReason = "Sem espaço para motricidade grossa nesta sessão.";
  }
  return {
    id: step.id, domain, title: step.title, source: step.source,
    minutes: step.minutes, maxMinutes: step.minutes + 3, mode: step.mode,
    childScreen: months >= 24 && step.mode === "tablet" && appliedMedium !== "papel e lápis",
    prompt: step.prompt, observe: step.observe, limit: step.limit, setup: step.setup,
    material, needsMaterialBox, essential: false, skippable: true, status, statusReason,
    ...(appliedMedium ? { appliedMedium } : {}),
    ...(step.mission ? { mission: step.mission } : {}),
  };
}

function gapStation(domain: CircuitoDomain, band: string): CircuitoStation {
  return {
    id: `lacuna-${domain}`, domain,
    title: `${circuitoDomainLabels[domain]} — aguardando decisão clínica`,
    source: "Circuito Amanda 60 · lacuna declarada",
    minutes: 0, maxMinutes: 0, mode: "mediated", childScreen: false,
    prompt: "", observe: "", limit: "", setup: "",
    material: "A definir após decisão clínica", needsMaterialBox: false,
    essential: false, skippable: true, status: "aguardando-decisao",
    statusReason: `Sem atividade aprovada de ${circuitoDomainLabels[domain].toLowerCase()} na faixa ${band} no repo. Estação pulável; proposta descritiva separada aguarda o Dr. Jadson.`,
  };
}

/**
 * Estação de cobertura autoral de lacuna (decisão do Dr. Jadson, 2026-12-15
 * 20:00): atividade completa criada para o domínio/faixa que o plano não
 * cobre. Nunca é de tela (childScreen false) e abaixo de 24 meses é mediada
 * pelo cuidador. A honestidade de recurso vale como nas demais: sem a caixa
 * de material (quando a atividade depende dela) ou sem cuidador (<24m), ela
 * declara sem-oportunidade com o motivo — não some nem finge aplicação.
 */
function coverageStation(spec: GapFillerSpec, months: number, resources: CircuitoResources): CircuitoStation {
  let status: CircuitoStationStatus = "ativa";
  let statusReason: string | undefined;
  if (spec.needsMaterialBox && !resources.materialBox) {
    status = "sem-oportunidade";
    statusReason = "Sem a caixa de material da faixa nesta sessão: a atividade de cobertura precisa do material indicado. Alternativa acessível registrada no preparo da estação.";
  } else if (months < 24 && !resources.caregiver) {
    status = "sem-oportunidade";
    statusReason = "Sem cuidador disponível: abaixo de 24 meses a observação é mediada pelo cuidador.";
  }
  return {
    id: `cobertura-${spec.domain}-${spec.minMonths}`,
    domain: spec.domain,
    title: spec.title,
    source: COVERAGE_SOURCE,
    minutes: spec.minutes, maxMinutes: spec.minutes + 3,
    mode: "mediated", childScreen: false,
    prompt: spec.prompt, observe: spec.observe, limit: spec.limit,
    setup: `${spec.setup} Alternativa acessível: ${spec.alternative}`,
    material: spec.material, needsMaterialBox: spec.needsMaterialBox,
    essential: false, skippable: true, status, statusReason,
  };
}

function substitutedOpportunity(domain: CircuitoDomain): CircuitoStation {
  return {
    id: `sem-oportunidade-substituicao-${domain}`, domain,
    title: `${circuitoDomainLabels[domain]} — sem oportunidade nesta rota`,
    source: "Circuito Amanda 60 · substituição de uma etapa",
    minutes: 0, maxMinutes: 0, mode: "mediated", childScreen: false,
    prompt: "", observe: "", limit: "", setup: "", material: "",
    needsMaterialBox: false, essential: false, skippable: true,
    status: "sem-oportunidade",
    statusReason: "A etapa deste domínio foi trocada por uma atividade de outro domínio; nenhuma observação deste domínio foi feita nessa etapa.",
  };
}

/**
 * Estação de cena animada da Pragmática (integração ordenada pelo Dr. Jadson
 * em 2026-12-15): a cena da faixa entra na rota pelo nexo — o domínio é o de
 * origem segundo o nexo (linguagem; leitura social é transversal, nunca o
 * material nem o slot). A cena em si NÃO é copiada: a estação referencia a
 * cena do banco e a apresentação monta o componente real da Pragmática.
 * Duração de tarefa: ~13s de cena + pergunta, resposta e registro ≈ 1 min
 * (a transição entre estações é contada à parte, como nas demais estações).
 * Sem tablet, a cena declara sem oportunidade — nunca some nem vira lacuna.
 */
function sceneStation(scene: PragmaticScene, resources: CircuitoResources): CircuitoStation {
  const noTablet = !resources.tablet;
  return {
    id: `cena-${scene.id}`,
    domain: pragmaticSceneNexus(scene).primaryDomain,
    title: scene.title,
    source: "Pragmática · cenas animadas",
    minutes: 1, maxMinutes: 4,
    mode: "tablet",
    childScreen: !noTablet && pragmaticChildScreenAllowed(scene),
    prompt: scene.question,
    observe: `${scene.target} Compreensão esperada: ${scene.expectedUnderstanding}`,
    limit: "Não repita a cena em seguida nem transforme a pergunta em treino; uma única fala de apoio, se precisar.",
    setup: "Tablet com a cena da faixa pronta para apresentar; criança sentada ao lado da assistente, em ambiente calmo.",
    material: "Tablet da clínica",
    needsMaterialBox: false,
    essential: false, skippable: true,
    status: noTablet ? "sem-oportunidade" : "ativa",
    ...(noTablet ? { statusReason: "Sem tablet disponível nesta sessão: a cena animada não pode ser apresentada." } : {}),
    scene,
  };
}

export function buildRoute(input: CircuitoRouteInput): CircuitoRoute | null {
  const { months } = input;
  if (!Number.isInteger(months) || months < 0 || months > 239) return null;
  const neonatal = input.neonatal ?? "";
  const { plan } = prepareAmandaPlan(String(months), neonatal, undefined, "circuito");
  if (!plan) return null;
  const resources: CircuitoResources = { ...defaultCircuitoResources, ...input.resources };
  const focus = [...(input.focus ?? [])];

  let stations = plan.steps.map((step) => stationFromStep(step, months, resources));
  // Essencial = primeira estação ativa de cada domínio; aprofundamento é opcional.
  const seen = new Set<CircuitoDomain>();
  stations = stations.map((station) => {
    if (station.domain && station.status === "ativa" && !seen.has(station.domain)) {
      seen.add(station.domain);
      return { ...station, essential: true };
    }
    return station;
  });
  // Cenas da Pragmática como estações da rota (ordem do Dr. Jadson,
  // 2026-12-15): só a partir de 24 meses e só onde há cena para a idade —
  // abaixo de 24 meses a observação é mediada e a cena NÃO vira estação de
  // tela (segue no módulo Pragmática); de 216 meses em diante não há cena
  // no banco, e nenhuma é inventada.
  if (months >= 24) {
    for (const scene of pragmaticScenesForAge(months)) {
      stations.push(sceneStation(scene, resources));
    }
    // Âncora de cobertura: domínio com estação ativa e nenhuma essencial
    // ganha a primeira ativa como essencial. Nas faixas em que linguagem
    // era lacuna, a primeira cena passa a ser a cobertura do domínio; onde
    // o plano já cobre, a âncora dele é preservada.
    for (const domain of CIRCUITO_DOMAINS) {
      const active = stations.filter((s) => s.domain === domain && s.status === "ativa");
      if (active.length && !active.some((s) => s.essential)) {
        const first = active[0];
        stations = stations.map((s) => (s.id === first.id ? { ...s, essential: true } : s));
      }
    }
  }
  // Cobertura autoral para todo domínio sem nenhuma estação na rota
  // (decisão de 2026-12-15 20:00: preencher as lacunas automaticamente).
  // Só permanece "aguardando decisão clínica" o domínio que nem o plano nem
  // a cobertura alcançam. A cobertura ativa vira a âncora essencial do
  // domínio, como acontece com as cenas da Pragmática.
  const coverageStations: CircuitoStation[] = [];
  for (const domain of CIRCUITO_DOMAINS) {
    if (stations.some((s) => s.domain === domain)) continue;
    const filler = gapFillerFor(domain, months);
    if (filler) {
      const coverage = coverageStation(filler, months, resources);
      coverageStations.push(coverage.status === "ativa" ? { ...coverage, essential: true } : coverage);
    } else {
      stations.push(gapStation(domain, plan.band));
    }
  }
  if (coverageStations.length) {
    // Cobertura é essencial-primeiro: entra logo após a abertura, antes do
    // aprofundamento — nunca como sobra no fim da rota.
    const openingIndex = stations.findIndex((s) => s.domain === null);
    stations.splice(openingIndex >= 0 ? openingIndex + 1 : 0, 0, ...coverageStations);
  }
  // Reorganização: abertura primeiro, foco do médico em seguida, ativas antes de
  // sem-oportunidade e lacunas por último — sem remover cobertura de domínio.
  const rank = (s: CircuitoStation) =>
    s.domain === null ? 0 : s.status === "aguardando-decisao" ? 3 : s.status === "sem-oportunidade" ? 2 : 1;
  stations = stations
    .map((station, index) => ({ station, index }))
    .sort((a, b) =>
      rank(a.station) - rank(b.station) ||
      Number(focus.includes(b.station.domain as CircuitoDomain)) - Number(focus.includes(a.station.domain as CircuitoDomain)) ||
      a.index - b.index)
    .map(({ station }) => station);

  const active = stations.filter((s) => s.status === "ativa");
  const plannedMinutes = active.reduce((total, s) => total + s.minutes, 0);
  const transitionMinutes = Math.max(0, active.length - 1);
  const substitutions: CircuitoSubstitution[] = months < 24 ? [] : amandaSwaps(plan).map((swap) => ({
    slot: swap.slot,
    title: swap.alternative.title,
    source: swap.alternative.source,
    domain: circuitoDomainOf(swap.alternative),
    pictureBoard: swap.alternative.title === "Prancha de figuras",
  })).filter((sub) => !sub.pictureBoard || months <= AMANDA_PICTURE_SWAP_MAX_MONTHS);

  return {
    months, band: plan.band, neonatal,
    visualStyle: months < 60 ? "kawaii" : "sobrio",
    mediatedOnly: months < 24,
    stations, plannedMinutes, transitionMinutes,
    totalWithTransitions: plannedMinutes + transitionMinutes,
    substitutions,
    pictureSwapOffered: substitutions.some((s) => s.pictureBoard),
    appliedSubstitutions: [],
    context: [...(input.context ?? [])],
    resources, focus,
  };
}

/**
 * Substituição troca exatamente uma etapa (24–71m; prancha só até o limite
 * AMANDA_PICTURE_SWAP_MAX_MONTHS), preservando as demais e o tempo planejado.
 */
export function applySubstitution(route: CircuitoRoute, slot: string): CircuitoRoute {
  const sub = route.substitutions.find((s) => s.slot === slot);
  if (!sub || route.months < 24) return route;
  if (route.appliedSubstitutions.includes(slot)) return route;
  if (sub.pictureBoard && route.months > AMANDA_PICTURE_SWAP_MAX_MONTHS) return route;
  const { plan } = prepareAmandaPlan(String(route.months), route.neonatal, undefined, "circuito");
  const alternative = plan ? amandaSwaps(plan).find((s) => s.slot === slot)?.alternative : undefined;
  if (!alternative) return route;
  if (!route.stations.some((station) => station.id === slot && station.status !== "aguardando-decisao")) return route;
  const replacement = stationFromStep(alternative, route.months, route.resources);
  const current = route.stations
    .filter((station) => station.status !== "aguardando-decisao" && !station.id.startsWith("sem-oportunidade-substituicao-"));
  let stations = current.map((station) => station.id === slot ? replacement : station);
  for (const domain of CIRCUITO_DOMAINS) {
    if (stations.some((station) => station.domain === domain)) continue;
    const existedBefore = route.stations.some((station) => station.domain === domain && station.status !== "aguardando-decisao");
    stations.push(existedBefore ? substitutedOpportunity(domain) : gapStation(domain, route.band));
  }
  const seen = new Set<CircuitoDomain>();
  stations = stations.map((station) => {
    if (station.domain && station.status === "ativa" && !seen.has(station.domain)) {
      seen.add(station.domain);
      return { ...station, essential: true };
    }
    return { ...station, essential: false };
  });
  const rank = (station: CircuitoStation) =>
    station.domain === null ? 0 : station.status === "aguardando-decisao" ? 3 : station.status === "sem-oportunidade" ? 2 : 1;
  stations = stations.map((station, index) => ({ station, index }))
    .sort((a, b) => rank(a.station) - rank(b.station) ||
      Number(route.focus.includes(b.station.domain as CircuitoDomain)) - Number(route.focus.includes(a.station.domain as CircuitoDomain)) ||
      a.index - b.index)
    .map(({ station }) => station);
  const active = stations.filter((s) => s.status === "ativa");
  const plannedMinutes = active.reduce((total, s) => total + s.minutes, 0);
  return {
    ...route, stations, plannedMinutes,
    transitionMinutes: Math.max(0, active.length - 1),
    totalWithTransitions: plannedMinutes + Math.max(0, active.length - 1),
    appliedSubstitutions: [...route.appliedSubstitutions, slot],
  };
}

export type CircuitoStationCard = {
  objective: string; material: string; script: string; doNotSay: string;
  attempts: number; stopSignals: string; setup: string;
};

/** Cartão executável da assistente, derivado da atividade de origem aprovada. */
export function stationCard(station: CircuitoStation): CircuitoStationCard {
  if (station.status === "aguardando-decisao") {
    return {
      objective: "Aguardando decisão clínica — pular sem travar a rota.",
      material: station.material, script: "", attempts: 0,
      doNotSay: "Não improvise atividade clínica não aprovada.",
      stopSignals: "Estação vazia por decisão pendente; siga para a próxima.",
      setup: station.statusReason ?? "",
    };
  }
  return {
    objective: `Observar: ${station.observe}`,
    material: station.material,
    script: station.prompt,
    doNotSay: "Não diga se a resposta está certa ou errada, não nomeie a resposta antes da criança e não complete a resposta por ela.",
    attempts: 2,
    stopSignals: `${station.limit} Pare também diante de recusa repetida, choro ou sofrimento e ofereça a próxima estação.`,
    setup: station.setup,
  };
}

/** Visão da criança: só jornada (mapa/personagem/celebração de participação). */
export function childJourney(route: CircuitoRoute, currentIndex: number) {
  const visible = route.stations.filter((s) => s.status === "ativa");
  return {
    theme: route.visualStyle === "kawaii" ? "Trilha das descobertas" : "Percurso da sessão",
    guidePhrase: route.visualStyle === "kawaii" ? "Vamos olhar juntos?" : "Vamos seguir o percurso.",
    celebration: "Você participou do percurso. Obrigado por estar aqui.",
    stops: visible.map((_, index) => ({
      position: index + 1,
      state: index < currentIndex ? "visitada" : index === currentIndex ? "agora" : "adiante",
    })),
  };
}

export type CircuitoMaterialBox = {
  mode: "com-caixa" | "sem-material";
  items: string[];
  checklist: string[];
  declaredGaps: string[];
};

/** Caixa de material da faixa, derivada das estações ativas; modo sem material declara lacunas. */
export function materialBox(route: CircuitoRoute): CircuitoMaterialBox {
  const active = route.stations.filter((s) => s.status === "ativa");
  const items = [...new Set(active.map((s) => s.material))];
  items.push("Papel toalha ou lenço para higiene das mãos e do tablet");
  const declaredGaps = route.resources.materialBox ? [] : [
    ...active
      .filter((s) => s.needsMaterialBox)
      .map((s) => `${s.title}: sem a caixa, usar só o tablet ou declarar sem oportunidade hoje.`),
    // Sem a caixa, o que o material derrubou na rota é lacuna declarada do dia.
    ...route.stations
      .filter((s) => s.status === "sem-oportunidade" && /tablet|material|caixa/i.test(s.statusReason ?? ""))
      .map((s) => `${s.title}: ${s.statusReason}`),
  ];
  return {
    mode: route.resources.materialBox ? "com-caixa" : "sem-material",
    items,
    checklist: [
      "Conferir tablet carregado e brilho confortável (3 minutos de preparo).",
      "Separar o material das estações ativas da faixa e higienizar o que for compartilhado.",
      "Confirmar espaço seguro para motricidade grossa e quem acompanha a criança.",
      "Repor o que faltar antes da próxima sessão; item quebrado sai da caixa.",
    ],
    declaredGaps,
  };
}

// ---------------------------------------------------------------- sessão

export type CircuitoSceneDetail = {
  sceneId: string;
  /** Compreensão registrada na linguagem da própria cena (módulo Pragmática). */
  comprehension: Comprehension;
  /** Resposta literal da criança, como foi dita/mostrada. */
  literal: string;
};
export type CircuitoRecord = {
  outcome: CircuitoOutcome; note: string; touches: number; revisions: number;
  /** Detalhe da cena de pragmática, quando o registro nasceu do registro da cena. */
  sceneDetail?: CircuitoSceneDetail;
};
export type CircuitoAdaptation = {
  rule: "aprofundar" | "apoio-uma-vez" | "trocar-dominio-na-recusa" | "declarar-sem-oportunidade";
  stationId: string;
  reason: string;
  suggestion: string;
};
export type CircuitoSession = {
  route: CircuitoRoute;
  order: string[];
  records: Record<string, CircuitoRecord>;
  adaptations: CircuitoAdaptation[];
  accumulatedMs: number;
  runningSince: number | null;
  /** Estações cujo cartão foi aberto no painel adulto nesta sessão. */
  opened: string[];
  /** Estações cujo estímulo foi de fato apresentado à criança nesta sessão. */
  presented: string[];
  /** Estado de interação das apresentações (mesmo contrato da Amanda clássica). */
  interactions: Record<string, StepInteraction>;
  /** Toques acumulados por estação, preservados ao limpar um desfecho. */
  touchesHistory: Record<string, number>;
  /** Notas preservadas ao limpar um desfecho (limpar não apaga nota). */
  notesHistory: Record<string, string>;
};

export function createSession(route: CircuitoRoute, now: number): CircuitoSession {
  return {
    route, order: route.stations.map((s) => s.id), records: {}, adaptations: [],
    accumulatedMs: 0, runningSince: now, opened: [], presented: [], interactions: {},
    touchesHistory: {}, notesHistory: {},
  };
}

/**
 * Abrir o cartão da estação no painel adulto NÃO é apresentar a tarefa:
 * registra só a visita, sem criar registro, desfecho ou adaptação.
 * Estado temporário da sessão; nada persiste fora dela.
 */
export function markStationOpened(session: CircuitoSession, stationId: string): CircuitoSession {
  const station = session.route.stations.find((s) => s.id === stationId);
  if (!station || station.status === "aguardando-decisao") return session;
  if (session.opened.includes(stationId)) return session;
  return { ...session, opened: [...session.opened, stationId] };
}

/**
 * Apresentar o estímulo à criança é um fato distinto de abrir o cartão:
 * implica a abertura e fica registrado à parte, para o mapa distinguir
 * "apresentada sem registro" de "visitada sem registro".
 */
export function markStationPresented(session: CircuitoSession, stationId: string): CircuitoSession {
  const station = session.route.stations.find((s) => s.id === stationId);
  if (!station || station.status === "aguardando-decisao") return session;
  if (session.presented.includes(stationId)) return session;
  return {
    ...session,
    opened: session.opened.includes(stationId) ? session.opened : [...session.opened, stationId],
    presented: [...session.presented, stationId],
  };
}

/**
 * Motivo pelo qual a estação NÃO pode ser apresentada à criança nesta rota,
 * ou null quando pode. Bloqueio é seguro e explícito: estímulo ausente ou
 * íntegro não confirmado nunca força resultado — a assistente segue a rota
 * e registra o desfecho (inclusive "sem oportunidade") no painel adulto.
 */
export function presentationBlockReason(station: CircuitoStation, route: CircuitoRoute): string | null {
  if (station.status !== "ativa") return station.statusReason ?? "Estação não está ativa nesta rota.";
  if (station.scene) {
    // A cena só é apresentável na tela da criança, a partir de 24 meses e
    // em cena não mediada (invariante do módulo Pragmática). Cena mediada
    // nunca vira estímulo de tela neste circuito.
    if (!pragmaticChildScreenAllowed(station.scene)) {
      return "Cena mediada pelo cuidador nesta faixa: sem tela da criança; a observação mediada segue no módulo Pragmática.";
    }
    if (!station.childScreen) {
      return "Sem tablet disponível nesta sessão: a cena animada não pode ser apresentada.";
    }
    return null;
  }
  if (station.appliedMedium === "papel e lápis") {
    return "Nesta estação o meio de hoje é papel e lápis (sem tablet): a aplicação é fora da tela e a apresentação só entra no mapa quando a assistente a confirma.";
  }
  if (route.mediatedOnly || !station.childScreen) {
    return "Nesta faixa a observação é mediada pelo cuidador, sem estímulo digital para a criança.";
  }
  if (!station.mission) {
    return `A atividade de origem (${station.source}) é aplicada fora da tela nesta rota, com o material indicado no cartão; a apresentação só entra no mapa quando a assistente a confirma em "Aplicar fora da tela".`;
  }
  if (!supportsEmbeddedEon(station.mission)) {
    return "Estímulo da missão indisponível ou íntegro não confirmado: siga sem forçar resultado e registre sem oportunidade, se for o caso.";
  }
  return null;
}

/** Aplica um evento de interação da apresentação (contrato da Amanda clássica). */
export function applyPresentationEvent(
  session: CircuitoSession, stationId: string, event: InteractionEvent,
): CircuitoSession {
  return { ...session, interactions: amendInteraction(session.interactions, stationId, event) };
}

/**
 * Abre a apresentação da missão de origem na própria rota: marca a estação
 * como apresentada e abre a interação (sequência embaralha uma única vez;
 * reabrir preserva ordem, toques e montagem — sem segunda bateria).
 */
export function presentStation(session: CircuitoSession, stationId: string, seed: number): CircuitoSession {
  if (session.runningSince === null) return session; // em pausa, nada progride
  const station = session.route.stations.find((s) => s.id === stationId);
  if (!station || presentationBlockReason(station, session.route)) return session;
  // Cena da Pragmática: a apresentação é o componente real da cena (a UI o
  // monta); o motor só registra o fato da apresentação — a cena não tem
  // estado de interação EON e não ganha segunda bateria.
  if (station.scene) return markStationPresented(session, stationId);
  const mission = station.mission;
  if (!mission) return session;
  let next = markStationPresented(session, stationId);
  if (mission.kind === "sequence") {
    const order = next.interactions[stationId]?.sequence?.order
      ?? sequenceDisplayOrder(mission.options.map((option) => option.label), seed);
    next = applyPresentationEvent(next, stationId, { type: "open-sequence", order });
  } else if (mission.kind === "wrong" || mission.kind === "switch") {
    next = applyPresentationEvent(next, stationId, { type: "open-challenge", kind: mission.kind });
  }
  return next;
}

/**
 * "Aplicar fora da tela": a assistente aplica a atividade de origem com o
 * material/mediada e CONFIRMA explicitamente que a apresentou. Só essa
 * confirmação marca apresentação — abrir o cartão, nunca. Estação com
 * missão incorporada usa presentStation; lacuna clínica nunca é simulada.
 */
export function confirmOffScreenPresentation(session: CircuitoSession, stationId: string): CircuitoSession {
  if (session.runningSince === null) return session; // em pausa, nada progride
  const station = session.route.stations.find((s) => s.id === stationId);
  if (!station || station.status !== "ativa" || station.mission || station.scene) return session;
  return markStationPresented(session, stationId);
}

export function elapsedMs(session: CircuitoSession, now: number): number {
  const running = session.runningSince === null ? 0 : Math.max(0, now - session.runningSince);
  return Math.min(CIRCUITO_LIMIT_MINUTES * 60_000, session.accumulatedMs + running);
}

export function pauseSession(session: CircuitoSession, now: number): CircuitoSession {
  return { ...session, accumulatedMs: elapsedMs(session, now), runningSince: null };
}

export function resumeSession(session: CircuitoSession, now: number): CircuitoSession {
  if (elapsedMs(session, now) >= CIRCUITO_LIMIT_MINUTES * 60_000) return session;
  return session.runningSince === null ? { ...session, runningSince: now } : session;
}

const stationById = (route: CircuitoRoute, id: string) => route.stations.find((s) => s.id === id);

/**
 * Sugestão transparente nascida de UM desfecho. Ao corrigir ou limpar o
 * desfecho, as sugestões da estação são recalculadas: sugestão antiga nunca
 * aparece como se ainda fosse válida.
 */
function adaptationFor(
  session: CircuitoSession, station: CircuitoStation, outcome: CircuitoOutcome,
  records: Record<string, CircuitoRecord>,
): CircuitoAdaptation | null {
  if (outcome === "demonstrou-espontaneamente") {
    const sub = session.route.substitutions.find((s) => s.slot === station.id);
    return {
      rule: "aprofundar", stationId: station.id,
      reason: "Demonstrou espontaneamente nesta estação.",
      suggestion: sub
        ? `Oferecer a variação já aprovada "${sub.title}" (${sub.source}) como aprofundamento, se houver clima.`
        : "Sem variação de aprofundamento aprovada nesta estação; seguir a rota sem insistir.",
    };
  }
  if (outcome === "nao-demonstrou-nesta-oportunidade") {
    return {
      rule: "apoio-uma-vez", stationId: station.id,
      reason: "Não demonstrou nesta oportunidade.",
      suggestion: "Oferecer a variação com apoio uma única vez e seguir, sem transformar em treino.",
    };
  }
  if (outcome === "recusou") {
    // A recusa fica registrada NA estação atual: a rota NÃO é reordenada e
    // a assistente não é movida. A sugestão apenas nomeia a estação de
    // outro domínio para onde ela pode seguir, por ação visível dela.
    const other = session.route.stations.find((s) =>
      s.status === "ativa" && s.id !== station.id && s.domain !== station.domain && !records[s.id]);
    return {
      rule: "trocar-dominio-na-recusa", stationId: station.id,
      reason: "Recusa registrada; recusa é estado próprio, nunca falha.",
      suggestion: other
        ? `Seguir para "${other.title}"${other.domain ? ` (${circuitoDomainLabels[other.domain]})` : ""} e voltar a esta estação depois, se houver clima.`
        : "Trocar para estação de outro domínio e voltar depois, se houver clima.",
    };
  }
  if (outcome === "sem-oportunidade") {
    return {
      rule: "declarar-sem-oportunidade", stationId: station.id,
      reason: "Sem oportunidade nesta sessão (material, tempo ou contexto).",
      suggestion: "Declarar no mapa como sem oportunidade; ausência de oportunidade não é ausência de habilidade.",
    };
  }
  return null;
}

function withAdaptation(
  session: CircuitoSession, station: CircuitoStation, outcome: CircuitoOutcome,
  records: Record<string, CircuitoRecord>,
): CircuitoAdaptation[] {
  const kept = session.adaptations.filter((a) => a.stationId !== station.id);
  const next = adaptationFor(session, station, outcome, records);
  return next ? [...kept, next] : kept;
}

/**
 * Registro em 1 toque (desfecho já distingue o apoio) + adaptação por regra
 * transparente, sempre registrada com o motivo. Nenhuma regra classifica a criança.
 * Em pausa, nenhum desfecho progride: registrar exige sessão retomada.
 */
export function recordOutcome(
  session: CircuitoSession, stationId: string, outcome: CircuitoOutcome, now: number, note?: string,
): CircuitoSession {
  if (session.runningSince === null) return session;
  if (elapsedMs(session, now) >= CIRCUITO_LIMIT_MINUTES * 60_000) return session;
  const station = stationById(session.route, stationId);
  if (!station || station.status === "aguardando-decisao") return session;
  const previous = session.records[stationId];
  const records = {
    ...session.records,
    [stationId]: {
      outcome,
      note: note === undefined ? previous?.note ?? session.notesHistory[stationId] ?? "" : note,
      touches: (previous?.touches ?? session.touchesHistory[stationId] ?? 0) + 1,
      revisions: previous?.revisions ?? 0,
    },
  };
  return { ...session, records, adaptations: withAdaptation(session, station, outcome, records) };
}

/**
 * Leitura do registro da cena no vocabulário observacional do circuito —
 * convenção de registro, não equivalência de constructos: "entendeu" após a
 * pergunta literal é demonstração sem apoio além do roteiro; "entendeu
 * parcialmente" tipicamente emerge com as falas de apoio (apoio verbal);
 * "não entendeu" e "não respondeu" são não-demonstração nesta oportunidade
 * (nunca recusa nem falha). O detalhe da cena (compreensão, resposta
 * literal) é preservado no registro e é ele que o mapa imprime.
 */
export function sceneOutcomeFor(comprehension: Comprehension): CircuitoOutcome {
  switch (comprehension) {
    case "understood": return "demonstrou-espontaneamente";
    case "partial": return "demonstrou-com-apoio-verbal";
    case "not-understood":
    case "no-response": return "nao-demonstrou-nesta-oportunidade";
  }
}

/**
 * Registro da cena pelo mecanismo do circuito: compreensão + resposta
 * literal + observação viram o desfecho da estação, com o detalhe da cena
 * anexado — sem redigitação, sem escore e sem conclusão clínica. Exige a
 * estação de cena ativa e a sessão em curso, como qualquer aplicação.
 */
export function recordSceneOutcome(
  session: CircuitoSession, stationId: string,
  detail: { comprehension: Comprehension; literal: string; observation?: string },
  now: number,
): CircuitoSession {
  if (session.runningSince === null) return session;
  if (elapsedMs(session, now) >= CIRCUITO_LIMIT_MINUTES * 60_000) return session;
  const station = stationById(session.route, stationId);
  if (!station || station.status !== "ativa" || !station.scene) return session;
  const outcome = sceneOutcomeFor(detail.comprehension);
  const previous = session.records[stationId];
  const records = {
    ...session.records,
    [stationId]: {
      outcome,
      note: detail.observation === undefined
        ? previous?.note ?? session.notesHistory[stationId] ?? ""
        : detail.observation,
      touches: (previous?.touches ?? session.touchesHistory[stationId] ?? 0) + 1,
      revisions: previous?.revisions ?? 0,
      sceneDetail: {
        sceneId: station.scene.id,
        comprehension: detail.comprehension,
        literal: detail.literal,
      },
    },
  };
  return { ...session, records, adaptations: withAdaptation(session, station, outcome, records) };
}

/**
 * Revisão reversível: corrige o desfecho sem perder toques nem nota.
 * Exceção declarada à guarda de pausa: corrigir na REVISÃO é permitido com
 * a sessão pausada — a revisão é, por contrato, o estado pausado; o que a
 * pausa bloqueia é a APLICAÇÃO (recordOutcome/presentStation/confirmar).
 */
export function reviseOutcome(
  session: CircuitoSession, stationId: string, outcome: CircuitoOutcome, note?: string,
): CircuitoSession {
  const station = stationById(session.route, stationId);
  if (!station || station.status === "aguardando-decisao") return session;
  const previous = session.records[stationId];
  if (!previous) {
    const records = {
      ...session.records,
      [stationId]: {
        outcome, note: note ?? session.notesHistory[stationId] ?? "",
        touches: (session.touchesHistory[stationId] ?? 0) + 1, revisions: 1,
      },
    };
    return { ...session, records, adaptations: withAdaptation(session, station, outcome, records) };
  }
  const records = {
    ...session.records,
    [stationId]: { ...previous, outcome, note: note ?? previous.note, revisions: previous.revisions + 1 },
  };
  return { ...session, records, adaptations: withAdaptation(session, station, outcome, records) };
}

/**
 * Limpar o desfecho: ação explícita e reversível. Some o desfecho (e as
 * sugestões nascidas dele), mas NÃO apaga nota, toques, visita ou
 * apresentação — a estação volta a "visitada/apresentada sem registro",
 * nunca a "nunca visitada".
 */
export function clearOutcome(session: CircuitoSession, stationId: string): CircuitoSession {
  const previous = session.records[stationId];
  if (!previous) return session;
  const records = { ...session.records };
  delete records[stationId];
  return {
    ...session,
    records,
    adaptations: session.adaptations.filter((a) => a.stationId !== stationId),
    touchesHistory: {
      ...session.touchesHistory,
      // O registro já carrega o total acumulado (histórico + toques dele):
      // substituir, nunca somar — somar contaria o histórico duas vezes
      // a cada ciclo limpar → registrar → limpar.
      [stationId]: previous.touches,
    },
    notesHistory: {
      ...session.notesHistory,
      ...(previous.note ? { [stationId]: previous.note } : {}),
    },
  };
}

// ---------------------------------------------------------------- mapa

export type CircuitoCoverage = {
  /** Domínios com ao menos uma estação ativa nesta rota. */
  active: CircuitoDomain[];
  /** Domínios cuja única estação ficou sem oportunidade (recurso/contexto). */
  noOpportunity: CircuitoDomain[];
  /** Domínios sem atividade aprovada na faixa — lacuna declarada. */
  awaitingDecision: CircuitoDomain[];
  /** União de sem-oportunidade e aguardando-decisão: NÃO avaliados nesta sessão. */
  notEvaluated: CircuitoDomain[];
};

/**
 * Cobertura honesta da rota: cada um dos 5 domínios cai em exatamente uma
 * categoria. Domínio sem estação ativa não foi avaliado nesta sessão — o mapa
 * nunca transforma lacuna ou falta de oportunidade em avaliação.
 */
export function routeCoverage(route: CircuitoRoute): CircuitoCoverage {
  const active: CircuitoDomain[] = [];
  const noOpportunity: CircuitoDomain[] = [];
  const awaitingDecision: CircuitoDomain[] = [];
  for (const domain of CIRCUITO_DOMAINS) {
    const stations = route.stations.filter((s) => s.domain === domain);
    if (stations.some((s) => s.status === "ativa")) active.push(domain);
    else if (stations.some((s) => s.status === "sem-oportunidade")) noOpportunity.push(domain);
    else awaitingDecision.push(domain);
  }
  return { active, noOpportunity, awaitingDecision, notEvaluated: [...noOpportunity, ...awaitingDecision] };
}

/** Detalhe de cena de pragmática no mapa: origem, compreensão e leitura registradas. */
export type CircuitoSceneMapDetail = {
  sceneId: string;
  source: string;
  comprehension: string;
  literal: string;
  reading: string;
};
export type CircuitoDomainMapEntry = {
  domain: CircuitoDomain;
  label: string;
  demonstrated: { title: string; outcome: string; note: string; medium?: string; scene?: CircuitoSceneMapDetail }[];
  notDemonstrated: { title: string; note: string; medium?: string; scene?: CircuitoSceneMapDetail }[];
  refused: string[];
  noOpportunity: { title: string; reason: string }[];
  /** Estímulo apresentado à criança, mas nenhum desfecho registrado. */
  presentedNoRecord: string[];
  /** Cartão aberto no painel adulto, sem apresentação e sem registro. */
  visitedNoRecord: string[];
  /** Nunca aberta nesta sessão (ou desfecho explícito "não alcançado"). */
  notVisited: string[];
  awaitingDecision: string[];
  plannedMinutes: number;
  adaptations: CircuitoAdaptation[];
};

/** Detalhe da cena para o mapa: só existe quando o registro nasceu do registro da cena. */
function sceneMapDetail(station: CircuitoStation, record: CircuitoRecord): CircuitoSceneMapDetail | undefined {
  if (!record.sceneDetail || !station.scene) return undefined;
  return {
    sceneId: station.scene.id,
    source: station.source,
    comprehension: comprehensionLabels[record.sceneDetail.comprehension],
    literal: record.sceneDetail.literal,
    reading: comprehensionReading(station.scene, record.sceneDetail.comprehension),
  };
}

export function buildDomainMap(session: CircuitoSession): CircuitoDomainMapEntry[] {
  return CIRCUITO_DOMAINS.map((domain) => {
    const stations = session.route.stations.filter((s) => s.domain === domain);
    const entry: CircuitoDomainMapEntry = {
      domain, label: circuitoDomainLabels[domain], demonstrated: [], notDemonstrated: [],
      refused: [], noOpportunity: [], presentedNoRecord: [], visitedNoRecord: [], notVisited: [],
      awaitingDecision: [], plannedMinutes: 0,
      adaptations: session.adaptations.filter((a) => stationById(session.route, a.stationId)?.domain === domain),
    };
    for (const station of stations) {
      if (station.status === "aguardando-decisao") {
        entry.awaitingDecision.push(station.statusReason ?? station.title);
        continue;
      }
      if (station.status === "ativa") entry.plannedMinutes += station.minutes;
      const record = session.records[station.id];
      if (station.status === "sem-oportunidade") {
        entry.noOpportunity.push({ title: station.title, reason: station.statusReason ?? "Sem oportunidade hoje." });
      } else if (!record) {
        // Sem desfecho: o estado da estação decide — nunca vira recusa,
        // falha ou falta de habilidade.
        if (session.presented.includes(station.id)) entry.presentedNoRecord.push(station.title);
        else if (session.opened.includes(station.id)) entry.visitedNoRecord.push(station.title);
        else entry.notVisited.push(station.title);
      } else if (record.outcome === "nao-alcancado") {
        entry.notVisited.push(station.title);
      } else if (record.outcome.startsWith("demonstrou")) {
        entry.demonstrated.push({ title: station.title, outcome: circuitoOutcomeLabels[record.outcome], note: record.note, medium: station.appliedMedium, scene: sceneMapDetail(station, record) });
      } else if (record.outcome === "nao-demonstrou-nesta-oportunidade") {
        entry.notDemonstrated.push({ title: station.title, note: record.note, medium: station.appliedMedium, scene: sceneMapDetail(station, record) });
      } else if (record.outcome === "recusou") {
        entry.refused.push(station.title);
      } else {
        entry.noOpportunity.push({ title: station.title, reason: circuitoOutcomeLabels[record.outcome] });
      }
    }
    return entry;
  });
}

/** Mapa descritivo de uma página por domínio: sem escore e sem conclusão automática. */
export function renderDomainMapText(session: CircuitoSession): string {
  const { route } = session;
  const lines: string[] = [
    `${CIRCUITO_VERSION}`,
    `Faixa: ${route.band} (${route.months} meses completos) · tempo ativo planejado: ${route.plannedMinutes} min (+${route.transitionMinutes} min de transições; total da rota: ${route.totalWithTransitions} min; a sessão registra até ${CIRCUITO_LIMIT_MINUTES} min de tempo ativo)`,
    route.context.length ? `Contexto de hoje: ${route.context.join("; ")}.` : "Contexto de hoje: não informado.",
    "Mapa descritivo do que foi observado, com o apoio usado. Sem escore, sem classificação e sem conclusão automática; não é diagnóstico. Quem interpreta é o médico.",
  ];
  const coverage = routeCoverage(route);
  const coverageLine = [
    `Cobertura honesta desta rota: ${coverage.active.length} de 5 domínios com estação ativa`,
    coverage.noOpportunity.length ? `sem oportunidade: ${coverage.noOpportunity.map((d) => circuitoDomainLabels[d]).join(", ")}` : "",
    coverage.awaitingDecision.length ? `aguardando decisão clínica: ${coverage.awaitingDecision.map((d) => circuitoDomainLabels[d]).join(", ")}` : "",
  ].filter(Boolean).join(" · ");
  lines.push(coverage.notEvaluated.length
    ? `${coverageLine}. Domínio sem estação ativa não foi avaliado nesta sessão.`
    : `${coverageLine}.`);
  for (const entry of buildDomainMap(session)) {
    lines.push("", `## ${entry.label} (tempo planejado: ${entry.plannedMinutes} min)`);
    lines.push("Demonstrado:");
    lines.push(...(entry.demonstrated.length
      ? entry.demonstrated.flatMap((d) => d.scene
        ? [`- ${d.title} (${d.scene.source}): ${d.outcome.toLowerCase()} · compreensão da cena: ${d.scene.comprehension}${d.scene.literal ? ` · resposta literal: “${d.scene.literal}”` : ""}${d.note ? ` — observação: ${d.note}` : ""}`, `  Leitura registrada da cena: ${d.scene.reading}`]
        : [`- ${d.title}: ${d.outcome.toLowerCase()}${d.medium ? ` · meio usado: ${d.medium} (sem equivalência automática entre meios)` : ""}${d.note ? ` — nota: ${d.note}` : ""}`])
      : ["- Nada registrado como demonstrado nesta sessão."]));
    lines.push("Não demonstrado nesta oportunidade:");
    lines.push(...(entry.notDemonstrated.length
      ? entry.notDemonstrated.flatMap((d) => d.scene
        ? [`- ${d.title} (${d.scene.source}): compreensão da cena: ${d.scene.comprehension}${d.scene.literal ? ` · resposta literal: “${d.scene.literal}”` : ""}${d.note ? ` — observação: ${d.note}` : ""}`, `  Leitura registrada da cena: ${d.scene.reading}`]
        : [`- ${d.title}${d.medium ? ` · meio usado: ${d.medium}` : ""}${d.note ? ` — nota: ${d.note}` : ""}`])
      : ["- Nenhum registro nesta categoria."]));
    if (entry.refused.length) lines.push(`Recusou (respeitado): ${entry.refused.join("; ")}.`);
    if (entry.presentedNoRecord.length) {
      lines.push("Apresentada sem registro:");
      lines.push(...entry.presentedNoRecord.map((title) => `- ${title}`));
    }
    if (entry.visitedNoRecord.length) {
      lines.push("Visitada sem registro:");
      lines.push(...entry.visitedNoRecord.map((title) => `- ${title}`));
    }
    if (entry.notVisited.length) {
      lines.push("Não visitada/não alcançada:");
      lines.push(...entry.notVisited.map((title) => `- ${title}`));
    }
    lines.push("Sem oportunidade:");
    lines.push(...(entry.noOpportunity.length
      ? entry.noOpportunity.map((d) => `- ${d.title}: ${d.reason}`)
      : ["- Nenhuma estação sem oportunidade."]));
    if (entry.awaitingDecision.length) {
      lines.push("Lacuna para a próxima sessão / decisão clínica:");
      lines.push(...entry.awaitingDecision.map((reason) => `- ${reason}`));
    }
    if (entry.adaptations.length) {
      lines.push("Adaptações da rota (regra e motivo):");
      lines.push(...entry.adaptations.map((a) => `- ${a.rule}: ${a.reason} ${a.suggestion}`));
    }
  }
  return lines.join("\n");
}

// ------------------------------------------------------- resumo e matriz

/**
 * Resumo legível da sessão: uma linha por domínio, em linguagem direta,
 * para leitura rápida do médico antes do mapa completo. Sem escore,
 * sem classificação e sem conclusão automática.
 */
export function renderSessionSummaryText(session: CircuitoSession): string {
  const { route } = session;
  const coverage = routeCoverage(route);
  const lines: string[] = [
    `Resumo da sessão — ${route.band} (${route.months} meses) · ${route.plannedMinutes} min planejados · cobertura: ${coverage.active.length} de 5 domínios com estação ativa`,
  ];
  // Estados de visita (PR1): o resumo não pode contradizer o mapa — estação
  // sem desfecho é contada pelo estado real (apresentada/visitada/não
  // visitada), nunca como ausência de habilidade. Detalhes no mapa abaixo.
  const visitCounts = { presented: 0, visited: 0, notVisited: 0 };
  for (const entry of buildDomainMap(session)) {
    visitCounts.presented += entry.presentedNoRecord.length;
    visitCounts.visited += entry.visitedNoRecord.length;
    visitCounts.notVisited += entry.notVisited.length;
  }
  if (visitCounts.presented + visitCounts.visited + visitCounts.notVisited > 0) {
    lines.push(
      `Sem desfecho registrado: ${visitCounts.presented} apresentada(s), ${visitCounts.visited} visitada(s) e ${visitCounts.notVisited} não visitada(s) — detalhes no mapa.`,
    );
  }
  for (const entry of buildDomainMap(session)) {
    if (entry.awaitingDecision.length && !entry.demonstrated.length && !entry.notDemonstrated.length && !entry.noOpportunity.length) {
      lines.push(`${entry.label}: não avaliado nesta sessão (aguardando decisão clínica)`);
      continue;
    }
    const parts: string[] = [];
    if (entry.demonstrated.length) {
      parts.push(`demonstrou ${entry.demonstrated.map((d) => d.scene
        ? `${d.title} (cena de pragmática: ${d.scene.comprehension.toLowerCase()})`
        : `${d.title} (${d.outcome.replace(/^Demonstrou /, "").toLowerCase()})`).join("; ")}`);
    }
    if (entry.notDemonstrated.length) {
      parts.push(`não demonstrou nesta oportunidade ${entry.notDemonstrated.map((d) => d.title).join("; ")}`);
    }
    if (entry.refused.length) parts.push(`recusou (respeitado): ${entry.refused.join("; ")}`);
    if (entry.noOpportunity.length) {
      parts.push(`sem oportunidade: ${entry.noOpportunity.map((d) => d.title).join("; ")}`);
    }
    lines.push(`${entry.label}: ${parts.length ? parts.join(" · ") : "sem registro nesta sessão"}`);
  }
  return lines.join("\n");
}

/**
 * Próxima ação evidente no painel da assistente: derivada só do estado real
 * da sessão (pausa, apresentação, registro, posição na fila) — a assistente
 * não precisa decorar o fluxo. Nunca sugere insistir após recusa: estação
 * registrada, qualquer que seja o desfecho, libera o avanço.
 */
export function nextActionHint(
  session: CircuitoSession, orderedActive: CircuitoStation[], index: number,
): string {
  if (session.runningSince === null) {
    return "Sessão em pausa — o relógio está congelado. Próxima ação: retomar do mesmo ponto quando houver clima; nada do que foi registrado se perde.";
  }
  const current = orderedActive[index];
  if (!current) return "Próxima ação: encerrar e revisar o mapa para o médico.";
  const record = session.records[current.id];
  if (!record) {
    return session.presented.includes(current.id)
      ? `Próxima ação: registrar o desfecho de “${current.title}” (o que aconteceu e o apoio usado), em até 3 toques.`
      : `Próxima ação: apresentar “${current.title}” (preparar → dizer → observar) e registrar o desfecho em até 3 toques. Se faltar material ou houver recusa, registre o motivo e siga — nada se perde.`;
  }
  const next = orderedActive[index + 1];
  return next
    ? `Registrado. Próxima ação: avançar para “${next.title}”.`
    : "Última estação registrada. Próxima ação: encerrar e revisar o mapa para o médico.";
}

/**
 * Revisão de uma página para o médico, por domínio: cobertura prevista ×
 * oferecida × observada, o que fez sozinho, o que fez com cada tipo de
 * apoio, o que não demonstrou nesta oportunidade, recusas respeitadas e o
 * que não pôde ser observado — com o motivo. Exemplo concreto = a nota
 * literal da estação, quando a assistente escreveu uma. Sem escore, sem
 * conclusão automática e sem transformar ausência de observação em
 * ausência de habilidade.
 */
export function renderDoctorReviewText(session: CircuitoSession): string {
  const lines: string[] = [
    `Revisão para o médico — ${session.route.band} (${session.route.months} meses) · ${session.route.plannedMinutes} min planejados`,
    "Mapa descritivo da sessão: não pontua, não conclui e não substitui o exame clínico.",
  ];
  for (const entry of buildDomainMap(session)) {
    const domainStations = session.route.stations.filter((s) => s.domain === entry.domain);
    const prevista = domainStations.filter((s) => s.status === "ativa").length;
    const oferecida = domainStations.filter((s) => session.presented.includes(s.id)).length;
    const observada = entry.demonstrated.length + entry.notDemonstrated.length;
    lines.push("");
    lines.push(`${entry.label} — cobertura: prevista ${prevista} · oferecida ${oferecida} · observada ${observada}`);
    const solo = entry.demonstrated.filter((d) => d.outcome === "Demonstrou espontaneamente");
    const supported = entry.demonstrated.filter((d) => d.outcome !== "Demonstrou espontaneamente");
    if (solo.length) lines.push(`  Fez sozinho: ${solo.map((d) => d.title).join("; ")}`);
    for (const d of supported) {
      const support = d.outcome.replace(/^Demonstrou /, "");
      lines.push(`  Fez ${support.charAt(0).toLowerCase()}${support.slice(1)}: ${d.title}`);
    }
    if (entry.notDemonstrated.length) {
      lines.push(`  Não demonstrou nesta oportunidade: ${entry.notDemonstrated.map((d) => d.title).join("; ")}`);
    }
    if (entry.refused.length) lines.push(`  Recusou (respeitado): ${entry.refused.join("; ")}`);
    const notObserved: string[] = [
      ...entry.noOpportunity.map((d) => `${d.title} — ${d.reason}`),
      ...entry.presentedNoRecord.map((title) => `${title} — apresentada, sem desfecho registrado`),
      ...entry.visitedNoRecord.map((title) => `${title} — cartão aberto, sem apresentação nesta sessão`),
      ...entry.notVisited.map((title) => `${title} — não alcançada nesta sessão`),
      ...entry.awaitingDecision.map((reason) => reason),
    ];
    if (notObserved.length) lines.push(`  Não pôde ser observado: ${notObserved.join("; ")}`);
    const examples = [...entry.demonstrated, ...entry.notDemonstrated].filter((d) => d.note.trim());
    for (const d of examples) lines.push(`  Exemplo concreto (${d.title}): “${d.note}”`);
    for (const adaptation of entry.adaptations) {
      lines.push(`  Adaptação feita: ${adaptation.reason} ${adaptation.suggestion}`);
    }
    const watch: string[] = [];
    if (entry.notDemonstrated.length) {
      watch.push(`reobservar ${entry.notDemonstrated.map((d) => d.title).join(", ")} em outra oportunidade`);
    }
    if (entry.presentedNoRecord.length || entry.visitedNoRecord.length || entry.notVisited.length) {
      watch.push("estações oferecidas/abertas sem desfecho seguem pendentes de observação — ausência de registro não é ausência de habilidade");
    }
    if (entry.noOpportunity.length) watch.push("domínio ficou sem oportunidade hoje pelo motivo declarado acima");
    if (watch.length) lines.push(`  Vale observar depois: ${watch.join("; ")}.`);
    if (!prevista && !entry.awaitingDecision.length) lines.push("  Sem estação prevista para este domínio nesta faixa.");
  }
  return lines.join("\n");
}

export type CircuitoMatrixCell = { status: CircuitoStationStatus; titles: string[] };
export type CircuitoMatrixRow = {
  band: string;
  representativeMonths: number;
  plannedMinutes: number;
  cells: Record<CircuitoDomain, CircuitoMatrixCell>;
};

/** Idade representativa (primeiro mês) de cada uma das 17 faixas da Amanda. */
const CIRCUITO_BAND_SAMPLES: readonly { band: string; months: number; neonatal?: NeonatalBand }[] = [
  { band: "Nascimento a 27 dias", months: 0, neonatal: "early" },
  { band: "28 dias a 2 meses", months: 1 },
  { band: "3 a 5 meses", months: 3 },
  { band: "6 a 8 meses", months: 6 },
  { band: "9 a 11 meses", months: 9 },
  { band: "12 a 14 meses", months: 12 },
  { band: "15 a 17 meses", months: 15 },
  { band: "18 a 23 meses", months: 18 },
  { band: "2 anos", months: 24 },
  { band: "3 anos", months: 36 },
  { band: "4 anos", months: 48 },
  { band: "5 anos", months: 60 },
  { band: "6 a 8 anos", months: 72 },
  { band: "9 a 11 anos", months: 108 },
  { band: "12 a 14 anos", months: 144 },
  { band: "15 a 17 anos", months: 180 },
  { band: "18 a 19 anos", months: 216 },
];

/**
 * Matriz 17 faixas × 5 domínios gerada do motor de rota (buildRoute) —
 * a função que a documentação do circuito cita como fonte da matriz.
 * Célula ativa lista título e origem das estações; lacuna não inventa título.
 */
export function circuitMatrix(): CircuitoMatrixRow[] {
  return CIRCUITO_BAND_SAMPLES.map(({ band, months, neonatal }) => {
    const route = buildRoute({ months, neonatal: neonatal ?? "" });
    const cells = {} as Record<CircuitoDomain, CircuitoMatrixCell>;
    for (const domain of CIRCUITO_DOMAINS) {
      const stations = route?.stations.filter((s) => s.domain === domain) ?? [];
      const active = stations.filter((s) => s.status === "ativa");
      if (active.length) {
        cells[domain] = { status: "ativa", titles: active.map((s) => `${s.title} (${s.source})`) };
      } else if (stations.some((s) => s.status === "sem-oportunidade")) {
        cells[domain] = { status: "sem-oportunidade", titles: stations.filter((s) => s.status === "sem-oportunidade").map((s) => `${s.title} (${s.source})`) };
      } else {
        cells[domain] = { status: "aguardando-decisao", titles: [] };
      }
    }
    return { band, representativeMonths: months, plannedMinutes: route?.plannedMinutes ?? 0, cells };
  });
}

/** Tabela markdown da matriz, no mesmo formato de docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md. */
export function renderMatrixText(): string {
  const header = "| Faixa | Minutos ativos | Linguagem | Interação social | Cognição/conhecimento | Motricidade grossa | Motricidade fina |";
  const separator = "|---|---:|---|---|---|---|---|";
  const cellText = (cell: CircuitoMatrixCell) =>
    cell.status === "aguardando-decisao" ? "Aguardando decisão clínica" : cell.titles.join("; ");
  const rows = circuitMatrix().map((row) =>
    `| ${row.band} | ${row.plannedMinutes} | ${CIRCUITO_DOMAINS.map((d) => cellText(row.cells[d])).join(" | ")} |`);
  return [header, separator, ...rows].join("\n");
}
