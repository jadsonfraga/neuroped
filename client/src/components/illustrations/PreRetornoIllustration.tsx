import { cn } from "@/lib/utils";

/**
 * Ilustração original e decorativa do pré-retorno: um caderninho da família
 * com três linhas de "o que mudou" (melhorou, igual, piorou) e um balão de
 * conversa para a consulta. Só traço e preenchimento por tokens do tema
 * (claro/escuro), sem imagem externa e sem personagem de terceiros.
 */
export function PreRetornoIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 96"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      className={cn("h-20 w-24 shrink-0", className)}
      data-testid="pre-retorno-ilustracao"
    >
      <rect x="10" y="8" width="66" height="80" rx="9" className="fill-primary/10 stroke-primary" strokeWidth="2" />
      <rect x="30" y="3" width="26" height="11" rx="4" className="fill-card stroke-primary" strokeWidth="2" />
      <g className="stroke-primary" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M20 31l5-5 5 5" />
        <path d="M20 50h10" />
        <path d="M20 66l5 5 5-5" />
      </g>
      <g className="stroke-muted-foreground/60" strokeWidth="2.4" strokeLinecap="round">
        <path d="M38 28h28" />
        <path d="M38 50h22" />
        <path d="M38 69h26" />
      </g>
      <path
        d="M80 40h28a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H94l-8 7v-7h-6a6 6 0 0 1-6-6V46a6 6 0 0 1 6-6z"
        className="fill-card stroke-primary"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M94 60.5c-4.6-3-7-5.4-7-8.1 0-2 1.5-3.4 3.3-3.4 1.4 0 2.6.8 3.7 2.2 1.1-1.4 2.3-2.2 3.7-2.2 1.8 0 3.3 1.4 3.3 3.4 0 2.7-2.4 5.1-7 8.1z"
        className="fill-primary"
      />
    </svg>
  );
}
