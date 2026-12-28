import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, AudioLines, Baby, BookOpen, CalendarDays, Circle, CirclePause,
  ClipboardList, Clock3, Dog, DoorOpen, Droplet, Eye, Footprints, GlassWater, Hand, House, Map,
  MessageCircle, Minus, Moon, PackageOpen, Pencil, Puzzle, Shirt, Smile, SquareStack, Sun,
  TreeDeciduous, UserRound, UsersRound, Waves, type LucideIcon,
} from "lucide-react";
import { ParticipantPace } from "./AssistantAccess";
import { DrawingBoard } from "./ExamActivityResources";
import type { TabletExamCard as Card, TabletIcon } from "@/data/assistantTabletExam";
import { participationOutcomes, type AssistantObservation } from "@/lib/assistantObservation";

const art: Record<TabletIcon, [LucideIcon, string]> = {
  person: [UserRound, "Pessoa"], baby: [Baby, "Bebê"], eye: [Eye, "Olhar"], hand: [Hand, "Mão"],
  foot: [Footprints, "Pés"], voice: [AudioLines, "Voz"], pause: [CirclePause, "Pausa"],
  smile: [Smile, "Rosto sorridente"], wave: [Hand, "Aceno"], ball: [Circle, "Bola"], blocks: [SquareStack, "Blocos"],
  book: [BookOpen, "Livro"], dog: [Dog, "Cachorro"], moon: [Moon, "Lua"], basket: [PackageOpen, "Cesto"],
  left: [ArrowLeft, "Esquerda"], right: [ArrowRight, "Depois"], home: [House, "Casa"],
  tree: [TreeDeciduous, "Árvore"], line: [Minus, "Traço reto"], curve: [Waves, "Traço ondulado"],
  bottle: [Droplet, "Garrafa"], cup: [GlassWater, "Copo"], pen: [Pencil, "Lápis"], bag: [PackageOpen, "Mochila"],
  sun: [Sun, "Sol"], kite: [Shirt, "Pipa"], map: [Map, "Mapa"], puzzle: [Puzzle, "Encaixe ou jogo"],
  note: [ClipboardList, "Anotação"], talk: [MessageCircle, "Conversa"], group: [UsersRound, "Grupo"],
  clock: [Clock3, "Horário"], calendar: [CalendarDays, "Calendário"], door: [DoorOpen, "Saída"],
};
const button = "min-h-12 rounded-xl border bg-background px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function Figures({ icons, selected, onSelect }: {
  icons: readonly TabletIcon[];
  selected: number | null;
  onSelect?: (index: number) => void;
}) {
  const tile = "grid min-h-24 min-w-20 place-items-center gap-1 rounded-xl border border-primary/25 bg-background p-2 text-foreground sm:min-w-24";

  return <ul aria-label="Figuras da cena" className="flex flex-wrap justify-center gap-2">
    {icons.map((icon, index) => {
      const [Icon, label] = art[icon];
      const picture = <>
        {icon === "kite" ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="size-11 text-primary"><path d="M12 2 21 10 12 18 3 10 12 2Zm0 0v16m-9-8h18m-9 8-3 4 4 1" strokeLinejoin="round" /></svg>
          : icon === "bag" ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="size-11 text-primary"><path d="M9 6V5a3 3 0 0 1 6 0v1M7 22h10a3 3 0 0 0 3-3v-8a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v8a3 3 0 0 0 3 3Zm1-9h8v5H8z" strokeLinejoin="round" /></svg>
          : icon === "bottle" ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="size-11 text-primary"><path d="M10 2h4v4h-4zm0 4v2l-3 4v8a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-8l-3-4V6M7 14h10m-10 4h10" strokeLinejoin="round" /></svg>
          : <Icon aria-hidden="true" className="size-11 text-primary" strokeWidth={1.75} />}
        <span className="max-w-24 text-center text-sm font-medium">{label}</span>
      </>;
      return <li key={index}>{onSelect
        ? <button type="button" aria-pressed={selected === index} onClick={() => onSelect(index)}
            className={tile + " aria-pressed:ring-2 aria-pressed:ring-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"}>{picture}</button>
        : <div className={tile}>{picture}</div>}</li>;
    })}
  </ul>;
}

function Scene({ card, onCaptureDrawing }: { card: Card; onCaptureDrawing?: (lines: readonly string[]) => boolean }) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const listener = (next: MediaQueryListEvent) => {
      setReducedMotion(next.matches);
      if (next.matches) setPlaying(false);
    };
    preference.addEventListener("change", listener);
    return () => preference.removeEventListener("change", listener);
  }, []);
  useEffect(() => {
    if (!playing || reducedMotion) return;
    const timeout = window.setTimeout(() => {
      if (frame + 1 >= card.frames.length) setPlaying(false);
      else {
        setSelected(null);
        setFrame(frame + 1);
      }
    }, 3200);
    return () => window.clearTimeout(timeout);
  }, [playing, frame, card.frames.length, reducedMotion]);

  const moveTo = (next: number) => {
    setPlaying(false);
    setSelected(null);
    setFrame(next);
  };
  return <div className="space-y-3">
    <figure className="space-y-3 rounded-2xl border bg-primary/5 p-3 sm:p-4">
      <Figures icons={card.frames[frame].icons} selected={selected}
        onSelect={card.audience === "participant" && !playing ? index => setSelected(current => current === index ? null : index) : undefined} />
      <figcaption aria-live={playing && !reducedMotion ? "off" : "polite"} className="space-y-1 text-center">
        <p className="text-xs font-semibold text-muted-foreground">Cena {frame + 1} de {card.frames.length}</p>
        <p className="text-lg font-semibold">{card.frames[frame].caption}</p>
      </figcaption>
    </figure>
    {card.audience === "participant" && <p className="text-sm text-muted-foreground">Pode tocar, apontar ou responder do seu jeito. Tocar em uma figura não registra uma resposta.</p>}
    <div className="flex flex-wrap gap-2">
      <button className={button} type="button" disabled={frame === 0} onClick={() => moveTo(frame - 1)}>Cena anterior</button>
      <button className={button} type="button" disabled={frame === card.frames.length - 1} onClick={() => moveTo(frame + 1)}>Próxima cena</button>
      {!reducedMotion && <button className={button} type="button" onClick={() => {
        if (playing) setPlaying(false);
        else {
          setSelected(null);
          setFrame(0);
          setPlaying(true);
        }
      }}>{playing ? "Parar animação" : "Ver animação curta"}</button>}
    </div>
    {card.draw && <DrawingBoard allowUndo onCapture={onCaptureDrawing} instructions={onCaptureDrawing
      ? "Você pode desenhar com o dedo ou indicar sem tocar. A aplicadora pode registrar o traçado para revisar nesta sessão."
      : "Desenhe com o dedo ou mouse, ou responda sem tocar. O desenho não é salvo."} />}
  </div>;
}

