import { useEffect, useState } from "react";

/**
 * Mantém a tela acesa enquanto `active` (ex.: coleta cronometrada do OBS-10), para o
 * bloqueio automático do tablet não encerrar a coleta. Não muda nenhuma regra do protocolo:
 * se a pessoa sair da aba ou bloquear a tela, a coleta continua sendo encerrada.
 * Retorna "on" quando o navegador segura a tela, "unsupported" quando não oferece a função.
 */
export type WakeLockStatus = "off" | "on" | "unsupported";

type Sentinel = { release: () => Promise<void>; addEventListener?: (type: "release", fn: () => void) => void };
type WakeLockApi = { request: (type: "screen") => Promise<Sentinel> };

export function wakeLockApi(nav: unknown = typeof navigator === "undefined" ? undefined : navigator): WakeLockApi | null {
  const api = (nav as { wakeLock?: WakeLockApi } | undefined)?.wakeLock;
  return api && typeof api.request === "function" ? api : null;
}

export function useScreenWakeLock(active: boolean): WakeLockStatus {
  const [status, setStatus] = useState<WakeLockStatus>("off");
  useEffect(() => {
    const api = wakeLockApi();
    if (!active) { setStatus("off"); return; }
    if (!api) { setStatus("unsupported"); return; }
    let sentinel: Sentinel | null = null;
    let cancelled = false;
    const acquire = () => {
      if (cancelled || document.hidden || sentinel) return;
      api.request("screen").then((s) => {
        if (cancelled) { void s.release().catch(() => undefined); return; }
        sentinel = s;
        setStatus("on");
        s.addEventListener?.("release", () => { if (sentinel === s) { sentinel = null; if (!cancelled) setStatus("off"); } });
      }).catch(() => { if (!cancelled) setStatus("unsupported"); });
    };
    const onVisible = () => { if (!document.hidden) acquire(); };
    acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (sentinel) void sentinel.release().catch(() => undefined);
      sentinel = null;
    };
  }, [active]);
  return status;
}

export function wakeLockNote(status: WakeLockStatus): string | null {
  if (status === "on") return "Tela mantida acesa durante a coleta.";
  if (status === "unsupported") return "Este navegador não mantém a tela acesa. Desative o bloqueio automático do tablet: bloquear a tela encerra a coleta.";
  return null;
}
