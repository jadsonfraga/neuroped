import { todayVisitObservationSchema } from "./today-visit-observation";
import { z } from "zod";
import { childOpeningSchema } from "./child-encounter-opening";
import { labSessionSchema } from "./cognitive-lab";
import { cognitivaSessionSchema } from "./cognitiva";

/**
 * NeuroPed Clinical Core
 *
 * Contrato longitudinal canônico do produto. Ele não prescreve, diagnostica
 * nem infere normalidade. Seu papel é registrar eventos clínicos estruturados
 * com proveniência explícita e permitir que diferentes módulos (Conecta,
 * Notes, escalas, documentos e futuras integrações) conversem sobre a mesma
 * jornada do paciente.
 */

export const clinicalEventTypes = [
  "encounter",
  "problem",
  "medication",
  "observation",
  "plan",
  "outcome",
  "safety",
] as const;
export type ClinicalEventType = (typeof clinicalEventTypes)[number];

export const clinicalProvenanceKinds = [
  "reported",
  "observed",
  "measured",
  "documented",
  "inferred",
  "decision",
] as const;
export type ClinicalProvenanceKind = (typeof clinicalProvenanceKinds)[number];

export const clinicalSources = [
  "patient",
  "family",
  "school",
  "therapist",
  "clinician",
  "instrument",
  "laboratory",
  "imaging",
  "eeg",
  "genetics",
  "document",
  "device",
  "system",
  "other",
] as const;
export type ClinicalSource = (typeof clinicalSources)[number];

export const clinicalEventStatuses = ["active", "corrected", "voided"] as const;
export type ClinicalEventStatus = (typeof clinicalEventStatuses)[number];

export const encounterTypes = [
  "initial",
  "followup",
  "telemedicine",
  "eeg_review",
  "report_review",
  "school_meeting",
  "multidisciplinary",
  "other",
] as const;

export const problemCertainties = ["suspected", "working", "confirmed", "ruled_out"] as const;
export const problemStatuses = ["active", "inactive", "resolved"] as const;
export const problemActions = ["add", "update", "resolve", "rule_out"] as const;

export const medicationActions = [
  "reported_use",
  "start",
  "continue",
  "adjust",
  "hold",
  "stop",
] as const;

export const findingStatuses = ["present", "absent", "not_assessed", "unknown"] as const;

export const observationDomains = [
  "development",
  "communication",
  "behavior",
  "attention",
  "sleep",
  "appetite",
  "growth",
  "consciousness_interaction",
  "language_speech",
  "cranial_nerves",
  "strength_tone",
  "coordination",
  "reflexes",
  "gait_balance",
  "involuntary_movements",
  "psychomotor_activity",
  "mood_affect",
  "thought",
  "perception",
  "orientation",
  "insight_judgment",
  "suicidal_ideation",
  "seizure",
  "headache",
  "sensory",
  "autonomy",
  "school_function",
  "other",
] as const;

export const planKinds = [
  "followup",
  "exam",
  "referral",
  "therapy",
  "school",
  "education",
  "monitoring",
  "safety_plan",
  "medication_review",
  "other",
] as const;

export const planStatuses = ["planned", "in_progress", "completed", "cancelled"] as const;
export const planPriorities = ["routine", "priority", "urgent"] as const;

export const outcomeContexts = [
  "clinic",
  "home",
  "school",
  "therapy",
  "telemedicine",
  "other",
] as const;
export type OutcomeContext = (typeof outcomeContexts)[number];

export const safetyDomains = [
  "suicide_self_harm",
  "seizure_emergency",
  "medication_adverse_event",
  "aggression",
  "abuse_neglect",
  "acute_neurologic_change",
  "other",
] as const;
export const safetySeverities = ["low", "moderate", "high", "critical"] as const;

const boundedId = z.string().trim().min(1).max(128);
const isoInstant = z.string().datetime({ offset: true });
const optionalText = (max: number) => z.string().trim().max(max).optional();

export const clinicalProvenanceSchema = z
  .object({
    kind: z.enum(clinicalProvenanceKinds),
    source: z.enum(clinicalSources),
    sourceLabel: optionalText(160),
    capturedAt: isoInstant.optional(),
  })
  .strict();

