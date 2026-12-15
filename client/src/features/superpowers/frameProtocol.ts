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
  return { type: SUPERPOWERS_RENDER, html: withChildExitGuard(html) };
}

/** Botões da tela da criança que devolvem a tela ao adulto nos roteiros autorais. */
export const CHILD_EXIT_BUTTON_IDS = ["returnAdult", "backAdult"] as const;
export const CHILD_EXIT_HOLD_MS = 900;

/**
 * Proteção de saída da tela da criança, sem alterar o HTML autoral.
 * Toque ou clique só devolve a tela ao adulto se o botão for segurado por
 * CHILD_EXIT_HOLD_MS; teclado e leitor de tela (clique com detail 0) ativam
 * direto, como em useAdultHold. Não registra nada e não muda o roteiro.
 */
export function childExitGuardScript(): string {
  return `<script data-neuroped-child-exit-guard>(function(){"use strict";var ids=${JSON.stringify(CHILD_EXIT_BUTTON_IDS)},hold=${CHILD_EXIT_HOLD_MS},down=null,armed=null;
function target(e){var t=e.target;return t&&t.closest?t.closest(ids.map(function(i){return"#"+i}).concat("[data-adult-hold]").join(",")):null}
function hint(b,text){var id=b.id+"-adult-hint",h=document.getElementById(id);if(!h){h=document.createElement("span");h.id=id;h.setAttribute("aria-live","polite");h.style.cssText="position:fixed;left:50%;bottom:1rem;transform:translateX(-50%);max-width:90vw;padding:.4rem .7rem;border-radius:.6rem;background:CanvasText;color:Canvas;font-size:.9rem;z-index:10;pointer-events:none";b.insertAdjacentElement("afterend",h);b.setAttribute("aria-describedby",id)}h.hidden=!text;h.textContent=text}
function note(b){var id=b.id+"-adult-note",n=document.getElementById(id);if(!n){n=document.createElement("span");n.id=id;n.style.cssText="display:block;font-size:.8rem;margin-top:.25rem";b.insertAdjacentElement("afterend",n)}n.textContent="Adulto: segure este botão por 1 segundo para voltar. Isso não registra uma resposta e mantém a atividade aberta. Se recarregar ou sair da página, o preenchimento local pode ser perdido."}
ids.forEach(function(id){var b=document.getElementById(id);if(b)note(b)});
document.addEventListener("pointerdown",function(e){var b=target(e);if(!b)return;down=b;armed=null;hint(b,"Adulto: continue segurando…");setTimeout(function(){if(down===b){armed=b;hint(b,"Pode soltar.")}},hold)},true);
["pointerup","pointercancel"].forEach(function(n){document.addEventListener(n,function(){down=null},true)});
document.addEventListener("click",function(e){var b=target(e);if(!b)return;if(e.detail===0||armed===b){armed=null;var h=document.getElementById(b.id+"-adult-hint");if(h)h.textContent="";return}e.preventDefault();e.stopImmediatePropagation();hint(b,"Adulto: segure o botão por 1 segundo para "+(b.getAttribute&&b.getAttribute("data-adult-hold")||"voltar")+".")},true);
})();</script>`;
}

export function withChildExitGuard(html: string): string {
  if (html.includes("data-neuroped-child-exit-guard")) return html;
  const guard = childExitGuardScript();
  const at = html.lastIndexOf("</body>");
  return at === -1 ? html + guard : html.slice(0, at) + guard + html.slice(at);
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
