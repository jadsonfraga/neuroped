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
