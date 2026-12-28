/**
 * Calculadora de dose pediátrica por peso — dados e cálculo.
 *
 * Apoio clínico: os valores de referência abaixo são os que a página já
 * exibia. Este módulo só calcula e formata; dose, posologia e conduta são
 * decisão do médico.
 */

export type LiquidUnit = "mL" | "gota";

export interface MedDose {
  name: string;
  indication: string;
  dosePerKg: number; // mg/kg/dia
  maxDose: number; // mg/dia
  frequency: string;
  /** mg por unidade de volume da apresentação líquida (mL ou gota). */
  liquid?: { mgPer: number; unit: LiquidUnit };
  form: string;
  notes: string;
  fixedDose?: string; // medicamentos de dose fixa
  /**
   * Se o mg/kg/dia é dose inicial, de manutenção ou de titulação. Nenhum
   * fármaco tem isto preenchido ainda: fica "não especificado" até a revisão
   * médica (dossiê 11/12/2026, P0 item 4b).
   */
  doseKind?: DoseKind;
  /** Pontos marcados para revisão médica. Nenhum valor foi alterado por eles. */
  reviewFlags?: string[];
  /**
   * Fonte bibliográfica e revisão médica DESTE fármaco (auditoria de
   * 23/12/2026, P0). Nenhum fármaco tem isto preenchido: fonte, revisor e data
   * só entram pela revisão assinada do Dr. Jadson. Enquanto faltar qualquer um
   * dos três, a tela mostra o fármaco como "fonte não registrada · revisão
   * pendente".
   */
  review?: MedReview;
}

export interface MedReview {
  source: string | null;
  reviewedBy: string | null;
  /** AAAA-MM-DD */
  reviewedAt: string | null;
}

export interface MedReviewStatus {
  reviewed: boolean;
  sourceLabel: string;
  reviewLabel: string;
  openFlags: number;
}

/**
 * Situação de fonte e revisão de um fármaco. Só conta como revisado com fonte,
 * revisor e data preenchidos e nenhuma pendência aberta em reviewFlags.
 */
export function medicationReviewStatus(med: MedDose): MedReviewStatus {
  const source = med.review?.source?.trim() || null;
  const reviewedBy = med.review?.reviewedBy?.trim() || null;
  const reviewedAt = med.review?.reviewedAt?.trim() || null;
  const openFlags = med.reviewFlags?.length ?? 0;
  const reviewed = Boolean(source && reviewedBy && reviewedAt) && openFlags === 0;
  return {
    reviewed,
    sourceLabel: source ? `Fonte: ${source}` : "Fonte deste fármaco: não registrada",
    reviewLabel: reviewed
      ? `Revisão: ${reviewedBy} em ${reviewedAt}`
      : openFlags > 0
        ? `Revisão médica pendente · ${openFlags} ${openFlags === 1 ? "pendência aberta" : "pendências abertas"}`
        : "Revisão médica pendente",
    openFlags,
  };
}

export type DoseKind = "inicial" | "manutencao" | "titulacao";

/**
 * Versão da base de doses (dossiê 11/12/2026, P0 item 4). Os valores são os
 * que a calculadora já usava; o que muda é que a base passa a declarar versão,
 * fonte e revisão. Fonte e revisor ficam como "pendente" até a auditoria
 * assinada pelo Dr. Jadson (docs/audits/AUDITORIA_FARMACOS_CALCULADORA_2026-12-12.md).
 */
export const DOSE_BASE_META = {
  version: "2026-12-12.1",
  updatedAt: "2026-12-12",
  source: "Base interna NeuroPed; fonte bibliográfica por fármaco ainda não registrada",
  reviewer: "Dr. Jadson Fraga (revisão pendente)",
  reviewedAt: null as string | null,
  status: "em-revisao" as "em-revisao" | "revisada",
} as const;

export const WEIGHT_MAX_KG = 150;

