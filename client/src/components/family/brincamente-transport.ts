import type { BrincaSession } from "@shared/brincamente";

type Release = { id: string; activityId: string };
export type FamilyBrincaState = { ageMonths: number | null; released: Release[] };
export type FamilyBrincaWrite = Omit<BrincaSession, "activityId"> & {
  assignmentId: string;
  requestId: string;
};

function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

export function parseFamilyBrincaState(payload: unknown): FamilyBrincaState | null {
  const data = object(object(payload)?.data);
  if (!data || !Array.isArray(data.released)) return null;
  const age = data.ageMonths;
  if (age !== null && (typeof age !== "number" || !Number.isSafeInteger(age) || age < 0)) return null;

  const released: Release[] = [];
  const assignmentIds = new Set<string>();
  const activityIds = new Set<string>();
  for (const item of data.released) {
    const row = object(item);
    if (!row || typeof row.id !== "string" || !row.id.trim() ||
      typeof row.activityId !== "string" || !row.activityId.trim() ||
      assignmentIds.has(row.id) || activityIds.has(row.activityId)) return null;
    assignmentIds.add(row.id);
    activityIds.add(row.activityId);
    released.push({ id: row.id, activityId: row.activityId });
  }
  return { ageMonths: age, released };
}

export async function readFamilyBrincaCapability(response: Response): Promise<FamilyBrincaState | null> {
  if (!response.ok) return null;
  try {
    return parseFamilyBrincaState(await response.json());
  } catch {
    return null;
  }
}

export function createFamilyBrincaSubmit({ release, nextRequestId, deliver }: {
  release: FamilyBrincaState;
  nextRequestId: () => string;
  deliver: (payload: Readonly<FamilyBrincaWrite>) => Promise<unknown>;
}): (record: BrincaSession) => Promise<void> {
  let pending: { signature: string; payload: Readonly<FamilyBrincaWrite> } | undefined;
  let running = false;

  return async function submit({ activityId, outcome, engagementSeconds, observation }) {
    const assignmentId = release.released.find(item => item.activityId === activityId)?.id;
    if (!assignmentId || release.ageMonths === null || running) {
      throw new Error("Registro indisponível neste momento.");
    }

    // O relato fica em memória, sem armazenamento nem envio extra. Se o servidor
    // gravou e a resposta se perdeu, o próximo POST repete os mesmos bytes/chave.
    const signature = JSON.stringify([assignmentId, outcome, engagementSeconds, observation]);
    if (pending && pending.signature !== signature) {
      throw new Error("O registro anterior ainda aguarda confirmação.");
    }
    pending ??= {
      signature,
      payload: Object.freeze({ assignmentId, requestId: nextRequestId(), outcome, engagementSeconds, observation }),
    };
    running = true;
    try {
      const confirmation = object(object(await deliver(pending.payload))?.data);
      if (!confirmation || typeof confirmation.id !== "string" || !confirmation.id.trim()) {
        throw new Error("O servidor não confirmou a gravação.");
      }
      pending = undefined;
    } finally {
      running = false;
    }
  };
}
