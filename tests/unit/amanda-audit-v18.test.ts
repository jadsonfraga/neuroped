// Regressões da auditoria idade por idade do Amanda (v1.8). Cada teste reproduz um defeito
// encontrado em 86bf8feb e trava a correção. Dados exclusivamente sintéticos.
import assert from "node:assert/strict";
import test from "node:test";
import { amandaPlan, amandaSwaps, balancedDirectTask, prepareAmandaPlan, AMANDA_PICTURE_SWAP_MAX_MONTHS } from "../../client/src/features/amanda/plan";
import {
  amandaFindingEligible, amandaFindingText, amandaOutcomes, amandaRecordIssues, blankAmandaObservation,
} from "../../client/src/features/amanda/observation";
import { tasksForDirect5Age } from "../../client/src/features/direct5/bank";
import { tabletExamCards } from "../../client/src/data/assistantTabletExam";

const plan = (m: number, neonatal: "" | "early" | "later" = "") => amandaPlan(String(m), neonatal)!;

test("D1: a partir de 6 anos não há troca por nomear figura infantil", () => {
  for (let m = AMANDA_PICTURE_SWAP_MAX_MONTHS + 1; m <= 239; m++) {
    for (const swap of amandaSwaps(plan(m))) {
      assert.ok(!swap.alternative.visualTrial, `prancha ilustrada aos ${m} meses`);
      assert.doesNotMatch(swap.alternative.prompt, /O que é isto\?/, `aos ${m} meses`);
    }
  }
  // Antes dos 6 anos o alvo da prancha varia por mês (não é sempre o primeiro item do banco).
  const targets = new Set<string>();
  for (let m = 24; m <= AMANDA_PICTURE_SWAP_MAX_MONTHS; m++) {
    const trial = amandaSwaps(plan(m)).find(s => s.alternative.visualTrial)?.alternative.visualTrial;
    if (trial) targets.add(trial.targetId);
  }
  assert.ok(targets.size > 1, "alvo da prancha não varia");
});

test("D2: 'Onde estava?' alterna o lado por mês e o critério cita o lado efetivo", () => {
  const raw = tasksForDirect5Age(24).find(t => t.id === "d5-24-06")!;
  assert.deepEqual(raw.preview, ["🐱", "⬜"], "banco DIRECT-5 original preservado");
  const even = balancedDirectTask(raw, 24);
  const odd = balancedDirectTask(raw, 25);
  assert.equal(even, raw);
  assert.deepEqual(odd.preview, ["⬜", "🐱"]);
  assert.match(odd.criterion, /\(direita\)/);
  assert.doesNotMatch(odd.criterion, /\(esquerda\)/);
  const sides = new Set<string>();
  for (let m = 24; m < 36; m++) {
    const task = plan(m).steps.find(s => s.directTask)?.directTask;
    if (task?.id === "d5-24-06") sides.add(String(task.preview?.indexOf("🐱")));
  }
  assert.deepEqual([...sides].sort(), ["0", "1"], "os dois lados aparecem na faixa de 2 anos");
});

test("D3: aos 3 anos o reconhecimento não usa o símbolo ambíguo de leite", () => {
  for (let m = 36; m < 48; m++) {
    const visual = plan(m).steps.find(s => s.id === "visual")!;
    assert.ok(!visual.stimulus?.includes("🥛"));
    assert.equal(visual.title, "Mostre o sapato");
    assert.ok(visual.stimulus?.includes("👟"));
  }
});

test("D4: 'Planejar com quantidades' não mostra a divisão pronta", () => {
  for (let m = 144; m < 180; m++) {
    const q = plan(m).steps.find(s => s.id === "quantity")!;
    assert.equal(q.title, "Planejar com quantidades");
    assert.equal(q.stimulus?.length, 1, "um único grupo de fichas");
    assert.match(q.prompt, /seis fichas/);
  }
});

test("D5: nenhum convite chama de equivalentes leitura e escuta", () => {
  for (let m = 0; m <= 239; m++) {
    for (const s of plan(m, m === 0 ? "early" : "").steps) assert.doesNotMatch(s.prompt, /equivalente/i, `${s.title} aos ${m}`);
  }
});

test("D6: a etapa de planejamento usa o título e o domínio reais do cartão", () => {
  for (let m = 108; m <= 239; m++) {
    const p = plan(m);
    const s = p.steps.find(x => x.id === "planning")!;
    assert.equal(s.title, tabletExamCards[p.band]![1].title);
    assert.doesNotMatch(s.title, /^Planejamento ·/);
  }
  assert.equal(plan(180).steps.find(x => x.id === "planning")!.domain, "linguagem");
  assert.equal(plan(216).steps.find(x => x.id === "planning")!.domain, "interacao");
  assert.equal(plan(144).steps.find(x => x.id === "planning")!.domain, "raciocinio");
});

test("D7: nenhum título nomeia bola e cesto que a etapa não oferece", () => {
  for (let m = 0; m < 24; m++) {
    for (const s of plan(m, m === 0 ? "early" : "").steps) assert.doesNotMatch(s.title, /Bola e cesto/);
  }
});

