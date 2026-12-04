// Maps completed months to the existing guide labels. Zero months cannot
// distinguish the neonatal day boundary; let the operator select that band.
const endingByLabel = [
  [2, "28 dias a 2 meses"], [5, "3 a 5 meses"], [8, "6 a 8 meses"],
  [11, "9 a 11 meses"], [14, "12 a 14 meses"], [17, "15 a 17 meses"],
  [23, "18 a 23 meses"], [35, "2 anos"], [47, "3 anos"], [59, "4 anos"],
  [71, "5 anos"], [107, "6 a 8 anos"], [143, "9 a 11 anos"],
  [179, "12 a 14 anos"], [215, "15 a 17 anos"], [239, "18 a 19 anos"],
] as const;

export function examBandForCompletedMonths(value: string): string | null {
  if (!/^\d{1,3}$/.test(value) || Number(value) < 1) return null;
  return endingByLabel.find(([end]) => Number(value) <= end)?.[1] ?? null;
}

export function firstMonthOfExamBand(label: string): number {
  const index = endingByLabel.findIndex(([, band]) => band === label);
  return index > 0 ? endingByLabel[index - 1][0] + 1 : index === 0 ? 1 : 0;
}
