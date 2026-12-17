/**
 * Catálogo da onda 1 das tarefas cronometradas no Cogteste: quais tarefas,
 * a partir de que idade e com que rótulos (os mesmos já declarados em cada
 * tarefa do Cognitive Lab). Sem norma e sem interpretação.
 */
import { customCognitiveTasks } from "./customTasks";
import { getCognitiveTask } from "./tasks";
import type { TimedTaskMeta } from "./timedTaskReport";

export type WaveOneTask =
  | { id: "go-no-go" | "cpt-np"; kind: "stimulus"; minMonths: number }
  | { id: "digit-span" | "corsi-block"; kind: "span"; variant: "digit" | "corsi"; minMonths: number };

/** Faixas iguais às já declaradas em cada tarefa (anos completos até 17). */
export const TIMED_TASKS_WAVE_ONE: readonly WaveOneTask[] = [
  { id: "go-no-go", kind: "stimulus", minMonths: 60 },
  { id: "cpt-np", kind: "stimulus", minMonths: 72 },
  { id: "digit-span", kind: "span", variant: "digit", minMonths: 72 },
  { id: "corsi-block", kind: "span", variant: "corsi", minMonths: 60 },
];
export const TIMED_TASKS_MAX_MONTHS = 215;

export function timedTaskMeta(id: WaveOneTask["id"]): TimedTaskMeta {
  const stimulus = getCognitiveTask(id);
  if (stimulus) return { id, name: stimulus.name, domain: stimulus.domain, ageLabel: stimulus.ageLabel };
  const custom = customCognitiveTasks.find((task) => task.id === id);
  if (!custom) throw new Error(`Tarefa cronometrada desconhecida: ${id}`);
  return { id, name: custom.name, domain: custom.domain, ageLabel: custom.ageLabel };
}

export function isTimedTaskAge(task: WaveOneTask, ageMonths: number): boolean {
  return ageMonths >= task.minMonths && ageMonths <= TIMED_TASKS_MAX_MONTHS;
}