test("D8: 'Observado' exige fato descrito; 'Não demonstrou' exige compreensão confirmada", () => {
  const base = { ...blankAmandaObservation };
  assert.ok(amandaOutcomes.includes("Barreira de acesso à resposta"));
  assert.ok(amandaOutcomes.includes("Interrompido antes de concluir"));
  assert.deepEqual(amandaRecordIssues({ ...base, outcome: "Observado após convite" }), ["Descreva o que a criança fez: um fato observável."]);
  assert.equal(amandaFindingEligible({ ...base, outcome: "Observado após convite" }), false);
  assert.equal(amandaFindingEligible({ ...base, outcome: "Observado após convite", note: "Apontou a figura pedida." }), true);
  assert.ok(amandaRecordIssues({ ...base, outcome: "Observado com apoio", note: "Iniciou após demonstração." }).some(i => /apoio/.test(i)));
  assert.equal(amandaFindingEligible({ ...base, outcome: "Observado com apoio", note: "Iniciou após demonstração.", support: "Demonstração" }), true);
  const notShown = { ...base, outcome: "Não demonstrou nesta oportunidade", note: "Duas apresentações, sem resposta." };
  assert.equal(amandaFindingEligible({ ...notShown, access: "Compreensão não confirmada" }), false);
  assert.equal(amandaFindingEligible({ ...notShown, access: "Compreensão suficiente nesta tarefa" }), true);
  for (const outcome of ["Sem oportunidade de observar", "Barreira de acesso à resposta", "Interrompido antes de concluir", "Preferiu parar ou não realizar", "Não aplicado · etapa pulada"]) {
    assert.equal(amandaFindingEligible({ ...base, outcome, note: "x" }), false, outcome);
    assert.deepEqual(amandaRecordIssues({ ...base, outcome }), [], outcome);
  }
});

test("prévia do laudo preserva atividade, fato, apoio, compreensão, autoria e limite, sem rótulo diagnóstico", () => {
  const text = amandaFindingText({ title: "É a vez de quem?", source: "Só tablet" },
    { outcome: "Observado com apoio", note: "Iniciou após demonstração e manteve três trocas", format: "Gesto ou olhar", support: "Demonstração", access: "Compreensão suficiente nesta tarefa" }, true);
  assert.match(text, /^É a vez de quem\? \(Só tablet\): observado com apoio\./);
  assert.match(text, /Iniciou após demonstração e manteve três trocas\./);
  assert.match(text, /Apoio: demonstração\./);
  assert.match(text, /Compreensão da instrução: compreensão suficiente nesta tarefa\./);
  assert.match(text, /sem autor confirmado não foram atribuídos à criança/);
  assert.match(text, /Observação da equipe neste encontro; a frequência em outros contextos permanece indeterminada\./);
  assert.doesNotMatch(text, /\b(TEA|autis|déficit|atraso|CID|escore|percentil|normal|alterad)/i);
});

test("cobertura: 241 configurações válidas e rejeição fora do intervalo", () => {
  let count = 0;
  for (let m = 0; m <= 239; m++) {
    for (const n of (m === 0 ? ["early", "later"] : [""]) as Array<"" | "early" | "later">) {
      const p = amandaPlan(String(m), n);
      assert.ok(p, `sem roteiro aos ${m} ${n}`);
      assert.equal(new Set(p.steps.map(s => s.id)).size, p.steps.length);
      assert.ok(p.steps.every(s => s.title && s.prompt && s.observe && s.limit));
      count++;
    }
  }
  assert.equal(count, 241);
  for (const bad of ["240", "-1", "1.5", "abc", ""]) assert.equal(prepareAmandaPlan(bad).plan, null, bad);
  assert.equal(prepareAmandaPlan("0").plan, null, "0 mês exige escolher o ramo neonatal");
});

test("Circuito 60: 241 configurações sem criar etapas nem confundir lacuna com resultado", async () => {
  const { circuitCoverage } = await import("../../client/src/features/amanda/circuito");
  let count = 0;
  for (let age = 0; age <= 239; age++) {
    for (const neonatal of (age === 0 ? ["early", "later"] : [""]) as Array<"" | "early" | "later">) {
      const existing = plan(age, neonatal);
      const oldPlan = structuredClone(existing);
      const map = circuitCoverage(existing);
      assert.deepEqual(map.domains.map((d) => d.id), ["linguagem", "social", "cognicao", "motor-grosso", "motor-fino"]);
      const listed = [...map.domains.flatMap((d) => d.stations), ...map.unclassified];
      assert.deepEqual(listed.map((s) => s.index).sort((a, b) => a - b), existing.steps.map((_, i) => i));
      assert.equal(map.plannedMinutes, existing.minutes);
      assert.ok(map.plannedMinutes <= 60);
      assert.deepEqual(existing, oldPlan);
      if (age < 24) assert.ok(existing.steps.every((station) => station.mode === "mediated"));
      assert.ok(map.unclassified.some((station) => station.title === "Movimento no apoio habitual"), "movimento genérico não vira subdomínio");
      count++;
    }
  }
  assert.equal(count, 241);
  assert.ok(circuitCoverage(plan(24)).domains.find((d) => d.id === "motor-fino")?.stations.some((s) => s.title === "Minha marca no tablet"));
  assert.equal(circuitCoverage(plan(60)).domains.find((d) => d.id === "motor-fino")?.stations.length, 0, "desenho em turnos é social, não motor fino");
});

test("Circuito 60 só ativa após confirmação explícita da mesma clínica", async () => {
  const { circuitAuthorized } = await import("../../client/src/features/amanda/circuito");
  const flag = { key: "amanda_circuito_60", enabled: true, source: "clinic" };
  assert.equal(circuitAuthorized({ clinicId: "a", features: [flag] }, "a"), true);
  assert.equal(circuitAuthorized({ clinicId: "b", features: [flag] }, "a"), false);
  assert.equal(circuitAuthorized({ clinicId: "a", features: [flag] }, null), false);
  assert.equal(circuitAuthorized({ clinicId: "a", features: [{ ...flag, source: "default" }] }, "a"), false);
  assert.equal(circuitAuthorized({ clinicId: "a", features: [{ ...flag, enabled: "true" }] }, "a"), false);
  assert.equal(circuitAuthorized({ clinicId: "a", features: [flag, { ...flag, enabled: false }] }, "a"), false);
  assert.equal(circuitAuthorized(null, "a"), false);
});
