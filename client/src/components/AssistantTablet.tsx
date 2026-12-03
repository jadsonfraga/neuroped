import { useId, useRef, useState } from "react";
import { BookOpen, CheckSquare, ChevronRight, CircleHelp, Clock3, Cloud, FileText, Footprints, Gamepad2, GlassWater, Hand, House, Map, MessageCircle, Moon, MousePointer, PencilLine, Pause, Smile, Sun, TreeDeciduous, Eye, Flag, Waves, Route, Volleyball, ListOrdered } from "lucide-react";
import { type TabletTask, tabletVersion } from "@/data/assistantTablet";
import { participationOutcomes, type AssistantObservation } from "@/lib/assistantObservation";

const pictograms = {
  Rosto: Smile, Sorriso: Smile, Pausa: Pause, Mão: Hand, Pés: Footprints,
  Voz: MessageCircle, Olhar: Eye, Escolha: MousePointer, Abrigo: House, Lua: Moon, Marca: PencilLine,
  Linha: PencilLine, Onda: Waves, Praça: TreeDeciduous, Casa: House,
  Copo: GlassWater, Livro: BookOpen, Trajeto: Route, Sol: Sun,
  Jogo: Gamepad2, Regra: FileText, Turno: ChevronRight, Ler: BookOpen, Organizar: ListOrdered,
  Revisar: CheckSquare, Falar: MessageCircle, Indicar: Hand, Passar: Pause, Descanso: Cloud,
  Conversa: MessageCircle, Atividade: Volleyball, Mapa: Map, Horário: Clock3, "Pedir ajuda": CircleHelp,
  Texto: FileText, Checklist: CheckSquare, Exemplo: Flag, Passos: ListOrdered, "Outra forma": CircleHelp,
};

const clipText = {
  team: "Deixe o tablet voltado para a equipe. O adulto faz o convite e espera. Não apresente o vídeo à criança.",
  scene: "Passe uma cena por vez. Faça uma pausa e aceite outra forma de responder.",
  draw: "Mostre a área. Use o dedo ou aceite indicação. Não conduza a mão.",
  choice: "Mostre todas as figuras. Toque apenas se a pessoa quiser ou indicar claramente.",
  order: "As figuras podem ser selecionadas na ordem indicada. É possível desfazer ou passar.",
};

function Figure({ name }: { name: string }) {
  const Icon = pictograms[name as keyof typeof pictograms] ?? CircleHelp;
  return <span className="flex min-w-0 flex-col items-center gap-2 rounded-xl border bg-background p-3">
    {name === "Garrafa" || name === "Pipa" ? <svg role="img" aria-label={name} viewBox="0 0 48 48" className="h-12 w-12 text-primary">
      <path d={name === "Garrafa" ? "M19 8h10v6l5 6v21H14V20l5-6zM14 30h20" : "M24 4l14 16-14 16L10 20zM24 4v32l6 4-4 5"} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    </svg> : (name === "Linha" || name === "Onda") ? <svg role="img" aria-label={name} viewBox="0 0 100 50" className="h-12 w-20 text-primary">
      <path d={name === "Linha" ? "M10 25H90" : "M8 28Q20 2 36 25T64 25T92 20"} stroke="currentColor" strokeWidth="5" strokeLinecap="round" fill="none"/>
    </svg> : <Icon role="img" aria-label={name} className="h-12 w-12 text-primary" />}
    <span aria-hidden="true" className="text-sm font-semibold">{name}</span>
  </span>;
}

type Point = readonly [number,number];
function TouchBoard({ guides }: { guides: string[] }) {
  const [lines, setLines] = useState<Point[][]>([]);
  const pointer = useRef<number | null>(null);
  const coordinate = (event: React.PointerEvent<SVGSVGElement>): Point => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    return [Math.max(0, Math.min(600, (event.clientX-left)*600/width)), Math.max(0, Math.min(260, (event.clientY-top)*260/height))];
  };
  return <div className="space-y-3">
    {guides.some(g => g === "Linha" || g === "Onda") && <div className="flex justify-center gap-2">{guides.map(g => <Figure key={g} name={g}/>)}</div>}
    <svg viewBox="0 0 600 260" preserveAspectRatio="none" role="img" aria-label="Área de traço livre; a resposta também pode ser indicada por fala ou gesto"
      className="block h-52 w-full touch-none rounded-xl border bg-card text-primary"
      onPointerDown={event => {
        if (pointer.current !== null || event.button !== 0) return;
        pointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        const point = coordinate(event);
        setLines(previous => [...previous, [point]]);
      }}
      onPointerMove={event => {
        if (pointer.current !== event.pointerId) return;
        const point = coordinate(event);
        setLines(previous => [...previous.slice(0,-1), [...(previous.at(-1) ?? []), point]]);
      }}
      onPointerCancel={() => { pointer.current = null; }}
      onLostPointerCapture={() => { pointer.current = null; }}>
      {guides.includes("Trajeto") && <g fill="none" className="stroke-muted-foreground" strokeWidth="4" strokeDasharray="9 8">
        <path d="M34 130C150 -14 340 20 572 130M34 130C150 274 340 240 572 130"/>
        <circle cx="34" cy="130" r="12"/><circle cx="572" cy="130" r="12"/>
      </g>}
      {lines.map((line,i) => line.length === 1 ? <circle key={i} cx={line[0][0]} cy={line[0][1]} r="4" fill="currentColor"/> :
        <polyline key={i} points={line.map(p=>p.join(",")).join(" ")} stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>)}
    </svg>
    <button type="button" className={control} disabled={!lines.length} onClick={() => setLines(previous => previous.slice(0,-1))}>Desfazer último traço</button>
  </div>;
}

