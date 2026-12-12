/**
 * Política do convite de instalação do PWA.
 *
 * Discreto: aparece no máximo uma vez a cada 30 dias depois de dispensado,
 * nunca no app já instalado e nunca durante tarefa da criança. No iPhone/iPad
 * o Safari não oferece instalação automática, então o convite mostra o
 * caminho manual (Compartilhar → Adicionar à Tela de Início).
 *
 * Guarda apenas um carimbo de data da dispensa — nenhum dado clínico.
 */
export const INSTALL_DISMISS_KEY = "neuroped:install-dismissed-at";
export const INSTALL_DISMISS_DAYS = 30;

export type InstallPlatform = "prompt" | "ios-safari" | "none";

export function detectInstallPlatform(input: {
  userAgent: string;
  maxTouchPoints: number;
  hasDeferredPrompt: boolean;
}): InstallPlatform {
  if (input.hasDeferredPrompt) return "prompt";
  const ua = input.userAgent;
  const isIpad = /iPad/.test(ua) || (/Macintosh/.test(ua) && input.maxTouchPoints > 1);
  const isIos = /iPhone|iPod/.test(ua) || isIpad;
  // Outros navegadores no iOS (Chrome, Firefox, Edge, apps com navegador
  // embutido) não têm "Adicionar à Tela de Início" no mesmo lugar.
  const isSafari = /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\//.test(ua);
  return isIos && isSafari ? "ios-safari" : "none";
}

export function isDismissRecent(storedValue: string | null, nowMs: number): boolean {
  if (!storedValue) return false;
  const at = Number(storedValue);
  if (!Number.isFinite(at) || at <= 0) return false;
  return nowMs - at < INSTALL_DISMISS_DAYS * 24 * 60 * 60 * 1000;
}

export function shouldOfferInstall(input: {
  platform: InstallPlatform;
  isStandalone: boolean;
  dismissedRecently: boolean;
  path: string;
}): boolean {
  if (input.platform === "none") return false;
  if (input.isStandalone || input.dismissedRecently) return false;
  // Tarefa cronometrada da criança: nada pode cobrir os controles.
  if (input.path.startsWith("/cognitive-lab/")) return false;
  return true;
}
