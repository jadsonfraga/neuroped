import { buildClinicalIntelligence, projectIntelligenceComparisons } from "../../../shared/clinical-intelligence";
import { onRequestGet as readLiveEvents } from "./events/index";
import { tenantError, tenantJson, type TenantEnv } from "../tenant/_core";

// The encrypted event store remains the authority for the full Cogteste
// session. The derived intelligence model uses the summary and provenance,
// not trial traces, companion notes or the separate clinical interpretation.
function minimizeIntelligenceRecord(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const event = input as Record<string, unknown>;
  const payload = event.payload;
  if (event.eventType !== "observation" || !payload || typeof payload !== "object"
    || Array.isArray(payload) || (!Object.hasOwn(payload, "cognitiveLab") && !Object.hasOwn(payload, "cognitiva"))) return input;
  const summaryPayload = { ...payload } as Record<string, unknown>;
  delete summaryPayload.cognitiveLab;
  delete summaryPayload.cognitiva;
  return { ...event, payload: summaryPayload };
}

/**
 * Same persisted source, authentication, membership, billing, encryption and patient
 * ownership checks as LIVE events. The parent LIVE middleware also audits this read.
 * No POST, publishing, prescription, external AI call or parallel patient storage.
 */
export const onRequestGet: PagesFunction<TenantEnv> = async (context) => {
  const url = new URL(context.request.url);
  const clinicId = url.searchParams.get("clinicId") ?? "";
  const patientId = url.searchParams.get("patientId") ?? "";
  const view = url.searchParams.get("view");
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(clinicId) || !/^[A-Za-z0-9_-]{1,80}$/.test(patientId)
    || (view !== null && view !== "comparisons") || url.searchParams.has("status") || url.searchParams.has("cursor")) {
    return tenantError("Contexto clínico inválido.", "VALIDATION_ERROR", 400);
  }
  try {
    const response = await readLiveEvents(context);
    if (!response.ok) return response;
    const body = await response.json() as { data?: unknown };
    if (!Array.isArray(body.data)) throw new Error("SOURCE_INVALID");
    const summary = buildClinicalIntelligence(body.data.map(minimizeIntelligenceRecord), { clinicId, patientId }, {
      now: new Date().toISOString(),
      // The canonical reader currently caps its result at 500, without a cursor.
      // At the cap, completeness MUST NOT be inferred from the successful HTTP response.
      sourceWindowComplete: body.data.length < 500,
    });
    return tenantJson(view === "comparisons" ? projectIntelligenceComparisons(summary) : summary);
  } catch {
    // Never log the exception/payload: the source contains clinical information.
    return tenantError("Resumo indisponível. Nenhuma interpretação foi emitida.", "INTELLIGENCE_UNAVAILABLE", 503);
  }
};
