import { AMANDA_VERSION, type AmandaPlan } from "./plan";

export type AmandaProtocolSnapshot = {
  version: string;
  months: number;
  band: string;
  stations: { id: string; source: string; title: string; minutes: number }[];
  sha256: string;
};

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0))
    : item);
}

/** Identifica os cartões realmente escolhidos; não recebe paciente nem observações. */
export async function snapshotAmandaProtocol(plan: AmandaPlan): Promise<AmandaProtocolSnapshot> {
  const version = AMANDA_VERSION;
  const content = canonical({ version, months: plan.months, band: plan.band, minutes: plan.minutes, steps: plan.steps });
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  const sha256 = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return {
    version, months: plan.months, band: plan.band,
    stations: plan.steps.map(({ id, source, title, minutes }) => ({ id, source, title, minutes })),
    sha256,
  };
}
