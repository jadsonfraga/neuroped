import assert from "node:assert/strict";
import test from "node:test";
import { amandaPlan, prepareAmandaPlan, amandaSwaps, swapAmandaStage, focusAmandaPlan, amandaFocusOptions, AMANDA_LIMIT_SECONDS, amandaElapsed } from "../../client/src/features/amanda/plan";
import { eonMissionsForAge } from "../../client/src/features/eon-digital/protocol";
import { tasksForDirect5Age } from "../../client/src/features/direct5/bank";
import { amandaOutcomeGroups, amandaOutcomes, amandaRecordState, amandaSkippedOutcome, amandaTally, amandaTallyLabel, blankAmandaObservation } from "../../client/src/features/amanda/observation";
import { decideRouteAccess } from "../../client/src/security/routeGuardPolicy";

import { appendPresentation, newDirectPresentation, newEonPresentation, recordDirectTap, recordEonAction,
  startSecondRule, updatePresentation, type ScreenRecords } from "../../client/src/features/amanda/screenRecords";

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

test("focus prioritizes one eligible block without duplicating resources or changing duration", () => {
  for (const months of [0, 12, 23, 24, 36, 48, 60, 72, 108, 144, 180, 216, 239]) {
    const base = amandaPlan(String(months), "early")!;
    const options = amandaFocusOptions(base);
    for (const focus of options) {
      const plan = focusAmandaPlan(base, focus);
      assert.equal(plan.steps[0].id, base.steps[0].id);
      assert.equal(plan.steps[1].domain, focus);
      assert.equal(plan.minutes, base.minutes);
      assert.deepEqual(plan.steps.map(s => s.id).sort(), base.steps.map(s => s.id).sort());
      assert.ok(plan.steps.every(s => s.setup.length > 10));
      if (months < 24) assert.ok(plan.steps.every(s => s.mode === "mediated"));
    }
  }
  const base = amandaPlan("12")!;
  assert.equal(focusAmandaPlan(base, "aprendizagem"), base);
});

test("illustrated samples identify a separate model and avoid invisible materials", () => {
  assert.equal(amandaPlan("24")?.steps.find(s => s.id === "visual")?.model, "🐱");
  assert.match(amandaPlan("108")!.steps.find(s => s.id === "learning")!.prompt, /sem executar/);
  assert.ok(amandaPlan("180")!.steps.find(s => s.id === "learning")?.spokenPrompt);
});

test("alternatives reuse compatible resources, replace one stop and never add screen activity for babies", () => {
  for (let age = 0; age <= 239; age++) {
    const base = amandaPlan(String(age), "early")!;
    const choices = amandaSwaps(base);
    assert.equal(choices.length, age < 24 ? 0 : age < 72 ? 3 : 1);
    for (const {slot, alternative} of choices) {
      const next = swapAmandaStage(base, slot, alternative.title);
      assert.equal(next.minutes, base.minutes);
      assert.deepEqual(next.steps.map(s => s.id), base.steps.map(s => s.id));
      assert.equal(next.steps.filter((s,i) => s !== base.steps[i]).length, 1);
      assert.ok(!base.steps.some(s => s.title === alternative.title));
      if (alternative.visualTrial) assert.equal(alternative.visualTrial.artStyle, age < 60 ? "kawaii" : "sobrio");
      if (alternative.mission) assert.equal(alternative.mission.age, Math.floor(age / 12));
      if (alternative.directTask) assert.equal(alternative.directTask.minMonths, Math.floor(age / 12) * 12);
    }
    assert.equal(swapAmandaStage(base, "eon", "inventado"), base);
  }
});

test("missing and age-incompatible source tasks fail closed without throwing", () => {
  const defaults = { missions: eonMissionsForAge, tasks: tasksForDirect5Age };
  assert.deepEqual(prepareAmandaPlan("48", "", { ...defaults, missions: () => [] }), { plan: null, issue: "AMANDA_EON_UNAVAILABLE" });
  assert.deepEqual(prepareAmandaPlan("48", "", { ...defaults, missions: age => eonMissionsForAge(age).map(m => ({ ...m, age: 5 })) }), { plan: null, issue: "AMANDA_EON_UNAVAILABLE" });
  assert.deepEqual(prepareAmandaPlan("48", "", { ...defaults, tasks: () => [] }), { plan: null, issue: "AMANDA_DIRECT_UNAVAILABLE" });
  assert.deepEqual(prepareAmandaPlan("48", "", { ...defaults, tasks: age => tasksForDirect5Age(age).map(t => ({ ...t, minMonths: 60 })) }), { plan: null, issue: "AMANDA_DIRECT_UNAVAILABLE" });
  assert.ok(prepareAmandaPlan("23", "", { missions: () => { throw Error("unexpected"); }, tasks: () => { throw Error("unexpected"); } }).plan);
  assert.ok(prepareAmandaPlan("72", "", { missions: () => { throw Error("unexpected"); }, tasks: () => { throw Error("unexpected"); } }).plan);
});

test("review preserves every explicit outcome and never infers one from partial notes", () => {
  assert.equal(amandaRecordState(undefined), "Sem registro nesta etapa");
  assert.equal(amandaRecordState(undefined, false), "Etapa não alcançada");
  assert.equal(amandaRecordState({ ...blankAmandaObservation, note: " " }), "Sem registro nesta etapa");
  assert.equal(amandaRecordState({ ...blankAmandaObservation, support: "Demonstração" }), "Anotação parcial · desfecho não registrado");
  for (const outcome of amandaOutcomes) {
    assert.equal(amandaRecordState({ ...blankAmandaObservation, outcome }), outcome);
  }
});


