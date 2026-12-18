/**
 * correctedAge.ts — idade corrigida para prematuros (lacuna 4 da matriz de
 * 16/12/2026). Cálculo e apresentação apenas: não cria norma, corte, escore
 * nem classificação.
 *
 * Regra (convenção já usada no OBS-10 deste repositório e na prática
 * pediátrica): para quem nasceu com menos de 37 semanas, a idade corrigida é
 * contada a partir da data em que a gestação completaria 40 semanas, e só é
 * usada enquanto a idade cronológica for menor que 24 meses.
 *
 * Desligado por padrão na interface (VITE_IDADE_CORRIGIDA). Nenhuma data ou
 * idade gestacional sai do aparelho: tudo é calculado no navegador.
 */
export const TERM_REFERENCE_WEEKS = 40;
export const PRETERM_LIMIT_WEEKS = 37;
export const CORRECTION_UNTIL_MONTHS = 24;
export const MIN_GESTATIONAL_WEEKS = 22;
export const MAX_GESTATIONAL_WEEKS = 42;
const DAYS_PER_MONTH = 30.4375;

/** Flag desligada por padrão; só "1"/"true" ligam. */
export function idadeCorrigidaEnabled(value: unknown): boolean {
  return value === "1" || value === "true";
}

/** Semanas completas de gestação (22 a 42). Vazio é null; fora do intervalo ou não inteiro é "invalid". */
export function parseGestationalWeeks(text: string | null | undefined): number | null | "invalid" {
  const value = (text ?? "").trim();
  if (!value) return null;
  if (!/^\d{1,2}$/.test(value)) return "invalid";
  const weeks = Number(value);
  return weeks >= MIN_GESTATIONAL_WEEKS && weeks <= MAX_GESTATIONAL_WEEKS ? weeks : "invalid";
}

function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  return date.getUTCFullYear() === +match[1] && date.getUTCMonth() === +match[2] - 1 && date.getUTCDate() === +match[3]
    ? date
    : null;
}

function isoOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Meses completos entre duas datas ISO (aaaa-mm-dd); null se inválidas ou se a referência for anterior. */
export function completedMonthsBetween(fromISO: string, toISO: string): number | null {
  const from = parseIsoDate(fromISO);
  const to = parseIsoDate(toISO);
  if (!from || !to || to < from) return null;
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  if (to.getUTCDate() < from.getUTCDate()) months -= 1;
  return months;
}

export function correctionApplies(chronologicalMonths: number, weeks: number | null): weeks is number {
  return weeks !== null && weeks < PRETERM_LIMIT_WEEKS && chronologicalMonths < CORRECTION_UNTIL_MONTHS;
}

export interface CorrectedAgeResult {
  chronologicalMonths: number;
  /** null quando a correção não se aplica (termo, ≥ 24 meses ou semanas não informadas). */
  correctedMonths: number | null;
  /** Antes da data em que completaria 40 semanas: idade corrigida conta como 0 mês. */
  beforeTermDate: boolean;
}

/** Exata, a partir da data de nascimento: conta meses completos desde a data das 40 semanas. */
export function correctedAgeFromBirth(
  birthISO: string,
  referenceISO: string,
  weeks: number | null,
): CorrectedAgeResult | null {
  const chronologicalMonths = completedMonthsBetween(birthISO, referenceISO);
  if (chronologicalMonths === null) return null;
  if (!correctionApplies(chronologicalMonths, weeks)) {
    return { chronologicalMonths, correctedMonths: null, beforeTermDate: false };
  }
  const birth = parseIsoDate(birthISO)!;
  const termDate = new Date(birth.getTime() + (TERM_REFERENCE_WEEKS - weeks) * 7 * 86_400_000);
  const corrected = completedMonthsBetween(isoOf(termDate), referenceISO);
  return { chronologicalMonths, correctedMonths: corrected ?? 0, beforeTermDate: corrected === null };
}

/**
 * Aproximada, quando só se sabe a idade em meses completos (Filtro de
 * Escalas): desconta as semanas que faltaram para 40 e arredonda ao mês mais
 * próximo. A tela sempre mostra as duas idades e diz que é aproximada.
 */
export function approximateCorrectedMonths(chronologicalMonths: number, weeks: number | null): number | null {
  if (!Number.isInteger(chronologicalMonths) || chronologicalMonths < 0) return null;
  if (!correctionApplies(chronologicalMonths, weeks)) return null;
  const missingDays = (TERM_REFERENCE_WEEKS - weeks) * 7;
  return Math.max(0, Math.round(chronologicalMonths - missingDays / DAYS_PER_MONTH));
}

/** Faixa de marcos sugerida: a maior faixa que não passa da idade usada (a menor, se a idade for menor que todas). */
export function suggestedMilestoneBand(ageMonths: number, bandsMonths: readonly number[]): number | null {
  const sorted = [...bandsMonths].sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  let chosen = sorted[0];
  for (const band of sorted) if (band <= ageMonths) chosen = band;
  return chosen;
}
