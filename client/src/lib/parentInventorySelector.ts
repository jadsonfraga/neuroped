import raw from "../data/parentInventoryDrafts.json";
import next from "../data/parentInventorySecondLot.json";
import completion from "../data/parentInventoryCompletion48.json";
import { formatFilterAge, parseExactFilterAge, type ExactFilterAge } from "./filterClinicalInput";

export type ParentInventory = (typeof raw.inventories)[number] & { setting?: string };
export const parentInventoryBank = {
  ...raw,
  // Preserva a proveniência publicada nos lotes anteriores.
  references: { ...completion.references, ...raw.references, ...next.references },
  inventories: [...raw.inventories, ...next.inventories, ...(completion.reviewRequired === true && completion.activated === false ? completion.inventories : [])] satisfies ParentInventory[],
};
export type ParentInventoryBand = (typeof raw.ageGroups)[number];
export type ParentInventoryAge = { kind: "exact"; months: number } | { kind: "band"; band: ParentInventoryBand } | { kind: "invalid" | "unspecified" };

export function resolveParentInventoryAge(fields: ExactFilterAge, bandMin: string): ParentInventoryAge {
  const age = parseExactFilterAge(fields);
  if (age.status === "invalid") return { kind: "invalid" };
  if (age.status === "exact") return { kind: "exact", months: age.ageMonths! };
  const band = raw.ageGroups.find(b => String(b.minMonths) === bandMin);
  return band ? { kind: "band", band } : { kind: "unspecified" };
}

