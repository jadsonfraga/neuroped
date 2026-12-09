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
};
export const guidedActivities: readonly GuidedActivity[] = catalog;
export const guidedActivityHref = (id: string) => `${GUIDED_ACTIVITY_ROUTE}/${id}`;