export const medications: MedDose[] = [
  { name: "Risperidona", indication: "TEA, psicose, irritabilidade", dosePerKg: 0.02, maxDose: 6, frequency: "12/12h", liquid: { mgPer: 1, unit: "mL" }, form: "comprimido / solução oral (1mg/mL)", notes: "Iniciar com dose baixa. Monitorar prolactina e ganho de peso." },
  // Teto definido pelo Dr. Jadson em 22/10/2026 (antes 30 mg; a Farmacologia já usava 15 mg).
  { name: "Aripiprazol", indication: "TEA, TDAH, psicose", dosePerKg: 0.1, maxDose: 15, frequency: "1x/dia", form: "comprimido", notes: "Menor risco metabólico que outros antipsicóticos." },
  { name: "Metilfenidato", indication: "TDAH", dosePerKg: 1, maxDose: 60, frequency: "8/8h ou 12/12h", form: "comprimido / cápsula LP", notes: "Dar com alimentação. Monitorar PA e FC. Não usar em <6 anos." },
  { name: "Lisdexanfetamina", indication: "TDAH", dosePerKg: 0, maxDose: 70, frequency: "1x/dia", fixedDose: "30-70mg fixo (não por peso)", form: "cápsula", notes: "Iniciar com 30mg. Ajuste a cada 1-2 semanas conforme resposta." },
  { name: "Clonidina", indication: "TDAH, tiques, sono", dosePerKg: 0.004, maxDose: 0.4, frequency: "8/8h ou 12/12h", form: "comprimido", notes: "Cuidado com hipotensão. Não interromper abruptamente." },
  { name: "Guanfacina", indication: "TDAH, tiques", dosePerKg: 0.05, maxDose: 4, frequency: "1x/dia", form: "comprimido", notes: "Preferir à noite. Monitorar PA. Retirada gradual." },
  { name: "Atomoxetina", indication: "TDAH", dosePerKg: 1.2, maxDose: 100, frequency: "1x/dia ou 12/12h", form: "cápsula", notes: "Efeito completo em 4-6 semanas. Monitorar humor nas primeiras semanas." },
  { name: "Sertralina", indication: "Ansiedade, TOC, depressão", dosePerKg: 1, maxDose: 200, frequency: "1x/dia", form: "comprimido", notes: "Iniciar com metade da dose. Aumentar gradualmente. Efeito em 4-6 semanas." },
  { name: "Fluoxetina", indication: "Depressão, TOC, ansiedade", dosePerKg: 0.5, maxDose: 60, frequency: "1x/dia", liquid: { mgPer: 4, unit: "mL" }, form: "cápsula / solução oral (20mg/5mL)", notes: "Meia-vida longa — menos risco com esquecimento de dose. Cuidado com ativação." },
  { name: "Carbamazepina", indication: "Epilepsia, transtorno de humor", dosePerKg: 15, maxDose: 1200, frequency: "12/12h ou 8/8h", liquid: { mgPer: 20, unit: "mL" }, form: "comprimido / xarope (20mg/mL)", notes: "Monitorar nível sérico (4-12mcg/mL). Induz enzimas hepáticas." },
  { name: "Valproato de Sódio", indication: "Epilepsia, transtorno bipolar", dosePerKg: 20, maxDose: 3000, frequency: "12/12h ou 8/8h", liquid: { mgPer: 57.6, unit: "mL" }, form: "comprimido / xarope (57,6mg/mL)", notes: "Monitorar nível sérico (50-100mcg/mL). Hepatotoxicidade. Contraindicado em < 2 anos (uso criterioso).", reviewFlags: ["Observação diz “Contraindicado em < 2 anos (uso criterioso)”: as duas partes se contradizem. Aguarda revisão médica.", "Concentração do líquido (57,6 mg/mL): confirmar se está expressa em valproato de sódio ou em ácido valproico.", "Sem alerta de teratogenicidade nem de interações na base. Aguarda revisão médica."] },
  { name: "Lamotrigina", indication: "Epilepsia, transtorno bipolar", dosePerKg: 5, maxDose: 400, frequency: "12/12h", form: "comprimido", notes: "Titulação lenta obrigatória para evitar Stevens-Johnson. Dose varia muito com outros anticonvulsivantes." },
  { name: "Levetiracetam", indication: "Epilepsia", dosePerKg: 30, maxDose: 3000, frequency: "12/12h", liquid: { mgPer: 100, unit: "mL" }, form: "comprimido / solução oral (100mg/mL)", notes: "Monitorar comportamento (irritabilidade). Boa tolerabilidade geral." },
  { name: "Topiramato", indication: "Epilepsia, migrânea profilática", dosePerKg: 3, maxDose: 400, frequency: "12/12h", form: "comprimido / cápsula sprinkle", notes: "Titulação lenta. Risco de nefrolitíase, hiposuor, perda ponderal." },
  { name: "Clobazam", indication: "Epilepsia (add-on)", dosePerKg: 0.5, maxDose: 40, frequency: "12/12h", form: "comprimido", notes: "Tolerância pode ocorrer. Benzodiazepínico — uso criterioso." },
  { name: "Melatonina", indication: "Distúrbios do sono, TEA", dosePerKg: 0, maxDose: 5, frequency: "30 min antes de dormir", fixedDose: "0,5-5mg fixo (não por peso)", form: "comprimido / drops", notes: "Iniciar com 0,5-1mg. Aumentar conforme necessidade. Muito segura." },
  { name: "Oxcarbazepina", indication: "Epilepsia focal", dosePerKg: 20, maxDose: 2400, frequency: "12/12h", liquid: { mgPer: 60, unit: "mL" }, form: "comprimido / suspensão (60mg/mL)", notes: "Monitorar sódio sérico. Menos interações que carbamazepina." },
  { name: "Fenobarbital", indication: "Epilepsia (neonatal e em lactentes)", dosePerKg: 3, maxDose: 300, frequency: "1x/dia", liquid: { mgPer: 4, unit: "mL" }, form: "comprimido / elixir (4mg/mL)", notes: "Nível sérico alvo 15-40 mcg/mL. Sedação e alteração cognitiva a longo prazo." },
  // A apresentação em gotas tem 2,5 mg/mL e 0,1 mg por gota (nota abaixo): o
  // volume sai em gotas. Calculado como mL, saía 25 vezes maior.
  { name: "Clonazepam", indication: "Epilepsia, ansiedade, sínd. de Lennox-Gastaut", dosePerKg: 0.05, maxDose: 6, frequency: "8/8h ou 12/12h", liquid: { mgPer: 0.1, unit: "gota" }, form: "comprimido / gotas (2,5mg/mL → diluir)", notes: "Cada gota ≈ 0,1mg. Tolerância pode se desenvolver. Retirada gradual." },
  { name: "Imipramina", indication: "Enurese, depressão, TDAH", dosePerKg: 1, maxDose: 200, frequency: "1x/dia (noite) ou 12/12h", form: "comprimido", notes: "Dose máxima 5mg/kg/dia (curto prazo). ECG antes de iniciar. Cuidado em cardiopatas.", reviewFlags: ["Observação cita máximo de 5 mg/kg/dia e o teto da base é 200 mg/dia: confirmar qual limite vale."] },
  // Teto definido pelo Dr. Jadson em 22/10/2026 (antes 150 mg; a Farmacologia já usava 50 mg na enxaqueca).
  { name: "Amitriptilina", indication: "Dor neuropática, migrânea, depressão", dosePerKg: 0.5, maxDose: 50, frequency: "1x/dia (noite)", form: "comprimido", notes: "Dose máxima 3mg/kg/dia. Efeitos anticolinérgicos. ECG antes de iniciar.", reviewFlags: ["Observação cita máximo de 3 mg/kg/dia e o teto da base é 50 mg/dia: confirmar qual limite vale."] },
  { name: "Olanzapina", indication: "Psicose, mania, TEA (grave)", dosePerKg: 0.1, maxDose: 20, frequency: "1x/dia", form: "comprimido", notes: "Alto risco de ganho de peso e síndrome metabólica. Monitorar glicemia e lipídios." },
  { name: "Quetiapina", indication: "Psicose, mania, insônia (baixa dose)", dosePerKg: 2, maxDose: 800, frequency: "12/12h ou 8/8h", form: "comprimido", notes: "Dose baixa (25-50mg) para sono. Dose alta para psicose. Sedação importante." },
  { name: "Haloperidol", indication: "Psicose, tiques, agitação", dosePerKg: 0.02, maxDose: 6, frequency: "12/12h", form: "comprimido", notes: "Risco de distonia aguda e efeitos extrapiramidais. Usar com cautela em crianças." },
  { name: "Periciazina", indication: "TEA, psicose, agitação", dosePerKg: 0.2, maxDose: 15, frequency: "12/12h ou 8/8h", liquid: { mgPer: 1, unit: "mL" }, form: "comprimido / solução oral (1mg/mL)", notes: "Sedação significativa. Monitorar efeitos extrapiramidais." },
  { name: "Prometazina", indication: "Alergia, náusea, sedação", dosePerKg: 0.5, maxDose: 75, frequency: "8/8h", form: "comprimido / xarope", notes: "Contraindicado em < 2 anos (risco de apneia). Anti-histamínico sedante." },
  { name: "N-Acetilcisteína (NAC)", indication: "TEA (irritabilidade), TOC", dosePerKg: 30, maxDose: 2700, frequency: "12/12h ou 8/8h", form: "comprimido / sachê", notes: "Antioxidante. Evidências emergentes em TEA. Bem tolerado." },
  { name: "Memantina", indication: "TEA, Alzheimer precoce, TDAH grave", dosePerKg: 0.5, maxDose: 20, frequency: "12/12h", form: "comprimido", notes: "Antagonista NMDA. Titulação gradual. Bem tolerado em crianças." },
  { name: "Gabapentina", indication: "Epilepsia focal, dor neuropática", dosePerKg: 10, maxDose: 3600, frequency: "8/8h", form: "cápsula", notes: "Ajuste rápido possível. Sedação e tontura nas primeiras doses." },
  { name: "Pregabalina", indication: "Epilepsia focal, dor neuropática, ansiedade", dosePerKg: 3, maxDose: 600, frequency: "12/12h ou 8/8h", form: "cápsula", notes: "Similar à gabapentina, mais potente. Potencial de dependência." },
  { name: "Propranolol", indication: "Ansiedade de desempenho, migrânea, taquicardia", dosePerKg: 1, maxDose: 240, frequency: "8/8h ou 12/12h", form: "comprimido", notes: "Dose máxima 4mg/kg/dia. Contraindicado em asma, bloqueio AV. Monitorar FC e PA." },
  { name: "Flunarizina", indication: "Profilaxia de migrânea", dosePerKg: 0, maxDose: 10, frequency: "1x/dia (noite)", fixedDose: "5mg (< 40kg) / 10mg (≥ 40kg)", form: "cápsula", notes: "Uso por 3-6 meses. Cuidado com ganho de peso e depressão." },
  { name: "Amantadina", indication: "TDAH, fatiga cognitiva, TEA", dosePerKg: 5, maxDose: 300, frequency: "12/12h", form: "cápsula / xarope", notes: "Agonista dopaminérgico indireto. Evidências limitadas em pediatria." },
  { name: "Piracetam", indication: "Dislexia, déficits cognitivos", dosePerKg: 40, maxDose: 4800, frequency: "8/8h ou 12/12h", form: "comprimido", notes: "Nootropico. Evidências modestas. Muito bem tolerado." },
  { name: "Vigabatrina", indication: "Espasmos infantis, Sínd. West", dosePerKg: 50, maxDose: 3000, frequency: "12/12h", form: "sachê / comprimido", notes: "Déficits de campo visual (permanentes) — acompanhamento oftalmológico obrigatório." },
  { name: "Nitrazepam", indication: "Espasmos infantis, epilepsia refratária", dosePerKg: 0.3, maxDose: 10, frequency: "12/12h ou 8/8h", form: "comprimido", notes: "Benzodiazepínico. Salivação excessiva frequente. Monitorar deglutição." },
  { name: "Rufinamida", indication: "Sínd. Lennox-Gastaut (add-on)", dosePerKg: 15, maxDose: 3200, frequency: "12/12h", form: "comprimido / suspensão oral", notes: "Titular até 45mg/kg/dia se necessário. Tomar com alimentação." },
  { name: "Canabidiol (CBD)", indication: "Sínd. Dravet, Lennox-Gastaut, epilepsia refratária", dosePerKg: 5, maxDose: 1200, frequency: "12/12h", liquid: { mgPer: 100, unit: "mL" }, form: "solução oral (100mg/mL)", notes: "Dose pode ir até 20mg/kg/dia. Monitorar enzimas hepáticas. Interações com valproato e clobazam." },
  { name: "Diazepam Retal", indication: "Crise epiléptica aguda", dosePerKg: 0.5, maxDose: 20, frequency: "dose única (emergência)", form: "solução retal", notes: "Dose única para status epilepticus. Monitorar respiração. Pode repetir após 10 min se necessário." },
  { name: "Midazolam Nasal", indication: "Crise epiléptica aguda", dosePerKg: 0.2, maxDose: 10, frequency: "dose única (emergência)", form: "solução intranasal", notes: "Aplicar metade em cada narina. Monitorar respiração. Alternativa prática ao diazepam retal." },
];

