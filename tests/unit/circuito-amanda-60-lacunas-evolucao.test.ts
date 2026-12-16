/**
 * Evolução do Amanda 60 (ordem do Dr. Jadson, 2026-12-15 20:00): as lacunas
 * da matriz 17×5 são PREENCHIDAS com atividades autorais de cobertura —
 * nenhuma célula "aguardando decisão". Sem escore, corte, diagnóstico,
 * classificação ou equivalência. "História em três cenas" segue Linguagem.
 * Inclui a dica de próxima ação do painel e a revisão de uma página para o
 * médico (prevista × oferecida × observada por domínio).
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-lacunas-evolucao.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  CIRCUITO_DOMAINS, buildRoute, circuitMatrix, confirmOffScreenPresentation,
  createSession, nextActionHint, pauseSession, recordOutcome,
  renderDoctorReviewText, resumeSession, stationCard,
} from "../../client/src/features/amanda/circuito60";
import { COVERAGE_SOURCE, gapFillerFor } from "../../client/src/features/amanda/circuito60Lacunas";

const fillerStations = (months: number) =>
  (buildRoute({ months })?.stations ?? []).filter((s) => s.source === COVERAGE_SOURCE);

test("matriz 17×5 sem nenhuma célula aguardando decisão: toda célula tem estação ativa", () => {
  const matrix = circuitMatrix();
  assert.equal(matrix.length, 17);
  for (const row of matrix) {
    for (const domain of CIRCUITO_DOMAINS) {
      const cell = row.cells[domain];
      assert.equal(cell.status, "ativa", `${row.band} · ${domain} deveria ter estação ativa`);
      assert.ok(cell.titles.length >= 1, `${row.band} · ${domain} sem título de estação`);
    }
  }
});

test("4 anos: observação social DIRETA ativa, autoral, e História em três cenas continua Linguagem", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const social = route.stations.filter((s) => s.domain === "social" && s.status === "ativa");
  assert.ok(social.length >= 1, "4 anos precisa de estação social ativa");
  assert.ok(social.some((s) => s.source === COVERAGE_SOURCE), "a cobertura social dos 4 anos é a atividade autoral criada");
  assert.ok(!social.some((s) => /história em três cenas/i.test(s.title)), "História em três cenas NÃO é estação social");
  const historia = route.stations.find((s) => /história em três cenas/i.test(s.title));
  if (historia) assert.equal(historia.domain, "linguagem");
});

test("motricidade fina ativa nas faixas que não tinham estação (5 anos em diante e bebês)", () => {
  for (const months of [1, 9, 15, 20, 60, 72, 108, 144, 180, 216]) {
    const route = buildRoute({ months, neonatal: months === 0 ? "early" : "" });
    assert.ok(route, `rota ${months}`);
    const fine = route.stations.filter((s) => s.domain === "motor-fino" && s.status === "ativa");
    assert.ok(fine.length >= 1, `${months} meses sem motricidade fina ativa`);
  }
});

test("linguagem e cognição de bebês: cobertura mediada ativa, sem tela para a criança", () => {
  // Meses em que o plano NÃO cobre o domínio (verificado contra a matriz):
  // linguagem falta em 1, 4, 8 e 16; cognição falta em 1, 4, 8, 13 e 16.
  const cases: [number, ("linguagem" | "cognicao")[]][] = [
    [1, ["linguagem", "cognicao"]], [4, ["linguagem", "cognicao"]],
    [8, ["linguagem", "cognicao"]], [13, ["cognicao"]],
    [16, ["linguagem", "cognicao"]],
  ];
  for (const [months, domains] of cases) {
    const route = buildRoute({ months });
    assert.ok(route);
    for (const domain of domains) {
      const fillers = fillerStations(months).filter((s) => s.domain === domain);
      assert.ok(fillers.length >= 1, `${months} meses sem cobertura de ${domain}`);
      for (const filler of fillers) {
        assert.equal(filler.childScreen, false, "bebê nunca recebe estímulo digital");
        assert.equal(filler.mode, "mediated");
      }
    }
  }
});

test("toda estação de cobertura tem cartão executável completo (material, roteiro, preparo, parada)", () => {
  for (const months of [1, 8, 16, 20, 48, 60, 84, 120, 150, 190, 220]) {
    for (const filler of fillerStations(months)) {
      const card = stationCard(filler);
      assert.ok(card.material.length > 3, `${filler.id}: material vazio`);
      assert.ok(card.script.length > 10, `${filler.id}: roteiro (o que dizer) vazio`);
      assert.ok(card.setup.length > 10, `${filler.id}: preparo vazio`);
      assert.ok(card.stopSignals.length > 10, `${filler.id}: sinais de parada vazios`);
      assert.ok(filler.observe.length > 10, `${filler.id}: o que observar vazio`);
      assert.ok(filler.minutes >= 2 && filler.minutes <= 6, `${filler.id}: duração fora do desenho`);
    }
  }
});

test("cartão de montagem descreve a reação ao encaixe sem linguagem diagnóstica", () => {
  const station = gapFillerFor("motor-fino", 150);
  assert.ok(station);
  assert.match(station.observe, /encaixe que não fecha/);
  assert.doesNotMatch(station.observe, /diagnostic\w*/i);
});

