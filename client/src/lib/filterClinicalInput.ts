/** Entrada de navegação; não define normas nem diagnósticos. */
import { searchSynonymGroups } from "@/data/scaleSearchAliases";
import { approximateCorrectedMonths, parseGestationalWeeks } from "@shared/correctedAge";
export interface ExactFilterAge { years: string; months: string }
export interface FilterAgeBand { id: string; label: string; min: number; max: number }
export interface ResolvedFilterAge {
  status: "unspecified" | "exact" | "band" | "invalid";
  ageMonths: number | null;
  ageBand: { min: number; max: number } | null;
  label: string;
  message: string;
}
interface Complaint { id: string; label: string; parentHint?: string }
// Domínio de entrada do filtro, não é norma nem faixa de elegibilidade.
export const MAX_FILTER_MONTHS = 239;
const EMPTY: ResolvedFilterAge = {
  status: "unspecified", ageMonths: null, ageBand: null,
  label: "idade não especificada", message: "Informe a idade exata ou escolha uma faixa etária.",
};
const invalidAge = (message = `Confira a idade: use anos completos e meses de 0 a 11, até ${FILTER_AGE_MAX_LABEL}.`): ResolvedFilterAge => ({
  ...EMPTY, status: "invalid", label: "idade a conferir", message,
});
export function formatFilterAge(months: number): string {
  const years = Math.floor(months / 12), rest = months % 12;
  const y = `${years} ${years === 1 ? "ano" : "anos"}`;
  const m = `${rest} ${rest === 1 ? "mês" : "meses"}`;
  return !years ? m : !rest ? y : `${y} e ${m}`;
}
export const FILTER_AGE_MAX_LABEL = formatFilterAge(MAX_FILTER_MONTHS);
const exactAge = (months: number): ResolvedFilterAge => ({
  status: "exact", ageMonths: months, ageBand: null,
  label: formatFilterAge(months), message: "Idade exata aplicada a todos os resultados.",
});
/** Vazio não é zero; nunca corrige ou limita silenciosamente um valor inválido. */
export function parseExactFilterAge(input?: ExactFilterAge): ResolvedFilterAge {
  if (!input || (!input.years.trim() && !input.months.trim())) return { ...EMPTY };
  const years = input.years.trim(), months = input.months.trim();
  if (![years, months].every((part) => part === "" || /^\d{1,3}$/.test(part))) return invalidAge();
  const total = Number(years || 0) * 12 + Number(months || 0);
  if (Number(months || 0) > 11 || total > MAX_FILTER_MONTHS) return invalidAge();
  return exactAge(total);
}
/** Idades compostas são somadas, não truncadas para a parcela de meses. */
export function parseFilterSearchAge(query: string): ResolvedFilterAge {
  const text = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // "a" ou "aos" separado do primeiro número pode indicar intervalo etário,
  // não abreviação de anos. Falha fechado; preserva 5a6m e 5 anos e 6 meses.
  if (/(?<![\w.,])\d+(?:[.,]\d+)?\s+a(?:os)?\s*\d+(?:[.,]\d+)?\s*(?:anos?|a|meses|mes|m)(?![a-z0-9])/.test(text)) {
    return invalidAge("A busca contém uma faixa ou idade ambígua. Escolha uma faixa nos botões ou informe a idade exata.");
  }
  const matches = [...text.matchAll(/(?<![\w.,])([+-]?\d+(?:[.,]\d+)?)\s*(anos?|a)(?:\s*(?:e\s*)?([+-]?\d+(?:[.,]\d+)?)\s*(?:meses|mes|m))?(?![a-z0-9])|(?<![\w.,])([+-]?\d+(?:[.,]\d+)?)\s*(?:meses|mes|m)(?![a-z0-9])/g)];
  if (!matches.length) return { ...EMPTY };
  if (matches.length !== 1) return invalidAge("Há mais de uma idade na busca. Informe uma única idade nos campos próprios.");
  const match = matches[0];
  if (/\d\s*(?:[-–—/]|aos|ate|ou|e)\s*$/.test(text.slice(0, match.index))) {
    return invalidAge("A busca contém uma faixa ou idade ambígua. Escolha uma faixa nos botões ou informe a idade exata.");
  }
  const yearText = match[1], monthText = match[3] ?? match[4];
  const years = yearText ? Number(yearText.replace(",", ".")) : 0;
  const months = monthText ? Number(monthText.replace(",", ".")) : 0;
  const total = years * 12 + months;
  if ([yearText, monthText].some((part) => part?.startsWith("-") || part?.startsWith("+")) ||
      !Number.isInteger(months) || (match[3] !== undefined && (months > 11 || !Number.isInteger(years))) ||
      !Number.isInteger(total) || total < 0 || total > MAX_FILTER_MONTHS) return invalidAge();
  return exactAge(total);
}
/** Autoridade única de idade para motor, pódio, complementos e exportações. */
export function resolveFilterAge(fields: ExactFilterAge | undefined, selectedBand: string | null,
  query: string, bands: readonly FilterAgeBand[]): ResolvedFilterAge {
  const entered = parseExactFilterAge(fields);
  if (entered.status === "exact") {
    // Campos e texto com idades exatas DIFERENTES: mostrar as duas e pedir
    // escolha — nunca sobrescrever uma com a outra em silêncio.
    const searchedOnly = parseFilterSearchAge(query);
    if (searchedOnly.status === "exact" && searchedOnly.ageMonths !== entered.ageMonths) {
      return invalidAge(`A idade dos campos (${entered.label}) difere da idade do texto da busca (${searchedOnly.label}). Confira e deixe uma só idade.`);
    }
    return entered;
  }
  if (entered.status !== "unspecified") return entered;
  const searched = parseFilterSearchAge(query);
  if (searched.status === "invalid") return searched;
  const band = bands.find((candidate) => candidate.id === selectedBand);
  if (searched.status === "exact") {
    if (band && (searched.ageMonths! < band.min || searched.ageMonths! > band.max)) {
      return invalidAge("A idade da busca não pertence à faixa selecionada. Corrija a busca ou informe a idade nos campos próprios.");
    }
    return searched;
  }
  if (!band) return { ...EMPTY };
  return { status: "band", ageMonths: Math.round((band.min + band.max) / 2),
    ageBand: { min: band.min, max: band.max }, label: band.label,
    message: "Busca por faixa: alguns instrumentos atendem apenas parte dela. Confirme a idade exata antes de aplicar." };
}
/**
 * Idade corrigida no Filtro (lacuna 4, VITE_IDADE_CORRIGIDA desligada por
 * padrão). Só age sobre idade EXATA menor que 24 meses e semanas < 37; o
 * resultado continua "exact" e passa a ser a idade usada na elegibilidade,
 * mostrando sempre as duas idades. Não cria corte nem norma: só desloca a
 * idade de navegação. Semanas inválidas falham fechado (idade a conferir).
 */
