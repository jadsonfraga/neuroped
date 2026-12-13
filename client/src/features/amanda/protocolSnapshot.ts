import { AMANDA_VERSION } from "./plan";
import { CIRCUITO_VERSION, type CircuitoRoute } from "./circuito60";

export type CircuitoProtocolSnapshot = {
  version: string;
  months: number;
  band: string;
  stations: { id: string; title: string; source: string; status: string; minutes: number }[];
  sha256: string;
};

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0))
    : item);
}

/** Identifica a rota escolhida; não recebe paciente, observações ou notas. */
export async function snapshotCircuitoProtocol(route: CircuitoRoute): Promise<CircuitoProtocolSnapshot> {
  const version = `${AMANDA_VERSION} · ${CIRCUITO_VERSION}`;
  const content = canonical({
    version, months: route.months, band: route.band,
    stations: route.stations, appliedSubstitutions: route.appliedSubstitutions,
  });
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
  const sha256 = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return {
    version, months: route.months, band: route.band,
    stations: route.stations.map(({ id, title, source, status, minutes }) => ({ id, title, source, status, minutes })),
    sha256,
  };
}
