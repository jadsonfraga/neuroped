// OBS-10 · modo Fases · mapa de estações. Contrato: camada só de apresentação, derivada do estado; progresso de
// navegação, nunca de desempenho. Categorias diferentes produzem o mesmo mapa; só "não aplicado" aparece, como fato de registro.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { AGE_BANDS, PHASES } from "../../client/src/features/obs10/protocol";
import { buildFasesPlan, flattenPlan, markObservation, FASES_SKIP } from "../../client/src/features/obs10/fases/model";
import { JOURNEY_NOTE, cardStatus, checkpointOf, interludeRoute, journeyStations, trailPercent } from "../../client/src/features/obs10/fases/journey";

const band = AGE_BANDS.find((item) => item.id === "y04")!;
const plan = buildFasesPlan(band, band.min, false);
const cards = flattenPlan(plan);
const markAll = (outcome: string, upTo: number) =>
  cards.slice(0, upTo).map((card) => markObservation(card.task, outcome === "NA" ? { outcome: "NA", assistance: FASES_SKIP[0] } : { outcome: outcome as never }, 5, undefined, false));
const states = (list: ReturnType<typeof journeyStations>) => list.map((station) => station.state);

test("trilha única Preparo → seis fases → Entrega, na ordem do protocolo", () => {
  const stations = journeyStations(plan, [], "play", 0, null);
  assert.equal(stations.length, PHASES.length + 2);
  assert.deepEqual(stations.map((station) => station.label), ["Preparo", ...PHASES.map((_, index) => `Fase ${index + 1}`), "Entrega"]);
  assert.deepEqual(states(stations), ["done", "current", "next", "idle", "idle", "idle", "idle", "idle"]);
  assert.equal(stations.filter((station) => station.state === "current").length, 1);
});

test("durante a coleta: fases anteriores percorridas ou parciais, atual, próxima e a seguir", () => {
  const firstTwo = plan[0].cards.length + plan[1].cards.length;
  const complete = journeyStations(plan, markAll("E", firstTwo), "play", 2, null);
  assert.deepEqual(states(complete).slice(0, 5), ["done", "done", "done", "current", "next"]);
  // Pulou para a fase 3 deixando a fase 2 sem marca: não aparece como percorrida.
  const skippedAhead = journeyStations(plan, markAll("E", plan[0].cards.length), "play", 2, null);
  assert.equal(skippedAhead[2].state, "partial");
  assert.equal(skippedAhead[2].detail, `0/${plan[1].cards.length}`);
});

test("na parada entre fases nenhuma estação é atual; a próxima fase vem tracejada", () => {
  const observations = markAll("E", plan[0].cards.length);
  const between = journeyStations(plan, observations, "play", 1, { done: 0, final: false });
  assert.equal(between.some((station) => station.state === "current"), false);
  assert.deepEqual(states(between).slice(0, 4), ["done", "done", "next", "idle"]);
  const last = journeyStations(plan, markAll("E", cards.length), "play", PHASES.length - 1, { done: PHASES.length - 1, final: true });
  assert.equal(last.at(-1)?.state, "next", "depois da última fase, a próxima estação é a entrega");
  assert.equal(last.some((station) => station.state === "current"), false);
});

test("ao final, a entrega é a estação atual e as fases mostram só se ficaram completas", () => {
  const end = journeyStations(plan, markAll("ND", plan[0].cards.length), "end", 0, null);
  assert.equal(end.at(-1)?.state, "current");
  assert.equal(end[1].state, "done");
  assert.ok(end.slice(2, -1).every((station) => station.state === "partial"));
});

test("categoria não muda o mapa: fez, com ajuda, não fez, não quis ou pulou dão o mesmo desenho", () => {
  const upTo = plan[0].cards.length + 1;
  const reference = JSON.stringify(journeyStations(plan, markAll("E", upTo), "play", 1, null));
  for (const outcome of ["V", "M", "A", "ND", "R", "NA"]) {
    assert.equal(JSON.stringify(journeyStations(plan, markAll(outcome, upTo), "play", 1, null)), reference, `categoria ${outcome}`);
  }
});

test("rota da parada: estados factuais, sem categoria da resposta", () => {
  const first = plan[0].cards;
  const observations = [
    markObservation(first[0].task, { outcome: "ND" }, 5, undefined, false),
    ...(first[1] ? [markObservation(first[1].task, { outcome: "NA", assistance: FASES_SKIP[2] }, 9, undefined, false)] : []),
  ];
  const route = interludeRoute(plan, observations, { done: 0, final: false });
  assert.equal(route.length, first.length + plan[1].cards.length);
  assert.equal(route[0].status, "marcado");
  if (first[1]) assert.equal(route[1].status, "não aplicado · motivo registrado");
  const upcoming = route.slice(first.length);
  assert.equal(upcoming[0].status, "próxima estação");
  assert.ok(upcoming.slice(1).every((station) => station.status === "a seguir" && station.state === "idle"));
  assert.deepEqual(route.map((station) => station.number), route.map((_, index) => index + 1), "numeração contínua da sessão");
  assert.equal(interludeRoute(plan, [], { done: PHASES.length - 1, final: true }).length, plan[PHASES.length - 1].cards.length);
  const statuses = new Set(cards.flatMap((card) => ["E", "V", "M", "A", "ND", "R"].map((outcome) => cardStatus(card, [markObservation(card.task, { outcome: outcome as never }, 1, undefined, false)]).status)));
  assert.deepEqual([...statuses], ["marcado"]);
  assert.equal(cardStatus(cards[0], []).status, "sem marca");
});

test("faixa do cartão: estação na sessão, posição na fase e próximo cartão", () => {
  const spot = checkpointOf(plan, cards[0]);
  assert.deepEqual(spot, { position: 1, total: cards.length, inPhase: 1, phaseTotal: plan[0].cards.length, next: cards[1].task.title });
  assert.equal(checkpointOf(plan, cards[cards.length - 1]).next, null);
});

test("linha da trilha preenche até a última estação alcançada", () => {
  assert.equal(trailPercent(journeyStations(plan, [], "play", 0, null)), Math.round((1 / 7) * 100));
  assert.equal(trailPercent(journeyStations(plan, [], "end", 0, null)), 100);
});

test("sem linguagem de desempenho no mapa e na tela", () => {
  const sources = [
    readFileSync("client/src/features/obs10/fases/journey.ts", "utf8"),
    readFileSync("client/src/features/obs10/fases/FasesMode.tsx", "utf8"),
    readFileSync("client/src/features/obs10/fases/fases.css", "utf8"),
  ];
  for (const source of sources) assert.doesNotMatch(source, /estrela|\bXP\b|ranking|acertou|errou|\bvidas?\b|pr[eê]mio|n[ií]vel clínico/i);
  assert.match(JOURNEY_NOTE, /navegação, não desempenho/);
  assert.doesNotMatch(readFileSync("client/src/features/obs10/fases/journey.ts", "utf8"), /setObservations|markObservation\(|amendObservation/, "o mapa não grava nada");
  assert.match(readFileSync("client/src/features/obs10/fases/fases.css", "utf8"), /prefers-reduced-motion:reduce/);
});
