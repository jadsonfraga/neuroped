import raw from "../data/parentInventoryDrafts.json";
import { formatFilterAge, parseExactFilterAge, type ExactFilterAge } from "./filterClinicalInput";

export const parentInventoryBank = raw;
export type ParentInventory = (typeof raw.inventories)[number];
export type ParentInventoryBand = (typeof raw.ageGroups)[number];
export type ParentInventoryAge = { kind: "exact"; months: number } | { kind: "band"; band: ParentInventoryBand } | { kind: "invalid" | "unspecified" };

export function resolveParentInventoryAge(fields: ExactFilterAge, bandMin: string): ParentInventoryAge {
  const age = parseExactFilterAge(fields);
  if (age.status === "invalid") return { kind: "invalid" };
  if (age.status === "exact") return {kind: "exact", months: age.ageMonths!};
  const band = raw.ageGroups.find(b => String(b.minMonths) === bandMin);
  return band ? { kind: "band", band } : { kind: "unspecified" };
}

function normalized(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();
}

export function selectParentInventories(input: {
  age: ParentInventoryAge; complaints: readonly string[]; signal?: string; search?: string;
}): ParentInventory[] {
  const { age, complaints, signal } = input;
  const bounds = age.kind === "exact" && Number.isInteger(age.months)
    ? { minMonths: age.months, maxMonths: age.months }
    : age.kind === "band" && raw.ageGroups.some(b => b.minMonths === age.band.minMonths && b.maxMonths === age.band.maxMonths)
      ? age.band : null;
  if (!bounds) return [];
  const terms = normalized(input.search ?? "").split(/\s+/).filter(Boolean);
  return raw.inventories.filter(item => {
    if (item.status !== "rascunho_nao_validado" || !item.parentForm || item.scoringEnabled ||
        item.screeningEnabled || item.externalShareEnabled || item.filterSignal.eligibleForAutomaticRanking) return false;
    if (item.age.minMonths > bounds.minMonths || item.age.maxMonths < bounds.maxMonths) return false;
    if (complaints.length && !complaints.includes(item.filterSignal.complaintId)) return false;
    if (signal && item.filterSignal.id !== signal) return false;
    const haystack = normalized([item.title, item.domain, item.filterSignal.label, ...item.questions].join(" "));
    return terms.every(term => haystack.includes(term));
  });
}

export function parentInventoryAgeLabel(age: ParentInventoryAge): string {
  return age.kind === "exact" ? formatFilterAge(age.months)
    : age.kind === "band" ? age.band.label
    : age.kind === "invalid" ? "idade a conferir" : "idade não informada";
}
