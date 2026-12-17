/**
 * Onda 1 das tarefas cronometradas no Cogteste (Go/No-Go, CPT-NP, Span de
 * dígitos, Corsi). Dados 100% sintéticos.
 *
 * Trava: catálogo e faixas; registro descritivo sem norma; aplicação no
 * prontuário sem gravação local nem exportação em arquivo; rota legada
 * continua redirecionada.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { computeStats, mulberry32 } from "../../client/src/features/cognitive-lab/stats";
import { coracaoFlor, newCognitiveTasks, qualEMaior, separaCorForma } from "../../client/src/features/cognitive-lab/newTasks";
import {
  estimateStop,
  makeRanGrid,
  makeStopBlock,
  makeTimeSequence,
  nextSsd,
  RAN_SETS,
  ranSummary,
  STOP_SSD_MAX,
  STOP_SSD_MIN,
  timeSummary,
  TIME_TARGETS_MS,
  type StopRecord,
} from "../../client/src/features/cognitive-lab/newRunnerTasks";
import {
  buildTimedTaskReportItems,
  TIMED_TASK_NOTICE,
  TIMED_TASK_REPORT_VERSION,
  timedTaskReportSections,
} from "../../client/src/features/cognitive-lab/timedTaskReport";
import {
  isTimedTaskAge,
  TIMED_TASKS_MAX_MONTHS,
  TIMED_TASKS_WAVE_ONE,
  timedTaskMeta,
} from "../../client/src/features/cognitive-lab/timedTasksCatalog";
import type { CognitiveSession, TrialRecord } from "../../client/src/features/cognitive-lab/types";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

function syntheticSession(): CognitiveSession {
  const trials: TrialRecord[] = Array.from({ length: 12 }, (_, i) => ({
    index: i,
    block: i < 6 ? 0 : 1,
    phase: "test",
    tags: [i % 4 === 0 ? "nogo" : "go"],
    expected: i % 4 === 0 ? null : "go",
    responded: i % 4 === 0 ? null : "go",
    rtMs: i % 4 === 0 ? null : 400 + i * 10,
    correct: true,
    anticipated: false,
    onsetMs: i * 1000,
  }));
  return {
    id: "go-no-go-sintetico",
    taskId: "go-no-go",
    taskName: "Go/No-Go",
    startedAtIso: "2026-12-17T10:00:00.000Z",
    seed: 1234,
    kidMode: true,
    trials,
    stats: computeStats(trials),
    validity: { valid: false, issues: ["Taxa de resposta sintética abaixo do mínimo."] },
  };
}

test("catálogo tem as quatro tarefas da onda 1 e as provas novas marcadas, com rótulos das próprias tarefas", () => {
  assert.deepEqual(TIMED_TASKS_WAVE_ONE.map((t) => t.id), [
    "go-no-go", "cpt-np", "digit-span", "corsi-block", "separa-cor-forma", "coracao-flor", "qual-e-maior",
    "corrida-nomes", "segura-tempo", "semaforo",
  ]);
  assert.deepEqual(TIMED_TASKS_WAVE_ONE.filter((t) => t.isNew).map((t) => t.id), [
    "separa-cor-forma", "coracao-flor", "qual-e-maior", "corrida-nomes", "segura-tempo", "semaforo",
  ]);
  assert.equal(timedTaskMeta("corrida-nomes").ageLabel, "5–12 anos");
  assert.equal(timedTaskMeta("segura-tempo").ageLabel, "7–17 anos");
  assert.equal(timedTaskMeta("semaforo").ageLabel, "8–17 anos");
  assert.equal(timedTaskMeta("separa-cor-forma").ageLabel, "3–6 anos");
  assert.equal(timedTaskMeta("coracao-flor").ageLabel, "4–8 anos");
  assert.equal(timedTaskMeta("qual-e-maior").ageLabel, "6–12 anos");
  assert.equal(timedTaskMeta("go-no-go").ageLabel, "5–17 anos");
  assert.equal(timedTaskMeta("cpt-np").ageLabel, "6–17 anos");
  assert.equal(timedTaskMeta("digit-span").ageLabel, "6–17 anos");
  assert.equal(timedTaskMeta("corsi-block").ageLabel, "5–17 anos");
});

test("faixa programada: abaixo do mínimo e acima de 17 anos ficam fora", () => {
  const goNoGo = TIMED_TASKS_WAVE_ONE[0];
  const cpt = TIMED_TASKS_WAVE_ONE[1];
  assert.equal(isTimedTaskAge(goNoGo, 59), false);
  assert.equal(isTimedTaskAge(goNoGo, 60), true);
  assert.equal(isTimedTaskAge(cpt, 71), false);
  assert.equal(isTimedTaskAge(cpt, 72), true);
  assert.equal(isTimedTaskAge(cpt, TIMED_TASKS_MAX_MONTHS), true);
  assert.equal(isTimedTaskAge(cpt, TIMED_TASKS_MAX_MONTHS + 1), false);
  const byId = (id: string) => TIMED_TASKS_WAVE_ONE.find((t) => t.id === id)!;
  assert.equal(isTimedTaskAge(byId("separa-cor-forma"), 35), false);
  assert.equal(isTimedTaskAge(byId("separa-cor-forma"), 83), true);
  assert.equal(isTimedTaskAge(byId("separa-cor-forma"), 84), false);
  assert.equal(isTimedTaskAge(byId("coracao-flor"), 107), true);
  assert.equal(isTimedTaskAge(byId("coracao-flor"), 108), false);
  assert.equal(isTimedTaskAge(byId("qual-e-maior"), 155), true);
  assert.equal(isTimedTaskAge(byId("qual-e-maior"), 156), false);
});

test("provas novas: determinísticas por semente, com resposta certa coerente com a regra", () => {
  for (const task of newCognitiveTasks) {
    const a = task.makeTrials(task.trialsPerBlock, mulberry32(7));
    const b = task.makeTrials(task.trialsPerBlock, mulberry32(7));
    assert.equal(a.length, task.trialsPerBlock, task.id);
    assert.equal(JSON.stringify(a), JSON.stringify(b), `${task.id} determinística`);
    const ids = new Set(task.responses.map((r) => r.id));
    for (const trial of a) assert.ok(trial.correctResponse && ids.has(trial.correctResponse), `${task.id} resposta válida`);
    for (const step of task.tutorial) assert.ok(step.demoResponse && ids.has(step.demoResponse), `${task.id} tutorial válido`);
  }
  for (const trial of coracaoFlor.makeTrials(60, mulberry32(3))) {
    const side = trial.stimulus.position === "left" ? "esquerda" : "direita";
    if (trial.tags.includes("coracao")) assert.equal(trial.correctResponse, side);
    else assert.notEqual(trial.correctResponse, side);
  }
  const dccs = separaCorForma.makeTrials(12, mulberry32(5));
  assert.ok(dccs.slice(0, 6).every((t) => t.tags[0] === "antes-da-troca" && t.stimulus.display.startsWith("COR ")));
  assert.ok(dccs.slice(6).every((t) => t.tags[0] === "depois-da-troca" && t.stimulus.display.startsWith("FORMA ")));
  // Toda carta de teste é conflitante: a resposta muda quando a regra muda.
  for (const t of dccs) assert.ok(/🔵|🟥/.test(t.stimulus.display));
  const numbers = qualEMaior.makeTrials(48, mulberry32(9));
  for (const trial of numbers) {
    const pair = trial.stimulus.pair!;
    const left = Number(pair.left), right = Number(pair.right);
    assert.notEqual(left, right);
    assert.ok(left >= 1 && left <= 9 && right >= 1 && right <= 9);
    assert.equal(trial.correctResponse, left > right ? "esquerda" : "direita");
    const bigLarge = left > right ? pair.leftLarge : pair.rightLarge;
    const smallLarge = left > right ? pair.rightLarge : pair.leftLarge;
    if (trial.tags.includes("congruente")) assert.ok(bigLarge && !smallLarge);
    if (trial.tags.includes("incongruente")) assert.ok(!bigLarge && smallLarge);
    if (trial.tags.includes("neutro")) assert.ok(bigLarge && smallLarge);
  }
  assert.deepEqual(
    ["congruente", "incongruente", "neutro"].map((c) => numbers.filter((t) => t.tags.includes(c)).length),
    [16, 16, 16],
  );
});

test("registro é descritivo, traz o aviso de triagem sem norma e as medidas da tela", () => {
  const session = syntheticSession();
  const sections = timedTaskReportSections(session, timedTaskMeta("go-no-go"), 98);
  assert.deepEqual(sections.map((s) => s.label), ["Natureza do registro", "Tarefa e aplicação", "Medidas descritivas", "Execução"]);
  assert.equal(sections[0].text, TIMED_TASK_NOTICE);
  assert.match(TIMED_TASK_NOTICE, /Sem norma validada/);
  assert.match(sections[1].text, /Idade na aplicação: 8 ano\(s\) e 2 mês\(es\)/);
  assert.match(sections[1].text, new RegExp(TIMED_TASK_REPORT_VERSION));
  assert.match(sections[2].text, /Acurácia: 100\.0%/);
  assert.match(sections[2].text, /Condição nogo: 3 ensaio\(s\)/);
  assert.match(sections[3].text, /não atendidos/);
  // Sem classificação: o texto nunca afirma percentil, escore padronizado ou faixa.
  const body = sections.slice(1).map((s) => s.text).join("\n");
  assert.doesNotMatch(body, /percentil|escore padronizado|ponto de corte|risco|abaixo do esperado|dentro do esperado|TDAH/i);
  const items = buildTimedTaskReportItems(session, timedTaskMeta("go-no-go"), null);
  assert.ok(items.length >= 4);
  assert.match(items[1].answer, /sem data de nascimento/);
});

test("aplicação no prontuário não grava no aparelho nem exporta arquivo", () => {
  const panel = read("client/src/features/cognitive-lab/ResultsPanel.tsx");
  assert.match(panel, /if \(!localPersistence\) return;/);
  assert.match(panel, /\{localPersistence && <div className="grid grid-cols-2 gap-2">/);
  for (const runner of ["CognitiveTaskRunner.tsx", "SpanTaskRunner.tsx"]) {
    const source = read(`client/src/features/cognitive-lab/${runner}`);
    assert.match(source, /<ResultsPanel session=\{session\} localPersistence=\{!embedded\} \/>/);
    assert.match(source, /Nada fica salvo neste aparelho; o resultado pode ser salvo no prontuário ao final\./);
  }
  const entry = read("client/src/features/cognitive-lab/TimedTasksEntry.tsx");
  assert.doesNotMatch(entry, /from "\.\/storage"/);
  assert.match(entry, /lockedPatientId=\{patientId\}/);
  assert.match(entry, /existingPatientsOnly/);
  assert.match(entry, /canSave \?/);
  const lab = read("client/src/features/cognitive-lab/FunctionalLab.tsx");
  assert.match(lab, /<TimedTasksEntry patientId=\{patientId\} ageMonths=\{birthMonths\} canSave=\{canReview\} active=\{active\} \/>/);
});

test("rota pública legada continua redirecionada", () => {
  const legacy = read("client/src/data/legacyInstrumentRoutes.ts");
  assert.match(legacy, /"\/cognitive-lab": "\/testes-diretos"/);
  assert.match(legacy, /"\/cognitive-lab\/:taskId": "\/testes-diretos"/);
});

test("Corrida dos nomes: 40 posições, cada figura 8 vezes, sem repetir em seguida", () => {
  for (const seed of [1, 2, 3, 99, 123456]) {
    const grid = makeRanGrid(5, seed);
    assert.equal(grid.length, 40);
    assert.deepEqual([0, 1, 2, 3, 4].map((i) => grid.filter((x) => x === i).length), [8, 8, 8, 8, 8]);
    assert.ok(grid.every((x, i) => i === 0 || x !== grid[i - 1]), `sem repetição seguida (seed ${seed})`);
    assert.deepEqual(makeRanGrid(5, seed), grid, "determinística");
  }
  assert.ok(RAN_SETS.every((set) => set.items.length === 5));
  const summary = ranSummary({ rowMs: [8000, 9000, 10000, 11000, 12000], errors: 2, selfCorrections: 1 }, RAN_SETS[1]);
  const value = (label: string) => summary.find((x) => x.label === label)?.value;
  assert.equal(value("Tempo total"), "50.0 s");
  assert.equal(value("Tempo por item"), "1250 ms");
  assert.equal(value("Itens por segundo"), "0.80");
  assert.equal(value("Erros"), "2");
});

test("Segura o tempo: cada alvo duas vezes e resumo descritivo", () => {
  const seq = makeTimeSequence(42);
  assert.equal(seq.length, 8);
  for (const target of TIME_TARGETS_MS) assert.equal(seq.filter((x) => x === target).length, 2);
  assert.deepEqual(makeTimeSequence(42), seq);
  const exact = timeSummary(seq.map((t) => ({ targetMs: t, reproducedMs: t })));
  assert.equal(exact.find((x) => x.label === "Erro médio absoluto")?.value, "0.0%");
  assert.equal(exact.find((x) => x.label === "Razão média")?.value, "1.00");
  const half = timeSummary(seq.map((t) => ({ targetMs: t, reproducedMs: t / 2 })));
  assert.equal(half.find((x) => x.label === "Erro médio absoluto")?.value, "50.0%");
});

test("Semáforo: 25% de paradas, sem paradas seguidas, atraso adaptativo limitado", () => {
  const block = makeStopBlock(48, mulberry32(11));
  assert.equal(block.length, 48);
  assert.equal(block.filter((t) => t.stop).length, 12);
  assert.equal(block[0].stop, false);
  assert.ok(block.every((t, i) => !(t.stop && block[i - 1]?.stop)));
  assert.equal(nextSsd(250, true), 300);
  assert.equal(nextSsd(250, false), 200);
  assert.equal(nextSsd(STOP_SSD_MAX, true), STOP_SSD_MAX);
  assert.equal(nextSsd(STOP_SSD_MIN, false), STOP_SSD_MIN);
});

test("Semáforo: SSRT pelo método de integração e recusa fora das premissas", () => {
  const go: StopRecord[] = Array.from({ length: 30 }, (_, i) => ({
    stop: false, ssdMs: null, responded: true, correctDirection: true, rtMs: 400 + i * 10,
  }));
  const stop: StopRecord[] = Array.from({ length: 10 }, (_, i) => ({
    stop: true, ssdMs: 200, responded: i < 5, correctDirection: true, rtMs: i < 5 ? 420 : null,
  }));
  const est = estimateStop([...go, ...stop], 1500);
  assert.equal(est.pRespondGivenStop, 0.5);
  assert.equal(est.meanSsd, 200);
  // 50% de 30 go → 15º menor tempo = 540 ms; SSRT = 540 − 200.
  assert.equal(est.ssrt, 340);
  const allStopped = estimateStop([...go, ...stop.map((s) => ({ ...s, responded: false, rtMs: null }))], 1500);
  assert.equal(allStopped.ssrt, null);
  assert.match(allStopped.ssrtNote, /fora de 25% a 75%/);
});

test("provas com tela própria: só dentro do prontuário, sem gravação no aparelho", () => {
  const runners = read("client/src/features/cognitive-lab/NewTaskRunners.tsx");
  assert.doesNotMatch(runners, /from "\.\/storage"/);
  assert.doesNotMatch(runners, /href="\/cognitive-lab"/);
  assert.match(runners, /<ResultsPanel session=\{session\} localPersistence=\{false\} \/>/);
  assert.match(runners, /embedded: EmbeddedRunnerOptions/);
});
