import { useState } from "react";
import type { AmandaChoiceMode } from "./plan";

/** Seleção visual transitória, sem gabarito, persistência ou ligação com anotações. */
export function ChoiceCards({ items, mode }: { items: readonly string[]; mode: AmandaChoiceMode }) {
  const [selected, setSelected] = useState<readonly number[]>([]);
  function choose(index: number) {
    setSelected(previous => previous.includes(index) ? previous.filter(i => i !== index)
      : mode === "single" ? [index] : [...previous, index]);
  }
  return <div className="space-y-2 py-4">
    <p className="text-center text-sm">Se quiser, toque no cartão que escolher. Você também pode responder do seu jeito.</p>
    <div role="group" aria-label="Cartões para escolher" className="flex flex-wrap justify-center gap-3">
      {items.map((item, index) => <button key={index} type="button" className="amanda-choice min-w-0 rounded-2xl border-2 bg-card px-4 py-3 text-3xl font-semibold sm:text-4xl"
        aria-label={`Opção ${index + 1}`} aria-pressed={selected.includes(index)} onClick={() => choose(index)}>
        {item}
      </button>)}
    </div>
  </div>;
}
