/**
 * Circuito Amanda 60 — PR2: atividade aprovada "História em três cenas"
 * (EON Digital, missão eon-4-language) na faixa de 48 meses (4 anos) e seu
 * mapeamento: estação EON da rota → domínio Linguagem do circuito → mapa.
 *
 * Caracterização do comportamento correto já existente no plano Amanda:
 * este teste trava o mapeamento para que nenhuma refatoração o perca em
 * silêncio. Nenhum conteúdo clínico novo é criado aqui.
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-historia-3-cenas.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDomainMap, buildRoute, createSession, recordOutcome, stationCard,
} from "../../client/src/features/amanda/circuito60";
import { eonMissionsForAge } from "../../client/src/features/eon-digital/protocol";

test("missão de origem: eon-4-language é sequência de 3 cenas, domínio linguagem", () => {
  const mission = eonMissionsForAge(4).find((m) => m.id === "eon-4-language");
  assert.ok(mission);
  assert.equal(mission.title, "História em três cenas");
  assert.equal(mission.domain, "linguagem");
  assert.equal(mission.kind, "sequence");
  assert.equal(mission.options.length, 3);
});

test("48–59 meses: estação EON da rota é a História em três cenas, ativa e essencial em Linguagem", () => {
  for (const months of [48, 52, 59]) {
    const route = buildRoute({ months });
    assert.ok(route, `${months}m sem rota`);
    const eon = route.stations.find((s) => s.id === "eon");
    assert.ok(eon, `${months}m sem estação EON`);
    assert.equal(eon.title, "História em três cenas");
    assert.equal(eon.source, "EON Digital");
    assert.equal(eon.domain, "linguagem");
    assert.equal(eon.status, "ativa");
    assert.equal(eon.essential, true);
    assert.equal(eon.childScreen, true);
  }
});

test("fora de 48–59 meses a estação EON não é a História em três cenas", () => {
  for (const months of [36, 47, 60]) {
    const route = buildRoute({ months });
    assert.ok(route);
    const eon = route.stations.find((s) => s.id === "eon");
    assert.ok(eon);
    assert.notEqual(eon.title, "História em três cenas");
  }
});

test("cartão da assistente da História usa o convite e o guia da missão aprovada", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const eon = route.stations.find((s) => s.id === "eon");
  assert.ok(eon);
  const card = stationCard(eon);
  assert.match(card.script, /Vamos organizar e contar esta história\?/);
  assert.match(card.objective, /ordenar e narrar/i);
  assert.match(card.doNotSay, /não diga se a resposta está certa ou errada/i);
});

test("registro na História cai no mapa de Linguagem com o título da atividade", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  let session = createSession(route, 0);
  session = recordOutcome(session, "eon", "demonstrou-com-modelo-ou-gesto", 0, "ordenou com apoio do gesto da assistente");
  const map = buildDomainMap(session);
  const linguagem = map.find((e) => e.domain === "linguagem");
  assert.ok(linguagem);
  const hit = linguagem.demonstrated.find((d) => d.title === "História em três cenas");
  assert.ok(hit);
  assert.equal(hit.outcome, "Demonstrou com modelo ou gesto");
});
