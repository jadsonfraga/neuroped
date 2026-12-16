/**
 * Circuito Amanda 60 — PR3: resumo legível da sessão e matriz 17 faixas
 * gerada do motor (circuitMatrix), a função que a documentação citava e
 * não existia no código.
 *
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-resumo-matriz.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  CIRCUITO_DOMAINS, buildRoute, circuitMatrix, createSession, recordOutcome,
  renderMatrixText, renderSessionSummaryText, markStationPresented, renderDoctorReviewText,
} from "../../client/src/features/amanda/circuito60";

test("matriz tem exatamente 17 faixas, na ordem etária, com os 5 domínios por linha", () => {
  const matrix = circuitMatrix();
  assert.equal(matrix.length, 17);
  assert.equal(matrix[0].band, "Nascimento a 27 dias");
  assert.equal(matrix[1].band, "28 dias a 2 meses");
  assert.equal(matrix[10].band, "4 anos");
  assert.equal(matrix[16].band, "18 a 19 anos");
  for (const row of matrix) {
    assert.deepEqual(Object.keys(row.cells).sort(), [...CIRCUITO_DOMAINS].sort());
    for (const domain of CIRCUITO_DOMAINS) {
      const cell = row.cells[domain];
      assert.ok(["ativa", "sem-oportunidade", "aguardando-decisao"].includes(cell.status));
      if (cell.status === "ativa") assert.ok(cell.titles.length >= 1);
      if (cell.status === "aguardando-decisao") assert.deepEqual(cell.titles, []);
    }
  }
});

test("matriz confere com buildRoute da idade representativa de cada faixa", () => {
  for (const row of circuitMatrix()) {
    const route = buildRoute({ months: row.representativeMonths, neonatal: row.representativeMonths === 0 ? "early" : "" });
    assert.ok(route, `${row.band} sem rota`);
    assert.equal(route.band, row.band);
    assert.equal(row.plannedMinutes, route.plannedMinutes);
  }
});

test("matriz: 4 anos tem História em três cenas ativa em Linguagem e social coberto pela atividade autoral (2026-12-15 20:00)", () => {
  const row = circuitMatrix().find((r) => r.band === "4 anos");
  assert.ok(row);
  assert.equal(row.cells.linguagem.status, "ativa");
  assert.ok(row.cells.linguagem.titles.some((t) => t.includes("História em três cenas")));
  assert.equal(row.cells.social.status, "ativa");
  assert.ok(row.cells.social.titles.some((t) => t.includes("Faz de conta a dois")),
    "a cobertura social é a observação direta criada — nunca a História em três cenas");
  assert.ok(!row.cells.social.titles.some((t) => t.includes("História em três cenas")));
});

test("texto da matriz é tabela markdown com 17 linhas de faixa", () => {
  const text = renderMatrixText();
  assert.match(text, /\| Faixa \| Minutos ativos \| Linguagem \|/);
  const rows = text.split("\n").slice(2);
  assert.equal(rows.length, 17);
  assert.ok(rows.every((l) => l.startsWith("| ")));
  assert.match(text, /História em três cenas \(EON Digital\)/);
});

test("resumo legível: curto, por domínio, com apoio e cobertura declarados, sem escore", () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  let session = createSession(route, 0);
  session = recordOutcome(session, "eon", "demonstrou-com-apoio-verbal", 0);
  session = recordOutcome(session, "direct", "nao-demonstrou-nesta-oportunidade", 0);
  const summary = renderSessionSummaryText(session);
  const lines = summary.split("\n").filter(Boolean);
  assert.ok(lines.length <= 12, `resumo longo demais: ${lines.length} linhas`);
  assert.match(summary, /Resumo da sessão — 4 anos \(48 meses\)/);
  assert.match(summary, /Linguagem: demonstrou História em três cenas \(com apoio verbal\)/);
  assert.match(summary, /Cognição e conhecimento: não demonstrou nesta oportunidade Mude a regra/);
  assert.match(summary, /Interação social: sem registro nesta sessão/);
  assert.doesNotMatch(summary, /escore|score|percentil|diagnóstico:/i);
});

function socialRoute() {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const station = route.stations.find((item) => item.domain === "social" && item.status === "ativa");
  assert.ok(station);
  return { route, station };
}

test("falta de material registrada sem oferta não conta como observação", () => {
  const { route, station } = socialRoute();
  const session = recordOutcome(createSession({ ...route, stations: [station] }, 0),
    station.id, "sem-oportunidade", 0);
  const review = renderDoctorReviewText(session);
  assert.match(review, /Não pôde ser observado: .*Sem oportunidade/);
  assert.match(review, /Interação social — cobertura: prevista 1 · oferecida 0 · observada 0/);
});

test("revisão separa recusa, falta de oportunidade e não alcançada de desfechos observacionais", () => {
  const { route, station } = socialRoute();
  const outcomes = ["demonstrou-com-apoio-verbal", "nao-demonstrou-nesta-oportunidade", "recusou",
    "sem-oportunidade", "nao-alcancado"] as const;
  const stations = outcomes.map((outcome) => ({ ...station, id: outcome, title: outcome }));
  let session = createSession({ ...route, stations }, 0);
  for (const id of outcomes.slice(1, 3)) session = markStationPresented(session, id);
  // Observação mediada registrada sem abrir uma apresentação digital.
  for (const outcome of outcomes) session = recordOutcome(session, outcome, outcome, 0);
  const review = renderDoctorReviewText(session);
  assert.match(review, /Fez com apoio verbal: demonstrou-com-apoio-verbal/);
  assert.match(review, /Não demonstrou nesta oportunidade: nao-demonstrou-nesta-oportunidade/);
  assert.match(review, /Recusou \(respeitado\): recusou/);
  assert.match(review, /sem-oportunidade — Sem oportunidade.*nao-alcancado — não alcançada/);
  assert.match(review, /Interação social — cobertura: prevista 5 · oferecida 2 · observada 2/);
});
