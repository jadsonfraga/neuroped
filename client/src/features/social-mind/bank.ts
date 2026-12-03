import { SOCIAL_MIND_DIRECT_MIN_MONTHS, isSocialMindAge, socialMindAgeBands } from "@shared/social-mind-contract";
import { earlyObservation, earlyBands } from "./bank-early";
import { schoolBands } from "./bank-school";
import { teenBands } from "./bank-teen";
import type {
  AssessmentEntry, ControlKind, Language, Modality, Outcome, PatientProfile,
  SocialMindTask, TaskFilters, TaskSeed,
} from "./taskTypes";

export { SOCIAL_MIND_VERSION } from "@shared/social-mind-contract";
export type {
  AssessmentEntry, Complexity, ControlKind, ControlResult, Domain, Language,
  Modality, Outcome, PatientProfile, SceneIcon, SocialMindTask, Subdomain, TaskFilters,
} from "./taskTypes";

export const ageBands = socialMindAgeBands;

export const modalityLabels: Record<Modality, string> = {
  visual: "Escolha visual", oral: "Oral", gesture: "Apontamento ou gesto",
  aac: "Comunicação aumentativa e alternativa", object: "Ação com objetos", mixed: "Combinada",
};
export const outcomeLabels: Record<Outcome, string> = {
  spontaneous: "Demonstrado espontaneamente",
  independent: "Demonstrado independentemente após instrução",
  repeated: "Demonstrado após repetição neutra",
  prompted: "Demonstrado após pista facilitadora",
  "not-demonstrated": "Não demonstrado nesta oportunidade",
  "not-evaluable": "Não avaliável por falha nos controles",
  refused: "Não respondeu ou recusou",
  "not-administered": "Não aplicado",
};
export const controlLabels: Record<ControlKind, string> = {
  language: "Compreensão", memory: "Memória dos acontecimentos", reality: "Realidade atual",
  access: "Acesso à informação", attention: "Condições de atenção",
};
export const domainLabels = { pragmatics: "Pragmática", "theory-of-mind": "Teoria da mente" };
export const subdomainLabels = {
  receptive: "Pragmática receptiva", expressive: "Pragmática expressiva",
  cognitive: "Teoria da mente cognitiva", affective: "Teoria da mente afetiva",
};
export const profileLanguageLabels = {
  initial: "Instruções breves e concretas", functional: "Instruções encadeadas",
  extended: "Narrativa com inferências", unknown: "Compreensão ainda não observada",
};
const languageOrder: Record<Language, number> = { initial: 0, functional: 1, extended: 2 };
const objectIcons = new Set(["box", "ball", "book", "draw", "gift", "game"]);
const directBands = { ...earlyBands, ...schoolBands, ...teenBands };

function taskModalities(task: TaskSeed, observation: boolean): readonly Modality[] {
  const modalities: Modality[] = ["gesture", "aac", "mixed"];
  if (task.optionVisuals?.length) modalities.push("visual");
  if (!observation) modalities.push("oral");
  if (observation || task.frames.some(frame => objectIcons.has(frame.icon))) modalities.push("object");
  return modalities;
}

export const bank: readonly SocialMindTask[] = ageBands.flatMap(({ minMonths, maxMonths }) => {
  const observation = minMonths < SOCIAL_MIND_DIRECT_MIN_MONTHS;
  const tasks = observation ? earlyObservation : directBands[minMonths];
  if (!tasks) throw new Error(`Banco do Social Mind sem faixa ${minMonths}.`);
  return tasks.map(task => ({
    ...task, minMonths, maxMonths,
    kind: observation ? "observation" : "direct",
    domain: task.subdomain === "receptive" || task.subdomain === "expressive" ? "pragmatics" : "theory-of-mind",
    modalities: taskModalities(task, observation),
  }));
});

export function tasksForAge(months: number): readonly SocialMindTask[] {
  return isSocialMindAge(months) ? bank.filter(task => task.minMonths <= months && months <= task.maxMonths) : [];
}

function preference(task: SocialMindTask, profile: PatientProfile): number {
  const demand = languageOrder[task.language];
  const demonstrated = profile.language === "unknown" ? 0 : languageOrder[profile.language];
  const languageFit = demand > demonstrated ? -12 * (demand - demonstrated) : 2 * demand;
  const modeFit = profile.modality && task.modalities.includes(profile.modality) ? 6 : 0;
  const supportedStart = profile.support === "level-2";
  const subtleStart = profile.support === "level-1" && profile.language !== "unknown";
  const startingGrade = subtleStart ? 3 : supportedStart ? 1 : 2;
  const access = supportedStart && task.modalities.includes("visual") ? 3 : 0;
  return languageFit + modeFit + access - 3 * Math.abs(task.complexity - startingGrade);
}

