export type TodayVisitHandoffScope = {
  userId: string;
  clinicId: string;
  patientId: string;
  appointmentId: string;
  sessionEpoch: number;
};

let pending: { scope: TodayVisitHandoffScope; text: string; expiresAt: number } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const ttl = 60_000;

export function clearTodayVisitHandoff(): void {
  pending = null;
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

/** Same-tab, one-time transfer. No clinical text goes into routing or storage. */
export function stageTodayVisitHandoff(scope: TodayVisitHandoffScope, text: string): boolean {
  clearTodayVisitHandoff();
  if (![scope.userId, scope.clinicId, scope.patientId, scope.appointmentId].every(s => s.trim())
    || !Number.isSafeInteger(scope.sessionEpoch) || scope.sessionEpoch < 0
    || !text.trim() || text.length > 64_000) return false;
  pending = { scope: { ...scope }, text, expiresAt: Date.now() + ttl };
  timer = setTimeout(clearTodayVisitHandoff, ttl);
  return true;
}

export function consumeTodayVisitHandoff(scope: TodayVisitHandoffScope): string | null {
  const candidate = pending;
  clearTodayVisitHandoff();
  if (!candidate || candidate.expiresAt <= Date.now() ||
    (Object.keys(candidate.scope) as (keyof TodayVisitHandoffScope)[]).some(key => candidate.scope[key] !== scope[key])) return null;
  return candidate.text;
}
