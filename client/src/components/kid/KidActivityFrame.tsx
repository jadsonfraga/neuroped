import type { ReactNode } from "react";
import { useLocation } from "wouter";
import { useScreenWakeLock } from "@/hooks/useScreenWakeLock";
import { isKidActivityRoute } from "@/lib/kidActivityRoutes";

/**
 * Modo criança das abas de teste: mantém a tela acesa enquanto a aba está
 * aberta (o bloqueio automático do tablet não interrompe a aplicação) e marca a
 * área com data-kid-frame, que dá retorno visual a cada toque (index.css).
 * Não toca som (cada atividade já decide o seu) e não muda nenhum dado.
 * Regras que encerram a coleta ao ocultar a aba continuam valendo.
 */
export function KidActivityFrame({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const active = isKidActivityRoute(location);
  const wake = useScreenWakeLock(active);
  return (
    <div
      className="contents"
      data-kid-frame={active ? "on" : undefined}
      data-kid-wake={active ? wake : undefined}
    >
      {children}
    </div>
  );
}
