/**
 * Catálogo das tarefas cronometradas no Cogteste: quais tarefas, de que idade
 * a que idade e com que rótulos (os mesmos declarados em cada tarefa do
 * Cognitive Lab). Sem norma e sem interpretação.
 *
 * Onda 1 (17/12/2026): Go/No-Go, CPT-NP, Span de dígitos e Corsi, que já
 * existiam. Provas novas (marcadas `isNew`): textos e faixas aguardam a
 * revisão clínica do Dr. Jadson.
 */
import { customCognitiveTasks } from "./customTasks";
import { NEW_RUNNER_TASKS } from "./newRunnerTasks";
import { newCognitiveTasks } from "./newTasks";
import { getCognitiveTask } from "./tasks";
import type { TimedTaskMeta } from "./timedTaskReport";
import type { CognitiveTaskConfig } from "./types";

export type WaveOneTask =
  | { id: string; kind: "stimulus"; minMonths: number; maxMonths: number; isNew?: boolean }
  | { id: "digit-span" | "corsi-block"; kind: "span"; variant: "digit" | "corsi"; minMonths: number; maxMonths: number; isNew?: boolean }
  | { id: "corrida-nomes"; kind: "ran"; minMonths: number; maxMonths: number; isNew: true }
  | { id: "segura-tempo"; kind: "time"; minMonths: number; maxMonths: number; isNew: true }
  | { id: "semaforo"; kind: "stop"; minMonths: number; maxMonths: number; isNew: true };

export const TIMED_TASKS_MAX_MONTHS = 215;

/** Faixas iguais às já declaradas em cada tarefa, em meses completos. */
export const TIMED_TASKS_WAVE_ONE: readonly WaveOneTask[] = [
  { id: "go-no-go", kind: "stimulus", minMonths: 60, maxMonths: TIMED_TASKS_MAX_MONTHS },
  { id: "cpt-np", kind: "stimulus", minMonths: 72, maxMonths: TIMED_TASKS_MAX_MONTHS },
  { id: "digit-span", kind: "span", variant: "digit", minMonths: 72, maxMonths: TIMED_TASKS_MAX_MONTHS },
  { id: "corsi-block", kind: "span", variant: "corsi", minMonths: 60, maxMonths: TIMED_TASKS_MAX_MONTHS },
  { id: "separa-cor-forma", kind: "stimulus", minMonths: 36, maxMonths: 83, isNew: true },
  { id: "coracao-flor", kind: "stimulus", minMonths: 48, maxMonths: 107, isNew: true },
  { id: "qual-e-maior", kind: "stimulus", minMonths: 72, maxMonths: 155, isNew: true },
  { id: "corrida-nomes", kind: "ran", minMonths: 60, maxMonths: 155, isNew: true },
  { id: "segura-tempo", kind: "time", minMonths: 84, maxMonths: TIMED_TASKS_MAX_MONTHS, isNew: true },
  { id: "semaforo", kind: "stop", minMonths: 96, maxMonths: TIMED_TASKS_MAX_MONTHS, isNew: true },
];

/** Tarefa de estímulo e resposta pelo id, no catálogo antigo ou no novo. */
export function timedStimulusTask(id: string): CognitiveTaskConfig | undefined {
  return getCognitiveTask(id) ?? newCognitiveTasks.find((task) => task.id === id);
}

export function timedTaskMeta(id: string): TimedTaskMeta {
  const stimulus = timedStimulusTask(id);
  if (stimulus) return { id, name: stimulus.name, domain: stimulus.domain, ageLabel: stimulus.ageLabel };
  const runner = NEW_RUNNER_TASKS.find((task) => task.id === id);
  if (runner) return { id, name: runner.name, domain: runner.domain, ageLabel: runner.ageLabel };
  const custom = customCognitiveTasks.find((task) => task.id === id);
  if (!custom) throw new Error(`Tarefa cronometrada desconhecida: ${id}`);
  return { id, name: custom.name, domain: custom.domain, ageLabel: custom.ageLabel };
}

export function isTimedTaskAge(task: WaveOneTask, ageMonths: number): boolean {
  return ageMonths >= task.minMonths && ageMonths <= task.maxMonths;
}
