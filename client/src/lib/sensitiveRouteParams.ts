/**
 * Identificador do paciente fora da URL (dossiê 11/12/2026, P1).
 *
 * A navegação interna ainda monta links como `/prontuario?patientId=…`, e o
 * `navigate` do wouter move essa query para a query REAL da página
 * (`/?patientId=…#/prontuario`). Num recarregamento, essa query vai ao
 * servidor e aos logs; ela também fica no histórico e em capturas de tela.
 *
 * Aqui o identificador sai da URL logo depois da navegação e fica no estado
 * da entrada do histórico (`history.state`), que não é enviado a servidor
 * algum, sobrevive ao recarregamento e acompanha voltar/avançar. Cada
 * navegação nova começa com estado próprio, então um paciente nunca "vaza"
 * para outra tela. `readRouteParam` lê a URL e depois esse estado.
 */
export const SENSITIVE_ROUTE_PARAMS = ["patientId"] as const;
export type SensitiveRouteParam = (typeof SENSITIVE_ROUTE_PARAMS)[number];

const STATE_KEY = "npRouteParams";
const PENDING_KEY = "neuroped:pending-route-params";
const PENDING_TTL_MS = 15 * 60 * 1000;

type ParamBag = Partial<Record<SensitiveRouteParam, string>>;

function isSensitive(name: string): name is SensitiveRouteParam {
  return (SENSITIVE_ROUTE_PARAMS as readonly string[]).includes(name);
}

function hashParts(hash: string): { path: string; query: string } {
  const raw = hash.replace(/^#/, "");
  const index = raw.indexOf("?");
  return index >= 0 ? { path: raw.slice(0, index), query: raw.slice(index + 1) } : { path: raw, query: "" };
}

/** Caminho da rota atual, sem query (ex.: "/prontuario"). */
export function currentRoutePath(): string {
  if (typeof window === "undefined") return "/";
  const path = hashParts(window.location.hash).path || "/";
  return path.startsWith("/") ? path : `/${path}`;
}

export function readStateRouteParam(name: string): string {
  if (typeof window === "undefined" || !isSensitive(name)) return "";
  const state = window.history?.state as { [STATE_KEY]?: ParamBag } | null | undefined;
  const value = state && typeof state === "object" ? state[STATE_KEY]?.[name] : undefined;
  return typeof value === "string" ? value.trim() : "";
}

function stripParams(query: string, found: ParamBag): string {
  const params = new URLSearchParams(query);
  let changed = false;
  for (const name of SENSITIVE_ROUTE_PARAMS) {
    const value = params.get(name)?.trim();
    if (params.has(name)) {
      if (value && !found[name]) found[name] = value;
      params.delete(name);
      changed = true;
    }
  }
  return changed ? params.toString() : query;
}

/**
 * Tira os parâmetros sensíveis da URL atual e guarda no estado da entrada do
 * histórico. Idempotente; devolve true quando a URL mudou.
 */
export function scrubSensitiveRouteParams(): boolean {
  if (typeof window === "undefined" || !window.history?.replaceState) return false;
  const { location, history } = window;
  const found: ParamBag = {};
  const hash = hashParts(location.hash);
  const nextHashQuery = stripParams(hash.query, found);
  const nextSearch = stripParams(location.search.replace(/^\?/, ""), found);
  if (Object.keys(found).length === 0 && nextHashQuery === hash.query && nextSearch === location.search.replace(/^\?/, "")) {
    return false;
  }
  const previous = history.state && typeof history.state === "object" ? (history.state as Record<string, unknown>) : {};
  const bag: ParamBag = { ...((previous[STATE_KEY] as ParamBag | undefined) ?? {}), ...found };
  const nextHash = location.hash ? `#${hash.path}${nextHashQuery ? `?${nextHashQuery}` : ""}` : "";
  const nextUrl = `${location.pathname}${nextSearch ? `?${nextSearch}` : ""}${nextHash}`;
  history.replaceState({ ...previous, [STATE_KEY]: bag }, "", nextUrl);
  return true;
}

/**
 * Guarda os parâmetros sensíveis de um destino que vai passar pelo login, para
 * que o `next=` do login não carregue o identificador do paciente. O destino
 * devolve o valor uma única vez, na mesma aba, em até 15 minutos.
 */
export function stashPendingRouteParams(path: string, params: ParamBag): void {
  if (typeof window === "undefined") return;
  const entries = Object.entries(params).filter(([name, value]) => isSensitive(name) && value);
  if (entries.length === 0) return;
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ path, params: Object.fromEntries(entries), at: Date.now() }));
  } catch {
    /* sessionStorage indisponível: o destino abre sem o paciente, como antes. */
  }
}

/** Se a rota atual é o destino guardado antes do login, devolve os parâmetros ao estado. */
export function restorePendingRouteParams(): boolean {
  if (typeof window === "undefined" || !window.history?.replaceState) return false;
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(PENDING_KEY);
  } catch {
    return false;
  }
  if (!raw) return false;
  try {
    const pending = JSON.parse(raw) as { path?: string; params?: ParamBag; at?: number };
    const fresh = typeof pending.at === "number" && Date.now() - pending.at < PENDING_TTL_MS;
    if (!fresh) {
      window.sessionStorage.removeItem(PENDING_KEY);
      return false;
    }
    if (pending.path !== currentRoutePath() || !pending.params) return false;
    window.sessionStorage.removeItem(PENDING_KEY);
    const previous = window.history.state && typeof window.history.state === "object" ? (window.history.state as Record<string, unknown>) : {};
    const bag: ParamBag = { ...((previous[STATE_KEY] as ParamBag | undefined) ?? {}) };
    for (const [name, value] of Object.entries(pending.params)) {
      if (isSensitive(name) && typeof value === "string" && value && !bag[name]) bag[name] = value;
    }
    window.history.replaceState({ ...previous, [STATE_KEY]: bag }, "", window.location.href);
    return true;
  } catch {
    window.sessionStorage.removeItem(PENDING_KEY);
    return false;
  }
}

/** Remove os parâmetros sensíveis de um destino (para o `next=` do login). */
export function withoutSensitiveParams(target: string): { target: string; params: ParamBag } {
  const index = target.indexOf("?");
  if (index < 0) return { target, params: {} };
  const found: ParamBag = {};
  const query = stripParams(target.slice(index + 1), found);
  return { target: `${target.slice(0, index)}${query ? `?${query}` : ""}`, params: found };
}
