/**
 * Validação de entrada das Curvas de Crescimento (item 12, dossiê 11/12/2026).
 *
 * Antes, extremos digitados calculavam percentil/IMC (25a+99m, 999 kg,
 * 999 cm, PC 999 cm → "33a3m, percentil 99, IMC 10,0") e negativos/zero
 * sumiam sem erro.
 *
 * Os limites abaixo são de PLAUSIBILIDADE DE ENTRADA — sanidade de
 * digitação, propositalmente generosos para não bloquear criança real
 * (obesidade grave, estatura muito alta, macrocefalia importante).
 * NÃO são norma clínica, ponto de corte nem faixa de normalidade:
 * quem interpreta o percentil é o médico, em contexto clínico.
 * A idade é limitada à cobertura das tabelas de referência da página
 * (0 a 18 anos = 216 meses); fora dela não há percentil a calcular.
 */

export const GROWTH_INPUT_LIMITS = {
  /** Cobertura das tabelas da página: 0–216 meses (18 anos). */
  maxAgeMonths: 216,
  maxYears: 18,
  maxMonthsPart: 11,
  /** Teto de sanidade generoso (tabela vai a P97 ≈ 112 kg aos 18a). */
  maxWeightKg: 250,
  /** Piso pega altura digitada em metros (ex.: 1,28); teto é sanidade. */
  minHeightCm: 20,
  maxHeightCm: 250,
  /** PC: piso/teto de sanidade generosos (tabela 0–5a vai a P97 ≈ 56 cm). */
  minHcCm: 15,
  maxHcCm: 80,
} as const;

export interface GrowthInputs {
  years: string;
  months: string;
  weight: string;
  height: string;
  hc: string;
}

export interface GrowthValidation {
  /** Idade total em meses, ou null se vazia/inválida. 0 = recém-nascido. */
  ageMonths: number | null;
  weightKg: number | null;
  heightCm: number | null;
  hcCm: number | null;
  /** IMC só quando peso E altura são válidos; senão null. */
  bmi: number | null;
  /** Erro por campo preenchido e inválido. Campo vazio não é erro. */
  errors: Partial<Record<keyof GrowthInputs, string>>;
}

function parseDecimal(raw: string): number | null {
  const text = raw.trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function parseIntegerPart(raw: string): number | null {
  const text = raw.trim();
  if (!/^-?\d+$/.test(text)) return null;
  return Number(text);
}

export function validateGrowthInputs(input: GrowthInputs): GrowthValidation {
  const errors: GrowthValidation["errors"] = {};
  const L = GROWTH_INPUT_LIMITS;

  // ── Idade: anos 0–18, meses 0–11, total até 216 meses ──────────────────
  const yearsFilled = input.years.trim() !== "";
  const monthsFilled = input.months.trim() !== "";
  let ageMonths: number | null = null;
  if (yearsFilled || monthsFilled) {
    const years = yearsFilled ? parseIntegerPart(input.years) : 0;
    const months = monthsFilled ? parseIntegerPart(input.months) : 0;
    if (years === null || years < 0 || years > L.maxYears) {
      errors.years = `Anos: informe um número inteiro de 0 a ${L.maxYears} (cobertura das curvas).`;
    }
    if (months === null || months < 0 || months > L.maxMonthsPart) {
      errors.months = `Meses: informe de 0 a ${L.maxMonthsPart} — 12 meses ou mais entram como ano.`;
    }
    if (!errors.years && !errors.months && years !== null && months !== null) {
      const total = years * 12 + months;
      if (total > L.maxAgeMonths) {
        errors.years = `Idade total acima de 18 anos: as curvas cobrem de 0 a 18 anos. Confira anos e meses.`;
      } else {
        ageMonths = total;
      }
    }
  }

  // ── Medidas: positivas e dentro do teto/piso de sanidade ───────────────
  let weightKg: number | null = null;
  if (input.weight.trim() !== "") {
    const value = parseDecimal(input.weight);
    if (value === null || value <= 0) {
      errors.weight = "Peso: informe um valor maior que zero, em kg.";
    } else if (value > L.maxWeightKg) {
      errors.weight = `Peso acima de ${L.maxWeightKg} kg: confira o valor digitado (em kg).`;
    } else {
      weightKg = value;
    }
  }

  let heightCm: number | null = null;
  if (input.height.trim() !== "") {
    const value = parseDecimal(input.height);
    if (value === null || value <= 0) {
      errors.height = "Altura: informe um valor maior que zero, em cm.";
    } else if (value < L.minHeightCm || value > L.maxHeightCm) {
      errors.height = `Altura fora da faixa aceita de ${L.minHeightCm} a ${L.maxHeightCm} cm: confira se digitou em centímetros (não em metros).`;
    } else {
      heightCm = value;
    }
  }

  let hcCm: number | null = null;
  if (input.hc.trim() !== "") {
    const value = parseDecimal(input.hc);
    if (value === null || value <= 0) {
      errors.hc = "PC: informe um valor maior que zero, em cm.";
    } else if (value < L.minHcCm || value > L.maxHcCm) {
      errors.hc = `PC fora da faixa aceita de ${L.minHcCm} a ${L.maxHcCm} cm: confira o valor digitado.`;
    } else {
      hcCm = value;
    }
  }

  const bmi =
    weightKg !== null && heightCm !== null
      ? weightKg / (heightCm / 100) ** 2
      : null;

  return { ageMonths, weightKg, heightCm, hcCm, bmi, errors };
}
