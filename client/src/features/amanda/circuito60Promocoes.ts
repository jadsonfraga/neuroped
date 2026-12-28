/**
 * Promoções aprovadas (Dr. Jadson, 2026-12-14: "EU APROVO TUDO") — itens que a
 * curadoria listava como CONDENSADOS viram estações da Fase Sala do motor de
 * dois blocos, sem tocar na rota clássica:
 *
 * 1. Grupos condensados do banco de Testes Cognitivos por Faixa Etária,
 *    agrupados por área/demanda REAL (curadoria60: classifyCognitiveItem /
 *    cognitiveItemDemand — sequência não é visual, rima não é leitura).
 *    A estação é aplicada abrindo o módulo cognitivo da clínica e registrando
 *    o desfecho no circuito (apresentação confirmada fora da tela infantil do
 *    circuito; o estímulo vive no módulo de origem).
 * 2. Alternativas de substituição da Amanda (amandaSwaps: DIRECT-5, EON e
 *    prancha ilustrada fora da rota sorteada), construídas com o MESMO
 *    construtor da rota clássica (stationFromAmandaStep).
 *
 * Cada promoção carrega fase "sala". ATUALIZAÇÃO 2026-12-15: por decisão
 * expressa do Dr. Jadson (17:50 -03, "RELIGUE TUDO MESMO QUE PASSE DE 60
 * MINUTOS"), o motor de dois blocos chama promotionsFor SEM teto de
 * orçamento — as promoções são oferecidas integralmente na Sala, junto com
 * as cenas, e um eventual estouro do bloco aparece no total real do painel,
 * sem truncamento silencioso. O parâmetro de orçamento de promotionsFor
 * permanece para uso direto/testes. A enumeração completa por faixa está em
 * docs/clinical/AMANDA60_PROMOCOES.md, gerada desta mesma fonte.
 * Cenas pragmáticas NÃO viram estação aqui: elas entram no circuito pela
 * integração própria das cenas animadas; este módulo cobre só condensados
 * e substituições — nada é fingido.
 */
import {
  defaultCircuitoResources, stationFromStep as stationFromAmandaStep,
  type CircuitoDomain, type CircuitoResources, type CircuitoRouteInput, type CircuitoStation,
} from "./circuito60";
import {
  classifyCognitiveItem, cognitiveItemDemand, type CuradoriaArea,
} from "./curadoria60";
import { itemsFor, type CognitiveDomain } from "../cognitive-age/bank";
import { amandaSwaps, prepareAmandaPlan } from "./plan";

const COGNITIVE_DOMAINS: readonly CognitiveDomain[] = ["visual", "leitura", "escrita", "aritmetica"];

const AREA_TO_DOMAIN: Record<CuradoriaArea, CircuitoDomain | null> = {
  "habilidades-gerais": "social",
  "motora": null,
  "linguagem": "linguagem",
  "reconhecimento-visual": null,
  "conhecimentos-gerais": "cognicao",
  "leitura": "cognicao",
  "escrita": "cognicao",
  "aritmetica": "cognicao",
  "comportamento": null,
};

export type Promotion = CircuitoStation & { origin: string };

function cognitivePromotions(months: number): Promotion[] {
  const age = Math.floor(months / 12);
  if (age < 2 || age > 19) return [];
  const groups = new Map<string, { area: CuradoriaArea; demand: string; prompts: string[] }>();
  for (const domain of COGNITIVE_DOMAINS) {
    for (const item of itemsFor(age, domain)) {
      const area = classifyCognitiveItem(domain, item, age);
      const demand = cognitiveItemDemand(domain, item);
      const key = `${area}::${demand}`;
      const group = groups.get(key) ?? { area, demand, prompts: [] };
      group.prompts.push(item.prompt);
      groups.set(key, group);
    }
  }
  // Só grupos que a curadoria marcaria como condensados NESTA área: os itens
  // cuja área de demanda difere do rótulo do banco já nascem promovidos para a
  // área certa; grupos da própria área do banco também são condensados hoje.
  return [...groups.entries()].map(([key, group]) => ({
    id: `promo-cog-${key.replace(/[^a-z0-9]+/gi, "-")}`,
    domain: AREA_TO_DOMAIN[group.area],
    title: `Banco cognitivo — ${group.prompts.length} ${group.prompts.length === 1 ? "item" : "itens"} (${group.area})`,
    source: "Testes Cognitivos por Faixa Etária · promoção aprovada (condensado → estação da Sala)",
    minutes: 3,
    maxMinutes: 5,
    mode: "tablet" as const,
    childScreen: false,
    prompt: "Abra o módulo de Testes Cognitivos por Faixa Etária nesta faixa e apresente os itens listados, um de cada vez, sem corrigir nem antecipar respostas.",
    observe: `Itens do grupo: ${group.prompts.join(" · ")}. Registre o desfecho pelo que foi observado no conjunto, com o apoio usado; a demanda registrada é "${group.demand}", não o rótulo do banco.`,
    limit: "Sem escore, sem soma de acertos e sem comparar com norma: o banco é observacional nesta rota. Se o módulo não estiver disponível, registrar sem oportunidade.",
    setup: "Tablet da clínica com o módulo cognitivo aberto na faixa da criança/jovem.",
    material: "Tablet (módulo de Testes Cognitivos por Faixa Etária)",
    needsMaterialBox: false,
    essential: false,
    skippable: true,
    status: "ativa" as const,
    phase: "sala" as const,
    origin: "banco-cognitivo",
  }));
}

function swapPromotions(months: number, resources: CircuitoResources): Promotion[] {
  const { plan } = prepareAmandaPlan(String(months), "", undefined, "circuito");
  if (!plan) return [];
  return amandaSwaps(plan).map((swap) => {
    const station = stationFromAmandaStep(swap.alternative, months, resources);
    return {
      ...station,
      id: `${station.id}-promo`,
      source: `${station.source} · promoção aprovada (substituição fora da rota → estação da Sala)`,
      phase: "sala" as const,
      origin: "substituicao-amanda",
    };
  });
}

/**
 * Promoções da Fase Sala para a idade, na ordem: substituições da Amanda,
 * depois grupos do banco cognitivo; cortadas pelo teto de minutos informado
 * (o motor de dois blocos passa Infinity desde a decisão de 2026-12-15:
 * nenhuma promoção é bloqueada por orçamento na Sala).
 */
export function promotionsFor(input: CircuitoRouteInput, budgetMinutes: number): Promotion[] {
  const resources: CircuitoResources = { ...defaultCircuitoResources, ...input.resources };
  const all = [...swapPromotions(input.months, resources), ...cognitivePromotions(input.months)];
  const selected: Promotion[] = [];
  let used = 0;
  for (const promotion of all) {
    if (used + promotion.minutes > budgetMinutes) continue;
    selected.push(promotion);
    used += promotion.minutes;
  }
  return selected;
}