const eventBase = z.object({
  patientId: boundedId,
  occurredAt: isoInstant,
  encounterId: boundedId.optional(),
  provenance: clinicalProvenanceSchema,
  note: optionalText(5_000),
  supersedesEventId: boundedId.optional(),
});

const encounterDataSchema = z
  .object({
    encounterType: z.enum(encounterTypes),
    reason: optionalText(500),
    setting: z.enum(["clinic", "telemedicine", "hospital", "school", "home", "other"]).optional(),
    appointmentId: boundedId.optional(),
    subjective: optionalText(5_000),
    objective: optionalText(5_000),
    assessment: optionalText(5_000),
    plan: optionalText(5_000),
  })
  .strict();

const problemDataSchema = z
  .object({
    action: z.enum(problemActions),
    label: z.string().trim().min(1).max(240),
    codeSystem: z.enum(["CID10", "CID11", "SNOMED", "internal"]).optional(),
    code: optionalText(40),
    certainty: z.enum(problemCertainties),
    status: z.enum(problemStatuses),
    rationale: optionalText(2_000),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.action === "rule_out" && data.certainty !== "ruled_out") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["certainty"],
        message: "Ação 'rule_out' exige certainty 'ruled_out'.",
      });
    }
    if (data.action === "resolve" && data.status !== "resolved") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["status"],
        message: "Ação 'resolve' exige status 'resolved'.",
      });
    }
  });

const medicationDataSchema = z
  .object({
    action: z.enum(medicationActions),
    genericName: z.string().trim().min(1).max(160),
    brandName: optionalText(160),
    doseMg: z.number().finite().nonnegative().max(100_000).optional(),
    doseMgKgDay: z.number().finite().nonnegative().max(10_000).optional(),
    doseMgKgDose: z.number().finite().nonnegative().max(10_000).optional(),
    formulation: optionalText(160),
    route: optionalText(80),
    frequency: optionalText(120),
    indication: optionalText(500),
    targetSymptom: optionalText(500),
    effectiveFrom: isoInstant.optional(),
    effectiveTo: isoInstant.optional(),
    reason: optionalText(1_000),
  })
  .strict();

const observationDataSchema = z
  .object({
    domain: z.enum(observationDomains),
    findingStatus: z.enum(findingStatuses),
    valueNumber: z.number().finite().optional(),
    unit: optionalText(40),
    valueText: optionalText(1_000),
    cognitiveLab: labSessionSchema.optional(),
    cognitiva: cognitivaSessionSchema.optional(),
    redFlag: z.boolean().optional(),
    childOpening: childOpeningSchema.optional(),
    todayVisitObservation: todayVisitObservationSchema.optional(),
  })
  .strict()
  .refine(
    (data) => !data.childOpening || (data.domain === "other" && data.findingStatus === "not_assessed"
      && data.valueNumber === undefined && data.unit === undefined && data.valueText === undefined
      && data.redFlag === undefined && data.cognitiveLab === undefined && data.cognitiva === undefined),
    "A voz da criança é um registro descritivo, sem escore ou achado clínico automático.",
  ).refine(
    data => data.todayVisitObservation === undefined || (data.domain === "other" && data.findingStatus === "not_assessed"
      && Object.keys(data).length === 3),
    "A observação da consulta é descritiva e não contém escore nem achado automático.",
  ).refine(
    data => data.cognitiva === undefined || (data.domain === "development" && data.findingStatus === "not_assessed"
      && data.valueNumber === undefined && data.unit === undefined && data.redFlag === undefined
      && data.cognitiveLab === undefined),
    "A COGNITIVA é registro observacional de processo, sem escore, achado automático ou sinal de alerta.",
  );

const planDataSchema = z
  .object({
    kind: z.enum(planKinds),
    target: z.string().trim().min(1).max(1_000),
    status: z.enum(planStatuses).default("planned"),
    priority: z.enum(planPriorities).default("routine"),
    dueAt: isoInstant.optional(),
    responsibleRole: optionalText(160),
    successCriterion: optionalText(1_000),
    /**
     * Metas terapêuticas usam goalId estável para ligar plano e desfechos sem
     * criar um prontuário paralelo. Campos numéricos são opcionais: uma meta
     * continua válida quando o desfecho é qualitativo ou medido por instrumento.
     */
    goalId: boundedId.optional(),
    goalDomain: optionalText(120),
    baselineValue: z.number().finite().optional(),
    baselineUnit: optionalText(40),
    targetValue: z.number().finite().optional(),
    targetUnit: optionalText(40),
    measurementMethod: optionalText(500),
  })
  .strict();

