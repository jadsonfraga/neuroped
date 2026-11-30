import {
  labSessionSchema,
  labSummary,
  type LabSession,
} from "@shared/cognitive-lab";
import { loadProntuarioActiveEvents } from "@/lib/prontuarioActiveEvents";

export function labWriteBody(
  clinicId: string,
  patientId: string,
  session: LabSession,
) {
  const valid = labSessionSchema.parse(session);
  if (!clinicId || !patientId)
    throw new Error("Contexto clínico não resolvido.");
  if (valid.phase === "running")
    throw new Error("Pause antes de salvar um ponto de retomada.");
  return {
    clinicId,
    patientId,
    eventType: "observation",
    occurredAt: valid.updatedAt,
    encounterId: `cognitive-lab-${valid.id}`,
    provenanceKind: "documented",
    provenanceSource: "clinician",
    sourceRecordReference: `npcl-save-v1-${valid.id}-${valid.revision}`,
    payload: {
      domain: "development",
      findingStatus: "not_assessed",
      valueText: labSummary(valid),
      cognitiveLab: valid,
    },
  };
}

export async function loadLabSessions(
  clinicId: string,
  patientId: string,
  load: (path: string) => Promise<unknown>,
  cancelled: () => boolean,
) {
  const { data } = await loadProntuarioActiveEvents(
    clinicId,
    patientId,
    load,
    cancelled,
  );
  const sessions = new Map<string, LabSession>();
  for (const event of data) {
    if (
      event.eventType !== "observation" ||
      event.payload?.cognitiveLab === undefined
    )
      continue;
    const parsed = labSessionSchema.safeParse(event.payload.cognitiveLab);
    if (!parsed.success)
      throw new Error(
        "Há um registro do laboratório incompatível. Revisão técnica necessária.",
      );
    const previous = sessions.get(parsed.data.id);
    if (!previous || previous.revision < parsed.data.revision)
      sessions.set(parsed.data.id, parsed.data);
  }
  return [...sessions.values()].sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt),
  );
}
