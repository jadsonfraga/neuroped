/**
 * Circuito Amanda 60 — PR2 (critério comportamental): a assistente CONSEGUE
 * aplicar a missão "História em três cenas" dentro do fluxo do circuito.
 * O motor de apresentação usa o mesmo contrato de interação da Amanda
 * clássica (amendInteraction): ordem embaralhada uma única vez, toques
 * preservados ao fechar e reabrir, sem segunda bateria e sem redigitar.
 * Estímulo ausente/adulterado bloqueia com motivo — nunca força resultado.
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-apresentacao.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPresentationEvent, buildDomainMap, buildRoute, createSession, presentStation,
  presentationBlockReason, markStationPresented, pauseSession, recordOutcome,
} from "../../client/src/features/amanda/circuito60";

function route48() {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  return route;
}

test("estação EON de 48 meses carrega a missão de origem apresentável", () => {
  const route = route48();
  const eon = route.stations.find((s) => s.id === "eon");
  assert.ok(eon);
  assert.equal(eon.mission?.id, "eon-4-language");
  assert.equal(eon.mission?.kind, "sequence");
  assert.equal(presentationBlockReason(eon, route), null);
});

test("preparar a apresentação não marca a estação, e preserva ordem e toques", () => {
  const route = route48();
  let session = createSession(route, 0);
  session = presentStation(session, "eon", 42);
  assert.ok(!session.presented.includes("eon"), "pedir abertura não comprova que o estímulo apareceu");
  assert.ok(session.opened.includes("eon"));
  const seq = session.interactions.eon?.sequence;
  assert.ok(seq, "abrir a apresentação deve abrir a sequência da missão");
  assert.deepEqual([...seq.order].sort(), ["Planta crescida", "Regar a planta", "Semente brotando"]);
  assert.equal(seq.presentations, 1);

  session = applyPresentationEvent(session, "eon", { type: "add", value: "Semente brotando" });
  session = applyPresentationEvent(session, "eon", { type: "add", value: "Regar a planta" });
  assert.deepEqual(session.interactions.eon?.sequence?.final, ["Semente brotando", "Regar a planta"]);
  assert.equal(session.interactions.eon?.sequence?.first, "Semente brotando");

  // Fecha e reabre (nova apresentação): ordem e montagem NÃO reiniciam.
  const reopened = presentStation(session, "eon", 999);
  const seq2 = reopened.interactions.eon?.sequence;
  assert.ok(seq2);
  assert.deepEqual(seq2.order, seq.order, "reabrir não pode reembaralhar a sequência");
  assert.deepEqual(seq2.final, ["Semente brotando", "Regar a planta"], "reabrir não pode apagar os toques");
  assert.equal(seq2.presentations, 2);
});

test("apresentada sem registro cai em 'Apresentada sem registro' no mapa", () => {
  const route = route48();
  let session = createSession(route, 0);
  session = presentStation(session, "eon", 7);
  assert.ok(buildDomainMap(session).find(e => e.domain === "linguagem")?.visitedNoRecord.includes("História em três cenas"));
  session = markStationPresented(session, "eon");
  const linguagem = buildDomainMap(session).find((e) => e.domain === "linguagem");
  assert.ok(linguagem);
  assert.ok(linguagem.presentedNoRecord.includes("História em três cenas"));
  assert.ok(!linguagem.visitedNoRecord.includes("História em três cenas"));
});

test("estímulo adulterado (rótulos duplicados) bloqueia com motivo e não marca apresentação", () => {
  const route = route48();
  const eon = route.stations.find((s) => s.id === "eon");
  assert.ok(eon?.mission);
  const tampered = {
    ...eon,
    mission: { ...eon.mission, options: [eon.mission.options[0], eon.mission.options[0], eon.mission.options[1]] },
  };
  const reason = presentationBlockReason(tampered, route);
  assert.ok(reason && /indisponível|íntegro/i.test(reason), `motivo esperado, veio: ${reason}`);
  const session = createSession(route, 0);
  const after = presentStation({ ...session, route: { ...route, stations: route.stations.map((s) => s.id === "eon" ? tampered : s) } }, "eon", 1);
  assert.deepEqual(after.presented, [], "bloqueio não pode marcar a estação como apresentada");
  assert.deepEqual(after.interactions, {}, "bloqueio não pode abrir interação");
});

test("abaixo de 24 meses nada é apresentável em tela (observação mediada)", () => {
  const route = buildRoute({ months: 12 });
  assert.ok(route);
  for (const station of route.stations) {
    assert.notEqual(presentationBlockReason(station, route), null,
      `${station.title} não deveria ser apresentável aos 12 meses`);
  }
});

test("estação sem missão incorporada declara o motivo em vez de fingir apresentação", () => {
  const route = route48();
  const visual = route.stations.find((s) => s.id === "visual");
  assert.ok(visual);
  assert.equal(visual.childScreen, true);
  const reason = presentationBlockReason(visual, route);
  assert.ok(reason && /não tem atividade apresentável/i.test(reason), `motivo esperado, veio: ${reason}`);
});

test("interação da apresentação não vaza entre sessões", () => {
  const route = route48();
  const fresh = createSession(route, 0);
  assert.deepEqual(fresh.interactions, {});
  assert.deepEqual(fresh.presented, []);
});

test("recusa não desloca o cartão atual nem reordena cartões anteriores sem registro", () => {
  const route = buildRoute({ months: 24 });
  assert.ok(route);
  const session = createSession(route, 0);
  const visual = route.stations.find(s => s.title === "Ache a figura igual");
  assert.ok(visual);
  const index = session.order.indexOf(visual.id);
  const result = recordOutcome(session, visual.id, "recusou", 10);
  assert.deepEqual(result.order.slice(0,index+1),session.order.slice(0,index+1));
  assert.equal(result.records[visual.id]?.outcome,"recusou");
});

test("pausa não aceita novos desfechos de aplicação", () => {
  const session = pauseSession(createSession(route48(), 0), 10);
  assert.equal(recordOutcome(session,"eon","demonstrou-espontaneamente",20),session);
});
