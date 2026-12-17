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
  presentationBlockReason,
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

test("apresentar marca a estação, embaralha uma vez e preserva toques ao reabrir", () => {
  const route = route48();
  let session = createSession(route, 0);
  session = presentStation(session, "eon", 42);
  assert.ok(session.presented.includes("eon"), "apresentar deve marcar a estação como apresentada");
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
  assert.ok(reason && /atividade de origem/i.test(reason) && /fora da tela/i.test(reason),
    `motivo deve nomear a origem e o modo fora da tela, veio: ${reason}`);
});

test("interação da apresentação não vaza entre sessões", () => {
  const route = route48();
  const fresh = createSession(route, 0);
  assert.deepEqual(fresh.interactions, {});
  assert.deepEqual(fresh.presented, []);
});
