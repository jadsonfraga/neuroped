import type { StepInteraction } from "./interaction";

export function InteractionReview({ data }: { data: StepInteraction }) {
  const { direct, sequence, challenge } = data;
  const label = (n: number) => n === 1 ? "Apresentação 1" : `Reapresentação ${n - 1}`;
  return <section aria-label="Registro digital temporário" className="mt-2 space-y-2 rounded-lg border p-2 text-sm">
    <p>Registrado pela tela compartilhada; não distingue quem tocou.</p>
    {direct && <ol className="list-decimal space-y-1 pl-5">
      {Array.from({ length: direct.presentations }, (_, i) => i + 1).map(n => {
        const taps = direct.taps.filter(x => x.presentation === n);
        return <li key={n}><strong>{label(n)}</strong>{taps.length
          ? <ul className="pl-2">{taps.map(t => <li key={t.ordem}>Regra {t.rodada} · toque {t.ordem}: {t.valor}</li>)}</ul>
          : <p>Nenhum toque registrado.</p>}</li>;
      })}
    </ol>}
    {sequence && <>
      {Array.from({ length: sequence.presentations }, (_, i) => i + 1).map(n => <p key={n}>{label(n)}</p>)}
      <p>Ordem apresentada: {sequence.order.join(" → ")}</p>
      <p>Primeira escolha: {sequence.first ?? "não registrada"}</p>
      <p>Sequência final: {sequence.final.length ? sequence.final.join(" → ") : "nenhuma figura na sequência"}</p>
      {sequence.repeated.length > 0 && <>
        <p>Toques repetidos em figura já colocada: {sequence.repeated.length}.</p>
        <ol aria-label="Toques repetidos">
          {sequence.repeated.map((item, i) => <li key={i}>{label(item.presentation)} · {item.value}</li>)}
        </ol>
      </>}
      {sequence.removed.length > 0 && <ul aria-label="Retiradas">
        {sequence.removed.map((item, i) => <li key={i}>Retirada pela aplicadora ({label(item.presentation)}): {item.value}</li>)}
      </ul>}
    </>}
    {challenge && <>
      {Array.from({ length: challenge.presentations }, (_, i) => <p key={i}>{label(i + 1)}</p>)}
      {Array.from({ length: challenge.round }, (_, i) => <p key={i}>{
        challenge.kind === "switch" ? `Rodada ${i + 1}` : "Escolha na tela"
      }: {challenge.choices.filter(choice => choice.round === i + 1).map(choice => choice.value).join(" → ") || "Nenhum toque registrado"}</p>)}
      {challenge.kind === "wrong" && challenge.revealed && <p>Escolha original mostrada pela aplicadora.</p>}
    </>}
  </section>;
}
