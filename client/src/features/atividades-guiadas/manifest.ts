import { SUPERPOWERS_TOOLS } from "@shared/superpowers/catalog";
import catalog from "./manifest.json";

export const GUIDED_ACTIVITY_ROUTE = "/atividades-guiadas";
type GuidedActivity = {
  id: string;
  title: string;
  age: string;
  group: string;
  minMonths: number | null;
  maxMonths: number | null;
  mode?: string;
  superpowersTabId?: string;
};
export const guidedActivities: readonly GuidedActivity[] = catalog;
export const supplementaryActivities = guidedActivities.filter(item => !item.superpowersTabId);
export function guidedActivityHref(item: GuidedActivity): string {
  if (!item.superpowersTabId) return `${GUIDED_ACTIVITY_ROUTE}/${item.id}`;
  const existing = SUPERPOWERS_TOOLS.find(tool => tool.tabId === item.superpowersTabId);
  if (!existing) throw new Error(`Rota Superpowers ausente: ${item.superpowersTabId}`);
  return existing.route;
}
