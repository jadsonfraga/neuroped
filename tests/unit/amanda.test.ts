import assert from "node:assert/strict";
import test from "node:test";
import { amandaPlan, prepareAmandaPlan, amandaSwaps, swapAmandaStage, focusAmandaPlan, amandaFocusOptions, AMANDA_LIMIT_SECONDS, amandaElapsed } from "../../client/src/features/amanda/plan";
import { eonMissionsForAge } from "../../client/src/features/eon-digital/protocol";
import { canEmbedEonMission, eonSinglePlay, presentEonMission } from "../../client/src/features/eon-digital/singleMission";
import { tasksForDirect5Age } from "../../client/src/features/direct5/bank";
import { addAmandaDirectTap, addAmandaEonEvent, amandaOutcomes, amandaRecordState, blankAmandaObservation, showAmandaSecondCondition, type AmandaAttempt } from "../../client/src/features/amanda/observation";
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

test("focus prioritizes one eligible block without duplicating resources or changing duration", () => {
  for (const months of [0, 12, 23, 24, 36, 48, 60, 72, 108, 144, 180, 216, 239]) {
    const base = amandaPlan(String(months), "early")!;
    const options = amandaFocusOptions(base);
    for (const focus of options) {
      const plan = focusAmandaPlan(base, focus);
      assert.equal(plan.steps[0].id, base.steps[0].id);
      const prioritised = plan.steps[0].domain === focus ? plan.steps[0] : plan.steps[1];
      assert.ok(prioritised.domain === focus || prioritised.focusAlso?.includes(focus));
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

test("every month from 48 to 59 separates observation domains within the six original time slots", () => {
  for (let months = 48; months <= 59; months++) {
    const plan = amandaPlan(String(months))!;
    assert.equal(plan.minutes, 45);
    assert.deepEqual(plan.steps.map(step => step.minutes), [5, 9, 7, 7, 9, 8]);
    assert.deepEqual(plan.steps.map(step => step.domain), ["interacao", "expressiva", "visuomotora", "receptiva", "raciocinio", "motor"]);
    assert.deepEqual(plan.steps[0].probes?.map(probe => probe.id), ["initiative", "turns"]);
    assert.deepEqual(plan.steps[3].probes?.map(probe => probe.id), ["receptive", "gesture"]);
    assert.equal(plan.steps[3].visualTrial?.mode, "receptivo");
    assert.equal(plan.steps[3].visualTrial?.optionIds.length, 3);
    assert.equal(focusAmandaPlan(plan, "naoVerbal").steps[1].id, "visual");
    assert.equal(plan.steps[4].directTask?.id, "d5-48-06");
    assert.match(plan.steps[5].limit, /Não retire apoio/);
    assert.equal(amandaSwaps(plan).find(swap => swap.slot === "direct")?.alternative.domain, "expressiva");
  }
});

test("embedded EON keeps the first touch and the corrected sequence, rejects duplicate scenes", () => {
  const mission = amandaPlan("48")!.steps[1].mission!;
  const arrange = presentEonMission(mission, () => 0);
  assert.notDeepEqual(arrange.options, mission.options);
  assert.deepEqual([...arrange.options].sort((a, b) => a.label.localeCompare(b.label)),
    [...mission.options].sort((a, b) => a.label.localeCompare(b.label)));
  const [first, second] = arrange.options;
  const started: AmandaAttempt = { kind: "eon", mission: arrange, events: [] };
  const firstTouch = addAmandaEonEvent(started, { kind: "select", label: first.label });
  assert.equal(addAmandaEonEvent(firstTouch, { kind: "select", label: first.label }), firstTouch);
  const removed = addAmandaEonEvent(firstTouch, { kind: "remove" });
  const finished = addAmandaEonEvent(removed, { kind: "select", label: second.label });
  assert.equal(finished.kind, "eon");
  assert.deepEqual(finished.events.map(event => event.kind), ["select", "remove", "select"]);
  assert.deepEqual(eonSinglePlay(arrange, finished.events).assembled, [second]);
  for (const age of [24, 36, 48, 60]) {
    const alternative = amandaSwaps(amandaPlan(String(age))!).find(item => item.slot === "eon");
    assert.ok(alternative?.alternative.mission && canEmbedEonMission(alternative.alternative.mission));
  }
});

test("DIRECT-5 stores ordered touches separately and does not infer an outcome", () => {
  const started: AmandaAttempt = { kind: "direct", conditions: [[]], twoConditions: true };
  const first = addAmandaDirectTap(addAmandaDirectTap(started, "vermelho"), "azul");
  const next = showAmandaSecondCondition(first);
  const response = addAmandaDirectTap(next, "azul");
  assert.deepEqual(response, { kind: "direct", conditions: [["vermelho", "azul"], ["azul"]], twoConditions: true });
  assert.equal(showAmandaSecondCondition(response), response);
  assert.equal(amandaRecordState({ ...blankAmandaObservation, attempts: [response] }), "Anotação parcial · desfecho não registrado");
});
