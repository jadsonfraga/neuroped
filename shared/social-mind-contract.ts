export const SOCIAL_MIND_VERSION = "social-mind-2.0";
export const SOCIAL_MIND_MIN_MONTHS = 12;
export const SOCIAL_MIND_DIRECT_MIN_MONTHS = 24;
export const SOCIAL_MIND_MAX_MONTHS = 215;

export const socialMindAgeBands = [
  { minMonths: 12, maxMonths: 23, label: "Observação precoce" },
  { minMonths: 24, maxMonths: 35, label: "2 anos" },
  { minMonths: 36, maxMonths: 47, label: "3 anos" },
  { minMonths: 48, maxMonths: 59, label: "4 anos" },
  { minMonths: 60, maxMonths: 71, label: "5 anos" },
  { minMonths: 72, maxMonths: 83, label: "6 anos" },
  { minMonths: 84, maxMonths: 95, label: "7 anos" },
  { minMonths: 96, maxMonths: 119, label: "8–9 anos" },
  { minMonths: 120, maxMonths: 143, label: "10–11 anos" },
  { minMonths: 144, maxMonths: 167, label: "12–13 anos" },
  { minMonths: 168, maxMonths: 191, label: "14–15 anos" },
  { minMonths: 192, maxMonths: 215, label: "16–17 anos" },
] as const;

export function isSocialMindAge(months: number): boolean {
  return Number.isInteger(months) && months >= SOCIAL_MIND_MIN_MONTHS && months <= SOCIAL_MIND_MAX_MONTHS;
}
