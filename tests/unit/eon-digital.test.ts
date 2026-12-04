import assert from "node:assert/strict";
import { test } from "node:test";
import { EON_MISSIONS, EON_RESPONSES, eonAgeForMonths, eonMissionsForAge, freshEonRecord, eonRecordComplete, eonReport } from "../../client/src/features/eon-digital/protocol";
import { featuredNavigation, findNavigationMatch, navigablePages } from "../../client/src/data/navigation";
import { isKnownRoute } from "../../client/src/security/knownRoutes";
import { decideRouteAccess, isRouteSensitive } from "../../client/src/security/routeGuardPolicy";

test("32 distinct authored missions; 8 domains and 24 indicators per age", () => {
  assert.equal(EON_MISSIONS.length, 32);
  assert.equal(new Set(EON_MISSIONS.map(m => m.id)).size, 32);
  for (const age of [2, 3, 4, 5] as const) {
    const ms = eonMissionsForAge(age);
    assert.equal(ms.length, 8);
    assert.equal(new Set(ms.map(m => m.domain)).size, 8);
    assert.equal(ms.reduce((n, m) => n + m.indicators.length, 0), 24);
    for (const m of ms) {
      assert.ok(m.title && m.guide && m.support && m.invite);
      assert.equal(new Set(m.indicators).size, 3);
      if (m.kind !== "trace") assert.ok(m.options.length > 0);
      if (["turn", "reveal", "request", "build", "switch"].includes(m.kind)) assert.ok(m.second.length > 0);
    }
  }
});
test("exact month boundaries; no fractional or out of range age", () => {
  for (const [month, expected] of [[23, undefined], [24, 2], [35, 2], [36, 3], [47, 3], [48, 4], [59, 4], [60, 5], [71, 5], [72, undefined], [35.5, undefined]] as const) assert.equal(eonAgeForMonths(month), expected);
});
test("record status distinguishes absent opportunity, refusal, missing, and support", () => {
  const r = freshEonRecord(); r.opened = true; r.ended = true;
  assert.equal(eonRecordComplete(r), false);
  r.answers = { 0: EON_RESPONSES[0], 1: EON_RESPONSES[4], 2: EON_RESPONSES[5] };
  assert.equal(eonRecordComplete(r), false);
  r.notes = "Interrupção e oportunidade não adequada.";
  assert.equal(eonRecordComplete(r), true);
  const report = eonReport(25, { [eonMissionsForAge(2)[0].id]: r }, "2026-12-03T00:00:00Z", "", 2);
  for (const s of ["Sem oportunidade adequada", "Preferiu parar", "Não registrado", "Não iniciada", "sem validação".toLowerCase()]) assert.ok(report.toLowerCase().includes(s.toLowerCase()));
  assert.ok(report.includes("não identificam automaticamente"));
  assert.equal(eonReport(72, {}, "", ""), "");
});
test("module adaptation preserves chronological age in export", () => {
  const report = eonReport(70, {}, "2026-12-03T00:00:00Z", "Adaptação sintética", 3);
  assert.ok(report.includes("70 meses completos. Módulo aplicado: 3 anos."));
  assert.ok(report.includes("Pintura em dupla"));
  assert.ok(!report.includes("Equipe do mapa"));
});
test("route is known, sensitive and highlighted; operator only in authenticated remote access", () => {
  const path = "/eon-digital";
  assert.ok(isKnownRoute(path));
  assert.ok(isRouteSensitive(path));
  assert.equal(findNavigationMatch(path)?.item.tone, "priority");
  const highlights = featuredNavigation.filter(item => item.href === path);
  assert.equal(highlights.length, 1);
  assert.equal(highlights[0].tone, "priority");
  assert.equal(highlights[0].hero, undefined, "não ocupa um dos cartões-herói reservados");
  assert.equal(navigablePages.filter(p => p.href === path).length, 1);
  const remote = { path, accessMode: "remote" as const, isAuthenticated: true, isLoading: false };
  for (const userRole of ["operator", "professional", "admin"] as const) assert.equal(decideRouteAccess({ ...remote, userRole }), "allow");
  for (const userRole of ["visitor", "reader"] as const) assert.equal(decideRouteAccess({ ...remote, userRole }), "forbidden");
  assert.equal(decideRouteAccess({ ...remote, isAuthenticated: false, userRole: "operator" }), "login");
  assert.equal(decideRouteAccess({ ...remote, accessMode: "local", localPinConfigured: true, localPinUnlocked: true, userRole: "operator" }), "forbidden");
});


test("uma missão pulada não produz achado observado ou ausência em oportunidade adequada", () => {
  const r = freshEonRecord();
  r.ended = true;
  r.interrupted = true;
  r.notes = "Atividade não aplicada.";
  r.answers = { 0: EON_RESPONSES[0], 1: EON_RESPONSES[3], 2: EON_RESPONSES[4] };
  assert.equal(eonRecordComplete(r), false);
  const report = eonReport(24, { [eonMissionsForAge(2)[0].id]: r }, "", "", 2);
  assert.ok(report.includes("Estado: Não aplicada"));
  assert.ok(report.includes("Sem oportunidade adequada"));
  assert.ok(!report.includes("Observado espontaneamente"));
  assert.ok(!report.includes("Não observado em oportunidade adequada"));
});