export function TabletExamActivity({ card, note, onNote, showNotes = true, initiallyExpanded, onPauseChange, onParticipantClose, adultHold = false, onCaptureDrawing }: {
  onCaptureDrawing?: (lines: readonly string[]) => boolean;
  card: Card; note: AssistantObservation; showNotes?: boolean; initiallyExpanded?: boolean; onPauseChange?: (paused: boolean) => void; onParticipantClose?: () => void; adultHold?: boolean; onNote: (key: keyof AssistantObservation, value: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (open) title.current?.focus({ preventScroll: true });
  }, [open]);
  const adult = card.audience === "adult";
  return <details open={initiallyExpanded} className="scroll-mt-24 rounded-xl border bg-card" data-testid="assistant-tablet-activity">
    <summary className="cursor-pointer rounded-xl px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{card.title}</summary>
    <div className="space-y-4 border-t p-4">
      <p className="text-sm"><strong>1. Prepare. </strong>{card.prepare}</p>
      <p className="rounded-lg bg-primary/5 p-3"><strong>2. Convide. </strong>“{card.say}”</p>
      <button ref={opener} type="button" className={button} onClick={event => {
        // O diálogo nativo retorna a este controle, inclusive quando o toque não move o foco.
        event.currentTarget.focus({ preventScroll: true });
        dialog.current?.showModal();
        setOpen(true);
      }}>{adult ? "Ver figuras do roteiro da equipe" : "Abrir figuras e demonstração"}</button>
      <dialog ref={dialog} aria-label={card.title + (adult ? " · somente para a equipe" : " · cena virtual")}
        onCancel={event => { if (adultHold && !adult) event.preventDefault(); }}
        onClose={() => {
          setOpen(false);
          if (!adult) onParticipantClose?.();
          // "close" chega depois da restauração nativa. Não desfaça uma navegação posterior.
          const focused = document.activeElement;
          if (!focused || focused === document.body || dialog.current?.contains(focused)) {
            opener.current?.focus({ preventScroll: true });
          }
        }}
        className="m-auto max-h-[92dvh] w-11/12 max-w-2xl overflow-auto overscroll-contain rounded-2xl bg-background p-4 text-foreground backdrop:bg-slate-900">
        {open && <>
          <h3 ref={title} tabIndex={-1} className="mb-2 text-xl font-bold">{card.title}</h3>
          {adult ? <>
            <p className="mb-3 rounded-lg border p-2 font-semibold">Somente para a equipe: não exiba a tela à criança.</p>
            <Scene card={card} />
            <button type="button" onClick={() => dialog.current?.close()} className={button + " mt-3"}>Fechar roteiro</button>
          </> : <ParticipantPace onPauseChange={onPauseChange} adultHold={adultHold} closeLabel="Fechar proposta virtual" onClose={() => dialog.current?.close()}>
            <p className="text-xl">{card.say}</p>
            <Scene card={card} onCaptureDrawing={onCaptureDrawing} />
          </ParticipantPace>}
        </>}
      </dialog>
      <p className="text-sm"><strong>3. Observe. </strong>{card.observe}</p>
      <p className="rounded-lg border bg-muted/30 p-3 text-sm"><strong>Limite da atividade. </strong>{card.limit}</p>
      {showNotes && <>
      <label className="block text-sm font-medium">O que aconteceu · {card.title}
        <textarea className="mt-1 block w-full rounded-lg border bg-background p-3" value={note.reaction} rows={2}
          onChange={event => onNote("reaction", event.target.value)} />
      </label>
      <label className="block text-sm font-medium">Apoio realmente usado · {card.title}
        <textarea className="mt-1 block w-full rounded-lg border bg-background p-3" value={note.support} rows={2}
          placeholder="Ex.: indicou pelo olhar; o adulto tocou na opção indicada."
          onChange={event => onNote("support", event.target.value)} />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Se não foi possível continuar</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(participationOutcomes).map(([outcome, label]) =>
            <button key={outcome} type="button" className={button + " aria-pressed:border-primary aria-pressed:bg-primary/10"}
              aria-pressed={note.outcome === outcome} onClick={() => onNote("outcome", note.outcome === outcome ? "" : outcome)}>{label.slice(0, -1)}</button>)}
        </div>
      </fieldset>
      </>}
    </div>
  </details>;
}