export interface IntakeSchedule {
  /** Trecho da frequência a que esta divisão corresponde (ex.: "8/8h"). */
  label: string;
  timesPerDay: number;
}

/**
 * Lê as opções de frequência na ordem em que aparecem ("8/8h ou 12/12h" →
 * 3 e 2 tomadas). Antes, só a primeira opção era usada e "1x/dia ou 12/12h"
 * dividia por 2 sem dizer: a tela mostrava metade da dose como a tomada única.
 */
export function intakeSchedules(frequency: string): IntakeSchedule[] {
  const found: Array<IntakeSchedule & { index: number }> = [];
  for (const match of frequency.matchAll(/(\d+)\/(\d+)h/g)) {
    const hours = Number(match[1]);
    if (hours > 0 && hours === Number(match[2]) && 24 % hours === 0) {
      found.push({ index: match.index ?? 0, label: match[0], timesPerDay: 24 / hours });
    }
  }
  for (const match of frequency.matchAll(/(\d+)x\/dia/g)) {
    const times = Number(match[1]);
    if (times > 0) found.push({ index: match.index ?? 0, label: match[0], timesPerDay: times });
  }
  found.sort((a, b) => a.index - b.index);
  const unique = found.filter((item, i) => found.findIndex((other) => other.timesPerDay === item.timesPerDay) === i);
  return unique.length > 0
    ? unique.map(({ label, timesPerDay }) => ({ label, timesPerDay }))
    : [{ label: frequency, timesPerDay: 1 }];
}

