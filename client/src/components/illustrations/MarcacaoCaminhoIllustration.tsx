import { cn } from "@/lib/utils";

/**
 * Ilustração original e decorativa do caminho da marcação: celular com
 * mensagem → calendário com o horário combinado → prancheta do preparo,
 * ligados por uma trilha pontilhada. Só tokens do tema (claro/escuro), sem
 * imagem externa e sem personagem de terceiros.
 */
export function MarcacaoCaminhoIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 300 76"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      className={cn("h-auto w-full max-w-sm", className)}
      data-testid="marcacao-caminho-ilustracao"
    >
      <path d="M62 40h58M180 40h58" className="stroke-primary/50" strokeWidth="2.4" strokeDasharray="2 7" strokeLinecap="round" fill="none" />
      {/* 1 · celular com mensagem */}
      <g>
        <rect x="24" y="8" width="34" height="60" rx="7" className="fill-card stroke-primary" strokeWidth="2.2" />
        <path d="M36 14h10" className="stroke-primary/60" strokeWidth="2" strokeLinecap="round" />
        <path d="M30 26h20a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-11l-5 4v-4h-4a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3z" className="fill-primary/15 stroke-primary" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M33 32h12M33 36h8" className="stroke-primary" strokeWidth="1.8" strokeLinecap="round" />
      </g>
      {/* 2 · calendário com horário combinado */}
      <g>
        <rect x="124" y="14" width="52" height="50" rx="8" className="fill-card stroke-primary" strokeWidth="2.2" />
        <path d="M124 28h52" className="stroke-primary" strokeWidth="2.2" />
        <path d="M137 9v10M163 9v10" className="stroke-primary" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="150" cy="46" r="10" className="fill-primary/15" />
        <path d="M144.5 46l4 4 7.5-8" className="stroke-primary" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
      {/* 3 · prancheta do preparo */}
      <g>
        <rect x="242" y="12" width="40" height="54" rx="7" className="fill-card stroke-primary" strokeWidth="2.2" />
        <rect x="252" y="7" width="20" height="9" rx="3" className="fill-primary/15 stroke-primary" strokeWidth="2" />
        <path d="M251 30l3 3 5-6M251 44l3 3 5-6" className="stroke-primary" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M264 30h10M264 44h10M251 57h23" className="stroke-muted-foreground/60" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
