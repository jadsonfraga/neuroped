import type { ScreenPresentation } from "./screenRecords";

export function ScreenReview({ presentations }: { presentations: readonly ScreenPresentation[] }) {
  if (!presentations.length) return null;
  return <div className="space-y-2 text-sm">
    <p>Registrado pela tela compartilhada. Não distingue quem tocou.</p>
    {presentations.map((item, index) => <div key={index} className="min-w-0 break-words rounded-lg border p-2" data-testid="amanda-screen-presentation">
      <p className="font-semibold">{index === 0 ? "Apresentação 1" : `Reapresentação ${index + 1}`}</p>
      {item.kind === "direct" ? <>
        {Array.from({ length: item.round }, (_, i) => {
          const taps = item.taps.filter(tap => tap.rodada === i + 1);
          return <p key={i}>{item.twoRounds ? `Rodada ${i + 1} (${i === 0 ? "vermelho" : "azul"})` : "Toques"}: {
            taps.length ? taps.map(tap => `${tap.ordem}. ${tap.valor}`).join(" → ") : "Sem toque registrado"
          }.</p>;
        })}
        {item.twoRounds && item.round === 1 && <p>Rodada 2 não apresentada.</p>}
      </> : <>
        <p>Primeira escolha: {item.firstChoice ?? "Sem escolha registrada"}.</p>
        {(item.mission.kind === "sequence" || item.mission.kind === "turn") &&
          <p>Sequência final: {item.play.assembled.map(option => option.label).join(" → ") || "Sem peças registradas"}.</p>}
        {item.removals.length > 0 && <p>Retiradas: {item.removals.join(" → ")}.</p>}
      </>}
    </div>)}
  </div>;
}