export interface IntakeResult extends IntakeSchedule {
  dosePerIntake: number;
  volumePerIntake: number | null;
}

export interface DoseResult {
  dailyDose: number;
  cappedDailyDose: number;
  exceedsMax: boolean;
  nearMax: boolean;
  intakes: IntakeResult[];
}

/**
 * Cálculo suspenso até a revisão do Dr. Jadson (decisão dele em 28/12/2026).
 * A conferência contra bula de 28/12 achou concentração, faixa etária ou teto
 * que não conferem com a bula nestes fármacos. Nenhuma dose, concentração ou
 * teto foi alterado: o cálculo só deixa de ser exibido. Para liberar um
 * fármaco depois da revisão, basta tirar o nome desta lista.
 */
export const CALCULO_SUSPENSO_ATE_REVISAO_DO_DR: Readonly<Record<string, string>> = {
  Periciazina:
    "A concentração do líquido na base (1 mg/mL) não confere com a bula do Neuleptil (1% = 10 mg/mL; 4% = 40 mg/mL).",
  Fenobarbital:
    "A concentração do líquido na base (4 mg/mL) não confere com a bula do Gardenal gotas (40 mg/mL; 1 gota = 1 mg).",
  "Diazepam Retal":
    "A base usa 0,5 mg/kg em qualquer idade; a bula dá 0,5 mg/kg de 2 a 5 anos, 0,3 mg/kg de 6 a 11 e 0,2 mg/kg a partir de 12, com segunda dose 4 a 12 h depois.",
  Carbamazepina:
    "O teto da base (1200 mg/dia) passa do limite da bula: 1000 mg/dia dos 6 aos 15 anos e 35 mg/kg/dia abaixo de 6 anos.",
  Imipramina:
    "O teto da base (200 mg/dia) passa do limite da bula na enurese: 50 mg abaixo de 12 anos, 75 mg a partir de 12 e no máximo 2,5 mg/kg/dia.",
  Amantadina:
    "O teto da base (300 mg/dia) passa do limite da bula de 1 a 9 anos (150 mg/dia).",
  Clobazam:
    "O teto da base (40 mg/dia) passa do limite da bula até 30 kg (20 mg/dia).",
  Lamotrigina:
    "A base não separa o uso com valproato; a bula limita a 1 a 5 mg/kg/dia (máximo 200 mg/dia) com valproato.",
  Nitrazepam:
    "A bula brasileira contraindica o uso em pediatria.",
};