function normalized(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Expressões específicas, não inferência diagnóstica nem expansão por semelhança.
const phrases: Readonly<Record<string, readonly string[]>> = {
  "fam-neuroped-006": ["volta a sugar", "volta a mamar", "pausa na mamada", "voltou a mamar após uma pausa espontânea"],
  "fam-neuroped-052": ["acorda várias vezes", "acorda de madrugada", "chamou um adulto depois de acordar de madrugada"],
  "fam-neuroped-120": ["acorda muito cedo", "desperta antes da hora"],
  "fam-neuroped-145": ["demora a dormir", "custa a pegar no sono"],
  "fam-neuroped-146": ["não começa sozinho", "não inicia sozinho"],
  "fam-neuroped-147": ["tenta mas não consegue fazer"],
};
const verifiedFirstLotContexts: Readonly<Record<string, string>> = {
  "fam-neuroped-006": "casa",
  "fam-neuroped-044": "casa",
  "fam-neuroped-052": "casa",
};

type Criteria = {
  age: ParentInventoryAge; complaints: readonly string[]; signal?: string; signals?: readonly string[]; search?: string;
  setting?: string; respondent?: string; purpose?: string;
};

export function selectParentInventories(input: Criteria): ParentInventory[] {
  const { age, complaints, signal, setting, respondent, purpose } = input;
  if (complaints.some(q => q === "suicidio" || q === "psicose") ||
      (respondent && respondent !== "pais") || (purpose && purpose !== "revisao")) return [];
  const bounds = age.kind === "exact" && Number.isInteger(age.months)
    ? { minMonths: age.months, maxMonths: age.months }
    : age.kind === "band" && raw.ageGroups.some(b => b.minMonths === age.band.minMonths && b.maxMonths === age.band.maxMonths)
      ? age.band : null;
  if (!bounds) return [];
  const query = normalized(input.search ?? "");
  const terms = query.split(" ").filter(Boolean);
  const rows: { row: ParentInventory; match: number }[] = [];
  for (const row of parentInventoryBank.inventories as ParentInventory[]) {
    if (row.status !== "rascunho_nao_validado" || !row.parentForm || row.scoringEnabled ||
        row.screeningEnabled || row.externalShareEnabled || row.filterSignal.eligibleForAutomaticRanking) continue;
    if (row.age.minMonths > bounds.minMonths || row.age.maxMonths < bounds.maxMonths) continue;
    if (setting && (row.setting ?? verifiedFirstLotContexts[row.id]) !== setting) continue;
    if (complaints.length && !complaints.includes(row.filterSignal.complaintId)) continue;
    if (signal && row.filterSignal.id !== signal) continue;
    const heading = normalized(row.title + " " + row.filterSignal.label);
    const haystack = normalized([heading, row.domain, ...row.questions].join(" "));
    const aliases = (phrases[row.id] ?? []).map(normalized);
    const match = !query ? 0 : aliases.includes(query) || normalized(row.filterSignal.label) === query ? 3 :
      terms.every(term => heading.split(" ").includes(term)) ? 2 :
      terms.every(term => haystack.split(" ").includes(term)) ? 1 : -1;
    if (match >= 0) rows.push({ row, match });
  }
  return rows.sort((a,b) => b.match-a.match || (a.row.id < b.row.id ? -1 : a.row.id > b.row.id ? 1 : 0)).map(x => x.row);
}

// Only exact, reviewed labels and aliases create targets. Search by words still
// serves catalog navigation; it is not evidence that a question covers a signal.
const explicitParentSignals = new Map<string, Set<string>>();
for (const row of parentInventoryBank.inventories) {
  for (const phrase of [row.filterSignal.label, ...(phrases[row.id] ?? [])]) {
    const key = normalized(phrase);
    const matches = explicitParentSignals.get(key) ?? new Set<string>();
    matches.add(row.filterSignal.id);
    explicitParentSignals.set(key, matches);
  }
}

function uniqueSignal(text: string): string | undefined {
  const ids = explicitParentSignals.get(text);
  return ids?.size === 1 ? ids.values().next().value : undefined;
}

type ParentSignalMention = { id: string; negated: boolean };

function readParentMention(text: string): ParentSignalMention | undefined {
  const exact = uniqueSignal(text);
  // Some reviewed labels name a difficulty using “não”; keep those intact.
  if (exact) return { id: exact, negated: false };
  const stripped = text.replace(/^(nao|sem) /, "");
  const negated = stripped !== text ? uniqueSignal(stripped) : undefined;
  return negated ? { id: negated, negated: true } : undefined;
}

function readParentClause(text: string): ParentSignalMention[] | null {
  const exact = readParentMention(text);
  if (exact) return [exact];
  // Prefer the longest complete known phrase; “tenta mas não consegue fazer”
  // is one signal even when preceded by a second signal.
  for (const boundary of [...text.matchAll(/ (e|mas) /g)].reverse()) {
    const first = readParentMention(text.slice(0, boundary.index));
    // Without an explicit contrast, the scope of a negation can extend over "e".
    if (!first || (first.negated && boundary[1] === "e")) continue;
    const rest = readParentClause(text.slice(boundary.index + boundary[0].length));
    if (rest) return [first, ...rest];
  }
  return null;
}

export const PARENT_REVIEW_SEARCH_LIMIT = 160;

function readParentMentions(search: string): ParentSignalMention[] {
  // This is a short lookup, not an interpretation of a pasted clinical note.
  if (search.length > PARENT_REVIEW_SEARCH_LIMIT) return [];
  const clauses = search.split(/[,;\n]+/)
    .map(part => normalized(part).replace(/^mas /, "")).filter(Boolean);
  const mentions: ParentSignalMention[] = [];
  let allClausesRecognized = true;
  for (const clause of clauses) {
    const matches = readParentClause(clause);
    if (matches) {
      mentions.push(...matches);
      continue;
    }
    allClausesRecognized = false;
    // Preserve an explicit negative prefix when subsequent text is ambiguous.
    for (const boundary of [...clause.matchAll(/ (e|mas) /g)].reverse()) {
      const prefix = readParentMention(clause.slice(0, boundary.index));
      if (!prefix?.negated) continue;
      mentions.push(prefix);
      break;
    }
  }
  // An unknown clause prevents text-based suggestions. An unambiguous
  // negation in a separate clause still conflicts with a manual selection.
  return allClausesRecognized ? mentions : mentions.filter(match => match.negated);
}

export const PARENT_REVIEW_QUESTION_CAP = 9;
export function recommendParentReview(input: Criteria) {
  const entered = [...new Set([...(input.signals ?? []), ...(input.signal ? [input.signal] : [])])];
  const mentions = readParentMentions(input.search ?? "");
  const typed = mentions.filter(match => !match.negated).map(match => match.id);
  const negated = new Set(mentions.filter(match => match.negated).map(match => match.id));
  const requested = [...new Set([...entered, ...typed])];
  const conflictingSignals = requested.filter(id => negated.has(id));
  const consistentSignals = requested.filter(id => !negated.has(id));
  const targeted = Boolean(entered.length || normalized(input.search ?? ""));
  const eligible = selectParentInventories({...input, signal: undefined, search: ""});
  const bySignal = new Map(eligible.map(row => [row.filterSignal.id, row]));
  const matched = requested.length
    ? consistentSignals.flatMap(id => bySignal.get(id) ?? [])
    : selectParentInventories({...input, signal: undefined});
  const allowed = new Set(input.age.kind === "exact" ? requested : entered);
  const choices: ParentInventory[] = [];
  let questionCount = 0;
  for (const row of matched) {
    if (!allowed.has(row.filterSignal.id) || choices.length === 3 ||
        questionCount + row.questions.length > PARENT_REVIEW_QUESTION_CAP) continue;
    choices.push(row);
    questionCount += row.questions.length;
  }
  const covered = new Set(choices.map(x => x.filterSignal.complaintId));
  const coveredSignals = new Set(choices.map(x => x.filterSignal.id));
  return {
    matched, choices, questionCount, targeted,
    needsSpecificSignal: targeted && requested.length === 0 && eligible.length > 0,
    conflictingSignals,
    uncoveredSignals: consistentSignals.filter(id => !coveredSignals.has(id)),
    uncovered: [...new Set(input.complaints)].filter(q => !covered.has(q)),
  };
}

export function parentInventoryAgeLabel(age: ParentInventoryAge): string {
  return age.kind === "exact" ? formatFilterAge(age.months)
    : age.kind === "band" ? age.band.label
    : age.kind === "invalid" ? "idade a conferir" : "idade não informada";
}
