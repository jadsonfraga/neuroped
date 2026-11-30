import { z } from "zod";

export const CHILD_OPENING_MAX_TEXT = 500;
export const CHILD_OPENING_MAX_SYMBOLS = 12;
const description = z.string().trim().min(1).max(CHILD_OPENING_MAX_TEXT);

export const childOpeningSchema = z.object({
  child: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("speech"), expression: description }).strict(),
    z.object({ mode: z.literal("point"), expression: description }).strict(),
    z.object({
      mode: z.literal("symbols"),
      symbols: z.array(z.string().trim().min(1).max(160)).min(1).max(CHILD_OPENING_MAX_SYMBOLS),
    }).strict(),
    z.object({ mode: z.literal("pass") }).strict(),
  ]),
  support: z.object({
    source: z.enum(["clinician", "caregiver", "other"]),
    description,
  }).strict().optional(),
  interpretation: z.object({
    source: z.literal("caregiver"),
    description,
  }).strict().optional(),
}).strict();

export type ChildEncounterOpening = z.infer<typeof childOpeningSchema>;
export type ChildOpeningMode = ChildEncounterOpening["child"]["mode"];

const prefix = "np-voz-crianca-v1-";
const replayPrefix = "nppr-save-v1-" + prefix;
const validAppointmentId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

export function childOpeningEventKeys(appointmentId: string) {
  if (!validAppointmentId.test(appointmentId)) return null;
  return {
    encounterId: prefix + appointmentId,
    sourceRecordReference: replayPrefix + appointmentId,
  };
}

export function childOpeningAppointmentId(encounterId: string | null): string | null {
  if (!encounterId?.startsWith(prefix)) return null;
  const appointmentId = encounterId.slice(prefix.length);
  return validAppointmentId.test(appointmentId) ? appointmentId : null;
}

export function isChildOpeningEncounterId(encounterId: string | null) {
  return encounterId?.startsWith(prefix) === true;
}

export function isChildOpeningSourceReference(reference: string | null) {
  return reference?.startsWith(replayPrefix) === true;
}
