import { formatIsoDateBr } from "./clinicalDate";

export type PrevisitFollowupDraft = { question: string; respondent: "family" | "teacher"; dueDate: string };
export type PrevisitFollowupScope = { userId: string; clinicId: string; patientId: string; appointmentId: string | null; sessionEpoch: number };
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
    || (scope.appointmentId !== null && !scope.appointmentId.trim())
    || !question || question.length > 300 || (draft.respondent !== "family" && draft.respondent !== "teacher")
    || !Number.isSafeInteger(scope.sessionEpoch) || scope.sessionEpoch < 0
    || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(draft.dueDate)
    || !formatIsoDateBr(draft.dueDate.slice(0, 10)) || !Number.isFinite(dueAt)
    || dueAt <= now || dueAt > now + 30 * 86_400_000) return false;
  pending = { scope: { ...scope }, draft: { ...draft, question }, expiresAt: now + TTL_MS };
  const staged = pending;
  timer = setTimeout(() => { if (pending === staged) clearPrevisitFollowupDraft(); }, TTL_MS);
  return true;
}

/** Confere a transferência sem retornar texto, destinatário, prazo clínico ou identidade. */
export function inspectPrevisitFollowupDraft(scope: PrevisitFollowupScope): { expiresAt: number } | null {
  if (!pending) return null;
  if (pending.expiresAt <= Date.now()
    || pending.scope.userId !== scope.userId
    || pending.scope.clinicId !== scope.clinicId
    || pending.scope.patientId !== scope.patientId
    || pending.scope.appointmentId !== scope.appointmentId
    || pending.scope.sessionEpoch !== scope.sessionEpoch) {
    clearPrevisitFollowupDraft();
    return null;
  }
  return { expiresAt: pending.expiresAt };
}

export function consumePrevisitFollowupDraft(scope: PrevisitFollowupScope): PrevisitFollowupDraft | null {
  const current = inspectPrevisitFollowupDraft(scope) ? pending : null;
  clearPrevisitFollowupDraft();
  return current?.draft ?? null;
}
