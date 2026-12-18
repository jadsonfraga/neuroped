import { useState } from "react";
import { Hash, Shuffle } from "lucide-react";
import { makeRecognitionDeck, type RecognitionUpper } from "@/lib/numerosReconhecimento";
import { PartDone } from "@/components/aventura";

const control = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-card px-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";
const pressed = (active: boolean) => active ? " border-primary bg-primary/10" : "";

export default function Numeros() {
  const [upper, setUpper] = useState<RecognitionUpper>(9);
  const [deck, setDeck] = useState(() => makeRecognitionDeck(9));
  const [mode, setMode] = useState<"card" | "grid">("card");
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);

  function restart(next: RecognitionUpper) {
    setUpper(next);
    setDeck(current => makeRecognitionDeck(next, current));
    setIndex(0);
    setFinished(false);
  }

  return (
    <section aria-labelledby="numeros-heading" className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <header className="space-y-2">
        <h1 id="numeros-heading" className="flex items-center gap-3 text-2xl font-bold sm:text-3xl">
          <Hash aria-hidden="true" className="h-11 w-11 rounded-xl bg-primary/10 p-3 text-primary" />
          Números
        </h1>
        <p className="text-muted-foreground">Mostre os números fora de ordem e pergunte: “Que número é este?”</p>
      </header>
      <div className="space-y-3">
        <div role="group" aria-label="Intervalo" className="space-y-1.5">
          <p className="text-sm">Intervalo</p>
          <div className="flex flex-wrap gap-2">
            {([9, 20] as const).map(item => (
              <button key={item} type="button" aria-pressed={upper === item} className={control + pressed(upper === item)}
                onClick={() => { if (upper !== item) restart(item); }}>0 a {item}</button>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Apresentação" className="space-y-1.5">
          <p className="text-sm">Apresentação</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={mode === "card"} className={control + pressed(mode === "card")} onClick={() => setMode("card")}>Um por vez</button>
            <button type="button" aria-pressed={mode === "grid"} className={control + pressed(mode === "grid")} onClick={() => setMode("grid")}>Todos os números</button>
          </div>
        </div>
        <button type="button" className={control} onClick={() => restart(upper)}>
          <Shuffle aria-hidden="true" className="h-4 w-4" /> Embaralhar
        </button>
      </div>

      {mode === "card" ? (
        <div className="space-y-3 rounded-3xl border bg-card p-3 sm:p-4">
          <div className="grid min-h-36 place-items-center rounded-2xl border border-primary/25 bg-primary/5 p-4 text-center" aria-live="polite">
            {finished ? <PartDone show sound={false} message="Fim dos cartões" /> :
              <span data-testid="numero-atual" className="text-7xl font-bold leading-none tabular-nums">{deck[index]}</span>}
          </div>
          <progress
            data-testid="numeros-progresso"
            className="h-3 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-amber-300 [&::-moz-progress-bar]:bg-amber-300"
            max={deck.length}
            value={finished ? deck.length : index}
            aria-label={`Cartões vistos: ${finished ? deck.length : index} de ${deck.length}`}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className={control} disabled={index === 0}
              onClick={() => { if (finished) setFinished(false); else setIndex(current => current - 1); }}>Anterior</button>
            <p className="text-sm text-muted-foreground">Cartão {index + 1} de {deck.length}</p>
            <button type="button" className={control + pressed(true)} disabled={finished}
              onClick={() => { if (index === deck.length - 1) setFinished(true); else setIndex(current => current + 1); }}>
              {index === deck.length - 1 ? "Concluir" : "Próximo"}
            </button>
          </div>
        </div>
      ) : (
        <ul aria-label="Números embaralhados" className="grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-3">
          {deck.map(value => <li key={value} className="grid h-16 min-w-0 place-items-center rounded-xl border bg-card text-3xl font-bold tabular-nums">{value}</li>)}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">Atividade de reconhecimento visual, sem som, pontuação ou registro de respostas.</p>
    </section>
  );
}
