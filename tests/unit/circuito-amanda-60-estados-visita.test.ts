/**
 * Circuito Amanda 60 — PR1 (critério comportamental): cobertura NÃO é estado
 * da estação. Aos 48 meses, na mesma sessão:
 *  - "História em três cenas" é ABERTA no painel adulto, sem apresentar o
 *    estímulo e sem registrar → "Visitada sem registro";
 *  - outra estação ativa NUNCA é aberta → "Não visitada/não alcançada";
 *  - uma terceira estação é APRESENTADA e recebe o desfecho explícito
 *    "não demonstrou nesta oportunidade" → aparece com esse desfecho;
 *  - uma quarta é apresentada sem registro → "Apresentada sem registro".
 * Abrir cartão não é apresentar; ausência de anotação não é recusa, falha ou
 * falta de habilidade. Estado de visita vive só na sessão temporária.
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-estados-visita.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDomainMap, buildRoute, createSession, markStationOpened, markStationPresented,
  recordOutcome, renderDomainMapText, reviseOutcome,
} from "../../client/src/features/amanda/circuito60";

function route48() {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  return route;
}

test("três situações distintas na mesma sessão de 48 meses", () => {
  const route = route48();
  const eon = route.stations.find((s) => s.id === "eon");
  const tablet = route.stations.find((s) => s.id === "tablet");
  const motor = route.stations.find((s) => s.id === "motor");
  const direct = route.stations.find((s) => s.id === "direct");
  assert.ok(eon && tablet && motor && direct);

  let session = createSession(route, 0);
  // 1) História: abre o cartão no painel, não apresenta, não registra.
  session = markStationOpened(session, "eon");
  // 2) "Reto ou ondulado" (tablet): nunca aberta — nenhum toque na sessão.
  // 3) Motor: apresentada de fato e desfecho explícito registrado.
  session = markStationPresented(session, "motor");
  session = recordOutcome(session, "motor", "nao-demonstrou-nesta-oportunidade", 0);
  // 4) DIRECT-5: apresentada, sem registro.
  session = markStationPresented(session, "direct");

  const map = buildDomainMap(session);
  const linguagem = map.find((e) => e.domain === "linguagem");
  const motorFino = map.find((e) => e.domain === "motor-fino");
  const motorGrosso = map.find((e) => e.domain === "motor-grosso");
  const cognicao = map.find((e) => e.domain === "cognicao");
  assert.ok(linguagem && motorFino && motorGrosso && cognicao);

  assert.ok(linguagem.visitedNoRecord.includes("História em três cenas"),
    "História aberta sem registro deve ser 'Visitada sem registro'");
  assert.ok(motorFino.notVisited.includes("Reto ou ondulado"),
    "estação nunca aberta deve ser 'Não visitada/não alcançada'");
  assert.ok(motorGrosso.notDemonstrated.some((d) => d.title === "Movimento no apoio habitual"),
    "desfecho explícito deve aparecer como não demonstrou");
  assert.ok(cognicao.presentedNoRecord.includes("Mude a regra"),
    "apresentada sem registro deve ser 'Apresentada sem registro'");

  // Ausência de anotação não vira recusa nem sem-oportunidade genérica.
  assert.deepEqual(linguagem.refused, []);
  assert.ok(!linguagem.noOpportunity.some((d) => d.title === "História em três cenas"));
  assert.ok(!motorFino.noOpportunity.some((d) => d.title === "Reto ou ondulado"));
});

test("mapa de texto separa as três situações com os rótulos exatos", () => {
  const route = route48();
  let session = createSession(route, 0);
  session = markStationOpened(session, "eon");
  session = markStationPresented(session, "motor");
  session = recordOutcome(session, "motor", "nao-demonstrou-nesta-oportunidade", 0);
  const text = renderDomainMapText(session);
  assert.match(text, /Visitada sem registro:\n- História em três cenas/);
  assert.match(text, /Não visitada\/não alcançada:\n- Reto ou ondulado/);
  assert.match(text, /Não demonstrado nesta oportunidade:\n- Movimento no apoio habitual/);
});

test("apresentada sem registro aparece com esse rótulo no mapa de texto", () => {
  const route = route48();
  let session = createSession(route, 0);
  session = markStationPresented(session, "direct");
  const text = renderDomainMapText(session);
  assert.match(text, /Apresentada sem registro:\n- Mude a regra/);
});

test("estado de visita não vaza entre sessões nem nasce de abrir a rota", () => {
  const route = route48();
  const fresh = createSession(route, 0);
  const map = buildDomainMap(fresh);
  for (const entry of map) {
    assert.deepEqual(entry.visitedNoRecord, []);
    assert.deepEqual(entry.presentedNoRecord, []);
  }
  const linguagem = map.find((e) => e.domain === "linguagem");
  assert.ok(linguagem);
  assert.ok(linguagem.notVisited.includes("História em três cenas"),
    "sem nenhuma abertura, a História é não visitada — não 'visitada' por existir na rota");
});

test("marcar abertura é idempotente e não cria registro nem adaptação", () => {
  const route = route48();
  let session = createSession(route, 0);
  session = markStationOpened(session, "eon");
  const again = markStationOpened(session, "eon");
  assert.equal(again, session, "segunda abertura deve ser no-op");
  assert.deepEqual(session.records, {});
  assert.deepEqual(session.adaptations, []);
  // Lacuna aguardando decisão não ganha estado de visita.
  const lacuna = markStationOpened(session, "lacuna-social");
  assert.equal(lacuna, session);
});

test("retirar e restaurar o desfecho preserva nota, toques e apresentação", () => {
  let session = markStationPresented(createSession(route48(), 0), "eon");
  session = recordOutcome(session, "eon", "demonstrou-espontaneamente", 1, "nota sintética");
  const retired = reviseOutcome(session, "eon", null);
  assert.equal(retired.records.eon.withdrawn, true, "registro deve sair do mapa sem perder a marcação anterior");
  assert.equal(retired.records.eon.note, "nota sintética");
  assert.equal(retired.records.eon.touches, 1);
  assert.equal(retired.adaptations.length, 1, "histórico temporário permanece");
  const map = renderDomainMapText(retired);
  assert.match(map, /Apresentada sem registro:\n- História em três cenas/);
  assert.doesNotMatch(map, /Demonstrou espontaneamente nesta estação/);
  assert.equal(reviseOutcome(retired, "eon", null), retired);
  assert.equal(reviseOutcome(retired, "inexistente", null), retired);
  const restored = reviseOutcome(retired, "eon", retired.records.eon.outcome);
  assert.equal(restored.records.eon.withdrawn, false);
  assert.equal(restored.records.eon.touches, 1);
  assert.equal(restored.records.eon.revisions, 2);
  assert.match(renderDomainMapText(restored), /História em três cenas: demonstrou espontaneamente — nota: nota sintética/);
});
