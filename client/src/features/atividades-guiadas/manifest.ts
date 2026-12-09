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

export const guidedActivityGroups = [...new Set(guidedActivities.map(item => item.group))];

export function isGuidedAgeValid(months: number | null): boolean {
  return months === null || Number.isInteger(months) && months >= 0 && months <= 1500;
}

export function getGuidedAgeFit(item: GuidedActivity, months: number | null) {
  if (item.minMonths === null && item.maxMonths === null) return "confirm-school-year";
  if (months === null) return "not-checked";
  return (item.minMonths === null || months >= item.minMonths)
    && (item.maxMonths === null || months <= item.maxMonths) ? "within-age" : "outside-age";
}

export function selectGuidedActivities({ months, group }: { months: number | null; group?: string }) {
  return isGuidedAgeValid(months)
    ? guidedActivities.filter(item => (!group || item.group === group) && getGuidedAgeFit(item, months) !== "outside-age")
    : [];
}

export function isGuidedCatalogueJourney(path: string): boolean {
  return path === GUIDED_ACTIVITY_ROUTE || path.startsWith(GUIDED_ACTIVITY_ROUTE + "/")
    || SUPERPOWERS_TOOLS.some(tool => tool.route === path);
}
