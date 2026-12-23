import { cn } from "@/lib/utils";

/**
 * Ilustração original e decorativa para a busca do glossário: um livro
 * aberto com uma lupa por cima. Só tokens do tema (claro/escuro), sem imagem
 * externa e sem personagem de terceiros.
 */
export function GlossarioBuscaIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 90"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      className={cn("h-20 w-28", className)}
      data-testid="glossario-busca-ilustracao"
    >
      <path d="M12 22c14-6 28-6 46 2v56c-18-8-32-8-46-2z" className="fill-primary/10 stroke-primary" strokeWidth="2" strokeLinejoin="round" />
      <path d="M104 22c-14-6-28-6-46 2v56c18-8 32-8 46-2z" className="fill-card stroke-primary" strokeWidth="2" strokeLinejoin="round" />
      <g className="stroke-muted-foreground/60" strokeWidth="2" strokeLinecap="round">
        <path d="M21 36h28M21 46h28M21 56h20" />
        <path d="M67 36h28M67 44h14" />
      </g>
      <circle cx="86" cy="58" r="13" className="fill-card stroke-primary" strokeWidth="3" />
      <path d="M95.5 67.5l11 11" className="stroke-primary" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M80 54a7 7 0 0 1 7-4" className="stroke-primary/50" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
