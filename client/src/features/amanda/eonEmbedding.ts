import type { EonKind } from "@/features/eon-digital/protocol";

/** Suporte efetivo da tela infantil embutida, não do EON independente. */
export function supportsEmbeddedEon(kind: EonKind): boolean {
  return kind === "turn" || kind === "reveal" || kind === "sequence";
}
