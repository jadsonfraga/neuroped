import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CIRCUITO_OUTCOMES, buildRoute, circuitoDomainLabels, createSession, markStationOpened, recordOutcome,
} from "../../client/src/features/amanda/circuito60";
import {
  CIRCUITO_OUTCOME_GROUPS, childTrail, childTrailTheme, monthsFromBirthDate, stationStepper,
} from "../../client/src/features/amanda/circuito60Ludico";

// Dados sintéticos apenas: nenhuma criança real.
const today = new Date(2026, 11, 17);

test("data de nascimento vira meses completos, sem arredondar para cima", () => {
  assert.equal(monthsFromBirthDate("2022-12-17", today), 48);
  assert.equal(monthsFromBirthDate("2022-12-18", today), 47, "um dia antes do aniversário de mês ainda não completou");
  assert.equal(monthsFromBirthDate("2026-12-01", today), 0);
  assert.equal(monthsFromBirthDate("2027-01-01", today), null, "data futura");
  assert.equal(monthsFromBirthDate("2006-12-17", today), null, "acima de 239 meses");
  assert.equal(monthsFromBirthDate("2007-01-17", today), 239);
  assert.equal(monthsFromBirthDate("2022-02-30", today), null, "data inexistente");
  assert.equal(monthsFromBirthDate("", today), null);
});

test("agrupamento cobre os 8 desfechos uma única vez, sem renomear", () => {
  const flat = CIRCUITO_OUTCOME_GROUPS.flatMap(group => group.outcomes);
  assert.equal(flat.length, CIRCUITO_OUTCOMES.length);
  assert.deepEqual([...flat].sort(), [...CIRCUITO_OUTCOMES].sort());
});

test("trilha da criança: tema por idade e só participação", () => {
  assert.equal(childTrailTheme(30), "descobertas");
  assert.equal(childTrailTheme(100), "explorador");
  assert.equal(childTrailTheme(160), "percurso");
  const route = buildRoute({ months: 48 });
  const trail = childTrail(route, 2);
  const active = route.stations.filter(s => s.status === "ativa").length;
  assert.equal(trail.total, active);
  assert.equal(trail.visited, 2);
  assert.deepEqual(trail.stops.filter(s => s.sticker).map(s => s.position), [1, 2],
    "toda parada visitada ganha o mesmo adesivo, qualquer que seja o desfecho");
  assert.equal(trail.stops[2].state, "agora");
  const text = JSON.stringify(trail);
  for (const label of Object.values(circuitoDomainLabels)) assert.ok(!text.includes(label), `domínio ${label} na tela da criança`);
  for (const station of route.stations) assert.ok(!text.includes(station.title), "título técnico na tela da criança");
  assert.ok(!/acert|err|pont|nota/i.test(text), "trilha não pode falar de desempenho");
});

test("mapa rápido da assistente distingue registrada, visitada, atual e adiante", () => {
  const route = buildRoute({ months: 48 });
  const ordered = route.stations.filter(s => s.status === "ativa");
  let session = createSession(route, 0);
  session = markStationOpened(session, ordered[1].id);
  session = recordOutcome(session, ordered[0].id, "demonstrou-espontaneamente", 1000);
  const steps = stationStepper(session, ordered, 2);
  assert.equal(steps[0].state, "registrada");
  assert.equal(steps[1].state, "visitada");
  assert.equal(steps[2].state, "atual");
  assert.equal(steps.at(-1)?.state, "adiante");
});

test("camada lúdica não persiste nem envia nada", () => {
  for (const file of ["circuito60Ludico.ts", "Circuito60.tsx"]) {
    const source = readFileSync(new URL(`../../client/src/features/amanda/${file}`, import.meta.url), "utf8");
    for (const forbidden of ["localStorage", "sessionStorage", "fetch(", "sendBeacon"]) {
      assert.ok(!source.includes(forbidden), `${file} contém ${forbidden}`);
    }
  }
});

test("painel de apoio por domínio é descritivo: uma célula por estação, sem soma", async () => {
  const { domainSupportProfile, supportKindLabels } = await import("../../client/src/features/amanda/circuito60Ludico");
  const { CIRCUITO_DOMAINS } = await import("../../client/src/features/amanda/circuito60");
  const route = buildRoute({ months: 48 });
  const ordered = route.stations.filter(s => s.status === "ativa" && s.domain);
  let session = createSession(route, 0);
  session = recordOutcome(session, ordered[0].id, "demonstrou-com-apoio-verbal", 1000, "Pediu ajuda e completou");
  const rows = domainSupportProfile(session, CIRCUITO_DOMAINS);
  assert.equal(rows.length, 5);
  const cells = rows.flatMap(r => r.cells);
  assert.equal(cells.length, route.stations.filter(s => s.domain).length, "toda estação com domínio vira uma célula");
  const first = cells.find(c => c.id === ordered[0].id)!;
  assert.equal(first.kind, "apoio-verbal");
  assert.equal(first.detail, "Pediu ajuda e completou");
  assert.ok(cells.filter(c => c.id !== ordered[0].id && c.kind !== "fora-da-rota").every(c => c.kind === "sem-registro"),
    "sem desfecho é 'sem registro', nunca falha");
  const text = JSON.stringify(rows) + JSON.stringify(supportKindLabels);
  assert.ok(!/escore|percentil|ponto de corte|atraso|normal|diagnós/i.test(text), "painel não pode pontuar nem concluir");
});
