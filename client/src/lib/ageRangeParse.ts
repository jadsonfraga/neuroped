/**
 * Parser fail-closed de faixa etária em texto livre (registro mundial).
 *
 * Por que existe: o parser antigo do filtro só reconhecia "X–Y" com travessão
 * e, quando não reconhecia, FALHAVA ABERTO para {0, 216} — 77 das 112 linhas
 * do registro ("0 a 6 anos", "Nascimento a 68 meses", "16 dias a 42 meses")
 * viravam instrumentos aparentemente válidos de 0 a 18 anos. Um Bayley (até
 * 42 meses) aparecia elegível para adolescente.
 *
 * Regras:
 * - unidades reconhecidas: dias, semanas, meses, anos (padrão: anos quando o
 *   texto não declara unidade — convenção do registro);
 * - a unidade declarada à direita vale para o lado esquerdo sem unidade
 *   ("1 a 66 meses" ⇒ ambos em meses);
 * - "nascimento"/"recém-nascido" ⇒ 0;
 * - múltiplas faixas (";" ou variantes) ⇒ envelope (mín dos mín, máx dos máx);
 * - parênteses são detalhamento: só entram se o texto principal não parsear;
 * - texto irreconhecível ⇒ NULL (nunca uma faixa inventada) — quem consome
 *   exclui a entrada e o gate de release reprova o catálogo.
 */

export interface ParsedAgeRange {
  min: number; // meses
  max: number; // meses
}

type Unit = "dias" | "semanas" | "meses" | "anos";

const UNIT_TO_MONTHS: Record<Unit, number> = {
  dias: 1 / 30,
  semanas: 12 / 52,
  meses: 1,
  anos: 12,
};

function unitOf(text: string): Unit | null {
  if (/\bdias?\b/.test(text)) return "dias";
  if (/\bsemanas?\b/.test(text)) return "semanas";
  if (/\bm[eê]s(?:es)?\b/.test(text)) return "meses";
  if (/\banos?\b/.test(text)) return "anos";
  return null;
}

function toMonths(value: number, unit: Unit): number {
  return value * UNIT_TO_MONTHS[unit];
}

// "7 anos e 11 meses" / "4 anos e 2 meses" — idade composta.
const COMPOSITE = /(\d+(?:[.,]\d+)?)\s*anos?\s*e\s*(\d+(?:[.,]\d+)?)\s*m[eê]s(?:es)?/;
// lado de uma faixa: idade composta ("2 anos e 6 meses"), número + unidade
// opcional, ou "nascimento". O composto vem PRIMEIRO na alternância: sem ele,
// "a 7 anos e 11 meses" pararia em "7 anos" (max 84 em vez de 95) e
// "2 anos e 6 meses a ..." começaria a casar no "6 meses" interno.
const SIDE = String.raw`(nascimento|rec[eé]m[- ]nascidos?|\d+(?:[.,]\d+)?\s*anos?\s*e\s*\d+(?:[.,]\d+)?\s*m[eê]s(?:es)?|\d+(?:[.,]\d+)?(?:\s*(?:dias?|semanas?|m[eê]s(?:es)?|anos?))?)`;
const RANGE = new RegExp(`${SIDE}\\s*(?:a|até|[–—-])\\s*${SIDE}`, "gi");

function parseSide(raw: string, fallbackUnit: Unit): number | null {
  const text = raw.trim().toLowerCase().replace(",", ".");
  if (/nascimento|rec[eé]m/.test(text)) return 0;
  const composite = text.match(COMPOSITE);
  if (composite) {
    return toMonths(Number(composite[1]), "anos") + toMonths(Number(composite[2]), "meses");
  }
  const num = text.match(/\d+(?:\.\d+)?/);
  if (!num) return null;
  const unit = unitOf(text) ?? fallbackUnit;
  return toMonths(Number(num[0]), unit);
}

/**
 * Universo pediátrico do app: instrumento com teto adulto ("8–89 anos",
 * "2,5 a adultos", "≥ 4 anos") é válido aqui até os 18 anos — 216 meses é o
 * teto do catálogo, não uma faixa inventada: o limite INFERIOR continua o do
 * instrumento.
 */
const PEDIATRIC_CEILING = 216;

const OPEN_LOWER = new RegExp(
  String.raw`(?:≥|>=|a partir de|acima de)\s*(\d+(?:[.,]\d+)?)\s*(dias?|semanas?|m[eê]s(?:es)?|anos?)`,
  "gi",
);

// Limite superior aberto: "≤ 24 meses" (CHOP INTEND), "< 2 anos" (GMFCS).
// Sem esta regra, "≤ 24 meses" caía no valor único {24, 24} e EXCLUÍA os
// lactentes de 0–23 meses — exatamente a população-alvo do instrumento.
// Só símbolos: "até" isolado é ambíguo com o separador de faixa "X até Y".
const OPEN_UPPER = new RegExp(
  String.raw`(?:≤|<=|<)\s*(\d+(?:[.,]\d+)?)\s*(dias?|semanas?|m[eê]s(?:es)?|anos?)`,
  "gi",
);