export function rankTasks(
  tasks: readonly SocialMindTask[],
  profile: PatientProfile,
  filters: TaskFilters = {},
): SocialMindTask[] {
  return tasks.filter(task =>
    (!filters.domain || task.domain === filters.domain) &&
    (!filters.subdomain || task.subdomain === filters.subdomain) &&
    (!filters.complexity || task.complexity === filters.complexity) &&
    (!filters.language || task.language === filters.language) &&
    (!filters.modality || task.modalities.includes(filters.modality)),
  ).sort((a, b) => preference(b, profile) - preference(a, profile));
}

function taskHash(id: string): number {
  return [...id].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619), 2166136261) >>> 0;
}

export function childTask(task: SocialMindTask, simplified: boolean) {
  const options = task.options ?? [];
  const offset = options.length ? taskHash(task.id) % options.length : 0;
  const ordered = options.map((label, index) => {
    const visual = task.optionVisuals?.[index];
    return visual ? { label, visual } : { label };
  });
  return {
    id: task.id,
    frames: task.frames.map(({ scene, icon, visual }) =>
      visual ? { scene, icon, visual: { left: visual.left, center: visual.center, right: visual.right } } : { scene, icon },
    ),
    instruction: simplified ? task.accessibleInstruction : task.instruction,
    options: [...ordered.slice(offset), ...ordered.slice(0, offset)].map((option, position) => ({
      id: `${task.id}-choice-${position + 1}`, ...option,
    })),
  };
}

const descriptiveOnly: readonly Outcome[] = ["refused", "not-administered", "not-evaluable"];

/** A performance label needs both an observed response and confirmed controls. */
export function normalizeEntry(task: SocialMindTask, entry: AssessmentEntry): AssessmentEntry {
  const controlResults = task.controls.map((_, index) => entry.controlResults[index] ?? "not-tested");
  const nonInterpretable = !entry.response.trim() || controlResults.some(result => result !== "pass");
  return {
    ...entry, taskId: task.id, controlResults,
    outcome: nonInterpretable && !descriptiveOnly.includes(entry.outcome) ? "not-evaluable" : entry.outcome,
  };
}

const successful: readonly Outcome[] = ["spontaneous", "independent", "repeated"];
const accessPrerequisites: Readonly<Record<string, string>> = {
  "sm-72-carrinho-baia": "sm-72-mapa-virado",
  "sm-72-sacola-bolinhas": "sm-72-mapa-virado",
  "sm-84-visita-ensaio": "sm-84-recado-na-fila",
  "sm-96-telefone-sem-atualizacao": "sm-96-enigma-informacoes",
  "sm-120-foto-portao": "sm-120-caderno-de-pistas",
  "sm-144-pasta-revisao": "sm-144-placa-duas-faces",
  "sm-168-expectativas-enquete": "sm-168-mapa-de-acesso",
  "sm-192-canal-rumos": "sm-192-arquivo-incompleto",
};

export function recommendNext(
  task: SocialMindTask, entry: AssessmentEntry, pool: readonly SocialMindTask[], profile: PatientProfile,
): { taskId: string; reason: string } | null {
  const candidates = rankTasks(pool.filter(candidate =>
    candidate.id !== task.id && candidate.minMonths === task.minMonths && candidate.kind === task.kind,
  ), profile);
  const related = candidates.filter(candidate => candidate.subdomain === task.subdomain);
  const observed = normalizeEntry(task, entry);
  const progressing = successful.includes(observed.outcome);
  const sameSkill = related.find(candidate => candidate.skill === task.skill);
  if (progressing && sameSkill) {
    return { taskId: sameSkill.id, reason: "Confirme a habilidade em outra situação, com enredo independente." };
  }
  if (observed.outcome === "refused" || observed.outcome === "not-administered") {
    const alternative = candidates.find(candidate => candidate.subdomain !== task.subdomain) ?? candidates[0];
    return alternative ? { taskId: alternative.id, reason: "Ofereça outra atividade ou encerre a aplicação, conforme a disposição da criança." } : null;
  }
  if (!progressing) {
    const prerequisite = candidates.find(candidate => candidate.id === accessPrerequisites[task.id]);
    if (prerequisite) {
      return { taskId: prerequisite.id, reason: "Explore primeiro como a criança identifica quem teve acesso à informação." };
    }
    const simpler = related.find(candidate => {
      const gradeDifference = candidate.complexity - task.complexity;
      const languageDifference = languageOrder[candidate.language] - languageOrder[task.language];
      return gradeDifference <= 0 && languageDifference <= 0 && (gradeDifference < 0 || languageDifference < 0);
    });
    if (simpler) {
      return { taskId: simpler.id, reason: "Experimente uma tarefa do mesmo subdomínio com menor complexidade ou menor demanda linguística." };
    }
    return candidates[0] ? {
      taskId: candidates[0].id,
      reason: "Reveja a interpretação desta tarefa com base nos controles ou selecione outra oportunidade da faixa.",
    } : null;
  }
  const next = related.find(candidate => candidate.complexity > task.complexity) ?? related[0];
  if (next) return { taskId: next.id, reason: "Explore outra situação do mesmo subdomínio." };
  return candidates[0] ? { taskId: candidates[0].id, reason: "Há outra tarefa disponível nesta faixa etária." } : null;
}
