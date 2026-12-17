import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, BookOpen, Compass, Footprints, Pause, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import data from "@/features/alfabetizacao/colecoes.json";

type Collection = keyof typeof data;
type Step = { instructions: string; mode: string; tiles?: string[]; reveal?: string };
type Activity = { id: number; title: string; group: string; page: number; adult: string[]; steps: Step[]; revisit?: boolean };
const editions: Record<Collection, { name: string; summary: string; label: string }> = {
  missoes: { name: "Missão leitura", summary: "30 brincadeiras para fazer juntos, em 5 a 10 minutos.", label: "Missão" },
  fichas: { name: "Do som à leitura", summary: "20 práticas para ouvir, juntar letras, escrever e entender o que leu.", label: "Ficha" },
};
const letters = ["A","B","C","D","E","É","F","G","H","I","J","L","M","N","O","P","Q","R","S","T","U","V","X","Z","LH"];
const formatNumber = (id: number) => String(id).padStart(2, "0");

function PlayRound({ step }: { step: Step }) {
  const [taps, setTaps] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [pieces, setPieces] = useState<string[]>([]);
  const [showModel, setShowModel] = useState(false);
  const [covered, setCovered] = useState(false);
  const toggle = (n: number) => setSelected(previous => previous.includes(n) ? previous.filter(i => i !== n) : [...previous,n]);
  return (
    <div className="space-y-4">
      <p className="text-lg font-medium leading-relaxed">{step.instructions}</p>
      {step.tiles?.length ? (
        <div className="flex flex-wrap gap-2" aria-label="Cartões da rodada">
          {step.tiles.map((tile,i) => <Button key={i} type="button"
            variant={selected.includes(i) ? "default" : "outline"} aria-pressed={selected.includes(i)}
            className="h-auto min-h-12 min-w-12 max-w-full whitespace-normal px-4 py-2 text-base tracking-wide"
            onClick={() => toggle(i)}>{tile}</Button>)}
        </div>
      ) : null}
      {step.mode === "toques" && <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Toque no botão, bata na mesa ou faça palmas.</p>
        <div role="status" aria-live="polite" className="flex min-h-10 flex-wrap items-center gap-2">
          <span className="sr-only">{taps} {taps === 1 ? "toque" : "toques"}</span>
          {Array.from({length:taps},(_,i)=><span aria-hidden="true" key={i} className="h-6 w-6 rounded-full border-2 border-primary bg-primary/20" />)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-12" onClick={()=>setTaps(n=>Math.min(n+1,12))} disabled={taps===12}>Marcar um toque</Button>
          <Button className="min-h-12" variant="outline" onClick={()=>setTaps(0)}>Zerar toques</Button>
        </div>
      </div>}
      {step.mode === "letras" && <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Use as letras da tela ou monte com papel e lápis.</p>
        <div role="status" aria-label="Montagem" className="min-h-14 break-all rounded-xl border border-dashed p-3 text-xl font-semibold tracking-widest">
          {covered ? "Montagem coberta" : pieces.join("") || "Escolha as letras"}
        </div>
        <div className="flex flex-wrap gap-2">
          {letters.map(letter=><Button key={letter} className="min-h-11 min-w-11 px-2" variant="outline"
            disabled={covered || pieces.length===16} onClick={()=>setPieces(p=>[...p,letter])}>{letter}</Button>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" variant="outline" disabled={covered || !pieces.length} onClick={()=>setPieces(p=>p.slice(0,-1))}>Retirar última</Button>
          <Button className="min-h-11" variant="outline" onClick={()=>{setPieces([]);setCovered(false);}}>Começar outra montagem</Button>
          <Button className="min-h-11" variant="outline" onClick={()=>setCovered(b=>!b)}>{covered?"Mostrar montagem":"Cobrir montagem"}</Button>
        </div>
      </div>}
      {step.reveal && <div className="space-y-2">
        <Button variant="outline" className="min-h-11" aria-expanded={showModel}
          onClick={()=>setShowModel(v=>!v)}>{showModel ? "Guardar modelo" : "Conferir com o adulto"}</Button>
        {showModel && <p className="text-xl font-bold tracking-wider">{step.reveal}</p>}
      </div>}
      {step.mode === "oral" && <p className="text-sm text-muted-foreground">Pode responder falando, apontando ou mostrando com um gesto.</p>}
    </div>
  );
}

export default function AlfabetizacaoFamiliaPage() {
  const [collection, setCollection] = useState<Collection>("missoes");
  const [current, setCurrent] = useState<Activity|null>(null);
  const [phase, setPhase] = useState<"mapa"|"preparo"|"jogo"|"pausa"|"fim">("mapa");
  const [returnPhase, setReturnPhase] = useState<"preparo"|"jogo">("jogo");
  const [round, setRound] = useState(0);
  const [visited, setVisited] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) title.current?.focus();
    mounted.current = true;
  }, [phase, round]);
  const edition = editions[collection];
  const list: Activity[] = data[collection];
  const groups = [...new Set(list.map(item=>item.group))];
  const id = current ? collection + "-" + current.id : "";
  const start = (item: Activity) => {
    setCurrent(item); setRound(0); setFeedback(""); setPhase("preparo");
  };
  const playTitle = phase==="preparo" ? "Prepare a brincadeira" : phase==="pausa" ? "Uma pausa faz bem" : phase==="fim" ? "Obrigado por brincar!" : current?.title;
  return (
    <div className="proportion-safe-page mx-auto max-w-5xl space-y-5 px-3 pb-20 pt-4 sm:px-6">
      <Link href="/portal-familia" className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-primary hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Portal da família
      </Link>
      <header className="rounded-3xl border border-primary/20 bg-primary/5 p-5 sm:p-8">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary"><BookOpen className="h-5 w-5" aria-hidden="true" /> Brincar e ler · NeuroPed</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Do som à leitura</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">Um adulto, uma criança e alguns minutos para brincar com os sons e as palavras. Comecem pelo que está ao alcance hoje, sem pressa para avançar.</p>
      </header>
      {phase==="mapa" ? <>
        <div className="grid gap-3 sm:grid-cols-2" aria-label="Escolha o caderno">
          {(Object.keys(editions) as Collection[]).map(key=><button type="button" key={key}
            className={`min-h-24 rounded-2xl border p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${collection===key ? "border-primary bg-primary/10" : "bg-card hover:bg-muted"}`}
            onClick={()=>setCollection(key)} aria-pressed={collection===key}>
            <span className="flex items-center gap-2 text-lg font-bold">{key==="missoes"?<Compass className="h-5 w-5" aria-hidden="true" />:<BookOpen className="h-5 w-5" aria-hidden="true" />}{editions[key].name}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{editions[key].summary}</span>
          </button>)}
        </div>
        <details className="rounded-2xl border bg-card px-4">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Não sabe por onde começar?</summary>
          <div className="space-y-2 pb-4 text-sm text-muted-foreground">
            <p>Se a criança está começando a perceber os pedaços das palavras, escolham uma atividade de escuta. Se já reconhece letras, experimentem juntar dois sons. Se lê palavras, tentem ler uma frase e fazer o que ela pede.</p>
            <p>O adulto lê as instruções. Nas rodadas de escuta, diga as palavras sem mostrar a escrita. Em uma rodada de leitura, deixe a criança tentar antes de ler por ela. Acolha a pronúncia da região.</p>
            <p>Em um papel, se quiser, anotem só um exemplo: o que tentou, o que fez por conta própria e qual ajuda funcionou. Pausa não é erro.</p>
          </div>
        </details>
        <section aria-labelledby="alfabetizacao-mapa">
          <h2 id="alfabetizacao-mapa" ref={title} tabIndex={-1} className="text-2xl font-bold">Escolham uma brincadeira</h2>
          {groups.map(group=><div key={group} className="mt-4 rounded-2xl border bg-card p-3 sm:p-4">
            <h3 className="mb-2 flex items-center gap-2 text-base font-semibold"><Footprints className="h-4 w-4 text-primary" aria-hidden="true" />{group}</h3>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {list.filter(item=>item.group===group).map(item=><li key={item.id}>
                <button type="button" onClick={()=>start(item)} className="flex min-h-14 w-full items-start gap-3 rounded-xl border px-3 py-2 text-left hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="rounded-lg bg-primary/10 px-2 py-1 text-sm font-bold text-primary"><span className="sr-only">{edition.label} </span>{formatNumber(item.id)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{item.title}</span>
                    {item.revisit && <span className="block text-xs text-muted-foreground">Para retomar</span>}
                    {visited[collection+"-"+item.id] && <span className="block text-xs text-muted-foreground">Já brincamos nesta visita</span>}
                  </span>
                </button>
              </li>)}
            </ul>
          </div>)}
        </section>
      </> : current && <section aria-labelledby="alfabetizacao-etapa" className="space-y-4 rounded-3xl border bg-card p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-primary">{edition.label} {formatNumber(current.id)} · {current.group}</p>
          <Button variant="ghost" className="min-h-11" onClick={()=>setPhase("mapa")}>Voltar ao mapa</Button>
        </div>
        <h2 id="alfabetizacao-etapa" ref={title} tabIndex={-1} className="text-2xl font-bold">{playTitle}</h2>
        {phase==="preparo" && <>
          <p className="text-lg font-semibold">{current.title}</p>
          <p className="text-sm text-muted-foreground">Adulto: leia estas orientações sem mostrar os exemplos ou as respostas antes da hora.</p>
          <div className="space-y-2 rounded-2xl bg-muted p-4">
            {current.adult.map((line,i)=><p key={i} className="text-sm leading-6">{line}</p>)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-12" onClick={()=>setPhase("jogo")}>Começar a brincar</Button>
            <Button className="min-h-12" variant="outline" onClick={()=>{setReturnPhase("preparo");setPhase("pausa");}}>Fazer uma pausa</Button>
          </div>
        </>}
        {(phase==="jogo" || (phase==="pausa" && returnPhase==="jogo")) && <div hidden={phase!=="jogo"} className="space-y-4">
          <p className="text-sm text-muted-foreground">Rodada {round+1} de {current.steps.length}</p>
          <PlayRound key={id+"-"+round} step={current.steps[round]} />
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-12" onClick={()=>{
              if (round+1 < current.steps.length) setRound(round+1);
              else { setVisited(previous=>({...previous,[id]:true}));setPhase("fim"); }
            }}>{round+1<current.steps.length?"Próxima rodada":"Encerrar brincadeira"}</Button>
            <Button variant="outline" className="min-h-12" onClick={()=>{setReturnPhase("jogo");setPhase("pausa");}}>
              <Pause className="mr-1 h-4 w-4" aria-hidden="true" />Fazer uma pausa
            </Button>
          </div>
        </div>}
        {phase==="pausa" && <>
          <p className="text-muted-foreground">Podem continuar daqui quando quiserem. Se preferirem, voltem ao mapa.</p>
          <Button className="min-h-12" onClick={()=>setPhase(returnPhase)}>Retomar brincadeira</Button>
        </>}
        {phase==="fim" && <>
          <p className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />Hoje vocês praticaram juntos. Como foi brincar?</p>
          <div className="flex flex-wrap gap-2">{["Quero repetir","Gostei","Quero uma pausa"].map(option=>
            <Button key={option} variant={feedback===option?"default":"outline"} aria-pressed={feedback===option} className="min-h-11" onClick={()=>setFeedback(option)}>{option}</Button>)}</div>
          <p role="status" className="text-sm text-muted-foreground">{feedback==="Quero repetir"?"Podem brincar de novo quando quiserem.":feedback==="Quero uma pausa"?"Tudo bem parar por aqui.":feedback?"Que bom que vocês brincaram juntos.":""}</p>
          <Button className="min-h-12" variant="outline" onClick={()=>start(current)}>Repetir brincadeira</Button>
        </>}
        <p className="border-t pt-3 text-xs text-muted-foreground">Adaptação de {edition.name}, p. {current.page}.</p>
      </section>}
      <footer className="space-y-1 rounded-xl border bg-muted/50 p-3 text-sm text-muted-foreground">
        <p>Material pedagógico do NeuroPed. Não é avaliação clínica e não gera nota, diagnóstico ou relatório.</p>
        <p>Não pedimos nome ou idade. Respostas e progresso não são enviados nem guardados ao sair da página.</p>
      </footer>
    </div>
  );
}
