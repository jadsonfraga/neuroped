/**
 * Regra única da data de nascimento do paciente (API LIVE, formulário).
 *
 * Aceita campo vazio (nascimento não informado) ou data civil real em AAAA-MM-DD
 * que não seja posterior ao dia de referência. O servidor usa o dia UTC (mesmo
 * critério da API local); o formulário usa o dia local do navegador. Perto da
 * meia-noite, os dois dias podem diferir em horas: o servidor é o que vale.
 */
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Dia civil em UTC no formato AAAA-MM-DD. */
export function todayIsoUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function isAcceptableBirthDate(value: unknown, todayIso: string): boolean {
  if (value === null || value === undefined || value === "") return true;
  if (typeof value !== "string") return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isRealDate && value <= todayIso;
}
