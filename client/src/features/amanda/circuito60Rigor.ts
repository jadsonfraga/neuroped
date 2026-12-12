/**
 * Circuito Amanda 60 — camada de rigor observacional (aditiva, atrás da mesma flag).
 *
 * Objetivo: observação estruturada tão assertiva quanto o método permite —
 * protocolo versionado, calibração descritiva por faixa, critérios observáveis
 * de demonstração parcial, trilha de auditoria, controle de qualidade da
 * aplicação, treinamento da assistente embutido, reprodutibilidade entre
 * aplicadores e exportação anonimizada para pesquisa.
 *
 * Limites inegociáveis: roteiro autoral NÃO validado. Nenhum algoritmo
 * classifica a criança, estima idade de desenvolvimento ou diagnostica; sem
 * escore, norma, percentil ou corte inventado. Normatização/validação é etapa
 * futura de estudo próprio, nunca fato presente. Conteúdo clínico novo só com
 * aprovação do Dr. Jadson; lacunas seguem marcadas na rota.
 */
import {
  CIRCUITO_DOMAINS, circuitoDomainLabels, circuitoOutcomeLabels,
  type CircuitoOutcome, type CircuitoRoute, type CircuitoSession,
} from "./circuito60";

export const PROTOCOL = {
  version: "Circuito Amanda 60 · protocolo observacional v1.1 (rigor)",
  status: "Roteiro observacional autoral não validado — observação estruturada para decisão médica.",
  futureValidation:
    "Normatização e validação são etapa futura de estudo próprio, com amostra, ética e análise próprias; nada aqui antecipa esse resultado.",
  applicator:
    "Aplicável por assistente treinada no roteiro embutido, sem formação em neuropediatria: dizer, mostrar, observar e registrar em até 3 toques por estação.",
} as const;

/** Critérios observáveis de demonstração parcial — descrevem comportamento, sem pista de correção. */
export const PARTIAL_CRITERIA = [
  { id: "inicia-sem-concluir", label: "Inicia e não conclui",
    observe: "Começa a ação pedida e interrompe antes de completar, mesmo com o convite repetido uma vez." },
  { id: "conclui-com-apoio", label: "Conclui com apoio",
    observe: "Completa depois de apoio verbal, modelo ou gesto; registrar qual apoio foi usado." },
  { id: "responde-fora-do-alvo", label: "Responde fora do alvo da estação",
    observe: "Produz resposta relacionada ao material ou ao tema, mas diferente do que a estação observa; anotar literalmente." },
  { id: "tempo-longo", label: "Responde após pausa longa",
    observe: "Responde depois de pausa visível; o tempo é contexto da observação, nunca medida de desempenho." },
  { id: "com-ajuda-fisica", label: "Só com ajuda física",
    observe: "Participa quando a mão é guiada ou o material é estabilizado; registrar a ajuda, sem insistir." },
] as const;

export type Calibration = {
  band: string; mode: string; essentialFirst: string[]; deepening: string[];
  gaps: string[]; note: string;
};

/**
 * Calibração de dificuldade por faixa, descritiva: essenciais primeiro
 * (cobertura mínima dos domínios), aprofundamento só depois, lacuna declarada.
 * Não é norma nem régua de idade.
 */
export function calibrationFor(route: CircuitoRoute): Calibration {
  const essential = route.stations.filter((s) => s.essential && s.status === "ativa");
  const deepening = route.stations.filter((s) => !s.essential && s.status === "ativa" && s.domain);
  const gaps = CIRCUITO_DOMAINS
    .filter((domain) => !route.stations.some((s) => s.domain === domain && s.status === "ativa"))
    .map((domain) => circuitoDomainLabels[domain]);
  return {
    band: route.band,
    mode: route.mediatedOnly
      ? "Observação mediada pelo cuidador, sem estímulo digital ao bebê."
      : route.visualStyle === "kawaii"
        ? "Jornada lúdica no tablet com a assistente ao lado."
        : "Percurso sóbrio no tablet, linguagem respeitosa para a idade.",
    essentialFirst: essential.map((s) => `${s.title} (${s.domain ? circuitoDomainLabels[s.domain] : "abertura"})`),
    deepening: deepening.map((s) => s.title),
    gaps,
    note: "Calibração descritiva da ordem e da cobertura da rota; sem norma, sem régua de idade e sem comparação com outras crianças.",
  };
}

export type AuditEvent = { kind: "rota" | "registro" | "adaptacao" | "revisao" | "lacuna"; detail: string };

/** Trilha de auditoria completa da sessão temporária (sem identificador). */
export function auditTrail(session: CircuitoSession): AuditEvent[] {
  const { route } = session;
  const events: AuditEvent[] = [{
    kind: "rota",
    detail: `${PROTOCOL.version} · faixa ${route.band} (${route.months} meses completos) · ${route.plannedMinutes} min ativos + ${route.transitionMinutes} de transições · contexto: ${route.context.join("; ") || "não informado"} · substituições aplicadas: ${route.appliedSubstitutions.join(", ") || "nenhuma"}.`,
  }];
  for (const station of route.stations) {
    if (station.status === "aguardando-decisao") {
      events.push({ kind: "lacuna", detail: `${station.title}: ${station.statusReason ?? "aguardando decisão clínica."}` });
      continue;
    }
    const record = session.records[station.id];
    if (record) {
      events.push({
        kind: "registro",
        detail: `${station.title} (${station.domain ? circuitoDomainLabels[station.domain] : "abertura"}): ${circuitoOutcomeLabels[record.outcome].toLowerCase()} · toques ${record.touches}.`,
      });
      if (record.revisions > 0) {
        events.push({ kind: "revisao", detail: `${station.title}: desfecho revisado ${record.revisions}x na revisão reversível, sem perder toques.` });
      }
    }
  }
  for (const adaptation of session.adaptations) {
    events.push({ kind: "adaptacao", detail: `${adaptation.rule} em ${adaptation.stationId}: ${adaptation.reason} ${adaptation.suggestion}` });
  }
  return events;
}