export function applyCorrectedFilterAge(resolved: ResolvedFilterAge, weeksText: string): ResolvedFilterAge {
  const weeks = parseGestationalWeeks(weeksText);
  if (weeks === "invalid") {
    return invalidAge("Confira as semanas de gestação ao nascer: número inteiro entre 22 e 42, ou deixe em branco.");
  }
  if (resolved.status !== "exact" || resolved.ageMonths === null || weeks === null) return resolved;
  const corrected = approximateCorrectedMonths(resolved.ageMonths, weeks);
  if (corrected === null) return resolved;
  return {
    status: "exact",
    ageMonths: corrected,
    ageBand: null,
    label: `${formatFilterAge(corrected)} (idade corrigida)`,
    message: `Idade cronológica ${formatFilterAge(resolved.ageMonths)}; nasceu com ${weeks} semanas. A idade corrigida aproximada (desconta as semanas que faltaram para 40) é a usada nos resultados até os 24 meses. Confira com a data de nascimento.`,
  };
}

/** Vocabulário de navegação, sem converter sintomas em diagnósticos. */
export const COMPLAINT_SEARCH_TERMS: Readonly<Record<string, readonly string[]>> = {
  atraso: ["desenvolvimento", "marcos", "bebe", "lactente", "prematuro"],
  tea: ["autismo", "autista", "espectro autista", "mchat", "m-chat"],
  tdah: ["adhd", "atencao", "hiperatividade", "impulsividade", "desatencao", "desatento"],
  linguagem: ["fala", "comunicacao", "fonologia", "vocabulario", "fala pouco"],
  "altas-habilidades": ["altas habilidades", "super inteligente", "superinteligente", "superdotado", "superdotada", "superdotacao", "ahsd", "ah/sd", "talentoso", "talentosa", "genio", "muito inteligente", "aprende muito rapido", "precoce", "dupla excepcionalidade"],
  aprendizagem: ["escola", "escolar", "leitura", "escrita", "dislexia", "matematica"],
  ansiedade: ["medo", "panico", "fobia", "preocupacao"],
  depressao: ["humor", "tristeza", "depressivo", "desanimo"],
  comportamento: ["conduta", "oposicao", "agressividade", "irritabilidade", "desregulacao", "birras"],
  sono: ["dormir", "dorme", "insonia", "ronco", "despertares"],
  epilepsia: ["crise", "convulsao", "convulsoes"],
  pc: ["paralisia cerebral", "espasticidade"],
  motor: ["coordenacao", "motricidade", "motor fino", "motor grosso"],
  sensorial: ["sensorial", "integracao sensorial", "hipersensibilidade"],
  suicidio: ["suicidio", "autolesao", "ideacao suicida"],
  efeitos: ["medicacao", "remedio", "efeito colateral", "efeitos adversos", "tolerabilidade", "adesao"],
  alimentacao: ["seletividade alimentar", "recusa alimentar", "engasgo", "disfagia"],
  dor: ["cefaleia", "dor de cabeca", "enxaqueca"],
  tiques: ["tique", "tourette"],
  toc: ["obsessoes", "compulsoes", "rituais"],
  cognicao: ["memoria", "raciocinio", "funcao executiva", "funcoes executivas"],
  funcionalidade: ["habilidades adaptativas", "participacao"],
  autonomia: ["autocuidado", "vida diaria", "avds"],
  evolucao: ["reavaliacao", "seguimento", "evolucao"],
};
function normalizedWords(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
/**
 * Vocabulário ÚNICO de navegação por queixa: id, rótulo, termos de navegação e
 * os grupos de sinônimos leigos/clínicos da busca (scaleSearchAliases), para
 * que "não para quieto" leve ao mesmo lugar na busca e na inferência.
 */
function complaintTerms(complaint: Complaint): readonly string[] {
  return [complaint.id, complaint.label, ...(COMPLAINT_SEARCH_TERMS[complaint.id] ?? []), ...(searchSynonymGroups[complaint.id] ?? [])];
}
interface ComplaintOccurrence { id: string; term: string; start: number }

/**
 * Ocorrências de termos de queixa no texto, por expressão INTEIRA (nunca
 * substring), da expressão mais longa para a mais curta, consumindo o trecho
 * casado: "dor de barriga" (ansiedade) não deixa "dor" (cefaleia) casar por
 * cima. `start` é o índice do termo no texto normalizado.
 */
function findComplaintOccurrences(query: string, complaints: readonly Complaint[]): { text: string; occurrences: ComplaintOccurrence[] } {
  const text = normalizedWords(query);
  if (text.length < 2) return { text, occurrences: [] };
  const candidates: Array<{ id: string; term: string }> = [];
  for (const complaint of complaints) {
    for (const raw of complaintTerms(complaint)) {
      const term = normalizedWords(raw);
      if (term) candidates.push({ id: complaint.id, term });
    }
  }
  candidates.sort((a, b) => b.term.length - a.term.length || a.term.localeCompare(b.term));
  let masked = ` ${text} `;
  const occurrences: ComplaintOccurrence[] = [];
  for (const { id, term } of candidates) {
    const needle = ` ${term} `;
    let at = masked.indexOf(needle);
    while (at !== -1) {
      occurrences.push({ id, term, start: at });
      // Mantém as bordas de palavra: o trecho vira espaços do mesmo tamanho.
      masked = `${masked.slice(0, at + 1)}${" ".repeat(term.length)}${masked.slice(at + 1 + term.length)}`;
      at = masked.indexOf(needle);
    }
  }
  occurrences.sort((a, b) => a.start - b.start);
  return { text, occurrences };
}

// ─────────────────── Polaridade da menção (texto livre) ───────────────────
// A pessoa escreve "não tem convulsões", "teve quando bebê", "pai tem TDAH",
// "será que é autismo?" — a menção existe, mas NÃO é queixa atual da criança.
// Técnica do leitor conservador do relatório (filterReportInput): análise
// por cláusula; a pista (negação, familiar) é consumida pela primeira menção
// seguinte na cláusula — "mãe tem depressão e o bebê não dorme" não apaga o
// sono da criança. Só a menção PRESENTE entra sozinha no contexto do motor.
export type ComplaintMentionStatus = "present" | "negated" | "past" | "family" | "uncertain";
export interface ComplaintMention {
  id: string;
  label: string;
  status: ComplaintMentionStatus;
  /** O que foi entendido, em linguagem simples, para mostrar a quem busca. */
  explanation: string;
}
const MENTION_EXPLANATIONS: Record<ComplaintMentionStatus, string> = {
  present: "mencionado como atual — entrou na busca",
  negated: "foi negado no texto — não entrou na busca",
  past: "foi mencionado como passado — não entrou na busca",
  family: "foi mencionado de um familiar — não entrou na busca da criança",
  uncertain: "apareceu como dúvida ou suspeita — precisa da sua confirmação para entrar",
};
const CLAUSE_SEPARATORS = /[,;.!?:]|\s+(?:mas|porem|contudo)\s+/g;
/** Cabeçalho de histórico governa a LISTA inteira da cláusula ("histórico
 * familiar: depressão e ansiedade"); já "pai tem X" se liga só à primeira
 * menção seguinte. */
const FAMILY_HEADER_PATTERNS = [/historico familiar|historia familiar|na familia/g];
const FAMILY_PATTERNS = [
  /(?:mae|pai|irmao|irma|avo|avos|tio|tia|primo|prima)\s+(?:\w+\s+){0,2}?(?:tem|teve|tinha|com|sofre|apresenta|diagnosticad\w*)/g,
];
const NEGATION_PATTERNS = [
  /nao tem|nao apresenta|nao ha|nao teve|nao refere|nao possui|nao faz|nao ocorre|nunca|nega\b|negam\b|ausencia de|\bsem\b/g,
];
// Passado exige DISTÂNCIA temporal, não o verbo "teve": "teve uma convulsão"
// é a queixa da consulta (o leitor do relatório também o trata como sinal
// presente). Valem o imperfeito habitual (tinha/apresentava) e marcadores
// explícitos de época (quando bebê, na infância, no passado, resolvido…).
const PAST_PATTERNS = [
  /tinha|apresentava|antigamente|no passado|na infancia|quando (?:bebe|crianca|pequeno|menor)|resolvid\w*/g,
];
const CLAUSE_PAST_MARKERS = /quando (?:bebe|crianca|pequeno|menor)|na infancia|no passado|antigamente|no ano passado|no (?:primeiro|segundo|terceiro) ano|resolvid\w*|ja passou|foi prematuro/;
const PAST_SUFFIX = /quando (?:bebe|crianca|pequeno|menor)|na infancia|no passado|no ano passado|resolvid\w*|ja passou/;
const UNCERTAIN_PATTERN = /sera que|suspeita|talvez|possivel|investigar|descartar|duvida|hipotese|pode ser/;
/** Âncoras de presente que encerram o alcance de uma pista de passado. */
const PRESENT_ANCHORS = /\b(?:tem|apresenta|esta|hoje|agora|atualmente)\b/;
/** Novo sujeito (a criança) encerra o alcance da pista de familiar:
 * "mãe tem depressão e o bebê não dorme" — o sono é do bebê. */
const FAMILY_SUBJECT_RESET = /\b(?:o bebe|a bebe|ele|ela|o menino|a menina|o filho|a filha|meu filho|minha filha)\b/;

function clauseRange(text: string, at: number): { start: number; end: number } {
  let start = 0, end = text.length;
  for (const match of text.matchAll(CLAUSE_SEPARATORS)) {
    const sepStart = match.index, sepEnd = sepStart + match[0].length;
    // "histórico familiar: depressão e ansiedade" — os dois pontos ABREM a
    // lista do histórico; não quebram a cláusula que a pista familiar governa.
    if (match[0].startsWith(":") && /historico familiar|historia familiar/.test(text.slice(start, sepStart))) continue;
    if (sepEnd <= at) start = Math.max(start, sepEnd);
    if (sepStart >= at) { end = Math.min(end, sepStart); break; }
  }
  return { start, end };
}
/** Última pista do padrão no prefixo; devolve o fim da pista ou -1. */
function lastCueEnd(patterns: readonly RegExp[], prefix: string): number {
  let end = -1;
  for (const pattern of patterns) {
    for (const match of prefix.matchAll(pattern)) end = Math.max(end, match.index + match[0].length);
  }
  return end;
}
/** A pista vale para a PRIMEIRA menção seguinte na cláusula; uma menção de
 * OUTRA queixa no meio a consome (a mesma queixa pode ter vários termos na
 * mesma frase: "não apresenta atraso no desenvolvimento"). */
function cueConsumed(cueEnd: number, occurrence: ComplaintOccurrence, all: readonly ComplaintOccurrence[]): boolean {
  return all.some((other) => other.id !== occurrence.id && other.start >= cueEnd - 1 && other.start < occurrence.start);
}

function classifyOccurrence(text: string, occurrence: ComplaintOccurrence, all: readonly ComplaintOccurrence[]): ComplaintMentionStatus {
  // Negação que faz parte do próprio descritor é descrição POSITIVA do
  // comportamento atual: "não para quieto", "não fala", "sem amigos".
  if (/^(?:nao|ainda nao|sem)\s/.test(occurrence.term) || occurrence.term === "nao") return "present";
  const { start, end } = clauseRange(text, occurrence.start);
  const prefix = text.slice(start, occurrence.start);
  const suffix = text.slice(occurrence.start + occurrence.term.length, end);

  if (lastCueEnd(FAMILY_HEADER_PATTERNS, prefix) !== -1) return "family";
  const familyEnd = lastCueEnd(FAMILY_PATTERNS, prefix);
  if (familyEnd !== -1 && !cueConsumed(familyEnd, occurrence, all)
    && !FAMILY_SUBJECT_RESET.test(text.slice(start + familyEnd, occurrence.start))) return "family";

  // "ausência de tiques": o termo "ausência" (crise de ausência) aqui é a
  // própria construção de negação do termo seguinte, não uma crise.
  if (occurrence.term === "ausencia" && /^ de\b/.test(suffix)) return "negated";
  const negationEnd = lastCueEnd(NEGATION_PATTERNS, prefix);
  if (negationEnd !== -1 && !cueConsumed(negationEnd, occurrence, all)) return "negated";

  const clause = text.slice(start, end);
  if (CLAUSE_PAST_MARKERS.test(clause) && !PRESENT_ANCHORS.test(prefix)) return "past";
  const pastEnd = lastCueEnd(PAST_PATTERNS, prefix);
  if (pastEnd !== -1) {
    const between = text.slice(start + pastEnd, occurrence.start);
    if (!PRESENT_ANCHORS.test(between)) return "past";
  } else if (/\bfoi\s*$/.test(prefix) || PAST_SUFFIX.test(suffix)) {
    return "past";
  }

  if (UNCERTAIN_PATTERN.test(prefix) || UNCERTAIN_PATTERN.test(occurrence.term) || UNCERTAIN_PATTERN.test(suffix) || text.slice(start, end).includes("?")) {
    return "uncertain";
  }
  return "present";
}

const STATUS_PRECEDENCE: readonly ComplaintMentionStatus[] = ["family", "negated", "past", "uncertain"];

/**
 * O que o texto livre diz de cada queixa, com a polaridade da menção.
 * Uma menção PRESENTE da queixa vence qualquer outra menção dela.
 */
export function analyzeComplaintMentions(query: string, complaints: readonly Complaint[]): ComplaintMention[] {
  const { text, occurrences } = findComplaintOccurrences(query, complaints);
  if (!occurrences.length) return [];
  const byComplaint = new Map<string, ComplaintMentionStatus[]>();
  for (const occurrence of occurrences) {
    const status = classifyOccurrence(text, occurrence, occurrences);
    const list = byComplaint.get(occurrence.id) ?? [];
    list.push(status);
    byComplaint.set(occurrence.id, list);
  }
  return complaints.flatMap((complaint) => {
    const statuses = byComplaint.get(complaint.id);
    if (!statuses) return [];
    const status = statuses.includes("present")
      ? "present"
      : STATUS_PRECEDENCE.find((candidate) => statuses.includes(candidate)) ?? "uncertain";
    return [{ id: complaint.id, label: complaint.label, status, explanation: MENTION_EXPLANATIONS[status] }];
  });
}

/**
 * Infere queixas do texto livre: só menções PRESENTES entram sozinhas.
 * Negado, passado, histórico familiar e incerto NÃO viram queixa da criança —
 * ficam visíveis em analyzeComplaintMentions para explicação/confirmação.
 * A ordem de saída segue a lista de queixas, não a ordem do texto.
 */
export function inferComplaintIds(query: string, complaints: readonly Complaint[]): string[] {
  return analyzeComplaintMentions(query, complaints)
    .filter((mention) => mention.status === "present")
    .map((mention) => mention.id);
}
export function expandComplaintSearch(query: string, complaints: readonly Complaint[]): string {
  return [query, ...inferComplaintIds(query, complaints).flatMap((id) => [id, ...(COMPLAINT_SEARCH_TERMS[id] ?? [])])].join(" ");
}
/** Busca visual independente; mantém selecionadas visíveis, sem selecionar automaticamente. */
export function filterComplaintOptions<T extends Complaint>(complaints: readonly T[], query: string, selected: readonly string[]): T[] {
  const tokens = normalizedWords(query).split(" ").filter(Boolean);
  return complaints.filter((complaint) => {
    if (selected.includes(complaint.id) || !tokens.length) return true;
    const words = normalizedWords([...complaintTerms(complaint), complaint.parentHint ?? ""].join(" ")).split(" ");
    return tokens.every((token) => words.some((word) => token.length < 3 ? word === token : word.startsWith(token)));
  });
}

// ─────────────────────── Intenção de busca (texto livre) ───────────────────────
// A pessoa escreve como fala: "menino 5 anos não fala, pais, 10 min". A idade
// e a queixa já são lidas acima; aqui se reconhecem respondente, tempo
// disponível, finalidade, comunicação e alfabetização. NADA é aplicado
// automaticamente: a UI mostra o que entendeu e a pessoa confirma com um
// toque — respondente é vínculo clínico obrigatório, nunca um palpite.
export type FilterQueryRespondent = "pais" | "professor" | "autoaplicavel" | "teste_direto_crianca" | "clinico";
export interface FilterQueryIntent {
  respondent: FilterQueryRespondent | null;
  timeBudgetMinutes: number | null;
  assessmentType: "diagnostic" | "monitoring" | null;
  communication: "verbal" | "nonverbal" | null;
  literacy: "literate" | "preliterate" | null;
}
const EMPTY_INTENT: FilterQueryIntent = {
  respondent: null, timeBudgetMinutes: null, assessmentType: null, communication: null, literacy: null,
};
const RESPONDENT_PATTERNS: Array<[FilterQueryRespondent, RegExp]> = [
  ["teste_direto_crianca", /\b(teste direto|testes diretos|direto com a crianca|aplicar na crianca|com a crianca)\b/],
  ["autoaplicavel", /\b(autoaplicavel|autoaplicavei|autorrelato|auto relato|autoquestionario|ele mesmo|ela mesma|o proprio|a propria|adolescente responde|responde sozinh[oa])\b/],
  ["professor", /\b(professor|professora|professores|escola|creche|educador|educadora|coordenacao pedagogica)\b/],
  ["pais", /\b(pais|mae|pai|cuidador|cuidadora|cuidadores|familia|responsavel|responsaveis|avo|avos)\b/],
  ["clinico", /\b(observacao clinica|entrevista clinica|clinico|medico|no consultorio|em consulta)\b/],
];
export function parseFilterQueryIntent(query: string): FilterQueryIntent {
  const text = ` ${normalizedWords(query)} `;
  if (text.trim().length < 2) return { ...EMPTY_INTENT };
  const intent: FilterQueryIntent = { ...EMPTY_INTENT };
  for (const [respondent, pattern] of RESPONDENT_PATTERNS) {
    if (pattern.test(text)) { intent.respondent = respondent; break; }
  }
  // Tempo: "10 min", "10 minutos", "até 15 min", "em 5 minutos". Ignora
  // números que fazem parte de idade ("5 anos"/"18 meses") por exigir a
  // unidade "min". "rápido/rápida/breve" sugere 5 min.
  const time = text.match(/(?<![\d])(\d{1,3})\s*(?:min|mins|minutos|minuto)\b/);
  if (time) {
    const minutes = Number(time[1]);
    if (minutes >= 1 && minutes <= 180) intent.timeBudgetMinutes = minutes;
  } else if (/\b(rapid[oa]|breve|curt[oa]|rapidinho)\b/.test(text)) {
    intent.timeBudgetMinutes = 5;
  }
  if (/\b(monitor\w*|acompanhamento|seguimento|evolucao|evolutivo|reavaliacao|retorno|resposta ao tratamento|follow up)\b/.test(text)) {
    intent.assessmentType = "monitoring";
  } else if (/\b(diagnostic[oa]|confirmar|confirmacao|avaliacao completa|padrao ouro)\b/.test(text)) {
    intent.assessmentType = "diagnostic";
  }
  if (/\b(nao verbal|nao fala|sem fala|nao falante|nao vocaliza|ainda nao fala)\b/.test(text)) intent.communication = "nonverbal";
  else if (/\b(verbal|fala bem|ja fala)\b/.test(text) && !/\bnao verbal\b/.test(text)) intent.communication = "verbal";
  if (/\b(nao alfabetizad[oa]|pre alfabetizad[oa]|nao le|nao sabe ler|ainda nao le)\b/.test(text)) intent.literacy = "preliterate";
  else if (/\b(alfabetizad[oa]|ja le|le bem|sabe ler)\b/.test(text)) intent.literacy = "literate";
  return intent;
}

/** Same minute limits for the shareable URL and private tab state. */
export function normalizeFilterTimeBudget(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 180
    ? value : undefined;
}
