import assert from "node:assert/strict";
import test from "node:test";
import {
  ageBands, bank, childTask, normalizeEntry, rankTasks, recommendNext, tasksForAge,
  type AssessmentEntry,
} from "../../client/src/features/social-mind/bank";
import { buildSocialMindRows } from "../../client/src/features/social-mind/reportRows";
import { isSocialMindAge } from "../../shared/social-mind-contract";

test("as 184 tarefas têm identidade, conteúdo, faixa e distribuição exatas", () => {
  assert.equal(bank.length, 184);
  assert.equal(new Set(bank.map(task => task.id)).size, 184);
  assert.equal(new Set(bank.map(task => task.frames.map(frame => frame.scene).join(" "))).size, 184);
  assert.equal(bank.filter(task => task.kind === "observation").length, 8);
  assert.equal(bank.filter(task => task.kind === "direct" && task.domain === "pragmatics").length, 88);
  assert.equal(bank.filter(task => task.kind === "direct" && task.domain === "theory-of-mind").length, 88);
  for (const age of ageBands) {
    const subset = tasksForAge(age.minMonths);
    for (let month = age.minMonths; month <= age.maxMonths; month++) {
      assert.equal(isSocialMindAge(month), true);
      assert.deepEqual(tasksForAge(month).map(task => task.id), subset.map(task => task.id));
    }
    assert.equal(subset.length, age.minMonths === 12 ? 8 : 16);
    if (age.minMonths >= 24) assert.ok(subset.filter(task => task.optionVisuals?.length).length >= 2);
    for (const task of subset) {
      assert.match(task.id, new RegExp(`^sm-${age.minMonths}-[a-z0-9-]+$`));
      assert.ok(task.frames.length > 0 && task.frames.every(frame => frame.scene.trim().length >= 15));
      assert.ok(task.controls.length > 0);
      assert.ok(task.instruction && task.accessibleInstruction && task.expected && task.alternatives && task.mediation);
      assert.ok(task.modalities.length > 1);
      if (task.options?.length) {
        assert.equal(new Set(task.options).size, task.options.length);
        assert.ok(task.options.length >= 2);
        assert.ok(Number.isInteger(task.correctOption) && task.correctOption! >= 0 && task.correctOption! < task.options.length);
      }
      if (task.optionVisuals) {
        assert.equal(task.optionVisuals.length, task.options?.length);
        assert.equal(new Set(task.optionVisuals).size, task.optionVisuals.length);
        assert.ok(task.frames.every(frame => frame.visual));
      }
      if (/falsa crença/i.test(task.skill)) {
        for (const kind of ["memory", "reality", "access"]) assert.ok(task.controls.some(control => control.kind === kind), task.id);
      }
    }
    if (age.minMonths === 12) continue;
    for (const domain of ["pragmatics", "theory-of-mind"] as const) {
      const selected = subset.filter(task => task.domain === domain);
      assert.equal(selected.filter(task => task.complexity <= 2).length, 4);
      assert.equal(selected.filter(task => task.complexity >= 3).length, 4);
    }
  }
  for (const invalid of [-1, 11, 215.5, 216, Infinity, NaN]) {
    assert.equal(isSocialMindAge(invalid), false);
    assert.deepEqual(tasksForAge(invalid), []);
  }
});

test("confirmação independente e pré-requisito são oferecidos com motivo coerente", () => {
  const tasks = tasksForAge(72);
  const task = tasks.find(item => item.id === "sm-72-carrinho-baia")!;
  const profile = { support: "unknown", language: "functional" } as const;
  const entry: AssessmentEntry = {
    taskId: task.id, outcome: "independent", modality: "gesture", response: "Apontou o local fictício",
    mediation: "", interference: "", notes: "", controlResults: task.controls.map(() => "pass"),
  };
  assert.equal(recommendNext(task, entry, tasks, profile)?.taskId, "sm-72-sacola-bolinhas");
  assert.equal(recommendNext(task, { ...entry, outcome: "not-demonstrated" }, tasks, profile)?.taskId, "sm-72-mapa-virado");
  const expressive = tasks.find(item => item.id === "sm-72-apresentar-brincadeira")!;
  const restricted = tasks.filter(item => item.complexity === 4 && item.subdomain !== expressive.subdomain);
  const fallback = recommendNext(expressive, { ...entry, outcome: "not-demonstrated" }, restricted, profile);
  assert.ok(fallback && !/pré-requisito|menor demanda/.test(fallback.reason));
});