const control = "min-h-12 rounded-lg border bg-background px-3 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";
function Presentation({ task, close }: { task: TabletTask; close: () => void }) {
  const [step,setStep] = useState(0);
  const [picked,setPicked] = useState<string[]>([]);
  return <div className="space-y-4">
    <div className="flex flex-wrap justify-between gap-2">
      <h3 className="self-center text-xl font-bold">{task.title}</h3>
      <button type="button" className={control} onClick={close}>Sair da atividade</button>
    </div>
    <p className="text-lg">{task.say}</p>
    {task.kind === "draw" && <TouchBoard guides={task.art}/>}
    {task.kind === "scene" && <div className="space-y-3">
      <Figure name={task.art[step]}/>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={control} disabled={step === 0} onClick={() => setStep(step-1)}>Voltar uma cena</button>
        <button type="button" className={control} disabled={step === task.art.length-1} onClick={() => setStep(step+1)}>Mostrar próxima cena</button>
      </div>
      <p className="text-sm" aria-live="polite">Cena {step+1} de {task.art.length}</p>
    </div>}
    {(task.kind === "choice" || task.kind === "order") && <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {task.art.map(name => <button type="button" key={name} aria-pressed={picked.includes(name)}
          className="min-w-0 rounded-xl outline-offset-2 aria-pressed:ring-2 aria-pressed:ring-primary"
          onClick={() => setPicked(current => task.kind === "choice" ? (current.includes(name) ? [] : [name]) :
            current.includes(name) ? current.filter(n=>n!==name) : current.length < 2 ? [...current,name] : current)}>
          <Figure name={name}/>
        </button>)}
      </div>
      <p className="text-sm" aria-live="polite">{picked.length ? picked.join(" → ") : "Nenhuma opção marcada."}</p>
    </div>}
    <p className="text-sm text-muted-foreground">Você pode falar, indicar, usar seu modo de comunicação ou passar. Não precisa tocar na tela.</p>
  </div>;
}

export function AssistantTabletTask({ task, note, onNote }: { task: TabletTask; note: AssistantObservation; onNote: (field:keyof AssistantObservation, value:string)=>void }) {
  const [media,setMedia] = useState(false);
  const [mediaError,setMediaError] = useState(false);
  const [session,setSession] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const fallback = useId();
  return <details className="rounded-xl border bg-card" data-testid="assistant-tablet-task">
    <summary className="cursor-pointer rounded-xl p-4 font-semibold">{task.title}</summary>
    <div className="space-y-4 border-t p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">{task.kind === "team" ? "Tela apenas para a equipe" : "Atividade observacional no tablet"}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{task.art.map(name => <Figure key={name} name={name}/>)}</div>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold">Diga</dt><dd>{task.say}</dd></div>
        <div><dt className="font-semibold">Como aplicar</dt><dd>{task.how}</dd></div>
        <div><dt className="font-semibold">O que pode acontecer</dt><dd>{task.observe}</dd></div>
        <div><dt className="font-semibold">O que não concluir</dt><dd>{task.limit}</dd></div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={control} onClick={() => { setMedia(!media); setMediaError(false); }} aria-expanded={media}>
          {media ? "Fechar demonstração" : "Ver demonstração da equipe"}</button>
        {task.kind !== "team" && <button type="button" className={control} onClick={() => { setMedia(false); dialog.current?.showModal(); }}>Apresentar no tablet</button>}
      </div>
      {media && <div className="space-y-2">
        {mediaError ? <p role="status" className="text-sm">O vídeo não abriu. Use a instrução e as figuras acima.</p> : <video
          src={import.meta.env.BASE_URL + "media/assistant-tablet/" + task.kind + ".mp4"} controls preload="metadata" playsInline muted
          aria-label="Demonstração visual para a equipe" aria-describedby={fallback} className="aspect-video w-full max-w-md rounded-xl border"
          onError={() => setMediaError(true)}/>}
        <p id={fallback} className="text-sm text-muted-foreground">{clipText[task.kind]} O vídeo não mostra a resposta da atividade.</p>
      </div>}
      {task.kind !== "team" && <dialog ref={dialog} aria-label={task.title} onClose={() => setSession(n=>n+1)}
        className="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-3xl overflow-y-auto rounded-2xl border bg-background p-5 text-foreground backdrop:bg-slate-900">
        <Presentation key={session} task={task} close={() => dialog.current?.close()}/>
      </dialog>}
      <label className="block text-sm font-semibold">Registro do que aconteceu
        <textarea rows={2} className="mt-1 w-full rounded-lg border bg-background p-3" value={note.reaction}
          onChange={event => onNote("reaction",event.target.value)} placeholder="Descreva uma ação ou reação, sem identificar o paciente."/>
      </label>
      <label className="block text-sm font-semibold">Apoio e condições
        <textarea rows={2} className="mt-1 w-full rounded-lg border bg-background p-3" value={note.support}
          onChange={event => onNote("support",event.target.value)} placeholder="Ex.: apontou; adulto tocou; repetiu a instrução; sem acesso ao toque."/>
      </label>
      <div className="flex flex-wrap gap-2">
        {Object.entries(participationOutcomes).map(([key,label]) => <button type="button" key={key} className={control+" aria-pressed:border-primary aria-pressed:bg-primary/10"}
          aria-pressed={note.outcome === key} onClick={() => onNote("outcome",note.outcome===key ? "" : key)}>{label.slice(0,-1)}</button>)}
      </div>
      <p className="text-xs text-muted-foreground">{tabletVersion} · Atividade autoral, não validada como teste.</p>
    </div>
  </details>;
}