test("honestidade de recurso: sem caixa de material, a cobertura que depende dela vira sem-oportunidade — não some nem finge", () => {
  const route = buildRoute({ months: 48, resources: { tablet: true, materialBox: false, grossSpace: true, caregiver: true } });
  assert.ok(route);
  const social = route.stations.find((s) => s.source === COVERAGE_SOURCE && s.domain === "social");
  assert.ok(social, "a estação de cobertura continua declarada na rota");
  assert.equal(social.status, "sem-oportunidade");
  assert.match(social.statusReason ?? "", /material/i);
});

test("honestidade de recurso: abaixo de 24 meses sem cuidador, a cobertura mediada declara sem oportunidade", () => {
  const route = buildRoute({ months: 8, resources: { tablet: true, materialBox: true, grossSpace: true, caregiver: false } });
  assert.ok(route);
  const fillers = route.stations.filter((s) => s.source === COVERAGE_SOURCE);
  assert.ok(fillers.length >= 1);
  for (const filler of fillers) assert.equal(filler.status, "sem-oportunidade");
});

test("gapFillerFor: nada inventado fora das faixas mapeadas e domínio é o da atividade", () => {
  assert.equal(gapFillerFor("social", 30), null, "social aos 30 meses já tem estação do plano — sem filler");
  assert.equal(gapFillerFor("social", 48)?.domain, "social");
  assert.equal(gapFillerFor("motor-fino", 36), null, "motor fino aos 36 meses já é coberto pelo plano");
});

test("próxima ação: o painel sempre diz o passo seguinte, sem a assistente decorar", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const active = route.stations.filter((s) => s.status === "ativa");
  let session = createSession(route, 1_000);
  // Sem registro na estação atual: a dica manda apresentar/aplicar e registrar.
  let hint = nextActionHint(session, active, 0);
  assert.match(hint, /registr/i);
  // Com registro e próxima estação: a dica nomeia a próxima.
  session = confirmOffScreenPresentation(session, active[0].id);
  session = recordOutcome(session, active[0].id, "demonstrou-espontaneamente", 2_000);
  hint = nextActionHint(session, active, 0);
  assert.match(hint, new RegExp(active[1].title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  // Última estação registrada: a dica manda encerrar e revisar.
  const last = active.length - 1;
  session = confirmOffScreenPresentation(session, active[last].id);
  session = recordOutcome(session, active[last].id, "recusou", 3_000);
  hint = nextActionHint(session, active, last);
  assert.match(hint, /revis/i);
  // Em pausa: a dica manda retomar do mesmo ponto.
  session = pauseSession(session, 4_000);
  hint = nextActionHint(session, active, last);
  assert.match(hint, /pausa|retom/i);
  session = resumeSession(session, 5_000);
  assert.equal(session.runningSince, 5_000);
});

test("revisão do médico: uma página por domínio com apoio nomeado, exemplo concreto e o que observar depois", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  let session = createSession(route, 10_000);
  const social = route.stations.find((s) => s.source === COVERAGE_SOURCE && s.domain === "social");
  assert.ok(social);
  session = confirmOffScreenPresentation(session, social.id);
  session = recordOutcome(session, social.id, "demonstrou-com-apoio-verbal", 11_000, "Aceitou o papel de cuidar da boneca depois do convite.");
  const review = renderDoctorReviewText(session);
  assert.match(review, /Interação social/);
  assert.match(review, /com apoio verbal/i);
  assert.match(review, /Aceitou o papel de cuidar da boneca/);
  assert.match(review, /Vale observar depois/);
  assert.match(review, /prevista/i);
  assert.match(review, /oferecida/i);
  assert.match(review, /observada/i);
  assert.doesNotMatch(review, /escore|pontuação|diagnóstico:|classifica/i);
});

test("revisão do médico: recusa, sem oportunidade e não alcançado nunca viram falha nem ausência de habilidade", () => {
  const route = buildRoute({ months: 20 });
  assert.ok(route);
  let session = createSession(route, 20_000);
  const fine = route.stations.find((s) => s.source === COVERAGE_SOURCE && s.domain === "motor-fino");
  assert.ok(fine);
  session = confirmOffScreenPresentation(session, fine.id);
  session = recordOutcome(session, fine.id, "recusou", 21_000);
  const review = renderDoctorReviewText(session);
  assert.match(review, /recusou \(respeitado\)/i);
  assert.doesNotMatch(review, /falhou|não conseguiu|atraso/i);
});

test("jornada 18 meses com a cobertura: apresentar fora da tela, registrar, pausar e encerrar cedo preserva tudo", () => {
  const route = buildRoute({ months: 18 });
  assert.ok(route);
  let session = createSession(route, 30_000);
  const fine = route.stations.find((s) => s.source === COVERAGE_SOURCE && s.domain === "motor-fino");
  assert.ok(fine);
  session = confirmOffScreenPresentation(session, fine.id);
  assert.ok(session.presented.includes(fine.id));
  session = recordOutcome(session, fine.id, "demonstrou-com-modelo-ou-gesto", 31_000, "Empilhou com o cuidador.");
  session = pauseSession(session, 32_000);
  assert.equal(session.runningSince, null);
  // Em pausa, registrar não progride — e nada do que foi anotado se perde.
  const frozen = recordOutcome(session, fine.id, "recusou", 33_000);
  assert.equal(frozen.records[fine.id].outcome, "demonstrou-com-modelo-ou-gesto");
  const review = renderDoctorReviewText(session);
  assert.match(review, /Empilhou com o cuidador/);
});
