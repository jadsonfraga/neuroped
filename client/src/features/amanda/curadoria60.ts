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
 *
 * Correções de rótulo da auditoria ponta a ponta de 14/12/2026 (não dar
 * cobertura falsa): a abertura/acolhimento da sessão não é oportunidade de
 * interação social e não fecha lacuna social; a faixa de 20 anos é "sem rota"
 * (o app tem atividades 20+ fora da rota, registradas como candidatas a
 * reaproveitamento — nunca como cobertura); precursor fonológico e nomeação
 * de letra não são leitura (decodificação), e cópia de palavra não é escrita
 * autônoma; Motora sai em subcampos grossa/fina e é observação funcional, não
 * exame médico; "Mude a regra" registra demanda de flexibilidade, sem virar
 * prova de conhecimentos gerais (agrupamento aguarda decisão clínica).
 * Piloto do Circuito: decisão do titular, reativação em frente própria,
 * isolamento da tela infantil da PR 1842 preservado.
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
  /** Abertura/acolhimento da sessão: aparece na área, mas NÃO conta como cobertura. */
  opening?: boolean;
  /** Atividade existente fora da rota, candidata a reaproveitamento: NÃO é cobertura. */
  candidate?: boolean;
  /** Demanda real registrada quando ela difere do rótulo da área (flexibilidade, cópia, precursor fonológico, nomeação de letra, decodificação, ditada). */
  demand?: string;
  /** Subcampo motor quando a origem permite separar: grossa ou fina. */
  subfield?: "grossa" | "fina";
};
export type CuradoriaSubarea = { id: "grossa" | "fina"; label: string; status: CuradoriaAreaStatus };
export type CuradoriaAreaCoverage = {
  area: CuradoriaArea; label: string; status: CuradoriaAreaStatus;
  stations: CuradoriaStationRef[]; note?: string;
  /** Só na área Motora: grossa e fina separadas (auditoria 14/12). */
  subareas?: CuradoriaSubarea[];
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

export type CognitiveDemand =
  | "precursor-fonologico"  // rima, som inicial, sílabas — pré-alfabetização, não é leitura
  | "nomeacao-letra"        // nomear/reconhecer letra — não é decodificação
  | "decodificacao"         // ler palavra/frase/texto
  | "copia"                 // copiar palavra do modelo — transcrição, não é escrita autônoma
  | "ditada"                // escrever palavra ditada (build)
  | "composicao"            // montar palavra (build) sem ser cópia nem ditada
  | "nomeacao"              // nomear objeto/cor/figura em voz alta
  | "descobrir-regra"       // sequência/padrão: exige descobrir a regra — não é reconhecimento visual
  | "categorizacao"         // excluir o que não pertence ao grupo — conhecimento semântico, não pareamento visual
  | "raciocinio-verbal"     // analogia, oposto, lógica verbal — não é reconhecimento visual
  | "outra";

/** Demanda real de um item do banco cognitivo, lida do enunciado e do tipo. */
export function cognitiveItemDemand(domain: CognitiveDomain, item: CognitiveItem): CognitiveDemand {
  const p = item.prompt;
  if (domain === "visual") {
    // O rótulo "visual" do banco mistura pareamento genuíno com itens cuja
    // demanda real é descobrir uma regra, categorizar ou raciocinar com
    // palavras — usar números/figuras na tela não os torna reconhecimento
    // visual (especificação "Reaproveitar, Completar e Provar", §2).
    // Reconhecimento visual genuíno = parear/igualar, discriminar cor/forma
    // mostrada, contar formas NESTA figura, ler o relógio mostrado.
    if (/igual|está faltando|toque n[oa] |quantos (triângulos|quadrados)|que horas marca|que cor é esta/i.test(p)) return "outra";
    if (/vem depois|continua a sequência|sequência|próximo número/i.test(p)) return "descobrir-regra";
    if (/não é |não pertence/i.test(p)) return "categorizacao";
    return "raciocinio-verbal";
  }
  if (domain === "leitura") {
    if (/rima|quantas partes|partes tem|som começa|começa com|sílabas/i.test(p)) return "precursor-fonologico";
    if (/letra/i.test(p)) return "nomeacao-letra";
    if (/leia|ler\b|leitura/i.test(p)) return "decodificacao";
    if (item.kind === "say") return "nomeacao";
    return "decodificacao";
  }
  if (domain === "escrita") {
    if (item.kind === "build" && /copi/i.test(p)) return "copia";
    if (item.kind === "build" && /ditada|escreva/i.test(p)) return "ditada";
    if (item.kind === "build") return "composicao";
    // Identificar UMA letra ≠ aplicar regra ortográfica: "qual frase usa a
    // letra maiúscula corretamente?" é escrita/ortografia, não nomeação.
    if (/qual é a letra|que letra é esta|toque na letra|qual destas é a letra|letra inicial/i.test(p)) return "nomeacao-letra";
    return "outra";
  }
  return "outra";
}

/**
 * Classificação de um item do banco de Testes Cognitivos pela DEMANDA REAL do
 * item (o próprio banco rotula leitura <6 como "Fala e linguagem" e escrita <6
 * como "Letras e formas" — domainLabel em cognitive-age/bank.ts), com as
 * separações da auditoria de 14/12:
 * - precursor fonológico (rima, som inicial, sílabas) é linguagem, não leitura;
 * - nomeação/reconhecimento de letra é reconhecimento visual, não decodificação;
 * - nomeação de objetos antes dos 6 anos é linguagem;
 * - cópia de palavra é escrita apenas como transcrição (demanda "copia"
 *   registrada no ref — não é escrita autônoma);
 * - montar palavra sob ditada ou por composição é escrita.
 */
export function classifyCognitiveItem(domain: CognitiveDomain, item: CognitiveItem, ageYears: number): CuradoriaArea {
  if (domain === "visual") {
    // Parear/igualar/discriminar = reconhecimento visual. Descobrir regra de
    // sequência, excluir por categoria semântica e raciocinar com palavras =
    // conhecimentos gerais (a demanda manda, não o rótulo do banco).
    const visualDemand = cognitiveItemDemand(domain, item);
    if (visualDemand === "descobrir-regra" || visualDemand === "categorizacao" || visualDemand === "raciocinio-verbal") {
      return "conhecimentos-gerais";
    }
    return "reconhecimento-visual";
  }
  if (domain === "aritmetica") return "aritmetica";
  const demand = cognitiveItemDemand(domain, item);
  if (domain === "leitura") {
    if (demand === "precursor-fonologico" || demand === "nomeacao") return "linguagem";
    if (demand === "nomeacao-letra") return "reconhecimento-visual";
    return "leitura";
  }
  // domain === "escrita"
  if (demand === "nomeacao-letra") return "reconhecimento-visual";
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
      const planStepById = new Map(plan.steps.map(s => [s.id, s]));
      for (const station of route.stations) {
        if (station.status !== "ativa") continue;
        // Abertura/acolhimento (warmup/start) é registrada na área, mas não
        // conta como cobertura: não é oportunidade de interação social.
        const opening = station.id === "warmup" || station.id === "start";
        // "Mude a regra" (DIRECT-5) tem demanda de flexibilidade cognitiva.
        const directTask = planStepById.get(station.id)?.directTask;
        const demand = directTask?.title === "Mude a regra" ? "flexibilidade" : undefined;
        const subfield = station.domain === "motor-grosso" ? "grossa"
          : station.domain === "motor-fino" ? "fina" : undefined;
        for (const area of stationAreas(station, planDomainById.get(station.id))) {
          push(area, {
            title: station.title, source: station.source, inRoute: true, viaSwap: false, condensed: false,
            ...(opening ? { opening: true } : {}),
            ...(demand ? { demand } : {}),
            ...(area === "motora" && subfield ? { subfield } : {}),
          });
        }
      }
      for (const swap of amandaSwaps(plan)) {
        for (const area of swapAreas(swap.alternative)) {
          const missionDomain = swap.alternative.mission?.domain;
          push(area, {
            title: swap.alternative.title, source: swap.alternative.source, inRoute: false, viaSwap: true, condensed: false,
            ...(missionDomain === "flexibilidade" ? { demand: "flexibilidade" } : {}),
            ...(area === "motora" && missionDomain === "coordenação visuomotora" ? { subfield: "fina" as const } : {}),
          });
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
        // Agrupa por área E demanda: precursor fonológico, nomeação de letra,
        // decodificação e cópia nunca se misturam num mesmo ref de "leitura"
        // ou "escrita" (auditoria 14/12).
        const groups = new Map<string, { area: CuradoriaArea; demand: CognitiveDemand; items: CognitiveItem[] }>();
        for (const item of items) {
          const a = classifyCognitiveItem(domain, item, age);
          const demand = cognitiveItemDemand(domain, item);
          const key = `${a}::${demand}`;
          const g = groups.get(key) ?? { area: a, demand, items: [] };
          g.items.push(item);
          groups.set(key, g);
        }
        for (const [key, group] of groups) {
          const seenKey = `${key}::${domain}`;
          if (seenCognitive.has(seenKey)) continue;
          seenCognitive.add(seenKey);
          push(group.area, {
            title: `${domainLabel(domain, age)} — ${group.items.length} ${group.items.length === 1 ? "item" : "itens"} do banco (ex.: ${group.items[0].prompt})`,
            source: "Testes Cognitivos por Faixa Etária", inRoute: false, viaSwap: false, condensed: true,
            ...(group.demand !== "outra" ? { demand: group.demand } : {}),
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
      const byEonArea = new Map<string, { area: CuradoriaArea; domain: string; missions: EonMission[] }>();
      for (const mission of eonMissionsForAge(eonAge)) {
        if (usedMissions.has(mission.id)) continue;
        const a = eonArea[mission.domain] ?? "habilidades-gerais";
        const key = `${a}::${mission.domain}`;
        const g = byEonArea.get(key) ?? { area: a, domain: mission.domain, missions: [] };
        g.missions.push(mission);
        byEonArea.set(key, g);
      }
      for (const g of byEonArea.values()) {
        push(g.area, {
          title: `${g.missions.length} ${g.missions.length === 1 ? "missão" : "missões"} do banco EON fora da rota (ex.: ${g.missions[0].title})`,
          source: "EON Digital", inRoute: false, viaSwap: false, condensed: true,
          ...(g.domain === "flexibilidade" ? { demand: "flexibilidade" } : {}),
          ...(g.area === "motora" && g.domain === "coordenação visuomotora" ? { subfield: "fina" as const } : {}),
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

  if (!band.supported) {
    // 20 anos é "sem rota", não "inexistente no app": as atividades guiadas
    // 20+ existem (hoje marcadas como público adulto) e ficam registradas
    // como CANDIDATAS a reaproveitamento — nunca como cobertura (auditoria
    // 14/12). Incorporá-las é decisão clínica e estrutural do Dr. Jadson.
    push("habilidades-gerais", {
      title: "Entre Contextos 20+", source: "Atividades Guiadas",
      inRoute: false, viaSwap: false, condensed: false, candidate: true,
    });
    // Lote de 20 anos do Dr. Jadson (2026-12-14): Foco em Ação 20+ pertence a
    // Comportamento (registro de atenção/comportamento), não a Conhecimentos
    // gerais — a área segue o lote aprovado, não o slot da atividade.
    push("comportamento", {
      title: "Foco em Ação 20+", source: "Atividades Guiadas",
      inRoute: false, viaSwap: false, condensed: false, candidate: true,
    });
  }

  const areas: CuradoriaAreaCoverage[] = CURADORIA_AREAS.map(areaId => {
    const stations = byArea.get(areaId) ?? [];
    // A abertura/acolhimento aparece na área, mas não decide o status: não é
    // oportunidade de interação social nem cobertura de área alguma.
    const effective = areaId === "habilidades-gerais" ? stations.filter(s => !s.opening) : stations;
    let status: CuradoriaAreaStatus;
    let note: string | undefined;
    const notes: string[] = [];
    if (!band.supported) {
      status = "lacuna";
      note = "Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.";
    } else if (areaId === "comportamento") {
      status = "transversal";
    } else if (areaId === "escrita" && band.anos <= 4) {
      status = "nao-se-aplica";
      note = "Escrita formal não pertence a esta faixa: a pré-escrita aparece como traço/marca em Motora e letras em Reconhecimento visual.";
    } else if (areaId === "leitura" && band.anos <= 5
      && !effective.some(s => s.inRoute || s.viaSwap || s.demand === "decodificacao")) {
      status = "nao-se-aplica";
      note = "Leitura como decodificação de texto não é demanda desta faixa e não está coberta: o que o app oferece é precursor fonológico (rima, som inicial, sílabas — contado em Linguagem) e nomeação de letras (contada em Reconhecimento visual). Pré-alfabetização é precursor, não leitura demonstrada.";
    } else if (effective.some(s => s.inRoute)) {
      status = "coberta";
    } else if (effective.some(s => s.viaSwap)) {
      status = "via-substituicao";
      note = "A rota padrão desta faixa não traz estação desta área (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe.";
    } else if (effective.some(s => s.condensed)) {
      status = "coberta-condensada";
      note = "Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.";
    } else {
      status = "lacuna";
    }
    if (note) notes.push(note);
    if (areaId === "habilidades-gerais" && band.supported && stations.some(s => s.opening)) {
      notes.push("A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.");
    }
    if (areaId === "conhecimentos-gerais" && band.supported && stations.some(s => s.demand === "flexibilidade")) {
      notes.push("As estações/missões com demanda de flexibilidade cognitiva (ex.: “Mude a regra”, do DIRECT-5) registram essa demanda: sustentam a estação, mas não são prova de conhecimentos gerais — o agrupamento dessa demanda nesta área aguarda decisão clínica do Dr. Jadson.");
    }
    if (areaId === "escrita" && band.supported
      && stations.some(s => s.demand === "copia")
      && !stations.some(s => s.demand === "ditada" || s.demand === "composicao")) {
      notes.push("A referência de escrita nesta faixa é cópia de palavra (transcrição do modelo apresentado): cópia não é escrita autônoma.");
    }
    let subareas: CuradoriaSubarea[] | undefined;
    if (areaId === "motora" && band.supported) {
      const subStatus = (sub: "grossa" | "fina"): CuradoriaAreaStatus => {
        const refs = stations.filter(s => s.subfield === sub);
        if (refs.some(s => s.inRoute)) return "coberta";
        if (refs.some(s => s.viaSwap)) return "via-substituicao";
        if (refs.some(s => s.condensed)) return "coberta-condensada";
        return "lacuna";
      };
      subareas = [
        { id: "grossa", label: "Motora grossa", status: subStatus("grossa") },
        { id: "fina", label: "Motora fina", status: subStatus("fina") },
      ];
      if (subareas[1].status !== "coberta") {
        notes.push("Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.");
      }
      notes.push("Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.");
    }
    if (areaId === "linguagem" && status === "via-substituicao") {
      notes.length = 0;
      notes.push("A rota padrão desta faixa não traz estação de linguagem (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe (DIRECT-5 linguagem).");
    }
    const finalNote = notes.length ? notes.join(" ") : undefined;
    return {
      area: areaId, label: curadoriaAreaLabels[areaId], status, stations,
      ...(finalNote ? { note: finalNote } : {}),
      ...(subareas ? { subareas } : {}),
    };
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
  const refSuffix = (s: CuradoriaStationRef): string => [
    s.viaSwap ? "; por substituição" : "",
    s.condensed ? "; condensado" : "",
    s.opening ? "; abertura/acolhimento — não conta como cobertura" : "",
    s.candidate ? "; candidata a reaproveitamento — não é cobertura" : "",
    s.demand === "flexibilidade" ? "; demanda: flexibilidade" : "",
    s.demand === "copia" ? "; demanda: cópia" : "",
    s.demand === "precursor-fonologico" ? "; precursor fonológico" : "",
    s.demand === "nomeacao-letra" ? "; nomeação de letra" : "",
    s.demand === "decodificacao" ? "; decodificação" : "",
    s.demand === "ditada" ? "; palavra ditada" : "",
    s.demand === "descobrir-regra" ? "; demanda: descobrir a regra da sequência" : "",
    s.demand === "categorizacao" ? "; demanda: categorização semântica" : "",
    s.demand === "raciocinio-verbal" ? "; demanda: raciocínio verbal" : "",
  ].join("");
  for (const a of c.areas) {
    lines.push(`- ${a.label}: ${statusText[a.status]}${a.stations.length ? ` — ${a.stations.map(s => `${s.title} (${s.source}${refSuffix(s)})`).join(" · ")}` : ""}`);
    if (a.subareas) {
      lines.push(`  ${a.subareas.map(s => `${s.label}: ${statusText[s.status]}`).join(" · ")}`);
    }
    if (a.note) lines.push(`  ${a.note}`);
  }
  return lines.join("\n");
}

export function renderCuradoriaMatrixText(): string {
  return curadoriaMatrix().map(c => renderCuradoriaText(c.band.minMonths)).join("\n\n");
}
