// App Android (TWA) da Google Play: decisão do Dr. Jadson em 17/12/2026.
// O app Android é declarado para adultos (18+), então os módulos públicos que
// a criança usa sozinha ficam fora DELE. No navegador nada muda: a detecção só
// liga quando o próprio app abre o site (parâmetro do launchUrl do TWA ou
// referrer android-app:// do pacote) e vale só para aquela aba
// (sessionStorage), sem passar para o Chrome comum do mesmo aparelho.

// Package id unificado por decisão do Dr. Jadson em 2026-12-18, antes de
// qualquer upload (o id anterior foi substituído; ver android-twa/README.md).
export const ANDROID_APP_PACKAGE = "br.com.neuroped.app";
export const ANDROID_APP_LAUNCH_PARAM = "app";
export const ANDROID_APP_LAUNCH_VALUE = "android";
const SESSION_KEY = "neuroped:android-app";

/** Módulos públicos de uso direto pela criança, escondidos só no app Android. */
export const ANDROID_HIDDEN_ROUTES = [
  "/brincando-e-aprendendo",
  "/missao-saude",
  "/portal-familia/alfabetizacao",
  "/caa",
] as const;

/** Para onde vai quem chega a um módulo escondido dentro do app Android. */
export const ANDROID_HIDDEN_FALLBACK = "/familia";

export interface AndroidLaunchSignals {
  search: string;
  referrer: string;
}

/** O app Android abriu esta página? Só pelos dois sinais do próprio TWA. */
export function isAndroidLaunch({ search, referrer }: AndroidLaunchSignals): boolean {
  let fromParam: boolean;
  try {
    fromParam = new URLSearchParams(search).get(ANDROID_APP_LAUNCH_PARAM) === ANDROID_APP_LAUNCH_VALUE;
  } catch {
    fromParam = false;
  }
  const appOrigin = `android-app://${ANDROID_APP_PACKAGE}`;
  const fromReferrer = referrer === appOrigin || referrer.startsWith(`${appOrigin}/`);
  return fromParam || fromReferrer;
}

let cached: boolean | null = null;

/** Chamar uma vez no boot, antes do App: grava a marca da aba se o TWA abriu. */
export function detectAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  const launched = isAndroidLaunch({
    search: window.location.search,
    referrer: typeof document === "undefined" ? "" : document.referrer || "",
  });
  if (launched) {
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* storage indisponível: vale só a memória desta carga */
    }
  }
  cached = launched || readSessionFlag();
  return cached;
}

function readSessionFlag(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function isAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  if (cached === null) cached = readSessionFlag();
  return cached;
}

function normalize(path: string): string {
  const clean = (path || "/").replace(/^#/, "").split("?")[0]!.split("#")[0]!.replace(/\/+$/, "");
  return clean || "/";
}

export function isHiddenRouteInAndroid(path: string): boolean {
  return (ANDROID_HIDDEN_ROUTES as readonly string[]).includes(normalize(path));
}

/** Filtra links quando roda no app Android; no navegador devolve tudo igual. */
export function visibleInAndroidApp<T>(items: readonly T[], hrefOf: (item: T) => string): T[] {
  if (!isAndroidApp()) return [...items];
  return items.filter((item) => !isHiddenRouteInAndroid(hrefOf(item)));
}

/** Só para testes. */
export function __resetAndroidAppForTests(): void {
  cached = null;
}
