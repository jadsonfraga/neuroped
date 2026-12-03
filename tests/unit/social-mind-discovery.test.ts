import assert from "node:assert/strict";
import { test } from "node:test";
import { allScales } from "../../client/src/data/scaleFilter";
import { isAcuteRiskContext } from "../../client/src/data/advancedFilterLogic";
import { mergeFilterableCatalog } from "../../client/src/data/filterableCatalog";
import { findNavigationMatch, navigablePages } from "../../client/src/data/navigation";
import { matchSocialMindDiscovery, socialMindHref } from "../../client/src/data/socialMindDiscovery";
import { isKnownRoute } from "../../client/src/security/knownRoutes";
import { decideRouteAccess, isRouteSensitive } from "../../client/src/security/routeGuardPolicy";
import { leavesSocialMindRoute, socialMindRouteParam } from "../../client/src/features/social-mind/routeParams";

test("Social Mind is guarded as a known clinical route", () => {
  const path = "/social-mind";
  const remote = { accessMode: "remote" as const, isAuthenticated: true, isLoading: false };
  assert.equal(isKnownRoute(path), true);
  assert.equal(isRouteSensitive(path), true);
  assert.equal(decideRouteAccess({ ...remote, path, isAuthenticated: false }), "login");
  for (const userRole of ["admin", "professional"] as const) {
    assert.equal(decideRouteAccess({ ...remote, path, userRole }), "allow");
  }
  for (const userRole of ["visitor", "reader", "operator"] as const) {
    assert.equal(decideRouteAccess({ ...remote, path, userRole }), "forbidden");
  }
});

test("Social Mind does not enter the catalog used to rank clinical scales", () => {
  assert.ok(!mergeFilterableCatalog(allScales).some((scale) => scale.appRoute === "/social-mind"));
});

test("the three social tools have their own highlighted navigation destinations", () => {
  for (const path of ["/social-mind", "/habilidades-sociais", "/pragmatica"]) {
    const match = findNavigationMatch(path + "?months=72");
    assert.equal(match?.item.href, path);
    assert.equal(match?.item.tone, "priority");
    assert.equal(match?.section.title, "COMUNICAÇÃO E INTERAÇÃO");
    assert.equal(navigablePages.filter((page) => page.href === path).length, 1);
  }
});

test("clinical discovery distinguishes observation and direct application at exact month boundaries", () => {
  const base = { queixas: ["tea"], ageMonths: null, respondente: null };
  for (const [ageMonths, mode] of [
    [11, null], [12, "observation"], [23, "observation"],
    [24, "direct"], [215, "direct"], [216, null], [23.5, null],
  ] as const) {
    assert.deepEqual(
      matchSocialMindDiscovery({ ...base, ageMonths }, ""),
      mode ? { mode, months: ageMonths } : null,
      `unexpected result at ${ageMonths} months`,
    );
  }
  assert.deepEqual(matchSocialMindDiscovery({ ...base, ageBand: { min: 21, max: 36 } }, ""), { mode: "both", months: null });
  assert.deepEqual(matchSocialMindDiscovery({ ...base, ageBand: { min: 212, max: 239 } }, ""), { mode: "direct", months: null });
  assert.equal(matchSocialMindDiscovery({ ...base, ageBand: { min: 216, max: 239 } }, ""), null);
});

test("clinical discovery matches authored search terms and selected communication signals", () => {
  const base = { queixas: [], ageMonths: 96, respondente: null };
  for (const term of [
    "NeuroPed Social Mind", "Pragmática", "teoria da mente", "Cognição social",
    "ironia", "sarcasmo", "inferência", "comunicação social", "falsa crença",
    "perspectiva social", "Dificuldade com dupla interpretação, ironia ou humor",
  ]) {
    assert.deepEqual(matchSocialMindDiscovery(base, term), { mode: "direct", months: 96 }, term);
  }
  assert.equal(matchSocialMindDiscovery(base, "sono"), null);
  assert.equal(matchSocialMindDiscovery({ ...base, queixas: ["tea"], selectedSignals: ["tea-repete-movimentos"] }, ""), null);
  assert.deepEqual(matchSocialMindDiscovery({ ...base, queixas: ["linguagem"], selectedSignals: ["linguagem-inferencia"] }, ""), { mode: "direct", months: 96 });
});

