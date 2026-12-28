/**
 * Primeiro dia útil (seg–sex) depois de `isoDate`. Data de preferência
 * padrão: o pedido chega à recepção, que retorna depois; "hoje" ou um
 * sábado como sugestão não ajudam ninguém (auditoria visual 26/12, B7).
 * A família ainda pode escolher qualquer data a partir de hoje.
 */
export function nextBusinessDay(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  do {
    date.setUTCDate(date.getUTCDate() + 1);
  } while (date.getUTCDay() === 0 || date.getUTCDay() === 6);
  return date.toISOString().slice(0, 10);
}