test("specific language alternatives at 3 and 5 years come from their own compatible module", () => {
  for (const [months, id, mode] of [[36, "d5-36-08", "touch"], [60, "d5-60-07", "observe"]] as const) {
    const alternative = amandaSwaps(amandaPlan(String(months))!).find(s => s.slot === "direct")?.alternative;
    assert.equal(alternative?.directTask?.id, id);
    assert.equal(alternative?.directTask?.minMonths, months);
    assert.equal(alternative?.directTask?.mode, mode);
    assert.equal(alternative?.mode, "tablet");
  }
});

test("os chips de desfecho cobrem cada desfecho uma vez, em palavras neutras e sem pontuação", () => {
  const grouped = amandaOutcomeGroups.flatMap(group => [...group.options]);
  assert.deepEqual([...grouped, amandaSkippedOutcome].sort(), [...amandaOutcomes].sort());
  assert.equal(new Set(grouped).size, grouped.length);
  const wording = [...amandaOutcomeGroups.map(group => group.label), ...amandaOutcomes].join(" ");
  assert.doesNotMatch(wording, /corret[ao]|errou|acertou|ponto|escore|\bnota\b|falhou|reprovad|aprovad/iu);
});

test("a contagem de preenchimento separa desfecho, pulada, parcial, sem registro e etapa não alcançada", () => {
  const ids = ["a", "b", "c", "d", "e", "f"];
  const records = {
    a: { ...blankAmandaObservation, outcome: "Observado com apoio" },
    b: { ...blankAmandaObservation, outcome: amandaSkippedOutcome },
    c: { ...blankAmandaObservation, note: "só uma nota" },
  };
  const tally = amandaTally(ids, records, 3);
  assert.deepEqual(tally, { total: 6, recorded: 1, skipped: 1, partial: 1, missing: 1, ahead: 2 });
  assert.equal(amandaTallyLabel(tally), "1 etapa com desfecho · 1 pulada · 1 com anotação parcial · 1 sem registro · 2 ainda por vir");
  assert.equal(amandaTallyLabel(amandaTally(ids, {}, 0)), "0 etapas com desfecho · 1 sem registro · 5 ainda por vir");
  assert.equal(amandaTally(ids, records, 3).recorded + 0, 1);
  assert.doesNotMatch(amandaTallyLabel(tally), /escore|\bpontos?\b|%|\bnota\b/iu, "contagem de registro não vira escore");
});

test("only authored choice opportunities expose a touch selection", () => {
  for (let months = 1; months <= 239; months++) {
    const plan = prepareAmandaPlan(String(months)).plan;
    assert.ok(plan);
    const expected = months >= 24 && months < 48 ? ["visual:single"]
      : months >= 60 && months < 72 ? ["visual:multiple"]
      : months >= 72 && months < 108 ? ["learning:single", "numeral:single", "quantity:single"]
      : months >= 108 && months < 144 ? ["quantity:single"] : [];
    assert.deepEqual(plan.steps.filter(step => step.choiceMode).map(step => step.id + ":" + step.choiceMode), expected, String(months));
    for (const step of plan.steps.filter(step => step.choiceMode)) {
      assert.equal(step.mode, "tablet");
      assert.ok(step.stimulus && step.stimulus.length > 1 && !step.mission && !step.visualTrial);
    }
  }
});

test("screen records retain both DIRECT-5 rounds, limit and re-presentations by step", () => {
  let records: ScreenRecords = appendPresentation({}, "direct", newDirectPresentation(true));
  const tap = (value: string) => updatePresentation(records, "direct", 0, item => recordDirectTap(item, value));
  records = tap("🔴");
  records = updatePresentation(records, "direct", 0, startSecondRule);
  records = tap("🔵");
  const first = records.direct[0];
  assert.equal(first.kind, "direct");
  assert.deepEqual(first.taps, [{ rodada: 1, valor: "🔴", ordem: 1 }, { rodada: 2, valor: "🔵", ordem: 2 }]);
  assert.equal(startSecondRule(first), first);
  for (let index = 0; index < 30; index++) records = tap("🟡");
  const capped = records.direct[0];
  assert.equal(capped.kind, "direct");
  assert.equal(capped.taps.length, 24);
  assert.equal(capped.taps.at(-1)?.ordem, 24);
  records = appendPresentation(records, "direct", newDirectPresentation(true));
  const mission = eonMissionsForAge(4).find(item => item.kind === "sequence")!;
  records = appendPresentation(records, "eon", newEonPresentation(mission));
  assert.equal(records.direct[0], capped);
  assert.deepEqual(records.direct[1], newDirectPresentation(true));
  assert.equal(records.eon.length, 1);
  assert.equal(updatePresentation(records, "missing", 0, startSecondRule), records);
});

test("EON aggregates first selection, sequence and withdrawals without duplicate figures", () => {
  const mission = eonMissionsForAge(4).find(item => item.kind === "sequence")!;
  const [first, second, third] = mission.options;
  let item = recordEonAction(newEonPresentation(mission), { kind: "select", label: first.label });
  assert.equal(recordEonAction(item, { kind: "select", label: first.label }), item);
  item = recordEonAction(item, { kind: "remove" });
  item = recordEonAction(item, { kind: "select", label: third.label });
  item = recordEonAction(item, { kind: "select", label: second.label });
  assert.equal(item.kind, "eon");
  assert.equal(item.firstChoice, first.label);
  assert.deepEqual(item.play.assembled, [third, second]);
  assert.deepEqual(item.removals, [first.label]);
});
