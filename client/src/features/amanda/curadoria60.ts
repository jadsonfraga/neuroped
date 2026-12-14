/**
 * Curadoria Amanda 60 — camada de leitura e reorganização do conteúdo que JÁ
 * existe no app, nas 19 faixas anuais (2–20 anos) × 9 áreas pedidas pelo
 * Dr. Jadson (2026-12-14). Nada aqui cria atividade clínica: esta camada lê a
 * rota do Circuito Amanda 60 (plan.ts + circuito60.ts), as substituições já
 * existentes (amandaSwaps) e os bancos já publicados no app (Testes Cognitivos
 * por Faixa Etária, DIRECT-5, EON Digital, cenas pragmáticas do Social Mind),
 * e classifica cada item pela ATIVIDADE DE ORIGEM — nunca pelo material, pelo
 * slot ou pela via de resposta (desenhar não vira motora; missão de linguagem
 * não vira interação social).
 *
 * Área sem conteúdo existente é LACUNA declarada, aguardando decisão clínica
 * do Dr. Jadson — nunca preenchida com roteiro inventado. Itens de outros
 * módulos entram como "condensados" (referência de cobertura do próprio app,
 * fora da rota padrão da sessão), para o médico decidir promoções futuras.
 * Sem escore, norma, percentil, corte, classificação ou idade equivalente.
 */
import { buildRoute, type CircuitoStation } from "./circuito60";
import { amandaSwaps, prepareAmandaPlan, type AmandaStep } from "./plan";
import {
  COGNITIVE_DOMAINS, domainLabel, itemsFor,
  type CognitiveDomain, type CognitiveItem,
} from "../cognitive-age/bank";
import { tasksForDirect5Age, type Task } from "../direct5/bank";
import { eonMissionsForAge, eonAgeForMonths, type EonMission } from "../eon-digital/protocol";
import { pragmaticScenesForAge } from "../social-mind/pragmaticScenes";

export const CURADORIA_VERSION = "Curadoria Amanda 60 · leitura do conteúdo existente · 2026-12-14";

export const CURADORIA_AREAS = [
  "habilidades-gerais", "motora", "linguagem", "reconhecimento-visual",
  "conhecimentos-gerais", "leitura", "escrita", "aritmetica", "comportamento",
] as const;
export type CuradoriaArea = (typeof CURADORIA_AREAS)[number];
export const curadoriaAreaLabels: Record<CuradoriaArea, string> = {
  "habilidades-gerais": "Habilidades gerais",
  motora: "Motora",
  linguagem: "Linguagem",
  "reconhecimento-visual": "Reconhecimento visual",
  "conhecimentos-gerais": "Conhecimentos gerais",
  leitura: "Leitura",
  escrita: "Escrita",
  aritmetica: "Aritmética",
  comportamento: "Comportamento",
};

export type AnnualBand = {
  anos: number; minMonths: number; maxMonths: number; label: string;
  /** false quando o app não tem rota para a faixa (hoje: 20 anos, teto de 239 meses). */
  supported: boolean;
};
export const ANNUAL_BANDS: readonly AnnualBand[] = Array.from({ length: 19 }, (_, i) => {
  const anos = i + 2;
  const minMonths = anos * 12;
  return {
    anos, minMonths, maxMonths: minMonths + 11,
    label: `${anos} anos`,
    supported: minMonths <= 239,
  };
});
export function annualBandForMonths(months: number): AnnualBand | null {
  if (!Number.isInteger(months) || months < 24) return null;
  const band = ANNUAL_BANDS.find(b => months >= b.minMonths && months <= b.maxMonths);
  // Faixa sem suporte no app (20 anos, acima do teto de 239 meses) não é
  // devolvida como faixa utilizável; buildCuradoria a trata como lacuna.
  return band && band.supported ? band : null;
}

export type CuradoriaAreaStatus =
  | "coberta"             // estação ativa na rota padrão da Amanda 60
  | "via-substituicao"    // só pela substituição de etapa que já existe (amandaSwaps)
  | "coberta-condensada"  // conteúdo do próprio app, fora da rota padrão (bancos/módulos)
  | "transversal"         // observado durante toda a sessão (comportamento)
  | "lacuna"              // nada no app para esta área nesta faixa — decisão clínica
  | "nao-se-aplica";      // demanda não pertence a esta faixa (ex.: escrita aos 2–4)

