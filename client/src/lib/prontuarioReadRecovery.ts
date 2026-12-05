export type ProntuarioReadFailure =
  | { kind: "recoverable"; retryAt: number | null }
  | { kind: "definitive" };

/** Only a failure caught at the HTTP transport boundary may be tagged as such. */
export class ProntuarioTransportError extends Error {}

export function classifyProntuarioReadFailure(error: unknown, now = Date.now()): ProntuarioReadFailure {
  if (error instanceof ProntuarioTransportError) return { kind: "recoverable", retryAt: null };
  const failure = error && typeof error === "object" ? error as { status?: unknown; retryAfter?: unknown; code?: unknown } : null;
  if (!failure || typeof failure.status !== "number") return { kind: "definitive" };
  if (failure.code === "CLINICAL_DECRYPT_FAILED") return { kind: "definitive" };
  if (failure.status === 429) {
    const raw = typeof failure.retryAfter === "string" ? failure.retryAfter.trim() : "";
    // Retry-After accepts integral seconds or an HTTP date. Invalid/missing values back off
    // for one minute; a server-specified longer wait is never shortened.
    let at = NaN;
    if (/^\d+$/.test(raw)) {
      const seconds = Number(raw);
      if (Number.isSafeInteger(seconds) && seconds <= (Number.MAX_SAFE_INTEGER - now) / 1000) at = now + seconds * 1000;
    } else if (/^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(raw)) {
      const parsed = Date.parse(raw);
      if (Number.isFinite(parsed) && new Date(parsed).toUTCString() === raw) at = parsed;
    }
    return { kind: "recoverable", retryAt: Number.isFinite(at) ? Math.max(at, now) : now + 60_000 };
  }
  return [500, 502, 503, 504].includes(failure.status)
    ? { kind: "recoverable", retryAt: null }
    : { kind: "definitive" };
}

/** A definitive result wins over an earlier transient failure in a parallel read. */
export async function readFollowupRecord<P, E>(patient: Promise<P>, events: Promise<E>): Promise<[P, E]> {
  const [p, e] = await Promise.allSettled([patient, events] as const);
  if (p.status === "fulfilled" && e.status === "fulfilled") return [p.value, e.value];
  const now = Date.now();
  const failures = [p, e].flatMap(result => result.status === "rejected"
    ? [{ reason: result.reason, policy: classifyProntuarioReadFailure(result.reason, now) }] : []);
  const definitive = failures.find(f => f.policy.kind === "definitive");
  if (definitive) throw definitive.reason;
  const wait = (f: (typeof failures)[number]) => f.policy.kind === "recoverable" ? f.policy.retryAt ?? 0 : 0;
  failures.sort((a, b) => wait(b) - wait(a));
  throw failures[0]?.reason;
}
