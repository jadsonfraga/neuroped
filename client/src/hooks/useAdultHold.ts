import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

export type AdultHoldState = "idle" | "holding" | "tapped";

export const adultHoldMs = 900;

export function adultHoldHint(state: AdultHoldState): string {
  return state === "holding" ? "Segurando…" : state === "tapped"
    ? "Segure o botão por 1 segundo."
    : "Botões da aplicadora: segure por 1 segundo.";
}

/**
 * Protege um controle de adulto contra toque acidental da criança.
 * Com `enabled`, o ponteiro (dedo ou mouse) precisa segurar o botão; teclado e leitor de tela
 * ativam direto (um clique sem ponteiro chega com `detail === 0`). Sem `enabled`, é um clique comum.
 */
export function useAdultHold(onActivate: () => void, enabled: boolean, holdMs: number = adultHoldMs) {
  const timer = useRef<number | null>(null);
  const latest = useRef(onActivate);
  const [state, setState] = useState<AdultHoldState>("idle");
  useEffect(() => { latest.current = onActivate; });
  const stop = useCallback(() => {
    if (timer.current === null) return false;
    window.clearTimeout(timer.current);
    timer.current = null;
    return true;
  }, []);
  useEffect(() => () => { stop(); }, [stop]);
  if (!enabled) return { props: { onClick: onActivate }, state: "idle" as AdultHoldState };
  const release = () => { if (stop()) setState("tapped"); };
  return {
    state,
    props: {
      onPointerDown: (event: PointerEvent) => {
        if (event.button > 0) return;
        stop();
        setState("holding");
        timer.current = window.setTimeout(() => { timer.current = null; setState("idle"); latest.current(); }, holdMs);
      },
      onPointerUp: release,
      onPointerLeave: release,
      onPointerCancel: release,
      onClick: (event: MouseEvent) => { if (event.detail === 0) latest.current(); },
      onContextMenu: (event: MouseEvent) => event.preventDefault(),
    },
  };
}

/**
 * Mesma proteção do segurar-1s para a tecla Escape (dossiê 11/12/2026,
 * item 16): um toque em Escape não fecha a tela da criança — só avisa
 * (`tapped`); fechar exige manter Escape pressionado pelo mesmo tempo do
 * botão. Quem usa teclado/leitor de tela continua ativando o botão
 * "Voltar" direto, como antes. Sem `enabled`, não intercepta nada e o
 * Escape se comporta como no componente de origem.
 */
export function useEscapeHold(onActivate: () => void, enabled: boolean, onTap?: () => void, holdMs: number = adultHoldMs) {
  const [tapped, setTapped] = useState(false);
  const latest = useRef({ onActivate, onTap });
  useEffect(() => { latest.current = { onActivate, onTap }; });
  useEffect(() => {
    if (!enabled) return;
    let timer: number | null = null;
    const clear = () => { if (timer !== null) { window.clearTimeout(timer); timer = null; } };
    const down = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat || timer !== null) return;
      timer = window.setTimeout(() => { timer = null; setTapped(false); latest.current.onActivate(); }, holdMs);
    };
    const up = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || timer === null) return;
      clear();
      setTapped(true);
      latest.current.onTap?.();
    };
    document.addEventListener("keydown", down, true);
    document.addEventListener("keyup", up, true);
    return () => {
      clear();
      document.removeEventListener("keydown", down, true);
      document.removeEventListener("keyup", up, true);
    };
  }, [enabled, holdMs]);
  return { tapped };
}