export type CuradoriaStationRef = {
  title: string;
  source: string;
  /** Estação ativa da rota padrão do Circuito Amanda 60. */
  inRoute: boolean;
  /** Entra trocando uma etapa, pela substituição que já existe. */
  viaSwap: boolean;
  /** Conteúdo de outro módulo/banco do app, condensado como referência. */
  condensed: boolean;
};
export type CuradoriaAreaCoverage = {
  area: CuradoriaArea; label: string; status: CuradoriaAreaStatus;
  stations: CuradoriaStationRef[]; note?: string;
};
export type Curadoria = {
  months: number; band: AnnualBand; supported: boolean;
  routeBand: string | null;
  areas: CuradoriaAreaCoverage[];
  routeStations: CircuitoStation[];
};

const statusText: Record<CuradoriaAreaStatus, string> = {
  coberta: "coberta na rota",
  "via-substituicao": "coberta só por substituição existente",
  "coberta-condensada": "coberta por conteúdo condensado de outro módulo do app",
  transversal: "observação transversal da sessão",
  lacuna: "LACUNA — aguardando decisão clínica",
  "nao-se-aplica": "não se aplica nesta faixa",
};

/**
 * Classificação de um item do banco de Testes Cognitivos pela DEMANDA REAL do
 * item (o próprio banco rotula leitura <6 como "Fala e linguagem" e escrita <6
 * como "Letras e formas" — domainLabel em cognitive-age/bank.ts):
 * - "leitura" com fala de nomeação antes dos 6 anos é linguagem (nomeação);
 * - "escrita" sem montar palavra (toque na letra/forma) é reconhecimento;
 *   nomear letra é leitura de letras; montar palavra (build) é escrita.
 */
export function classifyCognitiveItem(domain: CognitiveDomain, item: CognitiveItem, ageYears: number): CuradoriaArea {
  if (domain === "visual") return "reconhecimento-visual";
  if (domain === "aritmetica") return "aritmetica";
  if (domain === "leitura") return item.kind === "say" && ageYears < 6 ? "linguagem" : "leitura";
  // domain === "escrita"
  if (item.kind === "build") return "escrita";
  if (item.kind === "say") return "leitura";
  return ageYears >= 6 ? "escrita" : "reconhecimento-visual";
}

const eonArea: Record<string, CuradoriaArea> = {
  "interação social": "habilidades-gerais",
  "atenção compartilhada": "habilidades-gerais",
  "cognição social e simbolismo": "habilidades-gerais",
  "comunicação funcional": "linguagem",
  linguagem: "linguagem",
  "coordenação visuomotora": "motora",
  "cognição e resolução de problemas": "conhecimentos-gerais",
  flexibilidade: "conhecimentos-gerais",
};
const directArea: Record<Task["domain"], CuradoriaArea> = {
  Motricidade: "motora",
  Social: "habilidades-gerais",
  Cognição: "conhecimentos-gerais",
  "Linguagem verbal": "linguagem",
  "Comunicação não verbal": "linguagem",
};

/** Áreas de uma estação da rota, sempre pela atividade de origem. */
function stationAreas(station: CircuitoStation, planDomain: AmandaStep["domain"]): CuradoriaArea[] {
  const areas = new Set<CuradoriaArea>();
  if (station.id === "warmup" || station.id === "start") areas.add("habilidades-gerais");
  if (station.source === "Observação Motora" || station.domain === "motor-grosso" || station.domain === "motor-fino") areas.add("motora");
  if (station.domain === "social") areas.add("habilidades-gerais");
  if (station.domain === "linguagem") areas.add("linguagem");
  if (station.domain === "cognicao") {
    if (station.id === "quantity" || station.id === "numeral") areas.add("aritmetica");
    else if (station.id === "learning") areas.add("leitura");
    else areas.add("conhecimentos-gerais");
  }
  if (station.source.startsWith("Reconhecimento Visual")) areas.add("reconhecimento-visual");
  if (station.id === "direct") areas.add("conhecimentos-gerais");
  if (station.id === "learning") areas.add("leitura");
  if (station.id === "quantity" || station.id === "numeral") areas.add("aritmetica");
  // O Circuito agrega `visual` e parte de `motor` como domínio nulo; a
  // curadoria restaura a origem registrada no plano Amanda (ex.: "Uma mão
  // perto do rosto" é visual; "Pés no campo de visão" é motor).
  if (areas.size === 0 && planDomain === "visual") areas.add("reconhecimento-visual");
  if (areas.size === 0 && planDomain === "motor") areas.add("motora");
  if (areas.size === 0 && planDomain === "interacao") areas.add("habilidades-gerais");
  if (areas.size === 0 && planDomain === "linguagem") areas.add("linguagem");
  if (areas.size === 0 && planDomain === "aprendizagem") areas.add("conhecimentos-gerais");
  if (areas.size === 0 && planDomain === "raciocinio") areas.add("conhecimentos-gerais");
  return [...areas];
}

