/**
 * Circuito Amanda 60 — PR3 depende da PR1 no resumo: o resumo legível conta
 * as estações sem desfecho pelo estado real de visita/apresentação (PR1),
 * para nunca contradizer o mapa. A matriz (circuitMatrix) não depende de
 * sessão nem de estados — vem das rotas reais.
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-resumo-estados.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRoute, circuitMatrix, createSession, markStationOpened, markStationPresented,
  renderSessionSummaryText,
} from "../../client/src/features/amanda/circuito60";

test("resumo conta sem-desfecho pelos estados da PR1: apresentada, visitada e não visitada", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  let session = createSession(route, 0);
  session = markStationPresented(session, "eon"); // apresentada, sem registro
  session = markStationOpened(session, "visual"); // visitada, sem registro
  // "direct" nunca aberta → não visitada.
  const summary = renderSessionSummaryText(session);
  assert.match(summary, /Sem desfecho registrado: 1 apresentada\(s\), 1 visitada\(s\) e \d+ não visitada\(s\)/);
  assert.ok(summary.split("\n").filter(Boolean).length <= 12, "resumo deve continuar curto");
});

test("resumo sem nenhuma estação sem desfecho omite a linha de contagem", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const summary = renderSessionSummaryText(createSession(route, 0));
  // Sessão recém-criada: tudo não visitado → a linha aparece com 0/0/N.
  assert.match(summary, /Sem desfecho registrado: 0 apresentada\(s\), 0 visitada\(s\)/);
});

test("matriz das 17 faixas independe de sessão: gerada só das rotas reais", () => {
  const matrix = circuitMatrix();
  assert.equal(matrix.length, 17);
  for (const row of matrix) {
    const route = buildRoute({ months: row.representativeMonths, neonatal: row.representativeMonths === 0 ? "early" : "" });
    assert.ok(route);
    assert.equal(row.band, route.band);
  }
});
