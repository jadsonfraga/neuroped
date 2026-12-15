/**
 * Faixa de 20 anos (240–251 meses) — lote AM20 aprovado pelo Dr. Jadson em
 * 2026-12-14 e integrado atrás do motor de dois blocos. Provas do lote:
 * fronteiras 239→240 e 251→252, pares Pré/Sala por fase designada, autoria e
 * apoios no mapa, reabertura de estímulo, isolamento (nenhuma tela infantil) e
 * simulação cronometrada com tempos separados por fase.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { buildRoute } from "../../client/src/features/amanda/circuito60";
import { buildRoute20 } from "../../client/src/features/amanda/circuito60Faixa20";
import { planTwoPhases, startShift, updateShift, phaseMap } from "../../client/src/features/amanda/circuito60DuasFases";

const min = (n: number) => n * 60_000;
const person = (key: string, months = 245) => ({ key, label: "Pessoa sintética", months });

test("fronteiras: 239 é rota legada; 240–251 é faixa de 20 anos; 252 não tem rota", () => {
  const p239 = planTwoPhases({ months: 239 })!;
  assert.notEqual(p239.source?.band, "20 anos");
  assert.equal(buildRoute({ months: 240 }), null, "a rota legada continua terminando em 239");
  for (const months of [240, 245, 251]) {
    const plan = planTwoPhases({ months })!;
    assert.equal(plan.source?.band, "20 anos", `${months} meses`);
    assert.equal(plan.year, 20);
  }
  assert.equal(planTwoPhases({ months: 252 }), null);
  assert.equal(buildRoute20({ months: 239 }), null);
  assert.equal(buildRoute20({ months: 252 }), null);
  assert.equal(buildRoute20({ months: 240.5 }), null);
});

test("pares AM20: 7 estações na Pré e 7 na Sala, mesma área, atividades distintas por fase", () => {
  const plan = planTwoPhases({ months: 245 })!;
  assert.equal(plan.pre.length, 7);
  assert.equal(plan.room.length, 7);
  assert.equal(plan.pre.reduce((sum, s) => sum + s.minutes, 0), 14, "orçamento do lote: 14 min na Pré");
  assert.equal(plan.room.reduce((sum, s) => sum + s.minutes, 0), 14, "orçamento do lote: 14 min na Sala");
  for (const pre of plan.pre) {
    const sala = plan.room.find(s => s.title === pre.title);
    assert.ok(sala, `par da Sala ausente para ${pre.title}`);
    assert.notEqual(sala.id, pre.id);
    assert.notEqual(sala.prompt, pre.prompt, "Sala é segundo contexto, não reaplicação");
    assert.equal(sala.source, pre.source);
  }
  const ids = [...plan.pre, ...plan.room].map(s => s.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("nenhuma estação AM20 usa tela infantil; apresentação é fora da tela", () => {
  const route = buildRoute20({ months: 245 })!;
  for (const station of route.stations) assert.equal(station.childScreen, false, station.id);
  let shift = updateShift(startShift(), { type: "enroll", person: person("A") });
  shift = updateShift(shift, { type: "activate", person: person("A"), now: 0 });
  const vis = shift.entries.get("A")!.plan.pre.find(s => s.id === "am20-vis-pre")!;
  const before = shift;
  shift = updateShift(shift, { type: "present", key: "A", stationId: vis.id, seed: 3, now: 1 });
  assert.equal(shift, before, "present não pode expor tela infantil nesta faixa");
  shift = updateShift(shift, { type: "confirm-offscreen", key: "A", stationId: vis.id, now: 1 });
  assert.ok(shift.entries.get("A")!.session.presented.includes(vis.id));
});

test("candidatas de reuso ficam registradas como aguardando decisão — nunca cobertura", () => {
  const plan = planTwoPhases({ months: 245 })!;
  assert.deepEqual([...plan.gaps].sort(), ["motor-fino", "social"]);
  const route = plan.source!;
  const entre = route.stations.find(s => s.id === "am20-cand-entre-contextos")!;
  const foco = route.stations.find(s => s.id === "am20-cand-foco-em-acao")!;
  assert.equal(entre.status, "aguardando-decisao");
  assert.equal(foco.status, "aguardando-decisao");
  assert.match(entre.statusReason ?? "", /mesmo comportamento/i);
  assert.match(foco.statusReason ?? "", /segundo contexto/i);
  assert.ok(![...plan.pre, ...plan.room].some(s => s.id === entre.id || s.id === foco.id),
    "candidata não entra em fase alguma antes da prova de equivalência");
});

test("jornada 20 anos: enroll, registro nas duas fases, reabertura e mapa com autoria", () => {
  const a = person("A");
  let shift = updateShift(startShift(), { type: "enroll", person: a });
  assert.equal(shift.entries.size, 1, "240–251 meses agora inicia atendimento");
  shift = updateShift(shift, { type: "activate", person: a, now: 0 });
  const lingPre = shift.entries.get("A")!.plan.pre.find(s => s.id === "am20-ling-pre")!;
  shift = updateShift(shift, { type: "confirm-offscreen", key: "A", stationId: lingPre.id, now: min(1) });
  shift = updateShift(shift, { type: "record", key: "A", stationId: lingPre.id, outcome: "demonstrou-com-apoio-verbal", now: min(2), note: "registro sintético" });
  // Reabertura do mesmo estímulo: limpar o desfecho preserva a apresentação.
  shift = updateShift(shift, { type: "clear", key: "A", stationId: lingPre.id, now: min(3) });
  assert.ok(shift.entries.get("A")!.session.presented.includes(lingPre.id));
  assert.equal(shift.entries.get("A")!.session.records[lingPre.id], undefined);
  shift = updateShift(shift, { type: "record", key: "A", stationId: lingPre.id, outcome: "demonstrou-com-apoio-verbal", now: min(4), note: "registro sintético" });
  shift = updateShift(shift, { type: "tick", key: "A", now: min(31) });
  assert.equal(shift.entries.get("A")!.phase, "deslocamento");
  assert.equal(shift.entries.get("A")!.preElapsed, min(30));
  shift = updateShift(shift, { type: "start-room", person: a, now: min(35) });
  const motSala = shift.entries.get("A")!.plan.room.find(s => s.id === "am20-mot-sala")!;
  shift = updateShift(shift, { type: "confirm-offscreen", key: "A", stationId: motSala.id, now: min(36) });
  shift = updateShift(shift, { type: "record", key: "A", stationId: motSala.id, outcome: "demonstrou-espontaneamente", now: min(37) });
  shift = updateShift(shift, { type: "tick", key: "A", now: min(66) });
  const entry = shift.entries.get("A")!;
  assert.equal(entry.phase, "final");
  assert.equal(entry.preElapsed, min(30));
  assert.equal(entry.roomElapsed, min(30));
  const map = phaseMap(entry, "final");
  assert.equal(map.elapsedMs, min(60), "elapsedMs soma as fases; os tempos por fase ficam separados na entry");
  const linguagem = map.domains.find(d => d.domain === "linguagem")!;
  assert.equal(linguagem.demonstrated.length, 1);
  assert.match(linguagem.demonstrated[0].outcome, /apoio verbal/i, "o mapa mostra o apoio usado");
  const origemLing = map.origin.find(o => o.id === "am20-ling-pre")!;
  assert.match(origemLing.source, /SuperNeuroPed — atividade autoral/);
  assert.equal(origemLing.phase, "pre");
  const social = map.domains.find(d => d.domain === "social")!;
  assert.equal(social.demonstrated.length, 0);
  assert.ok(social.awaitingDecision.length >= 1, "social aguarda a prova da candidata, sem cobertura inventada");
});
