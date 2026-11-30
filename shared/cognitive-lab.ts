import { z } from "zod";

/** Exploratory observations only. No norm, diagnostic threshold or IQ conversion. */
export const LAB_VERSION = "0.1.0" as const;
export const LAB_STATUS =
  "Atividade exploratória de observação funcional não validada";
export const labTasks = [
  "sensorimotor",
  "attention",
  "memory",
  "planning",
  "reasoning",
] as const;
export type LabTask = (typeof labTasks)[number];
const text = z.string().max(1000);
const boundedTime = z.number().finite().min(0).max(86_400_000);
export const labConfigSchema = z
  .object({
    ageMonths: z.number().int().min(12).max(239),
    functionalBand: z.number().int().min(0).max(11),
    mode: z.enum(["clinic", "home_report"]),
    companion: z.string().trim().min(1).max(120),
    conditions: text,
    responseMode: z.enum(["touch", "keyboard", "pointing", "aac", "physical"]),
    lowStimulation: z.boolean(),
    reference: z.boolean(),
    seed: z.number().int().min(0).max(999999),
    initialLevel: z.number().int().min(1).max(4),
    deadlineMs: z.number().int().min(1000).max(15000),
    advanceAfter: z.number().int().min(2).max(5),
    reduceAfter: z.number().int().min(2).max(5),
  })
  .strict();
export type LabConfig = z.infer<typeof labConfigSchema>;
const trialSchema = z
  .object({
    index: z.number().int().min(0).max(39),
    level: z.number().int().min(1).max(4),
    response: z.array(z.number().int().min(0).max(99)).max(40),
    outcome: z.enum([
      "correct",
      "incorrect",
      "omission",
      "observed",
      "not_observed",
      "not_evaluable",
    ]),
    source: z.enum(["software", "human_observation", "family_report"]),
    latencyMs: boundedTime.nullable(),
    durationMs: boundedTime,
    assistance: z.enum(["none", "instruction", "cue", "demonstration", "full"]),
    understood: z.enum(["yes", "uncertain", "no"]),
    repeats: z.number().int().min(0).max(20),
    corrections: z.number().int().min(0).max(40),
    actions: z
      .array(
        z
          .object({
            kind: z.enum(["select", "undo", "repeat", "invalid_move"]),
            value: z.number().int().min(0).max(99).nullable(),
            elapsedMs: boundedTime,
          })
          .strict(),
      )
      .max(80)
      .optional(),
    traceTruncated: z.boolean().optional(),
    note: text,
  })
  .strict();
export type LabTrial = z.infer<typeof trialSchema>;
export const labSessionSchema = z
  .object({
    version: z.literal(LAB_VERSION),
    validation: z.literal("exploratory_unvalidated"),
    id: z.string().uuid(),
    task: z.enum(labTasks),
    config: labConfigSchema,
    startedAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
    revision: z.number().int().min(0).max(10000),
    phase: z.enum(["ready", "running", "paused", "completed", "abandoned"]),
    level: z.number().int().min(1).max(4),
    trials: z.array(trialSchema).max(40),
    changes: z
      .array(
        z
          .object({
            afterTrial: z.number().int().min(0).max(40),
            from: z.number().int().min(1).max(4),
            to: z.number().int().min(1).max(4),
            reason: z.enum([
              "consistent_independent",
              "difficulty",
              "comprehension_or_support",
              "manual",
            ]),
          })
          .strict(),
      )
      .max(100),
    interruptions: z.number().int().min(0).max(100),
    humanObservation: text,
    familyReport: text,
    review: z
      .object({ status: z.enum(["pending", "reviewed"]), interpretation: text })
      .strict(),
  })
  .strict()
  .superRefine((session, ctx) => {
    if (
      session.config.mode === "home_report" &&
      session.config.responseMode !== "physical"
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Relato domiciliar não é mensuração digital direta.",
      });
    }
    if (
      session.review.status === "reviewed" &&
      (!session.review.interpretation.trim() ||
        !["completed", "abandoned"].includes(session.phase))
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Revisão exige interpretação e aplicação encerrada.",
      });
    }
    if (
      session.config.ageMonths < 24 &&
      session.config.responseMode !== "physical"
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Menores de dois anos: aplicação física mediada.",
      });
    }
    session.trials.forEach((trial, index) => {
      if (
        (session.task === "sensorimotor" ||
          session.config.ageMonths < 24 ||
          session.config.functionalBand < 3 ||
          ["physical", "pointing", "aac"].includes(
            session.config.responseMode,
          )) &&
        trial.source === "software"
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Resposta mediada não é mensuração direta de desempenho.",
        });
      }
      if (trial.index !== index)
        ctx.addIssue({
          code: "custom",
          message: "Sequência de tentativas inválida.",
        });
      if (
        session.config.mode === "home_report" &&
        trial.source === "human_observation"
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Observação domiciliar deve preservar fonte familiar.",
        });
      }
      if (trial.source !== "software" && trial.latencyMs !== null) {
        ctx.addIssue({
          code: "custom",
          message: "Latência de resposta não mensurada não pode ser atribuída.",
        });
      }
    });
  });
export type LabSession = z.infer<typeof labSessionSchema>;

