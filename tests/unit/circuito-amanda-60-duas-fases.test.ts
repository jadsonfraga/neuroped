import assert from "node:assert/strict";
import test from "node:test";
import * as circuito from "../../client/src/features/amanda/circuito60";
import * as fluxo from "../../client/src/features/amanda/circuito60DuasFases";

const { planTwoPhases, startShift, updateShift, phaseMap } = fluxo;
const min = (n: number) => n * 60_000;
const person = (key: string, months = 48) => ({ key, label: "Pessoa sintética", months });

test("19 anos completos têm fronteiras exatas; 20 tem rota própria do lote AM20 (aprovado em 2026-12-14)", () => {
  for (let year = 2; year <= 20; year++) {
    for (const months of [year * 12, year * 12 + 11]) {
      const p = planTwoPhases({ months });
      assert.equal(p?.year, year);
      assert.equal(p?.source?.months, months);
      if (year === 20) {
        // Lote AM20 integrado: 7 pares Pré/Sala; social e motora fina seguem
        // lacuna/candidata — a prova completa mora em circuito-amanda-60-faixa-20.
        assert.equal(p?.source?.band, "20 anos");
        assert.equal(p?.pre.length, 7);
        assert.equal(p?.room.length, 7);
        assert.deepEqual([...(p?.gaps ?? [])].sort(), ["motor-fino", "social"]);
      }
    }
  }
  for (const months of [23, 252, -1, 47.9, NaN]) assert.equal(planTwoPhases({ months }), null);
});

test("Pré prioriza uma âncora por domínio e a Sala não improvisa motor grosso", () => {
  for (let months = 24; months < 240; months++) {
    const plan = planTwoPhases({ months })!;
    assert.ok(plan.pre.reduce((sum, s) => sum + s.minutes, 0) <= 27);
    // Decisão do Dr. Jadson 2026-12-15 17:50 -03 ("religue tudo mesmo que
    // passe de 60 minutos"): o teto de 25 min vale para as estações da rota;
    // as promoções religadas entram além dele, com o estouro visível no total.
    assert.ok(plan.room.filter(s => !s.id.includes("promo")).reduce((sum, s) => sum + s.minutes, 0) <= 25);
    assert.equal(new Set(plan.pre.map(s => s.domain)).size, plan.pre.length);
    assert.ok(plan.room.every(s => s.domain !== "motor-grosso"));
    assert.equal(new Set([...plan.pre, ...plan.room].map(s => s.id)).size, plan.pre.length + plan.room.length);
    for (const station of [...plan.pre, ...plan.room]) assert.ok(plan.source?.stations.includes(station));
  }
});

test("esteira sintética preserva observações e separa deslocamento, dois limites e a próxima pessoa", () => {
  let shift = startShift();
  const a = person("A"), b = person("B", 84), c = person("C", 252);
  shift = updateShift(shift, { type: "enroll", person: c });
  assert.equal(shift.entries.size, 0, "faixa sem conteúdo não inicia atendimento");
  shift = updateShift(shift, { type: "enroll", person: a });
  shift = updateShift(shift, { type: "enroll", person: b });
  assert.equal(updateShift(shift, { type:"activate", person:{...a,months:49}, now:0 }), shift);
  shift = updateShift(shift, { type:"activate", person:a, now:0 });
  const first = shift.entries.get("A")!.plan.pre.find(s => !s.childScreen)!;
  assert.equal(updateShift(shift, { type:"record", key:"A", stationId:first.id, outcome:"demonstrou-espontaneamente", now:1 }), shift);
  shift = updateShift(shift, { type:"confirm-offscreen", key:"A", stationId:first.id, now:1 });
  shift = updateShift(shift, { type:"record", key:"A", stationId:first.id, outcome:"demonstrou-espontaneamente", now:2, note:"registro sintético A" });
  assert.equal(shift.entries.get("A")!.session.records[first.id]?.note, "registro sintético A");
  assert.equal(updateShift(shift, { type:"record", key:"B", stationId:first.id, outcome:"recusou", now:3 }),shift);
  const before = shift;
  shift = updateShift(shift, { type:"tick", key:"A", now:min(31) });
  assert.equal(shift.entries.get("A")!.phase, "deslocamento");
  assert.equal(shift.entries.get("A")!.preElapsed, min(30));
  assert.equal(phaseMap(shift.entries.get("A")!, "pre").domains.flatMap(d=>d.demonstrated).length,1);
  assert.deepEqual(before.entries.get("A")!.session.records,shift.entries.get("A")!.session.records);
  assert.equal(updateShift(shift, { type:"start-room", person:{...a,label:"Outra"}, now:min(33) }),shift);
  shift = updateShift(shift, { type:"start-room", person:a, now:min(33) });
  shift = updateShift(shift, { type:"pause", key:"A", now:min(38) });
  assert.equal(updateShift(shift, { type:"episode", key:"A", now:min(40) }),shift);
  shift = updateShift(shift, { type:"activate", person:a, now:min(40) });
  shift = updateShift(shift, { type:"tick", key:"A", now:min(65) });
  assert.equal(shift.entries.get("A")!.phase, "final");
  assert.equal(phaseMap(shift.entries.get("A")!, "final").elapsedMs,min(60));
  shift = updateShift(shift, { type:"activate", person:b, now:min(65) });
  assert.equal(shift.selectedKey, "B");
  assert.deepEqual(shift.entries.get("B")!.session.records, {});
  assert.deepEqual(shift.entries.get("A")!.session.records,before.entries.get("A")!.session.records);
  // Piloto reativado por ordem direta expressa do Dr. Jadson em 2026-12-14
  // às 20:44 -03 ("DESTRAVE O AMANDA 60 E COLOQUE ELE NO AR IMEDIATAMENTE"),
  // que dispensou o teste fictício prévio: a suspensão declarada neste
  // núcleo passa a ser `false` — o motor de dois blocos segue isolado e
  // sem escrita clínica, mas o piloto do Circuito não está mais suspenso.
  assert.equal(circuito.CIRCUITO60_PILOT_SUSPENDED,false);
});