const outcomeDataSchema = z
  .object({
    domain: z.string().trim().min(1).max(120),
    measure: z.string().trim().min(1).max(240),
    valueNumber: z.number().finite().optional(),
    valueText: optionalText(1_000),
    unit: optionalText(40),
    direction: z.enum(["improved", "stable", "worsened", "mixed", "unknown"]).optional(),
    comparisonWindowDays: z.number().int().min(1).max(3_650).optional(),
    goalId: boundedId.optional(),
    context: z.enum(outcomeContexts).optional(),
  })
  .strict();

const safetyDataSchema = z
  .object({
    domain: z.enum(safetyDomains),
    severity: z.enum(safetySeverities),
    status: z.enum(["identified", "addressed", "escalated", "resolved"]),
    actionTaken: z.string().trim().min(1).max(2_000),
    destination: optionalText(500),
    followupHours: z.number().int().min(1).max(720).optional(),
  })
  .strict();

export const clinicalEventInputSchema = z.discriminatedUnion("eventType", [
  eventBase.extend({ eventType: z.literal("encounter"), data: encounterDataSchema }).strict(),
  eventBase.extend({ eventType: z.literal("problem"), data: problemDataSchema }).strict(),
  eventBase.extend({ eventType: z.literal("medication"), data: medicationDataSchema }).strict(),
  eventBase.extend({ eventType: z.literal("observation"), data: observationDataSchema }).strict(),
  eventBase.extend({ eventType: z.literal("plan"), data: planDataSchema }).strict(),
  eventBase.extend({ eventType: z.literal("outcome"), data: outcomeDataSchema }).strict(),
  eventBase.extend({ eventType: z.literal("safety"), data: safetyDataSchema }).strict(),
]);

export type ClinicalEventInput = z.infer<typeof clinicalEventInputSchema>;

export type ClinicalEvent = ClinicalEventInput & {
  id: string;
  authorUserId?: string | null;
  status: ClinicalEventStatus;
  createdAt: string;
  storageMode?: "remote" | "demo-db";
};

/**
 * Parse tolerante dos filtros da rota GET de eventos. Express e Cloudflare
 * compartilham este contrato de clamp (valores fora da faixa são ajustados,
 * não rejeitados); `clinicalEventQuerySchema` continua sendo a forma estrita
 * para payloads programáticos.
 */
export function clampClinicalEventQueryDays(raw: unknown): number {
  const value = Number(raw ?? 365);
  return Number.isFinite(value) ? Math.min(3_650, Math.max(1, Math.round(value))) : 365;
}

export function parseClinicalEventTypesParam(raw: unknown): ClinicalEventType[] | null {
  if (raw == null || raw === "") return [];
  if (typeof raw !== "string") return null;
  const unique = [...new Set(raw.split(",").map((item) => item.trim()).filter(Boolean))];
  if (unique.length > clinicalEventTypes.length) return null;
  if (unique.some((item) => !clinicalEventTypes.includes(item as ClinicalEventType))) return null;
  return unique as ClinicalEventType[];
}

export const clinicalEventQuerySchema = z
  .object({
    patientId: boundedId,
    days: z.number().int().min(1).max(3_650).default(365),
    eventTypes: z.array(z.enum(clinicalEventTypes)).max(clinicalEventTypes.length).optional(),
  })
  .strict();

/**
 * Hard rules do Clinical Core:
 * - ausência de registro nunca equivale a normalidade;
 * - inferência é armazenada como inferência, não como relato/observação;
 * - alteração clínica é append-only: correções supersedem, não apagam história;
 * - o contrato registra decisões já tomadas; não gera prescrição autônoma.
 */
export const CLINICAL_CORE_SAFETY_RULES = Object.freeze({
  noNormalityByOmission: true,
  provenanceRequired: true,
  appendOnlyCorrections: true,
  autonomousPrescription: false,
  autonomousDiagnosis: false,
});