/** Motivo da suspensão do cálculo, ou null quando o fármaco está liberado. */
export function medicationSuspension(med: MedDose): string | null {
  return Object.prototype.hasOwnProperty.call(CALCULO_SUSPENSO_ATE_REVISAO_DO_DR, med.name)
    ? CALCULO_SUSPENSO_ATE_REVISAO_DO_DR[med.name]
    : null;
}

export function calcResult(weight: number, med: MedDose): DoseResult | null {
  if (med.fixedDose) return null;
  if (medicationSuspension(med)) return null;
  const dailyDose = weight * med.dosePerKg;
  const cappedDailyDose = Math.min(dailyDose, med.maxDose);
  const intakes = intakeSchedules(med.frequency).map((schedule) => {
    const dosePerIntake = cappedDailyDose / schedule.timesPerDay;
    return {
      ...schedule,
      dosePerIntake,
      volumePerIntake: med.liquid ? dosePerIntake / med.liquid.mgPer : null,
    };
  });
  return {
    dailyDose,
    cappedDailyDose,
    exceedsMax: dailyDose > med.maxDose,
    nearMax: dailyDose > med.maxDose * 0.85,
    intakes,
  };
}

/**
 * Número em pt-BR com precisão proporcional ao valor. Com uma casa fixa, doses
 * abaixo de 0,05 mg saíam "0,0" e a tomada de 0,05 mg aparecia igual à diária.
 */
