/**
 * Estado do Filtro Clínico na URL (deep-link compartilhável).
 *
 * Um colega recebe `#/filtro?idade=5a6m&queixas=tea,linguagem&resp=pais` e
 * abre os mesmos filtros estruturados. O texto livre não é compartilhado. Regras:
 *  - Só chaves próprias (FILTER_URL_KEYS) são lidas/escritas; `autoral` (aba)
 *    e `mode=flash` ficam intactos.
 *  - Leitura aceita a query no hash (`#/filtro?...`) e na query real
 *    (`/?...#/filtro`), como readRouteParam.
 *  - Escrita usa replaceState (sem empilhar histórico nem disparar rota).
 *  - Texto livre pode conter dados de paciente: `q` é somente de entrada,
 *    por compatibilidade; nunca é serializado e é removido na próxima escrita.
 *    A URL gerada contém apenas os filtros estruturados do aplicativo.
 *  - Outros valores inválidos são ignorados por campo. A idade explícita
 *    inválida bloqueia recomendações em vez de usar idade ausente/anterior.
 */

import { normalizeFilterTimeBudget, parseExactFilterAge, type ExactFilterAge } from "./filterClinicalInput";

export const FILTER_URL_KEYS = ["q", "queixas", "faixa", "idade", "resp", "com", "alf", "tipo", "sinais", "tempo"] as const;
export type FilterUrlKey = (typeof FILTER_URL_KEYS)[number];
export const FILTER_URL_MIRRORED_EVENT = "neuroped:filter-url-mirrored";

/** Aba visual não pertence ao perfil clínico. */
export function filterUrlProfileKey(href: string): string {
  const params = currentFilterUrlParams(href);
  const profile = new URLSearchParams();
  for (const key of [...FILTER_URL_KEYS, "mode"]) {
    if (params.has(key)) profile.set(key, params.get(key) ?? "");
  }
  return profile.toString();
}


export const FILTER_URL_RESPONDENTS = ["pais", "professor", "clinico", "autoaplicavel", "teste_direto_crianca"] as const;
export type FilterUrlRespondent = (typeof FILTER_URL_RESPONDENTS)[number];

export interface FilterUrlState {
  /** Alguma chave própria estava presente e válida. */
  present: boolean;
  search?: string;
  queixas?: string[];
  ageBand?: string;
  exactAge?: ExactFilterAge;
  respondente?: FilterUrlRespondent;
  communication?: "verbal" | "nonverbal";
  literacy?: "literate" | "preliterate";
  assessmentType?: "diagnostic" | "monitoring";
  signals?: string[];
  timeBudget?: number;
}

export interface FilterUrlValidators {
  queixaIds: ReadonlySet<string>;
  ageBandIds: ReadonlySet<string>;
}

const MAX_SEARCH = 300;
const INVALID_FILTER_URL_AGE = "invalid";
const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,80}$/;

function listParam(value: string | null, validate: (id: string) => boolean): string[] | undefined {
  if (!value) return undefined;
  const ids = value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item && SAFE_ID.test(item) && validate(item));
  return ids.length ? [...new Set(ids)].slice(0, 12) : undefined;
}

/** "5a6m" | "5a" | "239m" → campos normalizados, dentro do domínio do filtro. */
export function parseUrlExactAge(value: string | null): ExactFilterAge | undefined {
  if (!value) return undefined;
  const match = value.trim().toLowerCase().match(/^(?:(\d{1,2})a(?:(\d{1,2})m)?|(\d{1,3})m)$/);
  if (!match) return undefined;
  const monthPart = match[2] ?? match[3];
  const rawMonths = Number(monthPart ?? 0);
  // Somente links sem anos expressam meses totais (inclui a forma legada "18m").
  const totalMonthsOnly = match[1] === undefined;
  const years = totalMonthsOnly ? Math.floor(rawMonths / 12) : Number(match[1]);
  const months = totalMonthsOnly ? rawMonths % 12 : rawMonths;
  const fields = {
    years: !totalMonthsOnly || years > 0 ? String(years) : "",
    months: monthPart !== undefined ? String(months) : "",
  };
  return parseExactFilterAge(fields).status === "exact" ? fields : undefined;
}

/**
 * Só escreve idade VÁLIDA pelos mesmos limites do formulário. Uma entrada
 * inválida na tela ("18" em meses adicionais) é erro visível ali e nunca
 * vira `idade=18m` na URL, pois no link meses isolados representam o total.
 */
export function formatUrlExactAge(age: ExactFilterAge | undefined): string | undefined {
  if (!age || parseExactFilterAge(age).status !== "exact") return undefined;
  const years = age.years.trim();
  const months = age.months.trim();
  return `${years ? `${Number(years)}a` : ""}${months ? `${Number(months)}m` : ""}`;
}