function swapAreas(step: AmandaStep): CuradoriaArea[] {
  if (step.directTask) return [directArea[step.directTask.domain]];
  if (step.mission) return [eonArea[step.mission.domain] ?? "habilidades-gerais"];
  if (step.source.startsWith("Reconhecimento Visual")) return ["reconhecimento-visual"];
  return [];
}

export function buildCuradoria(months: number): Curadoria | null {
  if (!Number.isInteger(months) || months < 24) return null;
  const band = months <= 239
    ? annualBandForMonths(months)
    : ANNUAL_BANDS[ANNUAL_BANDS.length - 1];
  if (!band) return null;
  const byArea = new Map<CuradoriaArea, CuradoriaStationRef[]>();
  const push = (area: CuradoriaArea, ref: CuradoriaStationRef) => {
    const list = byArea.get(area) ?? [];
    if (!list.some(s => s.source === ref.source && s.title === ref.title)) list.push(ref);
    byArea.set(area, list);
  };

  let routeStations: CircuitoStation[] = [];
  let routeBand: string | null = null;
  if (band.supported) {
    const route = buildRoute({ months });
    const { plan } = prepareAmandaPlan(String(months));
    if (route && plan) {
      routeBand = route.band;
      routeStations = route.stations;
      const planDomainById = new Map(plan.steps.map(s => [s.id, s.domain]));
      for (const station of route.stations) {
        if (station.status !== "ativa") continue;
        for (const area of stationAreas(station, planDomainById.get(station.id))) {
          push(area, { title: station.title, source: station.source, inRoute: true, viaSwap: false, condensed: false });
        }
      }
      for (const swap of amandaSwaps(plan)) {
        for (const area of swapAreas(swap.alternative)) {
          push(area, { title: swap.alternative.title, source: swap.alternative.source, inRoute: false, viaSwap: true, condensed: false });
        }
      }
    }

    // — Condensados: conteúdo que já existe no app, fora da rota padrão —
    const age = band.anos;
    if (age <= 19) {
      // Testes Cognitivos por Faixa Etária (cognitive-age/bank): 4 itens por
      // domínio e idade, classificados pela demanda real do item.
      const seenCognitive = new Set<string>();
      for (const domain of COGNITIVE_DOMAINS) {
        const items = itemsFor(age, domain);
        const groups = new Map<CuradoriaArea, CognitiveItem[]>();
        for (const item of items) {
          const a = classifyCognitiveItem(domain, item, age);
          groups.set(a, [...(groups.get(a) ?? []), item]);
        }
        for (const [a, group] of groups) {
          const key = `${a}::${domain}`;
          if (seenCognitive.has(key)) continue;
          seenCognitive.add(key);
          push(a, {
            title: `${domainLabel(domain, age)} — ${group.length} ${group.length === 1 ? "item" : "itens"} do banco (ex.: ${group[0].prompt})`,
            source: "Testes Cognitivos por Faixa Etária", inRoute: false, viaSwap: false, condensed: true,
          });
        }
      }
    }
    const eonAge = eonAgeForMonths(months);
    if (eonAge) {
      // DIRECT-5: o banco tem 10 tarefas por idade (2–5); a rota usa 1 + 1 troca.
      const usedDirect = new Set<string>();
      const { plan } = prepareAmandaPlan(String(months));
      plan?.steps.forEach(s => { if (s.directTask) usedDirect.add(s.directTask.id); });
      if (plan) for (const swap of amandaSwaps(plan)) {
        if (swap.alternative.directTask) usedDirect.add(swap.alternative.directTask.id);
      }
      const byDirectArea = new Map<CuradoriaArea, Task[]>();
      for (const task of tasksForDirect5Age(months)) {
        if (usedDirect.has(task.id)) continue;
        const a = directArea[task.domain];
        byDirectArea.set(a, [...(byDirectArea.get(a) ?? []), task]);
      }
      for (const [a, tasks] of byDirectArea) {
        push(a, {
          title: `${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"} do banco DIRECT-5 fora da rota (ex.: ${tasks[0].title})`,
          source: "DIRECT-5", inRoute: false, viaSwap: false, condensed: true,
        });
      }
      // EON Digital: 8 missões por idade (2–5); a rota usa 1 + 1 troca.
      const usedMissions = new Set<string>();
      plan?.steps.forEach(s => { if (s.mission) usedMissions.add(s.mission.id); });
      if (plan) for (const swap of amandaSwaps(plan)) {
        if (swap.alternative.mission) usedMissions.add(swap.alternative.mission.id);
      }
      const byEonArea = new Map<CuradoriaArea, EonMission[]>();
      for (const mission of eonMissionsForAge(eonAge)) {
        if (usedMissions.has(mission.id)) continue;
        const a = eonArea[mission.domain] ?? "habilidades-gerais";
        byEonArea.set(a, [...(byEonArea.get(a) ?? []), mission]);
      }
      for (const [a, missions] of byEonArea) {
        push(a, {
          title: `${missions.length} ${missions.length === 1 ? "missão" : "missões"} do banco EON fora da rota (ex.: ${missions[0].title})`,
          source: "EON Digital", inRoute: false, viaSwap: false, condensed: true,
        });
      }
    }
    if (months <= 215) {
      const scenes = pragmaticScenesForAge(months);
      if (scenes.length > 0) {
        push("linguagem", {
          title: `${scenes.length} cenas pragmáticas do banco (ex.: ${scenes[0].title})`,
          source: "Pragmática / Social Mind", inRoute: false, viaSwap: false, condensed: true,
        });
      }
    }
    // Comportamento: transversal — contexto da sessão + botão de episódio.
    push("comportamento", {
      title: "Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante)",
      source: "Circuito Amanda 60 · contexto", inRoute: true, viaSwap: false, condensed: false,
    });
    push("comportamento", {
      title: "Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação)",
      source: "Circuito Amanda 60 · episódio", inRoute: true, viaSwap: false, condensed: false,
    });
  }

  const areas: CuradoriaAreaCoverage[] = CURADORIA_AREAS.map(areaId => {
    const stations = byArea.get(areaId) ?? [];
    let status: CuradoriaAreaStatus;
    let note: string | undefined;
    if (!band.supported) {
      status = "lacuna";
      note = "O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.";
    } else if (areaId === "comportamento") {
      status = "transversal";
    } else if (areaId === "escrita" && band.anos <= 4) {
      status = "nao-se-aplica";
      note = "Escrita formal não pertence a esta faixa: a pré-escrita aparece como traço/marca em Motora e letras em Reconhecimento visual.";
    } else if (areaId === "leitura" && band.anos <= 4 && !stations.some(s => s.inRoute || s.viaSwap)) {
      status = "nao-se-aplica";
      note = "Leitura formal não pertence a esta faixa: os itens de 'leitura' do banco nesta idade são nomeação e contam em Linguagem.";
    } else if (stations.some(s => s.inRoute)) {
      status = "coberta";
    } else if (stations.some(s => s.viaSwap)) {
      status = "via-substituicao";
      note = "A rota padrão desta faixa não traz estação desta área (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe.";
    } else if (stations.some(s => s.condensed)) {
      status = "coberta-condensada";
      note = "Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.";
    } else {
      status = "lacuna";
    }
    if (areaId === "motora" && band.supported) {
      const hasFine = routeStations.some(s => s.status === "ativa" && s.domain === "motor-fino");
      if (!hasFine) note = `${note ? `${note} ` : ""}Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.`;
    }
    if (areaId === "linguagem" && status === "via-substituicao") {
      note = "A rota padrão desta faixa não traz estação de linguagem (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe (DIRECT-5 linguagem).";
    }
    return { area: areaId, label: curadoriaAreaLabels[areaId], status, stations, ...(note ? { note } : {}) };
  });

  return { months, band, supported: band.supported, routeBand, areas, routeStations };
}

export function curadoriaMatrix(): Curadoria[] {
  return ANNUAL_BANDS.map(b => buildCuradoria(b.minMonths)).filter((c): c is Curadoria => c !== null);
}

export function renderCuradoriaText(months: number): string {
  const c = buildCuradoria(months);
  if (!c) return "Curadoria Amanda 60 — idade fora das faixas anuais de 2 a 20 anos.";
  const lines = [
    `Curadoria Amanda 60 — faixa ${c.band.label}${c.routeBand ? ` (banda atual do app: ${c.routeBand})` : ""}`,
    "Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.",
  ];
  for (const a of c.areas) {
    lines.push(`- ${a.label}: ${statusText[a.status]}${a.stations.length ? ` — ${a.stations.map(s => `${s.title} (${s.source}${s.viaSwap ? "; por substituição" : ""}${s.condensed ? "; condensado" : ""})`).join(" · ")}` : ""}`);
    if (a.note) lines.push(`  ${a.note}`);
  }
  return lines.join("\n");
}

export function renderCuradoriaMatrixText(): string {
  return curadoriaMatrix().map(c => renderCuradoriaText(c.band.minMonths)).join("\n\n");
}
