import assert from "node:assert/strict";
import test from "node:test";
import { amandaPlan, AMANDA_LIMIT_SECONDS, amandaElapsed } from "../../client/src/features/amanda/plan";
import { decideRouteAccess } from "../../client/src/security/routeGuardPolicy";

test("coverage uses 17 existing bands, distinct neonatal flows, no resources outside age", () => {
  const bands = new Set<string>();
  for (let m = 0; m <= 239; m++) {
    const plan = amandaPlan(String(m), m === 0 ? "early" : "");
    assert.ok(plan, `missing age ${m}`);
    bands.add(plan.band);
    assert.equal(new Set(plan.steps.map(x => x.id)).size, plan.steps.length);
    assert.equal(plan.steps.reduce((n, x) => n + x.minutes, 0), plan.minutes);
    assert.equal(plan.minutes, m < 24 ? (m < 12 ? 14 : 22) : 45);
    assert.equal(plan.steps.some(x => x.href === "/eon-digital"), m >= 24 && m <= 71);
    assert.equal(plan.steps.some(x => x.href === "/direct5"), m >= 24 && m <= 71);
    assert.equal(plan.steps.some(x => x.href === "/pragmatica"), m >= 72 && m <= 215);
    if (m < 24) assert.ok(plan.steps.every(x => x.mode === "mediated"));
  }
  const late = amandaPlan("0", "later");
  assert.ok(late);
  bands.add(late.band);
  assert.equal(bands.size, 17);
  for (const invalid of ["", "0", "-1", "24.5", "240", "0250", "2e1"]) {
    assert.equal(amandaPlan(invalid), null, invalid);
  }
});

test("curation differs within preschool and grades, and separates symbols from quantities", () => {
  for (const n of [24, 36, 48, 60, 72, 108, 144, 180]) {
    const a = amandaPlan(String(n))!;
    const b = amandaPlan(String(n - 1))!;
    assert.notDeepEqual(a.steps.map(x => x.title), b.steps.map(x => x.title));
  }
  const school = amandaPlan("84")!;
  assert.ok(school.steps.some(x => x.href === "/alfabeto"));
  assert.ok(school.steps.some(x => x.href === "/numeros" && x.limit.includes("quantidade")));
  assert.ok(school.steps.some(x => x.id === "quantity" && x.href !== "/numeros"));
});

test("timer clamps to the maximum and paused elapsed time does not increase", () => {
  assert.equal(amandaElapsed(1000, null, 100000), 1000);
  assert.equal(amandaElapsed(1200, 5000, 5800), 2000);
  assert.equal(amandaElapsed(1200, 5000, 4000), 1200);
  assert.equal(amandaElapsed(0, 1000, 99999999), AMANDA_LIMIT_SECONDS * 1000);
});

test("clinical route permits assistant without opening reader, visitor or local access", () => {
  const state = { path: "/amanda", accessMode: "remote" as const, isAuthenticated: true, isLoading: false };
  for (const userRole of ["operator", "professional", "admin"] as const) assert.equal(decideRouteAccess({ ...state, userRole }), "allow");
  for (const userRole of ["reader", "visitor"] as const) assert.equal(decideRouteAccess({ ...state, userRole }), "forbidden");
  assert.equal(decideRouteAccess({ ...state, isAuthenticated: false }), "login");
  assert.equal(decideRouteAccess({ ...state, accessMode: "local", localPinConfigured: true, localPinUnlocked: true }), "forbidden");
});
