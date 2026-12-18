/**
 * Circuito Amanda 60 — camada de rigor observacional (sintético, sem tela).
 * Protocolo versionado, calibração descritiva, critérios de demonstração
 * parcial, auditoria, QC, treinamento, reprodutibilidade e exportação
 * anonimizada. Nenhum escore/norma/classificação da criança.
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-rigor.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRoute, createSession, recordOutcome, type CircuitoRoute,
} from "../../client/src/features/amanda/circuito60";
import {
  ASSISTANT_TRAINING, PARTIAL_CRITERIA, PROTOCOL, auditTrail, calibrationFor,
  interRaterAgreement, qualityControl, researchExport,
} from "../../client/src/features/amanda/circuito60Rigor";

const routeFor = (months: number): CircuitoRoute => {
  const route = buildRoute({ months, neonatal: months === 0 ? "early" : "" });
  assert.ok(route);
  return route;
};

test("protocolo versionado declara não validação e etapa futura separada", () => {
  assert.match(PROTOCOL.version, /v\d/);
  assert.match(PROTOCOL.status, /não validado/i);
  assert.match(PROTOCOL.futureValidation, /futura/i);
  assert.doesNotMatch(JSON.stringify(PROTOCOL), /percentil|idade equivalente/i);
});

test("calibração por faixa é descritiva, <24m mediada e sem norma", () => {
  for (const months of [0, 13, 30, 54, 90, 162, 228]) {
    const cal = calibrationFor(routeFor(months));
    assert.equal(cal.band, routeFor(months).band);
    assert.ok(cal.essentialFirst.length >= 1);
    assert.match(cal.note, /sem norma|não é norma/i);
    if (months < 24) assert.match(cal.mode, /mediad/i);
  }
});

test("critérios de demonstração parcial são observáveis e sem pista", () => {
  assert.ok(PARTIAL_CRITERIA.length >= 4);
  for (const criterion of PARTIAL_CRITERIA) {
    assert.ok(criterion.observe.length > 10);
    assert.doesNotMatch(criterion.observe, /certo|errado/i);
  }
});

test("auditoria e QC: cobertura, registros e adaptações com motivo", () => {
  const route = routeFor(54);
  let session = createSession(route, 0);
  const active = route.stations.filter((s) => s.status === "ativa");
  session = recordOutcome(session, active[0].id, "demonstrou-espontaneamente", 1000);
  session = recordOutcome(session, active[1].id, "recusou", 2000);
  const trail = auditTrail(session);
  assert.ok(trail.some((e) => e.kind === "registro"));
  assert.ok(trail.some((e) => e.kind === "adaptacao" && e.detail.length > 5));
  const qc = qualityControl(session);
  assert.ok(qc.checks.length >= 5);
  assert.ok(qc.checks.every((c) => ["ok", "atencao"].includes(c.state)));
  assert.doesNotMatch(JSON.stringify(qc), /escore|classifica/i);
});

test("treinamento da assistente embutido, leigo e sem diagnóstico", () => {
  assert.ok(ASSISTANT_TRAINING.length >= 5);
  const text = ASSISTANT_TRAINING.map((s) => `${s.title} ${s.body}`).join(" ");
  assert.match(text, /não diga.*cert|sem dizer.*cert/i);
  assert.match(text, /recusa/i);
});

test("reprodutibilidade entre aplicadores é contagem de concordância, não escore", () => {
  const a = { s1: "demonstrou-espontaneamente", s2: "recusou", s3: "sem-oportunidade" } as const;
  const b = { s1: "demonstrou-espontaneamente", s2: "nao-demonstrou-nesta-oportunidade", s3: "sem-oportunidade" } as const;
  const agreement = interRaterAgreement(a, b);
  assert.equal(agreement.compared, 3);
  assert.equal(agreement.agreed, 2);
  assert.match(agreement.note, /não é escore/i);
});

test("pesquisa fica bloqueada até existir base legal e anonimização revisada", () => {
  const route = routeFor(42);
  let session = createSession(route, 0);
  const active = route.stations.filter((s) => s.status === "ativa");
  session = recordOutcome(session, active[0].id, "demonstrou-com-modelo-ou-gesto", 1000, "nome qualquer");
  const exported = researchExport(session);
  assert.equal(exported.protocol, PROTOCOL.version);
  assert.equal(exported.status, "bloqueada");
  assert.deepEqual(exported.rows, []);
  assert.doesNotMatch(JSON.stringify(exported), /nome qualquer/);
  assert.match(exported.lgpd, /base legal|anonimiza/i);
});