export function parseFilterUrlParams(params: URLSearchParams, validators: FilterUrlValidators): FilterUrlState {
  const state: FilterUrlState = { present: false };
  const q = params.get("q");
  if (q && q.trim()) {
    state.search = q.trim().slice(0, MAX_SEARCH);
    state.present = true;
  }
  const queixas = listParam(params.get("queixas"), (id) => validators.queixaIds.has(id));
  if (queixas) {
    state.queixas = queixas;
    state.present = true;
  }
  const faixa = params.get("faixa")?.trim();
  if (faixa && validators.ageBandIds.has(faixa)) {
    state.ageBand = faixa;
    state.present = true;
  }
  const rawAge = params.get("idade");
  const exactAge = rawAge === null
    ? undefined
    : (parseUrlExactAge(rawAge) ?? { years: "?", months: "?" });
  if (exactAge) {
    state.exactAge = exactAge;
    // Idade exata tem prioridade sobre faixa (mesma regra de resolveFilterAge).
    delete state.ageBand;
    state.present = true;
  }
  const resp = params.get("resp")?.trim() as FilterUrlRespondent | undefined;
  if (resp && (FILTER_URL_RESPONDENTS as readonly string[]).includes(resp)) {
    state.respondente = resp;
    state.present = true;
  }
  const com = params.get("com")?.trim();
  if (com === "verbal" || com === "nonverbal") {
    state.communication = com;
    state.present = true;
  }
  const alf = params.get("alf")?.trim();
  if (alf === "literate" || alf === "preliterate") {
    state.literacy = alf;
    state.present = true;
  }
  const tipo = params.get("tipo")?.trim();
  if (tipo === "diagnostic" || tipo === "monitoring") {
    state.assessmentType = tipo;
    state.present = true;
  }
  const signals = listParam(params.get("sinais"), () => true);
  if (signals) {
    state.signals = signals;
    state.present = true;
  }
  const tempo = params.get("tempo")?.trim();
  if (tempo && /^\d{1,3}$/.test(tempo)) {
    const minutes = normalizeFilterTimeBudget(Number(tempo));
    if (minutes !== undefined) {
      state.timeBudget = minutes;
      state.present = true;
    }
  }
  return state;
}

export function serializeFilterUrlParams(state: Omit<FilterUrlState, "present">): URLSearchParams {
  const params = new URLSearchParams();
  // Não propagar texto livre para histórico, favoritos ou links copiados.
  // `q` continua em FILTER_URL_KEYS para limpar links legados ao reescrever.
  if (state.queixas?.length) params.set("queixas", state.queixas.join(","));
  const idade = formatUrlExactAge(state.exactAge);
  const exactFilled = Boolean(state.exactAge && (state.exactAge.years.trim() || state.exactAge.months.trim()));
  if (idade) params.set("idade", idade);
  // Marcador sem dados: preserva o bloqueio até em outra aba/dispositivo,
  // sem normalizar a idade inválida nem recorrer à faixa anteriormente escolhida.
  else if (exactFilled) params.set("idade", INVALID_FILTER_URL_AGE);
  else if (state.ageBand) params.set("faixa", state.ageBand);
  if (state.respondente) params.set("resp", state.respondente);
  if (state.communication) params.set("com", state.communication);
  if (state.literacy) params.set("alf", state.literacy);
  if (state.assessmentType) params.set("tipo", state.assessmentType);
  if (state.signals?.length) params.set("sinais", state.signals.join(","));
  const budget = normalizeFilterTimeBudget(state.timeBudget);
  if (budget !== undefined) params.set("tempo", String(budget));
  return params;
}

/**
 * Dois estados são o MESMO link quando serializam igual. Serve para saber se a
 * URL atual é apenas o espelho que esta própria aba escreveu (aí a sessão da
 * aba prevalece — ela guarda a entrada inválida original, enquanto a URL
 * carrega só um marcador de bloqueio) ou um link diferente (estado completo).
 */
export function sameFilterUrlState(a: Omit<FilterUrlState, "present">, b: Omit<FilterUrlState, "present">): boolean {
  return serializeFilterUrlParams(a).toString() === serializeFilterUrlParams(b).toString();
}

/** Query do hash (`#/filtro?...`) mesclada com a query real; o hash prevalece. */
export function currentFilterUrlParams(href: string): URLSearchParams {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return new URLSearchParams();
  }
  const merged = new URLSearchParams(url.search);
  const hash = url.hash.startsWith("#") ? url.hash.slice(1) : url.hash;
  const rawQuery = hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : "";
  for (const [key, value] of new URLSearchParams(rawQuery)) merged.set(key, value);
  return merged;
}

export function readFilterUrlState(validators: FilterUrlValidators): FilterUrlState {
  if (typeof window === "undefined") return { present: false };
  return parseFilterUrlParams(currentFilterUrlParams(window.location.href), validators);
}

/**
 * Reescreve a URL com o estado atual, preservando todo parâmetro alheio.
 * Devolve a URL resultante (para teste); em navegador, aplica replaceState.
 */
export function buildFilterUrl(href: string, state: Omit<FilterUrlState, "present">): string {
  const url = new URL(href);
  for (const key of FILTER_URL_KEYS) url.searchParams.delete(key);
  const hash = url.hash.startsWith("#") ? url.hash.slice(1) : url.hash;
  const [rawPath, rawQuery = ""] = hash.split("?");
  const query = new URLSearchParams(rawQuery);
  for (const key of FILTER_URL_KEYS) query.delete(key);
  for (const [key, value] of serializeFilterUrlParams(state)) query.set(key, value);
  const path = rawPath || "/filtro";
  url.hash = `${path.startsWith("/") ? path : `/${path}`}${query.toString() ? `?${query}` : ""}`;
  return url.href;
}

export function writeFilterUrlState(state: Omit<FilterUrlState, "present">): void {
  if (typeof window === "undefined") return;
  try {
    const next = buildFilterUrl(window.location.href, state);
    if (next !== window.location.href) {
      window.history.replaceState(window.history.state, "", next);
      window.dispatchEvent(new Event(FILTER_URL_MIRRORED_EVENT));
    }
  } catch {
    /* URL inválida ou history indisponível — deep-link é conveniência, nunca bloqueia o filtro */
  }
}
