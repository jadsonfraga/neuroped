import { useId, type ReactNode } from "react";
import { CircleCheck, CircleDashed, CircleDot, CirclePause, CircleSlash, CircleStop, Circle, ClipboardList, Eye, Flag, HandHelping, MessageCircle, Pencil, SkipForward, Sparkles } from "lucide-react";
import type { AmandaStep } from "./plan";
import { amandaOutcomeGroups, amandaSkippedOutcome } from "./observation";

const outcomeIcons: Record<string, ReactNode> = {
  "Observado após convite": <MessageCircle aria-hidden="true" size={17} />,
  "Observado espontaneamente": <Sparkles aria-hidden="true" size={17} />,
  "Observado com apoio": <HandHelping aria-hidden="true" size={17} />,
  "Não demonstrou nesta oportunidade": <CircleDashed aria-hidden="true" size={17} />,
  "Sem oportunidade de observar": <Circle aria-hidden="true" size={17} />,
  "Barreira de acesso à resposta": <CircleSlash aria-hidden="true" size={17} />,
  "Interrompido antes de concluir": <CircleStop aria-hidden="true" size={17} />,
  "Preferiu parar ou não realizar": <CirclePause aria-hidden="true" size={17} />,
  [amandaSkippedOutcome]: <SkipForward aria-hidden="true" size={17} />,
};

function Chip({ name, value, current, onChange, muted, children }: { name: string; value: string; current: string; onChange: (value: string) => void; muted?: boolean; children: ReactNode }) {
  return <label className="amanda-chip" data-muted={muted ? "true" : undefined}>
    <input type="radio" name={name} value={value} checked={current === value} onChange={() => onChange(value)} />
    <span className="amanda-chip-face">{children}</span>
  </label>;
}

/** Registro por toque: um desfecho por etapa, em palavras neutras, sem pontuação nem cor de acerto ou erro. */
export function OutcomeChips({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const name = useId();
  const labelId = `${name}-label`;
  return <div role="radiogroup" aria-labelledby={labelId} className="amanda-outcomes space-y-2 amanda-field-wide">
    <p id={labelId} className="text-sm font-medium">O que aconteceu</p>
    {amandaOutcomeGroups.map(group => <div key={group.label} className="space-y-1">
      <p aria-hidden="true" className="amanda-outcome-caption">{group.label}</p>
      <div className="flex flex-wrap gap-2">
        {group.options.map(option => <Chip key={option} name={name} value={option} current={value} onChange={onChange}>{outcomeIcons[option]}{option}</Chip>)}
      </div>
    </div>)}
    <div className="flex flex-wrap gap-2">
      <Chip name={name} value="" current={value} onChange={onChange} muted><Circle aria-hidden="true" size={17} />Sem registro nesta etapa</Chip>
      <Chip name={name} value={amandaSkippedOutcome} current={value} onChange={onChange} muted>{outcomeIcons[amandaSkippedOutcome]}{amandaSkippedOutcome}</Chip>
    </div>
  </div>;
}

/** O que dizer, o que observar e quando parar ficam à vista; preparo e ritmo ficam sob demanda. */
export function StepBrief({ step, modeLabel }: { step: AmandaStep; modeLabel: string }) {
  return <div className="space-y-3">
    <p className="amanda-mode text-sm font-medium">{modeLabel}</p>
    <p className="amanda-invite amanda-row rounded-xl border p-3 text-base sm:text-lg"><MessageCircle aria-hidden="true" size={21} className="amanda-row-icon" /><span><strong>Diga: </strong>{step.prompt}</span></p>
    {step.spokenPrompt && <p className="amanda-row"><MessageCircle aria-hidden="true" size={19} className="amanda-row-icon" /><span><strong>Segunda amostra, só oral: </strong>Feche o estímulo antes de ler em voz alta: “{step.spokenPrompt}”</span></p>}
    <p className="amanda-row"><Eye aria-hidden="true" size={19} className="amanda-row-icon" /><span><strong>Observe: </strong>{step.observe}</span></p>
    <p className="amanda-row amanda-limit rounded-lg bg-muted p-3 text-sm"><Flag aria-hidden="true" size={18} className="amanda-row-icon" /><span><strong>Pare quando: </strong>{step.limit}</span></p>
    <details className="rounded-lg border px-3 pb-2" data-testid="amanda-step-details">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Preparo e ritmo</summary>
      <p className="amanda-row"><ClipboardList aria-hidden="true" size={19} className="amanda-row-icon" /><span><strong>Prepare: </strong>{step.setup}</span></p>
      <ol aria-label="Ritmo da aplicação" className="amanda-rhythm">
        <li>Convide</li><li>Espere</li><li>Só então apoie</li><li>Respeite a recusa</li>
      </ol>
    </details>
  </div>;
}

export type StopState = "current" | "recorded" | "skipped" | "partial" | "missing" | "ahead";
const stopIcons: Record<StopState, ReactNode> = {
  current: <CircleDot aria-hidden="true" size={15} />,
  recorded: <CircleCheck aria-hidden="true" size={15} />,
  skipped: <SkipForward aria-hidden="true" size={15} />,
  partial: <Pencil aria-hidden="true" size={15} />,
  missing: <Circle aria-hidden="true" size={15} />,
  ahead: <Circle aria-hidden="true" size={15} />,
};
export const StopIcon = ({ state }: { state: StopState }) => <span className="amanda-stop-icon">{stopIcons[state]}</span>;

/** Barra de avanço do roteiro. Mostra por onde a aplicação já passou, não desempenho. */
export function JourneyBar({ position, total }: { position: number; total: number }) {
  return <div className="amanda-progress" aria-hidden="true"><span style={{ width: `${Math.round(((position + 1) / Math.max(total, 1)) * 100)}%` }} /></div>;
}

/**
 * Moldura lúdica da tela da criança: guia do NeuroPed com uma frase fixa de acolhimento.
 * Nada nela reage a toque, acerto, velocidade ou insistência: sem estrelas, sem contagem e sem
 * mensagem de elogio durante a coleta. No visual tranquilo, some.
 */
export function ChildFrame({ children }: { calm: boolean; neutral?: boolean; children: ReactNode }) {
  return <>{children}</>;
}

/** Capítulos de ambientação fora da tela do estímulo; não dependem de respostas. */
export function ChapterScene({ months, phase, calm }: { months: number; phase: "welcome" | "transition"; calm: boolean }) {
  if (months < 24) return null;
  const adult = months >= 216;
  const teen = months >= 144;
  const text = phase === "welcome"
    ? adult ? "Início das atividades. Use sua forma habitual de resposta." : teen ? "Vamos percorrer algumas situações, uma de cada vez." : months >= 72 ? "Vamos começar as missões, uma de cada vez." : "Vamos começar. Uma atividade de cada vez."
    : adult ? "Próxima atividade. Você pode pedir esclarecimento." : "Próxima atividade. Podemos fazer uma pausa.";
  return <div className="amanda-chapter" data-testid={`amanda-${phase}`}>
    {!calm && <svg className="amanda-scene-art" aria-hidden="true" viewBox="0 0 120 60" width="120" height="60">
      <rect x="2" y="4" width="116" height="52" rx="17" fill="currentColor" opacity="0.12" />
      <circle cx="30" cy="29" r="12" fill="currentColor" opacity="0.3" />
      <path d="M57 25h40M57 36h27" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
    </svg>}
    <p>{text}</p>
  </div>;
}