/** Leave room for the final clinical notes inside the existing 100 KB event limit. */
export function labAtCapacity(session: LabSession): boolean {
  return (
    session.trials.length >= 40 ||
    new TextEncoder().encode(JSON.stringify(session)).byteLength >= 70_000
  );
}

export function newLabSession(
  id: string,
  task: LabTask,
  config: LabConfig,
  now: string,
): LabSession {
  return labSessionSchema.parse({
    version: LAB_VERSION,
    validation: "exploratory_unvalidated",
    id,
    task,
    config,
    startedAt: now,
    updatedAt: now,
    revision: 0,
    phase: "ready",
    level: config.initialLevel,
    trials: [],
    changes: [],
    interruptions: 0,
    humanObservation: "",
    familyReport: "",
    review: { status: "pending", interpretation: "" },
  });
}

/** The policy is a task-navigation rule, not a clinical cutoff. */
export function nextLabLevel(session: LabSession): {
  level: number;
  reason?: LabSession["changes"][number]["reason"];
} {
  const last = session.trials.at(-1);
  if (
    !last ||
    session.config.reference ||
    last.source !== "software" ||
    session.changes.length >= 100
  )
    return { level: session.level };
  if (
    last.understood !== "yes" ||
    last.assistance === "full" ||
    last.assistance === "demonstration"
  ) {
    return {
      level: Math.max(1, session.level - 1),
      reason: "comprehension_or_support",
    };
  }
  const sinceChange = session.changes.at(-1)?.afterTrial ?? 0;
  const recent = session.trials
    .slice(sinceChange)
    .filter((t) => t.level === session.level);
  const independent = recent.slice(-session.config.advanceAfter);
  if (
    independent.length === session.config.advanceAfter &&
    independent.every(
      (t) =>
        t.outcome === "correct" &&
        t.assistance === "none" &&
        t.understood === "yes" &&
        !t.repeats,
    )
  ) {
    return {
      level: Math.min(4, session.level + 1),
      reason: "consistent_independent",
    };
  }
  const difficult = recent.slice(-session.config.reduceAfter);
  if (
    difficult.length === session.config.reduceAfter &&
    difficult.every((t) => ["incorrect", "omission"].includes(t.outcome))
  ) {
    return { level: Math.max(1, session.level - 1), reason: "difficulty" };
  }
  return { level: session.level };
}

export function appendLabTrial(
  session: LabSession,
  trial: LabTrial,
  now: string,
): LabSession {
  if (
    session.phase !== "running" ||
    session.trials.length >= 40 ||
    trial.index !== session.trials.length ||
    trial.level !== session.level
  )
    throw new Error("Tentativa fora da sequência ativa.");
  const next = {
    ...session,
    trials: [...session.trials, trial],
    revision: session.revision + 1,
    updatedAt: now,
  };
  const decision = nextLabLevel(next);
  return labSessionSchema.parse({
    ...next,
    phase: labAtCapacity(next) ? "completed" : next.phase,
    level: decision.level,
    changes:
      decision.level !== session.level && decision.reason
        ? [
            ...next.changes,
            {
              afterTrial: next.trials.length,
              from: session.level,
              to: decision.level,
              reason: decision.reason,
            },
          ]
        : next.changes,
  });
}

/** Comparability is deliberately conservative; equality does not establish psychometric equivalence. */
export function labReferenceKey(s: LabSession): string | null {
  if (
    !s.config.reference ||
    s.phase !== "completed" ||
    !s.trials.length ||
    s.interruptions ||
    s.changes.length ||
    s.trials.some(
      (t) =>
        t.level !== s.config.initialLevel ||
        t.source !== "software" ||
        t.assistance !== "none" ||
        t.understood !== "yes" ||
        t.repeats ||
        t.outcome === "not_evaluable",
    )
  )
    return null;
  return JSON.stringify([
    s.version,
    s.task,
    s.config.functionalBand,
    s.config.initialLevel,
    s.config.seed,
    s.config.responseMode,
    s.config.deadlineMs,
    s.config.mode,
    s.config.lowStimulation,
    s.trials.length,
  ]);
}

export function labSummary(s: LabSession): string {
  const measured = s.trials.filter((t) => t.source === "software");
  const task = {
    sensorimotor: "sensório-motor",
    attention: "atenção",
    memory: "memória",
    planning: "planejamento",
    reasoning: "raciocínio",
  }[s.task];
  const phase = {
    ready: "preparada",
    running: "em aplicação",
    paused: "pausada",
    completed: "concluída",
    abandoned: "interrompida",
  }[s.phase];
  return (
    `Cognitive Lab ${s.version} · ${task} · ${s.config.mode === "clinic" ? "consultório" : "relato domiciliar"} · ${phase}. ` +
    `${s.trials.length} tentativas; ${measured.filter((t) => t.outcome === "correct").length} acertos, ${measured.filter((t) => t.outcome === "incorrect").length} erros e ${measured.filter((t) => t.outcome === "omission").length} omissões mensuradas. ` +
    `${s.trials.filter((t) => t.assistance !== "none").length} com apoio; ${s.interruptions} interrupções. ` +
    `Níveis ${[...new Set(s.trials.map((t) => t.level))].join(", ") || "não aplicado"}; não agregar níveis como equivalentes. ` +
    `Exploratório não validado. Revisão clínica ${s.review.status === "reviewed" ? "registrada" : "pendente"}.`
  );
}
