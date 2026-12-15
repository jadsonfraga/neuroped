import type { ButtonHTMLAttributes } from "react";
import { adultHoldHint, useAdultHold } from "@/hooks/useAdultHold";

/**
 * Botão de comando da aplicadora com o gesto compartilhado de `useAdultHold`: o ponteiro precisa
 * segurar o botão; teclado e leitor de tela ativam direto. Um toque rápido de criança só mostra
 * a instrução e não age.
 */
export function AdultHoldButton({ onHold, children, className = "", title, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & { onHold: () => void }) {
  const hold = useAdultHold(onHold, true);
  return (
    <button
      type="button"
      {...rest}
      {...hold.props}
      className={className}
      title={title ? `${title} · ${adultHoldHint(hold.state)}` : adultHoldHint(hold.state)}
      data-adult-hold="true"
      style={{ touchAction: "none", userSelect: "none" }}
    >
      {children}
      {hold.state === "tapped" && <span role="status" className="ml-1 text-[10px] font-black">Segure 1 s</span>}
    </button>
  );
}
