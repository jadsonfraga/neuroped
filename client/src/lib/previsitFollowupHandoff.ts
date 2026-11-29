import { formatIsoDateBr } from "./clinicalDate";

export type PrevisitFollowupDraft = { question: string; respondent: "family" | "teacher"; dueDate: string };
export type PrevisitFollowupScope = { userId: string; clinicId: string; patientId: string; sessionEpoch: number };
const TTL_MS = 60_000;
let pending: { scope: PrevisitFollowupScope; draft: PrevisitFollowupDraft; expiresAt: number } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/** A transferência nunca passa por URL, histórico, banco ou armazenamento do navegador. */
export function clearPrevisitFollowupDraft(): void {
  pending = null;
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

export function stagePrevisitFollowupDraft(scope: PrevisitFollowupScope, draft: PrevisitFollowupDraft): boolean {
  clearPrevisitFollowupDraft();
  const question = draft.question.trim();
  const now = Date.now();
  const dueAt = Date.parse(draft.dueDate);
  if (![scope.userId, scope.clinicId, scope.patientId].every((part) => part.trim())
    || !question || question.length > 300 || (draft.respondent !== "family" && draft.respondent !== "teacher")
    || !Number.isSafeInteger(scope.sessionEpoch) || scope.sessionEpoch < 0
    || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(draft.dueDate)
    || !formatIsoDateBr(draft.dueDate.slice(0, 10)) || !Number.isFinite(dueAt)
    || dueAt <= now || dueAt > now + 30 * 86_400_000) return false;
  pending = { scope: { ...scope }, draft: { ...draft, question }, expiresAt: now + TTL_MS };
  timer = setTimeout(clearPrevisitFollowupDraft, TTL_MS);
  return true;
}

export function consumePrevisitFollowupDraft(scope: PrevisitFollowupScope): PrevisitFollowupDraft | null {
  const current = pending;
  clearPrevisitFollowupDraft();
  if (!current || current.expiresAt <= Date.now()
    || current.scope.userId !== scope.userId
    || current.scope.clinicId !== scope.clinicId
    || current.scope.patientId !== scope.patientId
    || current.scope.sessionEpoch !== scope.sessionEpoch) return null;
  return current.draft;
}
