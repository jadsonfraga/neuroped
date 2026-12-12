// Idade digitada na checagem de dose: anos completos + meses adicionais (0 a 11).
// Só valida o formato; não muda nenhuma faixa nem limite de dose.
export type IdadeDigitada = { ok: true; meses: number } | { ok: false; motivo: string };

const inteiro = /^\d+$/;

export function idadeDigitadaEmMeses(anos: string, meses: string): IdadeDigitada {
  const a = anos.trim();
  const m = meses.trim() === "" ? "0" : meses.trim();
  if (!inteiro.test(a)) return { ok: false, motivo: "Idade em anos: use um número inteiro de anos completos (0 para menores de 1 ano)." };
  if (!inteiro.test(m) || Number(m) > 11) return { ok: false, motivo: "Meses adicionais: use um número inteiro de 0 a 11." };
  return { ok: true, meses: Number(a) * 12 + Number(m) };
}
