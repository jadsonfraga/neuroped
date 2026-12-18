/**
 * Circuito Amanda 60 — PR1 "mapa honesto": a cobertura da rota é declarada
 * domínio a domínio, sem transformar lacuna ou falta de oportunidade em
 * avaliação. Domínio sem estação ativa NÃO foi avaliado nesta sessão.
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-mapa-honesto.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRoute, createSession, renderDomainMapText, routeCoverage,
} from "../../client/src/features/amanda/circuito60";

test("cobertura de 48 meses: 5 domínios ativos — social coberto pela atividade autoral (2026-12-15 20:00), nunca 'avaliado' pela rota", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const coverage = routeCoverage(route);
  assert.deepEqual([...coverage.active].sort(),
    ["cognicao", "linguagem", "motor-fino", "motor-grosso", "social"]);
  assert.deepEqual(coverage.awaitingDecision, []);
  assert.deepEqual(coverage.noOpportunity, []);
  assert.deepEqual(coverage.notEvaluated, []);
  // Cobertura de rota não é avaliação: a estação social existe e é autoral,
  // mas nada foi "avaliado" até a sessão registrar desfecho.
  const social = route.stations.find((s) => s.domain === "social" && s.status === "ativa");
  assert.equal(social?.source, "Circuito Amanda 60 · cobertura autoral de lacuna (2026-12-15)");
});

test("cobertura sem tablet: domínios de tablet viram sem oportunidade, não lacuna nem avaliação", () => {
  const route = buildRoute({ months: 48, resources: { tablet: false, materialBox: true, grossSpace: true, caregiver: true } });
  assert.ok(route);
  const coverage = routeCoverage(route);
  assert.ok(coverage.noOpportunity.includes("linguagem"));
  assert.ok(coverage.notEvaluated.includes("linguagem"));
  assert.ok(!coverage.active.includes("linguagem"));
});

test("toda faixa 0–239: cobertura particiona os 5 domínios sem sobreposição", () => {
  for (let months = 0; months <= 239; months += 1) {
    const route = buildRoute({ months, neonatal: months === 0 ? "early" : "" });
    if (!route) continue;
    const coverage = routeCoverage(route);
    const all = [...coverage.active, ...coverage.noOpportunity, ...coverage.awaitingDecision];
    assert.equal(all.length, 5, `${months}m: cobertura não particiona os 5 domínios`);
    assert.equal(new Set(all).size, 5, `${months}m: domínio em duas categorias`);
    assert.deepEqual([...coverage.notEvaluated].sort(),
      [...coverage.noOpportunity, ...coverage.awaitingDecision].sort());
  }
});

test("mapa de texto declara a cobertura honesta e o que não foi avaliado", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const session = createSession(route, 0);
  const text = renderDomainMapText(session);
  assert.match(text, /Cobertura honesta desta rota: 5 de 5 domínios com estação ativa/);
  assert.doesNotMatch(text, /aguardando decisão clínica/);
  // Social tem tempo planejado da estação de cobertura — e, sem desfecho,
  // ela aparece como não visitada/não alcançada, nunca como avaliada.
  assert.match(text, /Interação social \(tempo planejado: 4 min\)/);
  assert.match(text, /Não visitada\/não alcançada:\n- Faz de conta a dois: cuidar e conversar/);
});
