import type { EonMission } from "@/features/eon-digital/protocol";

export type EonChallengeKind = "wrong" | "switch";

/** Contrato compartilhado pelo planejador e pela tela infantil da Amanda. */
export function supportsEmbeddedEon(mission: EonMission): boolean {
  const { kind, options, second } = mission;
  if (!options.length || new Set(options.map(option => option.label)).size !== options.length) return false;
  switch (kind) {
    case "sequence":
      return true;
    case "wrong":
      return options.length >= 2;
    case "turn":
    case "reveal":
    case "switch":
      return second.length > 0;
    default:
      return false;
  }
}
