// Seguimento Online — lógica pura do check-in periódico dos pais.
// Apenas validação, destaques objetivos do relato e matemática de agenda.
// NENHUM escore, corte, classificação ou interpretação clínica aqui:
// destaque é a transcrição objetiva do que a família relatou.

export const CHECKIN_DOMAINS = [
  "sono",
  "comportamento",
  "medicacao",
  "linguagemEscola",
  "crises",
  "observacoes",
] as const;

export type CheckinFrequency = "weekly" | "biweekly";
export const CHECKIN_FREQUENCIES: readonly CheckinFrequency[] = ["weekly", "biweekly"];
export const frequencyDays: Record<CheckinFrequency, number> = { weekly: 7, biweekly: 14 };
export const frequencyLabels: Record<CheckinFrequency, string> = {
  weekly: "Toda semana",
  biweekly: "A cada duas semanas",
};

export type LevelTranquilo = "bem" | "mais_ou_menos" | "mal";
export type LevelDificuldade = "bem" | "mais_ou_menos" | "dificil";
export type Adherence = "tomou_tudo" | "esqueceu_doses" | "nao_tomou";
export type SimNao = "sim" | "nao";

export interface DomainLevel {
  level: string;
  note?: string;
}
export interface MedicationAnswers {
  adherence: Adherence;
  missedDoses?: number;
  adverseEffect: SimNao;
  adverseNote?: string;
}
export interface SeizureAnswers {
  occurred: SimNao;
  count?: number;
  durationNote?: string;
}
export interface CheckinAnswers {
  sono: { level: LevelTranquilo; note?: string };
  comportamento: { level: LevelDificuldade; note?: string };
  medicacao: MedicationAnswers;
  linguagemEscola: { level: LevelDificuldade; note?: string };
  crises?: SeizureAnswers;
  observacoes?: string;
}

export type CheckinHighlightKind = "missed_doses" | "adverse_effect" | "seizure";
export interface CheckinHighlight {
  kind: CheckinHighlightKind;
  label: string;
}

const NOTE_MAX = 300;
const FREE_MAX = 1000;

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.length > max) return null;
  for (const c of value) {
    const n = c.codePointAt(0) ?? 0;
    if ((n < 32 && ![9, 10, 13].includes(n)) || (n >= 0xd800 && n <= 0xdfff)) return null;
  }
  return value.trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function onlyKeys(record: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(record).every((k) => allowed.includes(k));
}

function parseLevelDomain(
  value: unknown,
  levels: readonly string[],
): { level: string; note?: string } | null {
  if (!isRecord(value) || !onlyKeys(value, ["level", "note"])) return null;
  if (typeof value.level !== "string" || !levels.includes(value.level)) return null;
  const out: { level: string; note?: string } = { level: value.level };
  if (value.note !== undefined) {
    const note = cleanText(value.note, NOTE_MAX);
    if (note === null) return null;
    if (note) out.note = note;
  }
  return out;
}

function parseMedication(value: unknown): MedicationAnswers | null {
  if (!isRecord(value) || !onlyKeys(value, ["adherence", "missedDoses", "adverseEffect", "adverseNote"])) return null;
  if (value.adherence !== "tomou_tudo" && value.adherence !== "esqueceu_doses" && value.adherence !== "nao_tomou") return null;
  if (value.adverseEffect !== "sim" && value.adverseEffect !== "nao") return null;
  const out: MedicationAnswers = { adherence: value.adherence, adverseEffect: value.adverseEffect };
  if (value.adherence === "esqueceu_doses") {
    if (typeof value.missedDoses !== "number" || !Number.isInteger(value.missedDoses) || value.missedDoses < 1 || value.missedDoses > 60) return null;
    out.missedDoses = value.missedDoses;
  }
  if (value.adverseEffect === "sim") {
    const note = cleanText(value.adverseNote, NOTE_MAX);
    if (!note) return null;
    out.adverseNote = note;
  } else if (value.adverseNote !== undefined) {
    const note = cleanText(value.adverseNote, NOTE_MAX);
    if (note === null) return null;
    if (note) out.adverseNote = note;
  }
  return out;
}

function parseSeizures(value: unknown): SeizureAnswers | null {
  if (!isRecord(value) || !onlyKeys(value, ["occurred", "count", "durationNote"])) return null;
  if (value.occurred !== "sim" && value.occurred !== "nao") return null;
  const out: SeizureAnswers = { occurred: value.occurred };
  if (value.occurred === "sim") {
    if (typeof value.count !== "number" || !Number.isInteger(value.count) || value.count < 1 || value.count > 100) return null;
    out.count = value.count;
    if (value.durationNote !== undefined) {
      const note = cleanText(value.durationNote, NOTE_MAX);
      if (note === null) return null;
      if (note) out.durationNote = note;
    }
  }
  return out;
}

export function validateCheckinAnswers(
  input: unknown,
  opts: { seizureDiary: boolean },
): CheckinAnswers | null {
  if (!isRecord(input) || !onlyKeys(input, CHECKIN_DOMAINS)) return null;
  const sono = parseLevelDomain(input.sono, ["bem", "mais_ou_menos", "mal"]);
  const comportamento = parseLevelDomain(input.comportamento, ["bem", "mais_ou_menos", "dificil"]);
  const linguagemEscola = parseLevelDomain(input.linguagemEscola, ["bem", "mais_ou_menos", "dificil"]);
  const medicacao = parseMedication(input.medicacao);
  if (!sono || !comportamento || !linguagemEscola || !medicacao) return null;
  const out: CheckinAnswers = {
    sono: sono as CheckinAnswers["sono"],
    comportamento: comportamento as CheckinAnswers["comportamento"],
    linguagemEscola: linguagemEscola as CheckinAnswers["linguagemEscola"],
    medicacao,
  };
  if (opts.seizureDiary) {
    const crises = parseSeizures(input.crises);
    if (!crises) return null;
    out.crises = crises;
  } else if (input.crises !== undefined) {
    return null;
  }
  if (input.observacoes !== undefined) {
    const obs = cleanText(input.observacoes, FREE_MAX);
    if (obs === null) return null;
    if (obs) out.observacoes = obs;
  }
  return out;
}

// Destaques objetivos: apenas o que foi relatado, sem interpretar.
export function checkinHighlights(answers: CheckinAnswers): CheckinHighlight[] {
  const out: CheckinHighlight[] = [];
  if (answers.medicacao.adherence === "esqueceu_doses") {
    out.push({
      kind: "missed_doses",
      label: `Família relatou ${answers.medicacao.missedDoses ?? 0} dose(s) esquecida(s) no período`,
    });
  } else if (answers.medicacao.adherence === "nao_tomou") {
    out.push({ kind: "missed_doses", label: "Família relatou que a medicação não foi tomada no período" });
  }
  if (answers.medicacao.adverseEffect === "sim") {
    out.push({ kind: "adverse_effect", label: "Família relatou efeito diferente percebido após a medicação" });
  }
  if (answers.crises?.occurred === "sim") {
    out.push({ kind: "seizure", label: `Família registrou ${answers.crises.count ?? 0} crise(s) no período` });
  }
  return out;
}

export function nextDueAt(fromIso: string, frequency: CheckinFrequency): string {
  const base = Date.parse(fromIso);
  return new Date(base + frequencyDays[frequency] * 86400000).toISOString();
}

export function checkinDue(nowIso: string, nextDueIso: string): boolean {
  return Date.parse(nowIso) >= Date.parse(nextDueIso);
}
