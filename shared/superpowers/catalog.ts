/**
 * Catálogo das abas do Superpowers. Os roteiros-fonte ficam em
 * shared/superpowers/content/*.html e são convertidos para
 * functions/api/superpowers/_content.generated.ts por
 * scripts/superpowers/build-content.mjs. O id de cada aba é o nome do arquivo
 * sem extensão, em minúsculas; tests/unit/superpowers-content.test.ts garante
 * que catálogo e arquivos correspondam exatamente.
 */

export const SUPERPOWERS_STATUS =
  "Roteiros autorais não validados · registro observacional · sem escore, ponto de corte ou classificação automática · não estima QI, inteligência geral nem diagnóstico.";

export const SUPERPOWERS_GROUP_LABELS = {
  trilha: "Trilha de Observação · 6 a 12 anos",
  "circuito-visual": "Circuito Visual",
  "circuito-habilidades": "Circuito de Habilidades",
  "oficina-descobertas": "Oficina de Descobertas",
} as const;

export type SuperpowersGroup = keyof typeof SUPERPOWERS_GROUP_LABELS;

export interface SuperpowersTab {
  readonly id: string;
  readonly group: SuperpowersGroup;
  readonly groupLabel: string;
  readonly label: string;
}

function tab(id: string, group: SuperpowersGroup, label: string): SuperpowersTab {
  return { id, group, groupLabel: SUPERPOWERS_GROUP_LABELS[group], label };
}

export const SUPERPOWERS_TABS: readonly SuperpowersTab[] = [
  tab("trilha-observacao-6-a-12", "trilha", "Edição 1"),
  tab("trilha-observacao-6-a-12-v2", "trilha", "Edição 2"),
  tab("trilha-observacao-6-a-12-v3", "trilha", "Edição 3"),
  tab("trilha-observacao-6-a-12-v4", "trilha", "Edição 4"),
  tab("trilha-observacao-6-a-12-v5", "trilha", "Edição 5"),
  tab("circuito-visual-2-a-6", "circuito-visual", "2 a 6 anos"),
  tab("circuito-de-habilidades-2-a-6", "circuito-habilidades", "2 a 6 anos"),
  tab("circuito-de-habilidades-6-a-13", "circuito-habilidades", "6 a 13 anos"),
  tab("oficina-de-descobertas-2-a-6", "oficina-descobertas", "2 a 6 anos"),
  tab("oficina-de-descobertas-6-a-17", "oficina-descobertas", "6 a 17 anos"),
];
