import { circuitCoverage } from "./circuito";
import type { AmandaPlan } from "./plan";

export const circuitContextOptions = [
  "Sono diferente do habitual", "Fome referida", "Doença ou mal-estar referido",
  "Medicação mencionada hoje", "Humor diferente do habitual", "Acompanhante presente",
] as const;
export type CircuitContext = typeof circuitContextOptions[number];

export function Circuito60Panel({ plan, context, onContext, describe }: {
  plan: AmandaPlan;
  context: readonly CircuitContext[];
  onContext?: (item: CircuitContext, checked: boolean) => void;
  describe?: (index: number) => string;
}) {
  const { domains, unclassified, plannedMinutes } = circuitCoverage(plan);
  const stations = (items: typeof unclassified) => <ul className="list-disc space-y-1 pl-5 text-sm">
    {items.map(item => (
      <li key={item.index} className="break-words">
        {item.title} · {item.source} · {item.minutes} min {describe ? `· ${describe(item.index)}` : "estimados"}
      </li>
    ))}
  </ul>;
  return (
    <section aria-label="Circuito Amanda 60: painel da aplicadora" data-testid="amanda-circuito-60" className="space-y-3 rounded-2xl border p-3 sm:p-4">
      <h2 className="text-base font-semibold">Circuito Amanda 60 · piloto</h2>
      <p className="text-sm">Roteiro atual: até {plannedMinutes} min ativos. A lista mostra oportunidades planejadas, não habilidades comprovadas.</p>
      {onContext ? (
        <fieldset className="grid gap-x-3 sm:grid-cols-2">
          <legend className="text-sm font-semibold">Contexto de hoje · opcional</legend>
          {circuitContextOptions.map(item => <label key={item} className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={context.includes(item)} onChange={event => onContext(item, event.target.checked)} />{item}
          </label>)}
        </fieldset>
      ) : <p className="text-sm">Contexto informado: {context.length ? context.join("; ") : "não informado"}.</p>}
      {domains.map(domain => <div key={domain.id} className="space-y-1" data-testid={`amanda-circuito-${domain.id}`}>
        <h3 className="text-sm font-semibold">{domain.label}</h3>
        {domain.stations.length ? stations(domain.stations) : <p className="text-sm text-muted-foreground">Sem estação específica nesta rota · aguardando decisão clínica.</p>}
      </div>)}
      {unclassified.length > 0 && <div className="space-y-1">
        <h3 className="text-sm font-semibold">Outras amostras sem subdomínio atribuído</h3>
        {stations(unclassified)}
      </div>}
    </section>
  );
}
