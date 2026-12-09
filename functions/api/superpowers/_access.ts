/**
 * Papéis que podem ler os roteiros Superpowers. A mesma regra está na override de
 * /superpowers em client/src/security/routeGuardPolicy.ts. É mais restrito que /amanda:
 * `operator`, `reader` e `visitor` ficam de fora até decisão explícita.
 */
export const SUPERPOWERS_ROLES: ReadonlySet<string> = new Set(["admin", "professional"]);

export function canReadSuperpowers(role: unknown): boolean {
  return typeof role === "string" && SUPERPOWERS_ROLES.has(role);
}
