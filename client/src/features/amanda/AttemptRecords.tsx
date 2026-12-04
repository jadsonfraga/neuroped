import { eonSinglePlay, type EonSingleEvent } from "@/features/eon-digital/singleMission";
import type { AmandaAttempt } from "./observation";

const descriptions: Record<EonSingleEvent["kind"], string> = {
  select: "Toque na tela", adult: "Peça da aplicadora", reveal: "Aplicadora revelou a pista ou a escolha original",
  remove: "Aplicadora retirou a última peça", next: "Aplicadora apresentou a segunda condição",
};

function EonDetails({ attempt }: { attempt: Extract<AmandaAttempt, { kind: "eon" }> }) {
  const { mission, events } = attempt;
  const first = events.find(event => event.kind === "select");
  const sequence = eonSinglePlay(mission, events).assembled;
  const substituted = mission.kind === "wrong" && first && "label" in first
    ? mission.options.find(option => option.label !== first.label) : undefined;
  const second = events.findIndex(event => event.kind === "next");
  const groups = second < 0 ? [events] : [events.slice(0, second), events.slice(second + 1)];
  const multiple = mission.kind === "switch" || mission.kind === "choice";
  return <>
    <p>Ordem apresentada: {mission.options.map(item => item.label).join(" → ")}.</p>
    {substituted && <p>Figura diferente exibida pela missão: {substituted.label}.</p>}
    {mission.kind === "sequence" && <>
      <p>Primeira escolha: {first && "label" in first ? first.label : "Sem seleção registrada"}.</p>
      <p>Sequência final: {sequence.length ? sequence.map(item => item.label).join(" → ") : "Sem cenas selecionadas"}.</p>
    </>}
    {groups.map((group, index) => <div key={index}>
      {multiple && <p className="font-medium">Condição {index + 1}</p>}
      {index === 1 && <p>Ordem apresentada: {mission.second.map(item => item.label).join(" → ")}.</p>}
      {group.length ? <ol className="list-decimal space-y-1 pl-5" aria-label="Histórico da apresentação">
        {group.map((event, order) => <li key={order}>{descriptions[event.kind]}{"label" in event ? ": " + event.label : ""}</li>)}
      </ol> : <p>Sem ação registrada nesta condição.</p>}
    </div>)}
    {multiple && second < 0 && <p>Condição 2 não apresentada.</p>}
  </>;
}

function labels(attempt: AmandaAttempt): readonly [string, string][] {
  if (attempt.kind === "eon" && attempt.mission.kind === "sequence") return [
    ["temporal", "Compreensão temporal observada"], ["narrative", "Narrativa espontânea"], ["support", "Apoio nesta apresentação"],
  ];
  if (attempt.kind === "direct" && attempt.conditions.length > 1) return [
    ["first", "Observação e apoio na condição 1"], ["second", "Observação e apoio na condição 2"],
  ];
  if (attempt.kind === "direct") return [["first", "Observação e apoio nesta condição"]];
  return [["support", "Observação e apoio nesta apresentação"]];
}

export function AttemptRecords({ attempts, onNote }: {
  attempts: readonly AmandaAttempt[]; onNote?: (attempt: number, field: string, text: string) => void;
}) {
  if (!attempts.length) return null;
  return <section aria-label="Apresentações registradas" className="space-y-2 text-sm">
    <p className="font-semibold">Apresentações registradas</p>
    <p>Os toques descrevem ações na tela. Confirme quem tocou, o que a criança comunicou e o apoio recebido.</p>
    {attempts.map((attempt, index) => <fieldset key={index} className="min-w-0 space-y-2 break-words rounded-lg border p-2" data-testid="amanda-attempt">
      <legend className="px-1 font-medium">Apresentação {index + 1}</legend>
      {attempt.kind === "eon" && <EonDetails attempt={attempt} />}
      {attempt.kind === "direct" && <>
        {attempt.twoConditions && <p>Regras previstas: condição 1, vermelho. Condição 2, azul.</p>}
        {attempt.conditions.map((taps, condition) => <p key={condition}>
          Condição {condition + 1}: {taps.length ? taps.join(" → ") : "Sem toque registrado"}.
        </p>)}
        {attempt.twoConditions && attempt.conditions.length === 1 && <p>Segunda condição não apresentada.</p>}
      </>}
      {attempt.kind === "drawing" && <figure className="max-w-md">
        <figcaption>Traçado digital registrado. Sem comparação automática.</figcaption>
        <svg role="img" aria-label="Traçado digital registrado" viewBox="0 0 320 180" className="w-full rounded-lg border bg-white text-slate-900">
          {attempt.paths.map((path, order) => <path key={order} d={path} stroke="currentColor" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />)}
        </svg>
      </figure>}
      {attempt.kind === "visual" && <>
        <p>{attempt.ready ? "Ordem apresentada: " + attempt.order.join(" → ") : "Apresentação das figuras não confirmada"}.</p>
        <p>Figuras tocadas: {attempt.choices.length ? attempt.choices.join(" → ") : "Sem toque registrado"}.</p>
      </>}
      {labels(attempt).map(([key, label]) => onNote ? <label key={key} className="block font-medium">{label}
        <textarea rows={2} maxLength={300} className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2 font-normal"
          value={attempt.notes?.[key] ?? ""} onChange={event => onNote(index, key, event.target.value)} />
      </label> : attempt.notes?.[key] && <p className="whitespace-pre-wrap" key={key}>{label}: {attempt.notes[key]}</p>)}
    </fieldset>)}
  </section>;
}
