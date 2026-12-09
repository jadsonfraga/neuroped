/**
 * Papéis que podem ler os roteiros Superpowers. A mesma regra está em DIRECT_TEST_ROLES
 * (client/src/security/routeGuardPolicy.ts), que cobre o hub /superpowers e cada roteiro.
 * `operator` foi liberado por decisão do responsável; `reader` e `visitor` ficam de fora.
 */
export const SUPERPOWERS_ROLES: ReadonlySet<string> = new Set(["admin", "professional", "operator"]);

export function canReadSuperpowers(role: unknown): boolean {
  return typeof role === "string" && SUPERPOWERS_ROLES.has(role);
}