function rangesIn(text: string): ParsedAgeRange[] {
  const out: ParsedAgeRange[] = [];
  const adultText = text.replace(/adultos?\b/g, `${PEDIATRIC_CEILING / 12} anos`);
  for (const m of adultText.matchAll(RANGE)) {
    // Unidade do lado direito governa um lado esquerdo sem unidade. Um lado
    // direito COMPOSTO ("16 anos e 11 meses") contém "meses", mas sua unidade
    // dominante é anos — "6 a 16 anos e 11 meses" começa aos 6 ANOS.
    const rightUnit = COMPOSITE.test(m[2])
      ? "anos"
      : (unitOf(m[2].toLowerCase()) ?? "anos");
    const max = parseSide(m[2], rightUnit);
    const min = parseSide(m[1], rightUnit);
    if (min === null || max === null) continue;
    if (min < 0 || max <= 0 || min > max) continue;
    out.push({ min: Math.round(min), max: Math.round(max) });
  }
  // Limite inferior aberto: "≥ 2 anos", "a partir de 18 meses".
  for (const m of text.matchAll(OPEN_LOWER)) {
    const unit = unitOf(m[2].toLowerCase()) ?? "anos";
    const min = toMonths(Number(m[1].replace(",", ".")), unit);
    if (min >= 0 && min <= PEDIATRIC_CEILING) {
      out.push({ min: Math.round(min), max: PEDIATRIC_CEILING });
    }
  }
  // Limite superior aberto: "≤ 24 meses" ⇒ do nascimento ao teto declarado.
  for (const m of text.matchAll(OPEN_UPPER)) {
    const unit = unitOf(m[2].toLowerCase()) ?? "anos";
    const max = toMonths(Number(m[1].replace(",", ".")), unit);
    if (max > 0 && max <= PEDIATRIC_CEILING) {
      out.push({ min: 0, max: Math.round(max) });
    }
  }
  // Valor único com unidade explícita ("18 meses") — ponto etário conservador.
  if (out.length === 0) {
    const single = text.match(/(\d+(?:[.,]\d+)?)\s*(dias?|semanas?|m[eê]s(?:es)?|anos?)/);
    if (single) {
      const unit = unitOf(single[2].toLowerCase()) ?? "anos";
      const v = Math.round(toMonths(Number(single[1].replace(",", ".")), unit));
      if (v >= 0 && v <= PEDIATRIC_CEILING) out.push({ min: v, max: v });
    }
  }
  return out;
}

export function parseAgeRangeMonths(raw: string | null | undefined): ParsedAgeRange | null {
  if (!raw || !raw.trim()) return null;
  const text = raw.toLowerCase();
  const main = text.replace(/\([^)]*\)/g, " ");
  let ranges = rangesIn(main);
  if (ranges.length === 0) ranges = rangesIn(text);
  // Descrição populacional SEM número ("crianças e adolescentes", "todas as
  // idades") declara ausência de restrição etária: espectro pediátrico
  // completo — leitura fiel do texto, não fabricação.
  if (ranges.length === 0 && !/\d/.test(text) && /todas as idades|crian[cç]as/.test(text)) {
    ranges = [{ min: 0, max: PEDIATRIC_CEILING }];
  }
  if (ranges.length === 0) return null;
  const min = Math.min(...ranges.map((r) => r.min));
  const max = Math.max(...ranges.map((r) => r.max));
  if (min < 0 || min > max) return null;
  // Instrumento que se estende à vida adulta é recortado no teto pediátrico;
  // um mínimo acima do teto é população exclusivamente adulta ⇒ fora do app.
  if (min > PEDIATRIC_CEILING) return null;
  return { min, max: Math.min(max, PEDIATRIC_CEILING) };
}

/**
 * Lê somente intervalos documentais inequívocos. Entradas dependentes de
 * subversão, idade corrigida ou contexto etário extra ficam no catálogo,
 * mas não contam como correspondência automática para uma faixa.
 */
export function parseDocumentedAgeRangeMonths(texto: string): ParsedAgeRange | null {
  const t = texto.toLowerCase().trim();
  const annotation = /\s*\(([^()]*)\)$/.exec(t);
  if (annotation && /\d|idade|prematur|p[oó]s.termo/i.test(annotation[1])) return null;
  const plain = annotation ? t.slice(0, annotation.index).trim() : t;
  const expanded = plain.replace(
    /^(\d+(?:[.,]\d+)?)\s*(?:a|-|–|—)\s*(\d+(?:[.,]\d+)?\+?)\s*(dias?|semanas?|meses?|anos?)(?=\s|$)/,
    "$1 $3 a $2 $3",
  );
  function months(value: string): number | null {
    if (value === "nascimento") return 0;
    const combined = /^(\d+)\s*anos?\s+e\s+(\d{1,2})\s*meses?$/.exec(value);
    if (combined && Number(combined[2]) <= 11) return Number(combined[1]) * 12 + Number(combined[2]);
    const simple = /^(\d+(?:[.,]\d+)?)\+?\s*(dias?|semanas?|meses?|anos?)$/.exec(value);
    if (!simple) return null;
    const v = Number(simple[1].replace(",", "."));
    if (simple[2].startsWith("dia")) return v / 30;
    if (simple[2].startsWith("sem")) return v / 4.345;
    if (simple[2].startsWith("mes")) return v;
    return v * 12;
  }
  const bounds = expanded.split(/\s+(?:a|at[eé])\s+|\s*[–—-]\s*/);
  if (bounds.length > 2) return null;
  const lower = months(bounds[0]);
  const upper = months(bounds[1] ?? bounds[0]);
  if (lower === null || upper === null || lower > upper) return null;
  return { min: lower, max: upper };
}
