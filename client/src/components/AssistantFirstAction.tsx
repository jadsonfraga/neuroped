import { useId, useState } from "react";
import { ArrowRight, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { examBandForCompletedMonths } from "@/data/assistantAgeRouting";

export function AssistantAgeLookup({ onChoose }: { onChoose: (label: string) => void }) {
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  function choose() {
    const band = examBandForCompletedMonths(value);
    if (band) {
      setError("");
      onChoose(band);
    } else {
      setError(/^0{1,3}$/.test(value)
        ? "Nos primeiros dias, selecione diretamente: Nascimento a 27 dias ou 28 dias a 2 meses."
        : "Informe de 1 a 239 meses completos ou selecione a faixa acima.");
    }
  }
  return <div className="mt-3 space-y-1 text-sm">
    <label className="font-medium" htmlFor={id}>Localizar faixa pela idade em meses</label>
    <div className="flex flex-wrap items-center gap-2">
      <input id={id} inputMode="numeric" autoComplete="off" value={value} placeholder="Ex.: 48"
        aria-invalid={Boolean(error)} aria-describedby={error ? id + "-error" : undefined}
        onChange={event => { setValue(event.currentTarget.value); setError(""); }}
        onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); choose(); } }}
        className="min-h-12 w-28 rounded-lg border bg-background px-3" />
      <Button type="button" variant="outline" className="min-h-12 whitespace-normal" onClick={choose}>Usar faixa</Button>
    </div>
    {error && <p id={id + "-error"} role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}

export function AssistantFirstAction({ age, title, instruction, observation, action, onAction }: {
  age: string;
  title: string;
  instruction: string;
  observation?: string;
  action: string;
  onAction: () => void;
}) {
  const id = useId();
  return <section aria-labelledby={id} data-testid="assistant-first-action" className="min-w-0 space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm [overflow-wrap:anywhere]">
    <p className="flex flex-wrap items-center gap-2 font-semibold">
      <Compass aria-hidden="true" className="size-5 shrink-0 text-primary" />
      <span>Por onde começar</span><span className="rounded-md border bg-background px-2 py-1">{age}</span>
    </p>
    <h2 id={id} className="text-base font-semibold">{title}</h2>
    <p>{instruction}</p>
    {observation && <p><strong>O que observar: </strong>{observation}</p>}
    <Button type="button" className="h-auto min-h-12 max-w-full gap-2 whitespace-normal text-left" onClick={onAction}>{action}<ArrowRight aria-hidden="true" className="size-4 shrink-0" /></Button>
  </section>;
}
