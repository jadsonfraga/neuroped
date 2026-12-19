import { cognitivaBandForMonths, cognitivaBands, type CognitivaBandId } from "../cognitiva";
import rawCatalog from "./catalog.json";

export const BRINCAMENTE_NOTICE = "Brincadeira orientada de apoio. Não substitui terapia nem avaliação.";
export const BRINCAMENTE_OUTCOMES = [
  "fez sem apoio", "fez com apoio", "recusou", "sem oportunidade", "não observado",
] as const;

export type BrincaOutcome = (typeof BRINCAMENTE_OUTCOMES)[number];
export type BrincaSession = {
  activityId: string;
  outcome: BrincaOutcome;
  engagementSeconds: number | null;
  observation: string;
};
export const MAX_BRINCA_NOTE = 500;
export const MAX_BRINCA_SECONDS = 3600;

type Stimulus = { label: string; symbol: string };
type Guide = { present: string; observe: string; whenToStop: string; praise: string; withoutScreen: string };
export type BrincaActivity = {
  id: string;
  group: string;
  title: string;
  level: string;
  fromBand: string;
  toBand: string;
  guide: Guide;
  rounds: Array<{ prompt: string; stimulus: Stimulus; options: Stimulus[] }>;
};

export function brincamenteEnabled(env: { BRINCAMENTE_ENABLED?: string }): boolean {
  return env.BRINCAMENTE_ENABLED === "true";
}

/** Select only already released IDs; this presentation filter is not authorization. */
export function releasedBrincaActivities(ageMonths: number, releasedIds: readonly string[]): BrincaActivity[] {
  const current = cognitivaBandForMonths(ageMonths);
  if (!current || ageMonths < 24 || ageMonths >= 216) return [];
  const bandIndex = (id: string) => cognitivaBands.findIndex(b => b.id === (id as CognitivaBandId));
  const ageIndex = bandIndex(current.id);
  const allowed = new Set(releasedIds);
  return rawCatalog.filter(a => {
    const first = bandIndex(a.fromBand), last = bandIndex(a.toBand);
    return allowed.has(a.id) && first >= 0 && ageIndex >= first && ageIndex <= last;
  });
}
