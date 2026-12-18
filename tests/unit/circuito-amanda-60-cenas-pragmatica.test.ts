/**
 * Circuito Amanda 60 — integração das cenas animadas da Pragmática como
 * estações da rota (ordem do Dr. Jadson, 2026-12-15): a cena da faixa entra
 * via nexo, com domínio de origem (linguagem), apresentação real na tela da
 * criança, registro de compreensão fluindo para revisão e mapa — sem
 * segunda bateria, sem escore e sem cena fora da interseção de idade.
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-cenas-pragmatica.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDomainMap, buildRoute, clearOutcome, confirmOffScreenPresentation,
  createSession, markStationOpened, pauseSession, presentStation,
  presentationBlockReason, recordOutcome, recordSceneOutcome, renderDomainMapText,
  renderSessionSummaryText, reviseOutcome, sceneOutcomeFor, stationCard,
  type CircuitoRoute, type CircuitoSession,
} from "../../client/src/features/amanda/circuito60";
import { planTwoPhases } from "../../client/src/features/amanda/circuito60DuasFases";
import { COVERAGE_SOURCE } from "../../client/src/features/amanda/circuito60Lacunas";
import {
  comprehensionLabels, comprehensionReading, pragmaticScenesForAge,
} from "../../client/src/features/social-mind/pragmaticScenes";
import { pragmaticNexusForAge } from "../../client/src/features/social-mind/pragmaticNexus";

const routeFor = (months: number, extra: object = {}): CircuitoRoute => {
  const route = buildRoute({ months, neonatal: months === 0 ? "early" : "", ...extra });
  assert.ok(route, `${months} meses sem rota`);
  return route;
};
const sceneStations = (route: CircuitoRoute) => route.stations.filter((s) => s.scene);
const BAND_MINIMA = [24, 36, 48, 60, 72, 84, 96, 120, 144, 168, 192];

test("cenas da faixa entram na rota via nexo: 4 estações de linguagem, uma por cena da banda", () => {
  for (const months of [...BAND_MINIMA, 215]) {
    const route = routeFor(months);
    const scenes = pragmaticScenesForAge(months);
    assert.equal(scenes.length, 4, `${months}m: banda deveria ter 4 cenas`);
    const stations = sceneStations(route);
    assert.equal(stations.length, 4, `${months}m: rota sem as 4 estações de cena`);
    assert.deepEqual(stations.map((s) => s.scene?.id), scenes.map((s) => s.id),
      `${months}m: estações não correspondem às cenas da faixa`);
    for (const station of stations) {
      assert.equal(station.domain, "linguagem", `${station.title}: domínio deve ser o de origem (linguagem, pelo nexo)`);
      assert.match(station.source, /Pragmática/, `${station.title}: origem não nomeada`);
      assert.equal(station.status, "ativa");
      assert.equal(station.childScreen, true, `${station.title}: cena ≥24m é estação de tela`);
      assert.equal(station.mode, "tablet");
      const nexus = pragmaticNexusForAge(months).find((n) => n.sceneId === station.scene?.id);
      assert.ok(nexus, `${station.title}: sem nexo`);
      assert.equal(nexus.primaryDomain, "linguagem");
    }
  }
});

test("sem cena fora da interseção: 216–239 meses não têm estação de cena nem cena inventada", () => {
  for (const months of [216, 228, 239]) {
    const route = routeFor(months);
    assert.equal(pragmaticScenesForAge(months).length, 0);
    assert.equal(sceneStations(route).length, 0, `${months}m ganhou estação de cena sem cena na banda`);
  }
});

test("<24 meses: nenhuma estação de cena — mediação segue no módulo, sem tela ao bebê", () => {
  for (const months of [12, 18, 23]) {
    const route = routeFor(months);
    assert.equal(sceneStations(route).length, 0, `${months}m ganhou estação de cena`);
    for (const station of route.stations.filter((s) => s.status === "ativa")) {
      assert.equal(station.childScreen, false, `${months}m ${station.title} com tela`);
    }
  }
});

test("sem tablet: estação de cena declara sem oportunidade (recurso), nunca some nem vira lacuna", () => {
  const route = routeFor(48, { resources: { tablet: false } });
  const stations = sceneStations(route);
  assert.equal(stations.length, 4);
  for (const station of stations) {
    assert.equal(station.status, "sem-oportunidade");
    assert.match(station.statusReason ?? "", /tablet/i);
    assert.equal(station.childScreen, false);
  }
  const withTablet = routeFor(48);
  assert.ok(route.plannedMinutes < withTablet.plannedMinutes,
    "cena sem oportunidade não pode contar no tempo planejado");
});

test("orçamento: planejado ≤ 60 sempre; o total só passa de 60 pela cobertura autoral de lacuna (decisões 17:50 e 20:00 de 2026-12-15)", () => {
  for (let months = 0; months <= 239; months += 1) {
    const route = routeFor(months);
    assert.ok(route.plannedMinutes <= 60, `${months}m: planejado ${route.plannedMinutes} > 60`);
    // Sem as estações de cobertura de lacuna, o conteúdo aprovado (plano +
    // cenas) segue cabendo nos 60 — ele nunca cresceu. O excesso, quando
    // existe, é exatamente a cobertura que o titular mandou criar e religar
    // "mesmo que passe de 60 minutos", com o total real visível no painel.
    const coverage = route.stations.filter((s) => s.source === COVERAGE_SOURCE && s.status === "ativa");
    const coverageCost = coverage.reduce((sum, s) => sum + s.minutes + 1, 0);
    assert.ok(route.totalWithTransitions <= 60 + coverageCost,
      `${months}m: total ${route.totalWithTransitions} > 60 + cobertura ${coverageCost}`);
    const withoutCoverage = route.totalWithTransitions - coverageCost;
    assert.ok(withoutCoverage <= 60, `${months}m: sem a cobertura, o total seria ${withoutCoverage} > 60`);
  }
});

test("essencial: onde linguagem era lacuna, a primeira cena é a cobertura; onde há estação do plano, ela segue essencial", () => {
  const gapBand = routeFor(30);
  const linguagem = gapBand.stations.filter((s) => s.domain === "linguagem" && s.status === "ativa");
  assert.ok(linguagem.length >= 1);
  assert.equal(linguagem.filter((s) => s.essential).length, 1, "faixa-lacuna deve ter exatamente 1 essencial de linguagem");
  assert.ok(linguagem.find((s) => s.essential)?.scene, "a essencial da faixa-lacuna deve ser uma cena");

  const fullBand = routeFor(48);
  const essential = fullBand.stations.find((s) => s.domain === "linguagem" && s.essential);
  assert.equal(essential?.title, "História em três cenas");
  assert.ok(sceneStations(fullBand).every((s) => !s.essential), "cena não rouba a âncora onde o plano já cobre");
});

test("cartão da cena é executável pela assistente (roteiro = pergunta literal da cena)", () => {
  const route = routeFor(42);
  for (const station of sceneStations(route)) {
    const card = stationCard(station);
    assert.equal(card.script, station.scene?.question);
    assert.ok(card.objective.includes(station.scene?.target ?? ""), "objetivo deve nomear o alvo pragmático");
    assert.ok(card.material.length > 0 && card.stopSignals.length > 0);
  }
});

test("apresentar a cena marca apresentação real; abrir o cartão, nunca; fora da tela, nunca", () => {
  const route = routeFor(48);
  const station = sceneStations(route)[0];
  let session = createSession(route, 0);
  // Abre o cartão: visita sem apresentação e sem registro.
  session = markStationOpened(session, station.id);
  assert.ok(session.opened.includes(station.id));
  assert.ok(!session.presented.includes(station.id), "abrir o cartão apresentou a cena");
  assert.equal(session.records[station.id], undefined);
  // Apresenta de verdade: marca apresentada (e a visita), sem criar desfecho.
  session = presentStation(session, station.id, 123);
  assert.ok(session.presented.includes(station.id));
  assert.equal(session.records[station.id], undefined, "apresentar não registra desfecho sozinho");
  // Cena não se confirma "fora da tela": a apresentação dela é a tela.
  const other = createSession(route, 0);
  assert.equal(confirmOffScreenPresentation(other, station.id), other,
    "cena não pode ser marcada como apresentada fora da tela");
});

test("apresentação da cena respeita pausa e bloqueio de cena mediada", () => {
  const route = routeFor(48);
  const station = sceneStations(route)[0];
  assert.equal(presentationBlockReason(station, route), null);
  const paused = pauseSession(createSession(route, 0), 10);
  assert.equal(presentStation(paused, station.id, 1), paused, "em pausa, nada progride");
  const mediatedScene = pragmaticScenesForAge(18)[0];
  const fake = { ...station, scene: mediatedScene, childScreen: false };
  assert.match(presentationBlockReason(fake, route) ?? "", /mediada|sem tela/i,
    "cena mediada (<24m) não pode ser apresentada em tela");
});

test("registro da cena: compreensão + literal + observação fluem para o mapa, com estação e origem", () => {
  const route = routeFor(48);
  const station = sceneStations(route).find((s) => s.scene?.id === "pc-48-presente");
  assert.ok(station);
  let session: CircuitoSession = createSession(route, 0);
  session = presentStation(session, station.id, 7);
  session = recordSceneOutcome(session, station.id, {
    comprehension: "partial",
    literal: "Ela escondeu para fazer surpresa",
    observation: "Repeti a pergunta uma vez, com calma",
  }, 1_000);
  const record = session.records[station.id];
  assert.ok(record);
  assert.equal(record.outcome, sceneOutcomeFor("partial"));
  assert.equal(record.sceneDetail?.comprehension, "partial");
  assert.equal(record.sceneDetail?.literal, "Ela escondeu para fazer surpresa");
  assert.equal(record.note, "Repeti a pergunta uma vez, com calma");

  const entry = buildDomainMap(session).find((e) => e.domain === "linguagem");
  assert.ok(entry);
  const hit = entry.demonstrated.find((d) => d.title === station.title);
  assert.ok(hit, "cena compreendida (mesmo parcialmente) deve constar como demonstrada");
  assert.equal(hit.scene?.comprehension, comprehensionLabels.partial);
  assert.equal(hit.scene?.literal, "Ela escondeu para fazer surpresa");

  const text = renderDomainMapText(session);
  assert.ok(text.includes(station.title), "mapa deve nomear a estação (cena)");
  assert.ok(text.includes("Pragmática"), "mapa deve nomear a origem");
  assert.ok(text.includes(comprehensionLabels.partial), "mapa deve mostrar a compreensão registrada");
  assert.ok(text.includes("Ela escondeu para fazer surpresa"), "mapa deve mostrar a resposta literal");
  assert.ok(text.includes("Compreensão parcial"), "mapa deve trazer a leitura registrada da cena");
  assert.ok(renderSessionSummaryText(session).includes(station.title), "resumo deve citar a cena");
});

test("registro da cena: não entendeu e não respondeu vão para 'não demonstrou', sem virar recusa nem falha", () => {
  const route = routeFor(36);
  const [first, second] = sceneStations(route);
  let session = createSession(route, 0);
  session = presentStation(session, first.id, 3);
  session = recordSceneOutcome(session, first.id, { comprehension: "not-understood", literal: "" }, 1_000);
  session = presentStation(session, second.id, 3);
  session = recordSceneOutcome(session, second.id, { comprehension: "no-response", literal: "" }, 2_000);
  const entry = buildDomainMap(session).find((e) => e.domain === "linguagem");
  assert.ok(entry);
  assert.ok(entry.notDemonstrated.some((d) => d.title === first.title && d.scene?.comprehension === comprehensionLabels["not-understood"]));
  assert.ok(entry.notDemonstrated.some((d) => d.title === second.title && d.scene?.comprehension === comprehensionLabels["no-response"]));
  assert.deepEqual(entry.refused, [], "não responder à cena não é recusa");
  const text = renderDomainMapText(session);
  assert.ok(text.includes(comprehensionReading(first.scene!, "not-understood").slice(0, 40)));
});

test("registro da cena: guardas — pausa, estação sem cena e limpar/revisar preservam o contrato", () => {
  const route = routeFor(48);
  const station = sceneStations(route)[0];
  const other = route.stations.find((s) => s.status === "ativa" && !s.scene);
  assert.ok(other);
  const base = createSession(route, 0);
  const paused = pauseSession(base, 10);
  assert.equal(recordSceneOutcome(paused, station.id, { comprehension: "understood", literal: "" }, 20), paused,
    "em pausa, registro de cena não progride");
  assert.equal(recordSceneOutcome(base, other.id, { comprehension: "understood", literal: "" }, 20), base,
    "estação sem cena não aceita registro de cena");
  let session = presentStation(base, station.id, 5);
  session = recordSceneOutcome(session, station.id, { comprehension: "understood", literal: "Contou tudo" }, 1_000);
  const revised = reviseOutcome(session, station.id, "demonstrou-com-modelo-ou-gesto");
  assert.equal(revised.records[station.id].sceneDetail?.comprehension, "understood",
    "revisar o desfecho preserva o detalhe da cena");
  const cleared = clearOutcome(session, station.id);
  assert.equal(cleared.records[station.id], undefined, "limpar remove o registro da cena como qualquer desfecho");
  assert.ok(cleared.presented.includes(station.id), "limpar não apaga a apresentação");
});

test("duas fases: cena entra na jornada (Pré cobre linguagem onde era lacuna); a Sala só passa do bloco pelas promoções religadas (decisão 2026-12-15)", () => {
  const plan = planTwoPhases({ months: 30 });
  assert.ok(plan);
  assert.ok(plan.pre.some((s) => s.scene), "aos 30m a Fase Pré deve cobrir linguagem com uma cena");
  const preMinutes = plan.pre.reduce((sum, s) => sum + s.minutes, 0);
  // Decisão do Dr. Jadson 2026-12-15 17:50 -03 ("religue tudo mesmo que passe
  // de 60 minutos"): as estações da rota (cenas incluídas) seguem ≤ 25 min na
  // Sala; o total real pode passar disso SOMENTE pelas promoções religadas.
  const roomRouteMinutes = plan.room.filter((s) => !s.id.includes("promo")).reduce((sum, s) => sum + s.minutes, 0);
  assert.ok(preMinutes <= 27, `Pré com ${preMinutes} min estourou o bloco`);
  assert.ok(roomRouteMinutes <= 25, `Sala (rota, sem promoções) com ${roomRouteMinutes} min estourou o bloco`);
  const plan48 = planTwoPhases({ months: 48 });
  assert.ok(plan48);
  assert.ok([...plan48.pre, ...plan48.room].some((s) => s.scene) ||
    plan48.source!.stations.some((s) => s.scene), "aos 48m as cenas devem estar na rota da jornada");
  const plan216 = planTwoPhases({ months: 216 });
  assert.ok(plan216);
  assert.ok(![...plan216.pre, ...plan216.room].some((s) => s.scene), "216m não tem cena: nada inventado");
});

test("registro genérico continua possível, mas o detalhe da cena só nasce do registro da cena", () => {
  const route = routeFor(48);
  const station = sceneStations(route)[0];
  let session = createSession(route, 0);
  session = presentStation(session, station.id, 9);
  session = recordOutcome(session, station.id, "recusou", 1_000);
  assert.equal(session.records[station.id].outcome, "recusou");
  assert.equal(session.records[station.id].sceneDetail, undefined,
    "desfecho genérico não fabrica compreensão de cena");
});
