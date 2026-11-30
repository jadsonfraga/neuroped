/** One-use, in-memory navigation; neither the record nor patient goes in the link. */
export type DiaryOriginScope = { userId: string; epoch: number; clinicId: string; diaryId: string };
type DiaryOrigin = DiaryOriginScope & { patientId: string; entryId: string };
const HANDOFF_MS = 15_000;
let pending: { target: DiaryOrigin; expiresAt: number } | null = null;

export function prepareDiaryOrigin(target: DiaryOrigin, now = Date.now()) {
  pending = { target: { ...target }, expiresAt: now + HANDOFF_MS };
}

export function takeDiaryOrigin(scope: DiaryOriginScope, requestedPatientId: string, now = Date.now()): DiaryOrigin | null {
  const handoff = pending;
  pending = null;
  if (!handoff || now >= handoff.expiresAt) return null;
  const target = handoff.target;
  return scope.userId === target.userId && scope.epoch === target.epoch &&
    scope.clinicId === target.clinicId && scope.diaryId === target.diaryId &&
    (!requestedPatientId || requestedPatientId === target.patientId) ? target : null;
}