test("pedido do médico não troca a estação; só responde com estação registrada do domínio pedido", () => {
  const a = person("A");
  let state = updateShift(startShift(), { type:"enroll", person:a });
  state = updateShift(state, { type:"activate", person:a, now:0 });
  state = updateShift(state, { type:"tick", key:"A", now:min(30) });
  state = updateShift(state, { type:"start-room", person:a, now:min(30) });
  const prev = state.entries.get("A")!.session.order;
  state = updateShift(state, { type:"request", key:"A", domain:"linguagem", now:min(31) });
  assert.deepEqual(state.entries.get("A")!.session.order, prev);
  assert.equal(updateShift(state,{type:"resolve-request",key:"A",requestId:1,stationId:"inventada",now:min(31)}),state);
  state = updateShift(state, { type:"tick", key:"A", now:min(60) });
  assert.equal(phaseMap(state.entries.get("A")!, "final").requests[0].status, "sem-oportunidade-tempo");
});

test("falta de recurso não vira lacuna clínica nem fica disponível para apresentar", () => {
  const unavailable = planTwoPhases({ months: 72, resources: { tablet:false, grossSpace:false } })!;
  assert.ok(unavailable.source?.stations.some(s => s.domain === "motor-grosso" && s.status === "sem-oportunidade"));
  assert.equal(unavailable.gaps.includes("motor-grosso"), false);
  assert.equal([...unavailable.pre, ...unavailable.room].some(s => s.domain === "motor-grosso"),false);
});

test("abrir um cartão não apresenta; reabrir missão EON preserva ordem e resposta", () => {
  const a = person("A");
  let shift = updateShift(startShift(), { type:"enroll", person:a });
  shift = updateShift(shift, {type:"activate", person:a, now:0});
  const eon = shift.entries.get("A")!.plan.pre.find(s=>s.mission) ?? shift.entries.get("A")!.plan.room.find(s=>s.mission);
  assert.ok(eon?.mission);
  if (shift.entries.get("A")!.plan.room.includes(eon)) {
    shift = updateShift(shift,{type:"tick",key:"A",now:min(30)});
    shift = updateShift(shift,{type:"start-room",person:a,now:min(33)});
  }
  const t = min(34);
  const send = (action: Parameters<typeof updateShift>[1]) => { shift = updateShift(shift,action); };
  send({type:"open",key:"A",stationId:eon.id,now:t});
  assert.ok(!shift.entries.get("A")!.session.presented.includes(eon.id));
  send({type:"present",key:"A",stationId:eon.id,seed:7,now:t});
  const sequence = shift.entries.get("A")!.session.interactions[eon.id].sequence!;
  send({type:"interact",key:"A",stationId:eon.id,event:{type:"add",value:sequence.order[0]},now:t});
  send({type:"present",key:"A",stationId:eon.id,seed:123,now:t});
  const reopened = shift.entries.get("A")!.session.interactions[eon.id].sequence!;
  assert.deepEqual(reopened.order,sequence.order);
  assert.deepEqual(reopened.final,[sequence.order[0]]);
});
