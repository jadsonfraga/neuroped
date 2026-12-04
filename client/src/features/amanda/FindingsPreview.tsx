import { useMemo, useState } from "react";

type Finding = { id: string; title: string; text: string };
type Gap = { id: string; title: string; reason: string };

/**
 * Prévia "Observação direta — Amanda" para revisão médica. Fica só em memória nesta aba:
 * não grava em prontuário, não copia e não envia. O médico escolhe os achados, edita o texto
 * e decide o que levar ao laudo pelo fluxo que já usa.
 */
export function AmandaFindingsPreview({ findings, gaps }: { findings: Finding[]; gaps: Gap[] }) {
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const composed = useMemo(() => findings.filter(f => selected[f.id]).map(f => f.text).join("\n\n"), [findings, selected]);
  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? composed;
  return <section className="space-y-3 rounded-xl border p-3" aria-labelledby="amanda-findings-title" data-testid="amanda-findings">
    <h3 id="amanda-findings-title" className="text-lg font-semibold">Observação direta — Amanda · prévia para revisão médica</h3>
    <p className="text-sm">Temporária, não salva, sem cópia ou envio automático. Só entram achados com fato descrito; a decisão sobre o laudo é do médico.</p>
    {findings.length === 0
      ? <p className="text-sm">Nenhum registro elegível ainda. Veja as lacunas abaixo.</p>
      : <fieldset className="space-y-1">
        <legend className="text-sm font-medium">Achados elegíveis</legend>
        {findings.map(f => <label key={f.id} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(selected[f.id])} onChange={e => { setSelected(s => ({ ...s, [f.id]: e.target.checked })); setEdited(null); }} />
          {f.title}
        </label>)}
      </fieldset>}
    <label className="block text-sm font-medium">Texto da prévia (editável)
      <textarea className="mt-1 block min-h-32 w-full rounded-lg border bg-background px-3 py-2 text-foreground" value={text}
        onChange={e => setEdited(e.target.value)} placeholder="Selecione achados acima para montar a prévia." data-testid="amanda-findings-text" />
    </label>
    {edited !== null && <button type="button" className="min-h-11 text-sm underline" onClick={() => setEdited(null)}>Desfazer edições e remontar pelos achados</button>}
    {gaps.length > 0 && <details>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Lacunas e registros fora da prévia ({gaps.length})</summary>
      <ul className="list-disc space-y-1 pl-5 text-sm" data-testid="amanda-findings-gaps">
        {gaps.map(g => <li key={g.id}><strong>{g.title}:</strong> {g.reason}</li>)}
      </ul>
    </details>}
  </section>;
}
