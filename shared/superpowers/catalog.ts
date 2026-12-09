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

/**
 * Uma rota por aba, como OBSERVA-TEA-2A6. A página da ferramenta lê daqui o nome e a linha
 * de apoio. As mesmas rotas aparecem em literal em App.tsx, knownRoutes.ts, routeGuardPolicy.ts
 * e navigation.ts, porque os guards auditam literais; tests/unit/superpowers-tools.test.ts
 * garante que todas coincidam com este catálogo.
 */
export interface SuperpowersTool {
  readonly tabId: string;
  readonly route: string;
  readonly name: string;
  readonly subtitle: string;
}

export const SUPERPOWERS_TOOLS: readonly SuperpowersTool[] = [
  { tabId: "trilha-observacao-6-a-12", route: "/superpowers-trilha-6-12-ed1", name: "Trilha 6–12 · Edição 1 · Superpowers", subtitle: "Trilha de Observação · 6 a 12 anos" },
  { tabId: "trilha-observacao-6-a-12-v2", route: "/superpowers-trilha-6-12-ed2", name: "Trilha 6–12 · Edição 2 · Superpowers", subtitle: "Trilha de Observação · 6 a 12 anos" },
  { tabId: "trilha-observacao-6-a-12-v3", route: "/superpowers-trilha-6-12-ed3", name: "Trilha 6–12 · Edição 3 · Superpowers", subtitle: "Trilha de Observação · 6 a 12 anos" },
  { tabId: "trilha-observacao-6-a-12-v4", route: "/superpowers-trilha-6-12-ed4", name: "Trilha 6–12 · Edição 4 · Superpowers", subtitle: "Trilha de Observação · 6 a 12 anos" },
  { tabId: "trilha-observacao-6-a-12-v5", route: "/superpowers-trilha-6-12-ed5", name: "Trilha 6–12 · Edição 5 · Superpowers", subtitle: "Trilha de Observação · 6 a 12 anos" },
  { tabId: "circuito-visual-2-a-6", route: "/superpowers-circuito-visual-2-6", name: "Circuito Visual 2–6 · Superpowers", subtitle: "Circuito Visual · 2 a 6 anos" },
  { tabId: "circuito-de-habilidades-2-a-6", route: "/superpowers-circuito-habilidades-2-6", name: "Circuito de Habilidades 2–6 · Superpowers", subtitle: "Circuito de Habilidades · 2 a 6 anos" },
  { tabId: "circuito-de-habilidades-6-a-13", route: "/superpowers-circuito-habilidades-6-13", name: "Circuito de Habilidades 6–13 · Superpowers", subtitle: "Circuito de Habilidades · 6 a 13 anos" },
  { tabId: "oficina-de-descobertas-2-a-6", route: "/superpowers-oficina-descobertas-2-6", name: "Oficina de Descobertas 2–6 · Superpowers", subtitle: "Oficina de Descobertas · 2 a 6 anos" },
  { tabId: "oficina-de-descobertas-6-a-17", route: "/superpowers-oficina-descobertas-6-17", name: "Oficina de Descobertas 6–17 · Superpowers", subtitle: "Oficina de Descobertas · 6 a 17 anos" },
];