test("ineligible respondent, invalid age, diagnostic selection, and acute risk suppress discovery", () => {
  const base = { queixas: ["tea"], ageMonths: 23, respondente: null };
  assert.equal(matchSocialMindDiscovery({ ...base, respondente: "teste_direto_crianca" }, "pragmática"), null);
  assert.equal(matchSocialMindDiscovery({ ...base, respondente: "pais" }, "pragmática"), null);
  assert.equal(matchSocialMindDiscovery({ ...base, ageInputInvalid: true }, "pragmática"), null);
  assert.equal(matchSocialMindDiscovery({ ...base, assessmentUse: "diagnostico" }, "pragmática"), null);
  const queixas = ["suicidio", "tea"];
  assert.equal(matchSocialMindDiscovery({ ...base, queixas, acuteRisk: isAcuteRiskContext({ queixas }) }, "pragmática"), null);
  assert.equal(matchSocialMindDiscovery({ ...base, timeBudget: 10 }, "pragmática"), null);
});

test("links retain exact eligible months and encode the patient as an opaque query value", () => {
  assert.equal(socialMindHref(23, "synthetic&months=215"), "/social-mind?socialMind=1&months=23&patientId=synthetic%26months%3D215");
  assert.equal(socialMindHref(216), "/social-mind?socialMind=1");
  assert.equal(socialMindHref(undefined, "synthetic"), "/social-mind?socialMind=1&patientId=synthetic");
});

test("unqualified navigation clears prior patient and age; pasted hash wins", () => {
  assert.equal(socialMindRouteParam("patientId", "#/social-mind", "?patientId=old"), "");
  assert.equal(socialMindRouteParam("patientId", "#/social-mind?months=72", "?socialMind=1&patientId=old"), "");
  assert.equal(socialMindRouteParam("months", "#/other", "?socialMind=1&months=72"), "");
  assert.equal(socialMindRouteParam("patientId", "#/social-mind", "?socialMind=1&patientId=linked"), "linked");
  assert.equal(socialMindRouteParam("patientId", "#/social-mind?patientId=pasted", "?socialMind=1&patientId=old"), "pasted");
});

test("the unsaved session guard treats patient and age changes as leaving", () => {
  const active = "https://example.test/?socialMind=1&months=72&patientId=first#/social-mind";
  assert.equal(leavesSocialMindRoute("https://example.test/#/social-mind?months=72&patientId=first", active, false), false);
  assert.equal(leavesSocialMindRoute("https://example.test/#/social-mind?months=72&patientId=second", active, false), true);
  assert.equal(leavesSocialMindRoute("https://example.test/#/social-mind?months=73&patientId=first", active, false), true);
  assert.equal(leavesSocialMindRoute("https://example.test/#/sessao-expirada", active, true), false);
});

test("own social-tool routes preserve the clinical access boundary", () => {
  const remote = { accessMode: "remote" as const, isAuthenticated: true, isLoading: false };
  for (const path of ["/habilidades-sociais", "/pragmatica"]) {
    assert.equal(isKnownRoute(path), true);
    assert.equal(isRouteSensitive(path), true);
    assert.equal(decideRouteAccess({ ...remote, path, isAuthenticated: false }), "login");
    for (const userRole of ["admin", "professional"] as const) {
      assert.equal(decideRouteAccess({ ...remote, path, userRole }), "allow");
    }
    for (const userRole of ["visitor", "reader", "operator"] as const) {
      assert.equal(decideRouteAccess({ ...remote, path, userRole }), "forbidden");
    }
  }
});
