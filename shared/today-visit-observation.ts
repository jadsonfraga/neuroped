import { z } from "zod";

export const todayVisitObservationSchema = z.string().max(24_000).refine(
  value => Boolean(value.trim()) && new TextEncoder().encode(JSON.stringify(value)).byteLength <= 95_000,
  "A observação precisa ter conteúdo e caber no limite do prontuário.",
);

const prefix = "np-consulta-obs-v1-";
const replayPrefix = "nppr-save-v1-" + prefix;
const appointmentPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

export function todayVisitObservationKeys(appointmentId: string) {
  return appointmentPattern.test(appointmentId)
    ? { encounterId: prefix + appointmentId, sourceRecordReference: replayPrefix + appointmentId } : null;
}

export function todayVisitObservationAppointment(encounterId: string | null): string | null {
  const id = encounterId?.startsWith(prefix) ? encounterId.slice(prefix.length) : "";
  return appointmentPattern.test(id) ? id : null;
}

export function isTodayVisitObservationKey(encounterId: string | null, reference: string | null): boolean {
  return Boolean(encounterId?.startsWith(prefix) || reference?.startsWith(replayPrefix));
}
