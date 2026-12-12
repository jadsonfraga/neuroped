/**
 * Validação compartilhada do perfil do paciente LIVE (POST e PATCH).
 *
 * A data de nascimento precisa ser uma data real AAAA-MM-DD e não pode
 * estar no futuro — mesma semântica do caminho legado
 * (functions/api/patients/_contract.ts): comparação com a data UTC do servidor.
 */
export function birthDateValidationError(
  value: string | null,
  today: string = new Date().toISOString().slice(0, 10),
): string | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return "birthDate deve usar uma data real AAAA-MM-DD.";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!isRealDate) return "birthDate deve usar uma data real AAAA-MM-DD.";
  if (value > today) return "Data de nascimento não pode estar no futuro.";
  return null;
}
