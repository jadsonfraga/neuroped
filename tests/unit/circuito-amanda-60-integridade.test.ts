/**
 * Circuito Amanda 60 — integridade da sessão (rodada 2026-12-13).
 * Prioridade zero: registrar o que de fato aconteceu.
 * - limpar desfecho é ação explícita e reversível (não apaga nota, toques,
 *   visita ou apresentação; nunca volta a "nunca visitada");
 * - recusa NÃO reordena a rota: a assistente permanece na mesma estação e a
 *   sugestão de trocar de domínio nomeia a estação sugerida;
 * - corrigir o desfecho apaga a sugestão nascida do desfecho antigo;
 * - em pausa, nenhum desfecho ou apresentação progride;
 * - "Reto ou ondulado": recurso anunciado, elegibilidade e meio concordam
 *   nas quatro combinações tablet × caixa;
 * - estação sem missão incorporada só é "apresentada" por confirmação
 *   explícita da assistente (aplicar fora da tela), nunca por abrir o cartão.
 * Dados fictícios; nenhuma atividade clínica nova.
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDomainMap, buildRoute, clearOutcome, confirmOffScreenPresentation,
  createSession, markStationOpened, pauseSession, presentStation,
  presentationBlockReason, recordOutcome, resumeSession, reviseOutcome,
  type CircuitoRoute,
} from "../../client/src/features/amanda/circuito60";

function routeFor(months: number, resources?: Parameters<typeof buildRoute>[0]["resources"]): CircuitoRoute {
  const route = buildRoute({ months, resources });
  assert.ok(route, `rota ${months} meses`);
  return route;
}

test("limpar desfecho: some o desfecho, ficam visita, apresentação, toques e nota", () => {
  const route = routeFor(48);
  const eon = route.stations.find((s) => s.id === "eon")!;
  let session = createSession(route, 0);
  session = presentStation(session, eon.id, 42);
  session = recordOutcome(session, eon.id, "demonstrou-com-modelo-ou-gesto", 1_000, "nota sintética");
  assert.equal(session.records[eon.id].touches, 1);

  session = clearOutcome(session, eon.id);
  assert.equal(session.records[eon.id], undefined, "desfecho limpo some do registro");
  assert.ok(session.presented.includes(eon.id), "apresentação não é apagada");
  assert.ok(session.opened.includes(eon.id), "visita não é apagada");
  const entry = buildDomainMap(session).find((e) => e.domain === "linguagem")!;
  assert.ok(entry.presentedNoRecord.includes(eon.title),
    "após limpar, a estação é 'apresentada sem registro', nunca 'não visitada'");
  assert.equal(entry.notVisited.includes(eon.title), false);

  // Reversível: registrar de novo reaproveita toques e nota preservados.
  session = recordOutcome(session, eon.id, "recusou", 2_000);
  assert.equal(session.records[eon.id].touches, 2, "toques acumulam através da limpeza");
  assert.equal(session.records[eon.id].note, "nota sintética", "nota não é apagada pela limpeza");

  // Ciclos repetidos limpar → registrar não contam toque em dobro.
  session = clearOutcome(session, eon.id);
  session = recordOutcome(session, eon.id, "recusou", 3_000);
  assert.equal(session.records[eon.id].touches, 3, "cada registro conta exatamente um toque, em qualquer ciclo");
});

test("recusa aos 2 anos não reordena a rota nem move a assistente de estação", () => {
  const route = routeFor(24);
  const target = route.stations.find((s) => s.title === "Ache a figura igual")!;
  let session = createSession(route, 0);
  // Percorre as etapas anteriores sem marcar nada.
  for (const station of route.stations) {
    if (station.id === target.id) break;
    session = markStationOpened(session, station.id);
  }
  const orderBefore = [...session.order];
  session = recordOutcome(session, target.id, "recusou", 5_000);
  assert.deepEqual(session.order, orderBefore, "recusa não pode reordenar a rota");
  assert.equal(session.order[session.order.indexOf(target.id)], target.id,
    "a estação atual continua sendo a da recusa, por ID");
  const adaptation = session.adaptations.find((a) => a.rule === "trocar-dominio-na-recusa" && a.stationId === target.id);
  assert.ok(adaptation, "recusa gera a sugestão registrada de trocar de domínio");
  const otherDomain = route.stations.find((s) =>
    s.status === "ativa" && s.id !== target.id && s.domain !== target.domain && !session.records[s.id]);
  assert.ok(otherDomain, "precisa existir estação de outro domínio para nomear");
  assert.ok(adaptation.suggestion.includes(otherDomain.title),
    `a sugestão nomeia a estação de outro domínio (${otherDomain.title}): ${adaptation.suggestion}`);
});

test("corrigir o desfecho remove a sugestão nascida do desfecho antigo", () => {
  const route = routeFor(54);
  const station = route.stations.find((s) => s.status === "ativa" && s.domain === "linguagem")!;
  let session = createSession(route, 0);
  session = recordOutcome(session, station.id, "demonstrou-espontaneamente", 1_000);
  assert.ok(session.adaptations.some((a) => a.stationId === station.id && a.rule === "aprofundar"));
  session = reviseOutcome(session, station.id, "recusou");
  assert.equal(session.adaptations.some((a) => a.stationId === station.id && a.rule === "aprofundar"), false,
    "sugestão de aprofundar não sobrevive à correção para recusa");
  assert.ok(session.adaptations.some((a) => a.stationId === station.id && a.rule === "trocar-dominio-na-recusa"),
    "a sugestão passa a ser a do desfecho atual");
  // Limpar também remove as sugestões da estação.
  session = clearOutcome(session, station.id);
  assert.equal(session.adaptations.some((a) => a.stationId === station.id), false,
    "limpar o desfecho limpa as sugestões nascidas dele");
});

test("em pausa: desfecho e apresentação não progridem; retomar volta ao mesmo ponto", () => {
  const route = routeFor(48);
  const eon = route.stations.find((s) => s.id === "eon")!;
  let session = createSession(route, 0);
  session = pauseSession(session, 60_000);
  const frozen = recordOutcome(session, eon.id, "recusou", 61_000);
  assert.equal(frozen.records[eon.id], undefined, "pausada, nenhum desfecho é aceito por engano");
  const frozenPresent = presentStation(session, eon.id, 42);
  assert.equal(frozenPresent.presented.includes(eon.id), false, "pausada, nada é apresentado");
  session = resumeSession(session, 120_000);
  session = recordOutcome(session, eon.id, "recusou", 121_000);
  assert.equal(session.records[eon.id].outcome, "recusou", "retomada, o registro volta a funcionar na mesma estação");
});

test("'Reto ou ondulado': as quatro combinações de tablet e caixa concordam", () => {
  const draw = (resources: Parameters<typeof buildRoute>[0]["resources"]) =>
    routeFor(48, resources).stations.find((s) => s.title === "Reto ou ondulado")!;

  const both = draw({ tablet: true, materialBox: true });
  assert.equal(both.status, "ativa");
  assert.equal(both.appliedMedium, "tablet");

  const tabletOnly = draw({ tablet: true, materialBox: false });
  assert.equal(tabletOnly.status, "ativa");
  assert.equal(tabletOnly.appliedMedium, "tablet");
  assert.doesNotMatch(tabletOnly.material, /papel/i, "sem caixa, o cartão não promete papel e lápis");

  const boxOnly = draw({ tablet: false, materialBox: true });
  assert.equal(boxOnly.status, "ativa", "papel e lápis da caixa são a alternativa fora da tela");
  assert.equal(boxOnly.appliedMedium, "papel e lápis");
  assert.equal(boxOnly.childScreen, false, "sem tablet, nada de estímulo digital nesta estação");

  const neither = draw({ tablet: false, materialBox: false });
  assert.equal(neither.status, "sem-oportunidade", "sem tablet e sem caixa, a estação não finge aplicação");
  assert.match(neither.statusReason ?? "", /tablet/i);
});

test("aplicar fora da tela: apresentação só com confirmação explícita da assistente", () => {
  const route = routeFor(48);
  const direct = route.stations.find((s) => s.title === "Mude a regra")!;
  let session = createSession(route, 0);
  session = markStationOpened(session, direct.id);
  const entryBefore = buildDomainMap(session).find((e) => e.domain === "cognicao")!;
  assert.ok(entryBefore.visitedNoRecord.includes(direct.title),
    "abrir o cartão não apresenta a tarefa");
  const reason = presentationBlockReason(direct, route);
  assert.match(reason ?? "", /DIRECT-5/, "o motivo nomeia a atividade de origem");

  session = confirmOffScreenPresentation(session, direct.id);
  assert.ok(session.presented.includes(direct.id), "confirmação explícita marca a apresentação");
  const entryAfter = buildDomainMap(session).find((e) => e.domain === "cognicao")!;
  assert.ok(entryAfter.presentedNoRecord.includes(direct.title));

  // Estação sem oportunidade nunca é "apresentada": a cobertura social dos
  // 4 anos sem a caixa de material declara sem-oportunidade e não oferece
  // aplicação simulada (desde 2026-12-15 20:00 não há mais estação
  // "aguardando decisão" nesta rota — as lacunas viraram cobertura autoral).
  const noBox = routeFor(48, { tablet: true, materialBox: false, grossSpace: true, caregiver: true });
  const blocked = noBox.stations.find((s) => s.status === "sem-oportunidade")!;
  assert.ok(blocked, "rota sem caixa deveria ter estação sem oportunidade");
  const noBoxSession = createSession(noBox, 0);
  const afterBlocked = confirmOffScreenPresentation(noBoxSession, blocked.id);
  assert.equal(afterBlocked.presented.includes(blocked.id), false,
    "estação sem oportunidade não oferece aplicação simulada");
});