export function formatDose(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const options: Intl.NumberFormatOptions = abs === 0
    ? { maximumFractionDigits: 0 }
    : abs < 1
      ? { maximumSignificantDigits: 2 }
      : abs < 10
        ? { maximumFractionDigits: 2 }
        : { maximumFractionDigits: 1 };
  return new Intl.NumberFormat("pt-BR", options).format(value);
}

export function liquidUnitLabel(unit: LiquidUnit, value: number): string {
  if (unit === "mL") return "mL";
  return value === 1 ? "gota" : "gotas";
}

export type WeightInput =
  | { ok: true; kg: number }
  | { ok: false; reason: "vazio" | "invalido" | "fora_da_faixa" };

/** Aceita vírgula decimal e recusa peso fora de (0, 150] kg em vez de calcular. */
export function parseWeight(raw: string): WeightInput {
  const text = raw.trim().replace(",", ".");
  if (!text) return { ok: false, reason: "vazio" };
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, reason: "invalido" };
  const kg = Number(text);
  if (!Number.isFinite(kg) || kg <= 0) return { ok: false, reason: "invalido" };
  if (kg > WEIGHT_MAX_KG) return { ok: false, reason: "fora_da_faixa" };
  return { ok: true, kg };
}

function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

/** Busca por nome/indicação, sem exigir acento. Lista vazia = nenhum encontrado. */
export function filterMedications(search: string): MedDose[] {
  const q = normalizeSearch(search);
  if (!q) return medications;
  return medications.filter(
    (m) =>
      normalizeSearch(m.name).includes(q) ||
      normalizeSearch(m.indication).includes(q),
  );
}

/**
 * Transparência do cálculo (item 19, dossiê 11/12/2026): o resultado passa
 * a declarar o mg/kg/dia usado, se o teto foi aplicado e como os valores
 * exibidos são arredondados. Nenhuma dose/regra muda — só a explicação.
 * O cálculo interno usa o valor exato; formatDose arredonda só na exibição
 * (até 1 casa decimal a partir de 10 mg, mais casas em doses pequenas,
 * para dose pequena não virar "0,0").
 */
