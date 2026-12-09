/**
 * Protocolo entre a aplicação e a moldura isolada dos roteiros Superpowers.
 * O shell estático (client/public/superpowers/frame.html) repete estas constantes;
 * tests/unit/superpowers-access.test.ts garante que coincidem.
 */

export const SUPERPOWERS_FRAME_URL = "/superpowers/frame.html";
/** Sem allow-same-origin: a moldura tem origem opaca, sem acesso a armazenamento, cookies ou DOM do app. */
export const SUPERPOWERS_FRAME_SANDBOX = "allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox";
export const SUPERPOWERS_FRAME_ALLOW = "clipboard-write";
export const SUPERPOWERS_READY = "superpowers:ready";
export const SUPERPOWERS_RENDER = "superpowers:render";

export interface SuperpowersRenderMessage {
  readonly type: typeof SUPERPOWERS_RENDER;
  readonly html: string;
}

export function isFrameReadyMessage(data: unknown): boolean {
  return typeof data === "object" && data !== null && (data as { type?: unknown }).type === SUPERPOWERS_READY;
}

export function renderMessage(html: string): SuperpowersRenderMessage {
  return { type: SUPERPOWERS_RENDER, html };
}

/** Índice da aba alvo pelas teclas de setas, Home e End (WAI-ARIA tabs). null = tecla ignorada. */
export function nextTabIndex(key: string, index: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowRight":
      return (index + 1) % count;
    case "ArrowLeft":
      return (index - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
