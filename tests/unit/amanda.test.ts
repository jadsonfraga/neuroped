import assert from "node:assert/strict";
import test from "node:test";
import { amandaPlan, prepareAmandaPlan, amandaCompatibleSwaps, amandaSwaps, swapAmandaStage, focusAmandaPlan, amandaFocusOptions, AMANDA_LIMIT_SECONDS, amandaElapsed } from "../../client/src/features/amanda/plan";
import { eonMissionsForAge } from "../../client/src/features/eon-digital/protocol";
import { tasksForDirect5Age } from "../../client/src/features/direct5/bank";
import { amandaOutcomeGroups, amandaOutcomes, amandaRecordState, amandaSkippedOutcome, amandaTally, amandaTallyLabel, blankAmandaObservation, hasAmandaRecord } from "../../client/src/features/amanda/observation";
import { amendInteraction, hasScreenResponse, sequenceDisplayOrder, DRAWING_CAPTURE_LIMIT, DRAWING_PATH_LIMIT, VISUAL_CHOICE_LIMIT } from "../../client/src/features/amanda/interaction";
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

test("limites de faixa mantêm a configuração correta até 239 meses", () => {
  for (const [last, first] of [[23, 24], [35, 36], [47, 48], [59, 60], [71, 72], [107, 108], [143, 144], [179, 180], [215, 216]] as const) {
    const before = amandaPlan(String(last));
    const after = amandaPlan(String(first));
    assert.ok(before && after, `${last}/${first}`);
    assert.notEqual(before.band, after.band, `${last}/${first}`);
  }
  assert.ok(amandaPlan("239"));
  assert.equal(amandaPlan("240"), null);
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
      assert.ok(prioritised.domain === focus || prioritised.focusAlso?.includes(focus), `${months}:${focus}`);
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
    // A partir de 72 meses a única alternativa era nomear uma figura infantil ("bola"), trocando a
    // finalidade do cartão da idade; essa troca foi retirada até existir alternativa com a mesma pergunta clínica.
    const expectedSlots = age < 24 ? [] : age >= 72 ? [] : ["direct", "eon", "visual"];
    assert.deepEqual(choices.map(x => x.slot).sort(), expectedSlots, "trocas renderizáveis aos " + age);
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
  assert.deepEqual(prepareAmandaPlan("48", "", { ...defaults, missions: age => eonMissionsForAge(age).map(m => ({ ...m, kind: "trace" })) }), { plan: null, issue: "AMANDA_EON_UNAVAILABLE" });
  assert.deepEqual(prepareAmandaPlan("48", "", { ...defaults, missions: age => eonMissionsForAge(age).map(m => ({ ...m, kind: "switch", second: [] })) }), { plan: null, issue: "AMANDA_EON_UNAVAILABLE" });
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

test("registros digitais independentes por etapa, rodada e reapresentação", async () => {
  let state = amendInteraction({}, "direct", { type: "open-direct" });
  state = amendInteraction(state, "direct", { type: "tap", value: "🔴" });
  state = amendInteraction(state, "direct", { type: "second-rule" });
  state = amendInteraction(state, "direct", { type: "tap", value: "🔵" });
  state = amendInteraction(state, "direct", { type: "open-direct" });
  state = amendInteraction(state, "direct", { type: "tap", value: "🟡" });
  assert.deepEqual(state.direct?.direct?.taps, [
    { rodada: 1, valor: "🔴", ordem: 1, presentation: 1 },
    { rodada: 2, valor: "🔵", ordem: 2, presentation: 1 },
    { rodada: 1, valor: "🟡", ordem: 3, presentation: 2 },
  ]);
  for (let i = 0; i < 40; i++) state = amendInteraction(state, "direct", { type: "tap", value: "🔵" });
  assert.equal(state.direct?.direct?.taps.length, 24);
  state = amendInteraction(state, "eon", { type: "open-sequence", order: ["B", "C", "A"] });
  state = amendInteraction(state, "eon", { type: "add", value: "A" });
  state = amendInteraction(state, "eon", { type: "add", value: "A" });
  assert.deepEqual(state.eon?.sequence?.final, ["A"]);
  state = amendInteraction(state, "eon", { type: "add", value: "B" });
  state = amendInteraction(state, "eon", { type: "remove" });
  state = amendInteraction(state, "eon", { type: "open-sequence", order: ["C", "A", "B"] });
  state = amendInteraction(state, "eon", { type: "add", value: "C" });
  assert.deepEqual(state.eon?.sequence, { presentations: 2, order: ["B", "C", "A"], first: "A", final: ["A", "C"], removed: [{ value: "B", presentation: 1 }], repeated: [{ value: "A", presentation: 1 }] });
  assert.equal(state.eon?.direct, undefined);
});

test("domínios seguem os recursos escolhidos, inclusive o roteiro Só tablet, em todas as idades", () => {
  for (let m = 0; m <= 239; m++) {
    const plan = amandaPlan(String(m), m === 0 ? "early" : "");
    assert.ok(plan);
    const first = plan.steps[0];
    assert.ok(plan.steps.filter(x => x.card).every(x => x.domain), "Só tablet sem domínio aos " + m);
    for (const swap of amandaSwaps(plan)) {
      const changed = swapAmandaStage(plan, swap.slot, swap.alternative.title);
      assert.equal(changed.minutes, plan.minutes);
      assert.equal(changed.steps[0], first);
      assert.equal(new Set(changed.steps.map(x => x.id)).size, changed.steps.length);
      const resourceIds = changed.steps.flatMap(s => s.mission ? [s.mission.id] : s.directTask ? [s.directTask.id] : s.card ? [s.card.title] : []);
      assert.equal(new Set(resourceIds).size, resourceIds.length);
    }
  }
  const preschool = amandaPlan("48")!;
  assert.equal(preschool.steps.find(x => x.mission)?.domain, "linguagem");
  assert.equal(preschool.steps.find(x => x.id === "visual")?.domain, "linguagem");
  assert.equal(preschool.steps.find(x => x.directTask)?.domain, "raciocinio");
  assert.equal(preschool.steps.find(x => x.card)?.domain, "motor");
  assert.equal(amandaSwaps(preschool).find(x => x.slot === "direct")?.alternative.domain, "linguagem");
  assert.equal(amandaSwaps(amandaPlan("24")!).find(x => x.slot === "direct")?.alternative.domain, "linguagem");
  assert.equal(focusAmandaPlan(preschool, "linguagem").steps[1].mission?.domain, "linguagem");
});

test("trocas EON não oferecem tipos que o modo Amanda não renderiza", () => {
  const expected = [[24, "reveal"], [36, "wrong"], [48, "turn"], [60, "switch"]] as const;
  for (const [months, kind] of expected) {
    const plan = amandaPlan(String(months))!;
    assert.equal(amandaSwaps(plan).find(s => s.slot === "eon")?.alternative.mission?.kind, kind, String(months));
    assert.ok(["turn", "reveal", "sequence"].includes(plan.steps.find(s => s.id === "eon")?.mission?.kind ?? ""));
  }
});

test("sequência EON tem ordem determinística por semente e preserva todas as figuras", () => {
  const labels = ["A", "B", "C"];
  const orders = Array.from({ length: 16 }, (_, seed) => sequenceDisplayOrder(labels, seed));
  assert.ok(new Set(orders.map(order => order.join())).size > 1);
  for (const [seed, order] of orders.entries()) {
    assert.deepEqual(order, sequenceDisplayOrder(labels, seed));
    assert.deepEqual([...order].sort(), labels);
  }
});

test("trocas EON preservam a escolha trocada e as respostas por rodada após reabrir", () => {
  let state = amendInteraction({}, "pedido", { type: "open-challenge", kind: "wrong" });
  assert.equal(amendInteraction(state, "pedido", { type: "reveal-challenge" }), state);
  state = amendInteraction(state, "pedido", { type: "choose-challenge", value: "Carro" });
  assert.equal(amendInteraction(state, "pedido", { type: "choose-challenge", value: "Urso" }), state);
  state = amendInteraction(state, "pedido", { type: "reveal-challenge" });
  state = amendInteraction(state, "pedido", { type: "open-challenge", kind: "wrong" });
  assert.deepEqual(state.pedido.challenge, { kind: "wrong", presentations: 2, round: 1, revealed: true,
    choices: [{ round: 1, value: "Carro" }] });
  state = amendInteraction(state, "regras", { type: "open-challenge", kind: "switch" });
  state = amendInteraction(state, "regras", { type: "choose-challenge", value: "Sol" });
  state = amendInteraction(state, "regras", { type: "next-challenge" });
  state = amendInteraction(state, "regras", { type: "choose-challenge", value: "Lua" });
  state = amendInteraction(state, "regras", { type: "open-challenge", kind: "switch" });
  assert.equal(state.regras.challenge?.round, 2);
  assert.deepEqual(state.regras.challenge?.choices, [{ round: 1, value: "Sol" }, { round: 2, value: "Lua" }]);
});

test("registros da tela contam como parciais sem preencher o desfecho de uma etapa", () => {
  let interactions = amendInteraction({}, "observada", { type: "open-direct" });
  interactions = amendInteraction(interactions, "aberta", { type: "open-direct" });
  interactions = amendInteraction(interactions, "observada", { type: "tap", value: "🔴" });
  assert.deepEqual(amandaTally(["observada", "aberta"], {}, 1, interactions),
    { total: 2, recorded: 0, skipped: 0, partial: 1, missing: 1, ahead: 0 });
  assert.equal(amandaRecordState(undefined, true, interactions.observada), "Anotação parcial · desfecho não registrado");
  assert.equal(amandaRecordState(undefined, true, interactions.aberta), "Sem registro nesta etapa");
  const note = { ...blankAmandaObservation, outcome: "Preferiu parar ou não realizar" };
  assert.equal(amandaRecordState(note, true, interactions.observada), note.outcome);
});

test("cada mês de 48 a 59 mantém as seis posições de tempo e separa as oportunidades de observação", () => {
  for (let months = 48; months <= 59; months++) {
    const plan = amandaPlan(String(months))!;
    assert.equal(plan.minutes, 45);
    assert.deepEqual(plan.steps.map(step => step.minutes), [5, 9, 7, 7, 9, 8]);
    assert.deepEqual(plan.steps.map(step => step.domain), ["interacao", "linguagem", "motor", "linguagem", "raciocinio", "motor"]);
    assert.deepEqual(plan.steps[0].probes?.map(probe => probe.id), ["initiative", "turns"]);
    assert.deepEqual(plan.steps[1].probes?.map(probe => probe.id), ["temporal", "narrative"]);
    assert.deepEqual(plan.steps[2].probes?.map(probe => probe.id), ["digital", "bimanual"]);
    assert.deepEqual(plan.steps[3].probes?.map(probe => probe.id), ["receptive", "gesture"]);
    assert.deepEqual(plan.steps[4].probes?.map(probe => probe.id), ["rule-1", "rule-2"]);
    assert.deepEqual(plan.steps[5].probes?.map(probe => probe.id), ["balance", "coordination"]);
    assert.equal(plan.steps[2].recordsDrawing, true);
    assert.equal(plan.steps.filter(step => step.recordsDrawing).length, 1);
    assert.equal(plan.steps[3].visualTrial?.mode, "receptivo");
    assert.equal(plan.steps[3].visualTrial?.optionIds.length, 3);
    assert.equal(plan.steps[3].visualTrial?.artStyle, "kawaii");
    assert.equal(plan.steps[3].stimulus, undefined, "sem composição de emojis não verificada");
    assert.equal(focusAmandaPlan(plan, "interacao").steps[1].id, "visual");
    assert.equal(plan.steps[4].directTask?.id, "d5-48-06");
    assert.match(plan.steps[5].limit, /Não retire apoio/);
    assert.equal(amandaSwaps(plan).find(swap => swap.slot === "direct")?.alternative.domain, "linguagem");
    assert.deepEqual(plan.steps[1].mission?.options.map(option => option.label), ["Plantar a semente", "Regar a terra", "Planta crescida"]);
  }
  for (const age of [24, 36, 60, 72]) {
    assert.ok(amandaPlan(String(age))!.steps.every(step => !step.probes && !step.recordsDrawing), `${age} meses fora do roteiro de 4 anos`);
  }
});

test("o roteiro de 4 anos exige uma missão EON de sequência", () => {
  const defaults = { missions: eonMissionsForAge, tasks: tasksForDirect5Age };
  const turn = prepareAmandaPlan("48", "", { ...defaults, missions: age => eonMissionsForAge(age).map(m => m.id === "eon-4-language" ? { ...m, kind: "turn" as const, second: m.options } : m) });
  assert.deepEqual(turn, { plan: null, issue: "AMANDA_EON_UNAVAILABLE" });
});

test("anotações das oportunidades contam como registro parcial, sem desfecho", () => {
  const probe = { ...blankAmandaObservation, probes: { gesture: "Apontou para compartilhar." } };
  assert.equal(hasAmandaRecord(probe), true);
  assert.equal(hasAmandaRecord({ ...blankAmandaObservation, probes: { gesture: "   " } }), false);
  assert.equal(amandaRecordState(probe), "Anotação parcial · desfecho não registrado");
  assert.deepEqual(amandaTally(["a", "b"], { a: probe }, 1), { total: 2, recorded: 0, skipped: 0, partial: 1, missing: 1, ahead: 0 });
});

test("prancha de figuras guarda ordem e toques só depois de verificada, sem indicar acerto", () => {
  let state = amendInteraction({}, "visual", { type: "open-visual", order: ["Caneca", "Bola", "Escova"] });
  assert.equal(amendInteraction(state, "visual", { type: "choose-visual", value: "Bola" }), state, "figura ainda não verificada");
  assert.equal(hasScreenResponse(state.visual), false);
  state = amendInteraction(state, "visual", { type: "visual-ready" });
  assert.equal(amendInteraction(state, "visual", { type: "visual-ready" }), state);
  assert.equal(amendInteraction(state, "visual", { type: "choose-visual", value: "Girafa" }), state, "figura que não estava na prancha");
  state = amendInteraction(state, "visual", { type: "choose-visual", value: "Bola" });
  state = amendInteraction(state, "visual", { type: "open-visual", order: ["Escova", "Caneca", "Bola"] });
  assert.equal(state.visual.visual?.ready, false, "reapresentação exige nova verificação");
  assert.deepEqual(state.visual.visual?.order, ["Caneca", "Bola", "Escova"], "mantém a ordem da primeira apresentação");
  state = amendInteraction(state, "visual", { type: "visual-ready" });
  state = amendInteraction(state, "visual", { type: "choose-visual", value: "Caneca" });
  assert.deepEqual(state.visual.visual?.choices, [{ value: "Bola", presentation: 1 }, { value: "Caneca", presentation: 2 }]);
  assert.equal(hasScreenResponse(state.visual), true);
  for (let i = 0; i < 40; i++) state = amendInteraction(state, "visual", { type: "choose-visual", value: "Bola" });
  assert.equal(state.visual.visual?.choices.length, VISUAL_CHOICE_LIMIT);
});

test("captura explícita do traçado é limitada, vetorial e conta como registro da tela", () => {
  const stroke = "M10.0 20.0 L40.5 31.2";
  assert.equal(hasScreenResponse({ drawing: { captures: [] } }), false);
  let state = amendInteraction({}, "tablet", { type: "capture-drawing", paths: [] });
  assert.deepEqual(state, {}, "traçado vazio não entra no registro");
  assert.deepEqual(amendInteraction({}, "tablet", { type: "capture-drawing", paths: Array(DRAWING_PATH_LIMIT + 1).fill(stroke) }), {});
  state = amendInteraction(state, "tablet", { type: "capture-drawing", paths: [stroke] });
  state = amendInteraction(state, "tablet", { type: "capture-drawing", paths: [stroke, stroke] });
  assert.deepEqual(state.tablet.drawing?.captures, [[stroke], [stroke, stroke]]);
  assert.equal(hasScreenResponse(state.tablet), true);
  assert.equal(amandaRecordState(undefined, true, state.tablet), "Anotação parcial · desfecho não registrado");
  for (let i = 0; i < 10; i++) state = amendInteraction(state, "tablet", { type: "capture-drawing", paths: [stroke] });
  assert.equal(state.tablet.drawing?.captures.length, DRAWING_CAPTURE_LIMIT);
  assert.equal(state.tablet.direct, undefined);
});

test("a base do Circuito Amanda 60 não recebe o roteiro novo e as demais idades são iguais nas duas bases", () => {
  for (let months = 24; months < 240; months++) {
    const amanda = prepareAmandaPlan(String(months)).plan!;
    const circuito = prepareAmandaPlan(String(months), "", undefined, "circuito").plan!;
    if (months >= 48 && months < 60) {
      assert.deepEqual(circuito.steps.map(step => step.minutes), amanda.steps.map(step => step.minutes));
      assert.ok(circuito.steps.every(step => !step.probes && !step.recordsDrawing));
      assert.equal(circuito.steps[0].domain, undefined, "o acolhimento não cobre interação social no Circuito");
    } else assert.deepEqual(circuito, amanda, `${months} meses`);
  }
});

test("aos 4 anos a prancha exige tablet e a prancha de nomeação não é troca equivalente à de compreensão", () => {
  const plan = amandaPlan("48")!;
  const visual = plan.steps[3];
  assert.deepEqual(visual.requiredResources, ["Tablet carregado, com brilho confortável"]);
  assert.equal(plan.steps[5].purpose, plan.steps[5].observe);
  assert.equal(amandaCompatibleSwaps(plan).some(swap => swap.slot === "visual"), false);
});