export function doseCalculationSummary(
  weightKg: number,
  med: MedDose,
  result: DoseResult,
): string[] {
  const lines = [
    `Cálculo: ${formatDose(med.dosePerKg)} mg/kg/dia × ${formatDose(weightKg)} kg = ${formatDose(result.dailyDose)} mg/dia.`,
  ];
  if (result.exceedsMax) {
    lines.push(
      `Teto aplicado: máximo de ${formatDose(med.maxDose)} mg/dia — a dose calculada (${formatDose(result.dailyDose)} mg/dia) excede o teto, então a dose a usar é o teto.`,
    );
  } else {
    lines.push(
      `Teto de ${formatDose(med.maxDose)} mg/dia não atingido — a dose a usar é a dose calculada.`,
    );
  }
  if (Number.isFinite(weightKg) && weightKg > 0) {
    lines.push(
      `Teto em mg/kg: ${formatDose(med.maxDose)} mg/dia equivalem a ${formatDose(maxDosePerKg(med, weightKg))} mg/kg/dia neste peso.`,
    );
  }
  lines.push(
    "Arredondamento: os valores exibidos são arredondados só para leitura (até 1 casa decimal a partir de 10 mg; mais casas em doses pequenas); o volume em mL aparece arredondado a 0,1 mL. O cálculo e a divisão por tomada usam o valor exato, sem arredondar antes.",
  );
  return lines;
}

// ── Travas estruturais (dossiê 11/12/2026, P0 item 4) ─────────────────────
// Nada aqui muda dose, faixa ou teto. São travas de uso: idade obrigatória,
// restrição de idade que a própria base já declara, volume legível e teto
// expresso também em mg/kg/dia.

export type AgeUnit = "anos" | "meses";
export const AGE_MAX_YEARS = 25;

export type AgeInput =
  | { ok: true; years: number }
  | { ok: false; reason: "vazio" | "invalido" | "fora_da_faixa" };

/** Idade obrigatória para calcular. Aceita vírgula; meses viram anos. */
export function parseAge(raw: string, unit: AgeUnit): AgeInput {
  const text = raw.trim().replace(",", ".");
  if (!text) return { ok: false, reason: "vazio" };
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, reason: "invalido" };
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) return { ok: false, reason: "invalido" };
  const years = unit === "meses" ? value / 12 : value;
  if (years > AGE_MAX_YEARS) return { ok: false, reason: "fora_da_faixa" };
  return { ok: true, years };
}

/**
 * Idade mínima que a observação do fármaco já declara ("< 2 anos",
 * "<6 anos", "menores de 2 anos"). Lê a base; não cria regra nova.
 */
export function ageRestrictionYears(med: MedDose): number | null {
  const match = med.notes.match(/(?:<\s*|menores de\s+)(\d+(?:[.,]\d+)?)\s*anos/i);
  return match ? Number(match[1].replace(",", ".")) : null;
}

export interface AgeLock {
  blocked: boolean;
  minYears: number | null;
}

/** Bloqueia o resultado quando a idade é menor que a restrição da própria base. */
export function ageLock(med: MedDose, ageYears: number): AgeLock {
  const minYears = ageRestrictionYears(med);
  return { blocked: minYears !== null && ageYears < minYears, minYears };
}

/** Volume em mL arredondado a 0,1 mL para leitura; gotas ficam como estão. */
export function roundVolumeForDisplay(volume: number, unit: LiquidUnit): number {
  if (unit !== "mL" || !Number.isFinite(volume)) return volume;
  return Math.round(volume * 10) / 10;
}

/** O teto da base (mg/dia) expresso em mg/kg/dia para o peso informado. */
export function maxDosePerKg(med: MedDose, weightKg: number): number {
  return weightKg > 0 ? med.maxDose / weightKg : Number.NaN;
}

const DOSE_KIND_LABEL: Record<DoseKind, string> = {
  inicial: "dose inicial",
  manutencao: "dose de manutenção",
  titulacao: "dose de titulação",
};

export function doseKindLabel(med: MedDose): string {
  return med.doseKind
    ? DOSE_KIND_LABEL[med.doseKind]
    : "não especificado na base (inicial, manutenção ou titulação), em revisão";
}

export function formatAgeYears(years: number): string {
  if (years < 1) {
    const months = Math.round(years * 12 * 10) / 10;
    return `${formatDose(months)} ${months === 1 ? "mês" : "meses"}`;
  }
  const rounded = Math.round(years * 10) / 10;
  return `${formatDose(rounded)} ${rounded === 1 ? "ano" : "anos"}`;
}