test("suporte, compreensão e modalidade reordenam sem impor teto; filtros são independentes", () => {
  const tasks = tasksForAge(192);
  const profiles = (["unknown", "level-1", "level-2"] as const)
    .map(support => ({ support, language: "initial" as const, modality: "gesture" as const }));
  for (const profile of profiles) {
    assert.deepEqual(rankTasks(tasks, profile).map(task => task.id).sort(), tasks.map(task => task.id).sort());
    const found = rankTasks(tasks, profile, { complexity: 5 });
    assert.ok(found.length > 0 && found.every(task => task.complexity === 5));
  }
  assert.notDeepEqual(rankTasks(tasks, profiles[1]), rankTasks(tasks, profiles[2]));
  const reference = tasks.find(task => task.subdomain === "affective" && task.modalities.includes("gesture"))!;
  const matched = rankTasks(tasks, profiles[0], {
    language: reference.language, domain: reference.domain, subdomain: reference.subdomain, modality: "gesture", complexity: reference.complexity,
  });
  assert.ok(matched.some(task => task.id === reference.id));
  assert.ok(matched.every(task => task.language === reference.language && task.subdomain === "affective"));
});

test("a representação infantil exclui critérios e distribui a posição das escolhas", () => {
  const positions = new Set<number>();
  for (const task of bank) {
    const child = childTask(task, true);
    assert.deepEqual(Object.keys(child).sort(), ["frames", "id", "instruction", "options"]);
    assert.equal(child.instruction, task.accessibleInstruction);
    for (const option of child.options) {
      assert.ok(Object.keys(option).every(key => ["id", "label", "visual"].includes(key)));
      if (task.optionVisuals) assert.equal(option.visual, task.optionVisuals[task.options!.indexOf(option.label)]);
    }
    if (task.options?.length && task.correctOption !== undefined) {
      assert.deepEqual(child.options.map(option => option.label).sort(), [...task.options].sort());
      positions.add(child.options.findIndex(option => option.label === task.options?.[task.correctOption!]));
    }
  }
  assert.ok(positions.size >= 2);
});

test("aos 4 anos, escolhas têm figuras e brincadeiras com material têm preparo explícito", () => {
  const tasks = tasksForAge(48);
  assert.equal(tasks.length, 16);
  for (const task of tasks) {
    if (task.options?.length) assert.equal(task.optionVisuals?.length, task.options.length, task.id);
  }
  assert.deepEqual(tasks.filter(task => task.materials).map(task => task.id), [
    "sm-48-pede-detalhe", "sm-48-sinal-de-recusa", "sm-48-como-chegar-centro", "sm-48-numero-visto-invertido",
  ]);
});

test("falhas em controles e recusa ficam separadas de desempenho e aparecem no relatório", () => {
  const [task] = tasksForAge(60);
  const entry: AssessmentEntry = {
    taskId: task.id, outcome: "not-demonstrated", modality: "oral", response: "Resposta ficcional",
    mediation: "Repetição neutra", interference: "Barulho externo", notes: "Observação ficcional",
    controlResults: task.controls.map((_, index) => index === 0 ? "fail" : "pass"),
  };
  assert.equal(normalizeEntry(task, entry).outcome, "not-evaluable");
  assert.equal(normalizeEntry(task, { ...entry, outcome: "independent", controlResults: [] }).outcome, "not-evaluable");
  assert.equal(normalizeEntry(task, { ...entry, outcome: "independent", response: "", controlResults: task.controls.map(() => "pass") }).outcome, "not-evaluable");
  assert.equal(normalizeEntry(task, { ...entry, outcome: "independent", controlResults: task.controls.map(() => "pass") }).outcome, "independent");
  assert.equal(normalizeEntry(task, { ...entry, outcome: "refused" }).outcome, "refused");
  const guide = recommendNext(task, entry, tasksForAge(60), { support: "unknown", language: "initial" });
  assert.ok(guide && guide.taskId !== task.id);
  const rows = buildSocialMindRows(60, [entry]);
  assert.match(rows[0].answer, /sem validação psicométrica/i);
  const retained = rows.find(row => row.question.includes(task.id))!;
  for (const detail of [task.skill, "Não avaliável", "Resposta ficcional", "Repetição neutra", "Barulho externo", "Observação ficcional"]) {
    assert.ok(`${retained.question} ${retained.answer}`.includes(detail), detail);
  }
  assert.throws(() => buildSocialMindRows(61, [entry, entry]));
  assert.throws(() => buildSocialMindRows(24, [entry]));
});