export type QualityCheck = { id: string; label: string; state: "ok" | "atencao"; detail: string };

/** Controle de qualidade da APLICAÇÃO (não da criança): cobertura, registro e fidelidade ao roteiro. */
export function qualityControl(session: CircuitoSession): { checks: QualityCheck[] } {
  const { route } = session;
  const active = route.stations.filter((s) => s.status === "ativa");
  const recorded = active.filter((s) => session.records[s.id]);
  const domainsCovered = CIRCUITO_DOMAINS.filter((domain) =>
    active.some((s) => s.domain === domain && session.records[s.id]));
  const domainsGap = CIRCUITO_DOMAINS.filter((domain) =>
    !route.stations.some((s) => s.domain === domain && s.status === "ativa"));
  const check = (id: string, label: string, ok: boolean, detail: string): QualityCheck =>
    ({ id, label, state: ok ? "ok" : "atencao", detail });
  return {
    checks: [
      check("cobertura", "Cobertura mínima antes de aprofundar", domainsCovered.length >= Math.min(5, 5 - domainsGap.length),
        `${domainsCovered.length} domínio(s) com registro; lacunas declaradas: ${domainsGap.map((d) => circuitoDomainLabels[d]).join(", ") || "nenhuma"}.`),
      check("registros", "Estações ativas registradas", recorded.length === active.length,
        `${recorded.length} de ${active.length} estações ativas com desfecho registrado.`),
      check("contexto", "Contexto do dia anotado", route.context.length > 0,
        route.context.length ? route.context.join("; ") : "Contexto não informado; anotar sono, fome, doença, medicação e humor."),
      check("adaptacoes", "Adaptações com motivo", session.adaptations.every((a) => a.reason.length > 0),
        `${session.adaptations.length} adaptação(ões), todas com regra e motivo registrados.`),
      check("tempo", "Tempo dentro do teto", route.totalWithTransitions <= 60,
        `${route.totalWithTransitions} min planejados com transições (teto de 60).`),
      check("mediacao", "Abaixo de 24 meses só mediado", !route.mediatedOnly || route.stations.every((s) => !s.childScreen),
        route.mediatedOnly ? "Nenhuma estação apresenta estímulo digital ao bebê." : "Faixa com tela da criança permitida pela rota."),
    ],
  };
}

/** Treinamento embutido para assistente leiga: curto, literal, sem jargão. */
export const ASSISTANT_TRAINING = [
  { title: "Seu papel", body: "Você conduz o percurso e registra o que viu. Quem interpreta é o médico. Você não precisa entender de neuropediatria." },
  { title: "Diga só o roteiro", body: "Leia a frase do cartão como está escrita. Não diga se a resposta está certa ou errada, não nomeie a resposta antes e não complete pela criança." },
  { title: "Mostre e espere", body: "Mostre o material ou a tela, faça o convite e espere em silêncio. Até dois convites por estação; depois, próxima estação." },
  { title: "Observe o apoio", body: "Repare se a criança fez sozinha ou precisou de dica falada, de ver você fazer, ou de ajuda com a mão. O apoio usado é parte do registro." },
  { title: "Registre em até 3 toques", body: "Toque no desfecho que descreve o que aconteceu. Nota curta só se ajudar, sem nomes. Demonstração parcial tem critérios no cartão." },
  { title: "Recusa é resposta válida", body: "Se recusar, chorar ou cansar: respeite, registre recusa e troque de estação. Nunca insista nem transforme em treino." },
  { title: "Sem material, declare", body: "Faltou material, tempo ou clima: registre sem oportunidade. Isso não diz nada sobre a habilidade da criança." },
] as const;

/**
 * Reprodutibilidade entre aplicadores: contagem de concordância de desfechos
 * por estação. É medida de qualidade da aplicação, não é escore da criança.
 */
export function interRaterAgreement(
  a: Record<string, CircuitoOutcome>, b: Record<string, CircuitoOutcome>,
): { compared: number; agreed: number; divergentStations: string[]; note: string } {
  const stations = Object.keys(a).filter((id) => id in b);
  const divergentStations = stations.filter((id) => a[id] !== b[id]);
  return {
    compared: stations.length,
    agreed: stations.length - divergentStations.length,
    divergentStations,
    note: "Concordância entre aplicadores para treino e calibração da equipe; não é escore nem classificação da criança.",
  };
}

/**
 * Exportação para pesquisa: somente linhas anonimizadas (faixa, domínio,
 * estação, desfecho, apoio). Nota livre e qualquer identificador ficam fora.
 * Uso real exige base legal, consentimento e aprovação próprias (LGPD).
 */
export function researchExport(session: CircuitoSession) {
  const rows = session.route.stations
    .filter((s) => s.status === "ativa" && session.records[s.id])
    .map((station) => ({
      band: session.route.band,
      domain: station.domain,
      station: station.id,
      outcome: session.records[station.id].outcome,
      adaptations: session.adaptations.filter((a) => a.stationId === station.id).map((a) => a.rule),
    }));
  return {
    protocol: PROTOCOL.version,
    lgpd: "Exportação anonimizada para pesquisa; em teste, somente dados sintéticos. Uso real exige base legal e consentimento próprios.",
    rows,
  };
}
