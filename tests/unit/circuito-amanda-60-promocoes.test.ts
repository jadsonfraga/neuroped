/**
 * Promoções aprovadas (2026-12-14) — condensados e substituições fora da rota
 * viram estações da Fase Sala do motor de dois blocos, sem tocar na rota
 * clássica. REGRA ATUALIZADA por decisão expressa do Dr. Jadson em
 * 2026-12-15 17:50 -03 ("RELIGUE TUDO MESMO QUE PASSE DE 60 MINUTOS"): o
 * teto de 25 min da Sala NÃO bloqueia promoções — elas são oferecidas
 * integralmente e o estouro é aceito e visível no total real do plano.
 * (Atualizar esta regra não é afrouxar teste: é a regra nova decidida pelo
 * titular; os demais contratos deste arquivo seguem intactos.)
 */
import assert from "node:assert/strict";
import test from "node:test";
import { buildRoute } from "../../client/src/features/amanda/circuito60";
import { planTwoPhases, startShift, updateShift } from "../../client/src/features/amanda/circuito60DuasFases";
import { promotionsFor } from "../../client/src/features/amanda/circuito60Promocoes";

const person = (key: string, months = 84) => ({ key, label: "Pessoa sintética", months });

test("rota clássica intacta: nenhuma promoção entra em buildRoute", () => {
  for (const months of [24, 48, 84, 120, 180, 239]) {
    const route = buildRoute({ months })!;
    assert.ok(route.stations.every(s => !s.id.includes("promo")), `${months} meses`);
  }
});

test("promoções existem só na Sala do plano de dois blocos; o teto de 25 min não as bloqueia (decisão 2026-12-15)", () => {
  for (let months = 24; months < 240; months++) {
    const plan = planTwoPhases({ months })!;
    const promoted = plan.room.filter(s => s.id.includes("promo"));
    for (const station of promoted) {
      assert.ok(plan.source?.stations.includes(station), "promoção precisa estar na rota da sessão");
      assert.ok(!plan.pre.includes(station), "promoção não entra na Pré");
    }
    // A disciplina de orçamento do motor para as estações da rota segue
    // intacta (≤ 25 min); quem pode passar do teto é a soma COM as promoções.
    const routeOnly = plan.room.filter(s => !s.id.includes("promo"));
    assert.ok(routeOnly.reduce((sum, s) => sum + s.minutes, 0) <= 25, `${months} meses`);
  }
  // Prova da regra nova: aos 84 meses há promoções na Sala E o total real do
  // plano passa de 25 min — oferecidas mesmo com estouro, sem truncamento.
  const plan84 = planTwoPhases({ months: 84 })!;
  const promoted84 = plan84.room.filter(s => s.id.includes("promo"));
  assert.ok(promoted84.length > 0, "aos 84 meses deve haver promoções na Sala");
  assert.ok(plan84.room.reduce((sum, s) => sum + s.minutes, 0) > 25,
    "total da Sala com promoções deve registrar o estouro, não escondê-lo");
});

test("grupo cognitivo promovido carrega a demanda real, não o rótulo do banco", () => {
  const promos8 = promotionsFor({ months: 96 }, 25);
  const visual = promos8.find(p => p.id.startsWith("promo-cog-reconhecimento-visual"));
  assert.ok(visual, "aos 8 anos o pareamento genuíno segue promovido como visual");
  assert.equal(visual.domain, null);
  const promos = promotionsFor({ months: 108 }, 25);
  assert.ok(!promos.some(p => p.id.startsWith("promo-cog-reconhecimento-visual")),
    "aos 9 anos não há pareamento genuíno no banco — nada é promovido como visual");
  const seq = promos.find(p => p.id.includes("descobrir-regra"));
  assert.ok(seq, "sequência é promovida como conhecimentos gerais, não como visual");
  assert.equal(seq.domain, "cognicao");
  assert.match(seq.observe, /descobrir-regra/);
});

test("promoção é registrável na Sala como qualquer estação", () => {
  const a = person("A");
  let shift = updateShift(startShift(), { type: "enroll", person: a });
  shift = updateShift(shift, { type: "activate", person: a, now: 0 });
  shift = updateShift(shift, { type: "tick", key: "A", now: 30 * 60_000 });
  shift = updateShift(shift, { type: "start-room", person: a, now: 31 * 60_000 });
  const promo = shift.entries.get("A")!.plan.room.find(s => s.id.includes("promo"))!;
  assert.ok(promo, "deve haver ao menos uma promoção aos 7 anos");
  shift = updateShift(shift, { type: "confirm-offscreen", key: "A", stationId: promo.id, now: 32 * 60_000 });
  shift = updateShift(shift, { type: "record", key: "A", stationId: promo.id, outcome: "demonstrou-espontaneamente", now: 33 * 60_000 });
  assert.equal(shift.entries.get("A")!.session.records[promo.id]?.outcome, "demonstrou-espontaneamente");
});

test("sem orçamento na Sala, nenhuma promoção é forçada", () => {
  assert.deepEqual(promotionsFor({ months: 84 }, 0), []);
});
