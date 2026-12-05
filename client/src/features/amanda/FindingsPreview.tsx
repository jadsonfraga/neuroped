import { useRef, type Dispatch, type SetStateAction } from "react";
import type { AmandaFinding } from "./observation";

type Gap = { id: string; title: string; reason: string };

export type AmandaPreviewDraft = {
  selected: Record<string, boolean>;
  edit: { source: string; text: string } | null;
};

export const emptyAmandaPreviewDraft: AmandaPreviewDraft = { selected: {}, edit: null };

type Props = {
  findings: AmandaFinding[];
  gaps: Gap[];
  draft: AmandaPreviewDraft;
  setDraft: Dispatch<SetStateAction<AmandaPreviewDraft>>;
};

/** The session owns the draft so returning to the circuit keeps the review in memory. */
export function AmandaFindingsPreview({ findings, gaps, draft, setDraft }: Props) {
  const previewField = useRef<HTMLTextAreaElement>(null);
  const selected = findings.filter(finding => draft.selected[finding.id]);
  const source = JSON.stringify(selected.map(({ id, text }) => [id, text]));
  const composed = selected.map(finding => finding.text).join("\n\n");
  const previousEdit = draft.edit && draft.edit.source !== source ? draft.edit : null;
  const text = draft.edit && !previousEdit ? draft.edit.text : composed;

  function discardEdit() {
    setDraft(current => ({ ...current, edit: null }));
    previewField.current?.focus();
  }

  return <section className="space-y-3 rounded-xl border p-3" aria-labelledby="amanda-findings-title" data-testid="amanda-findings">
    <h3 id="amanda-findings-title" className="text-lg font-semibold">Observação direta — Amanda · prévia para revisão médica</h3>
    <p className="text-sm">Temporária, não salva, sem cópia ou envio automático. Só entram achados com fato descrito; a decisão sobre o laudo é do médico.</p>
    {findings.length === 0
      ? <p className="text-sm">Nenhum registro elegível ainda. Veja as lacunas abaixo.</p>
      : <fieldset className="space-y-1">
        <legend className="text-sm font-medium">Achados elegíveis</legend>
        {findings.map(f => <label key={f.id} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(draft.selected[f.id])} onChange={e => {
            const checked = e.target.checked;
            setDraft(current => ({ ...current, selected: { ...current.selected, [f.id]: checked } }));
          }} />
          {f.title}
        </label>)}
      </fieldset>}
    {previousEdit && <p id="amanda-preview-changed" className="rounded-lg border p-3 text-sm" role="status">
      Os achados da prévia mudaram. Sua edição anterior continua disponível para consulta. Para editar a prévia atual, descarte a edição anterior.
    </p>}
    <label className="block text-sm font-medium">{previousEdit ? "Texto da prévia atual" : "Texto da prévia (editável)"}
      <textarea ref={previewField} className="mt-1 block min-h-32 w-full rounded-lg border bg-background px-3 py-2 text-foreground" value={text}
        readOnly={Boolean(previousEdit)} aria-describedby={previousEdit ? "amanda-preview-changed" : undefined}
        onChange={e => {
          const edited = e.target.value;
          setDraft(current => ({ ...current, edit: { source, text: edited } }));
        }} placeholder="Selecione achados acima para montar a prévia." data-testid="amanda-findings-text" />
    </label>
    {previousEdit ? <details className="space-y-2 rounded-lg border px-3 pb-2">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Consultar edição anterior</summary>
      <label className="block text-sm font-medium">Edição anterior da prévia
        <textarea className="mt-1 block min-h-32 w-full rounded-lg border bg-background px-3 py-2 text-foreground" value={previousEdit.text} readOnly />
      </label>
      <button type="button" className="min-h-11 text-sm underline" onClick={discardEdit}>Descartar edição anterior</button>
    </details> : draft.edit && <button type="button" className="min-h-11 text-sm underline" onClick={discardEdit}>Desfazer edições e remontar pelos achados</button>}
    {gaps.length > 0 && <details>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Lacunas e registros fora da prévia ({gaps.length})</summary>
      <ul className="list-disc space-y-1 pl-5 text-sm" data-testid="amanda-findings-gaps">
        {gaps.map(g => <li key={g.id}><strong>{g.title}:</strong> {g.reason}</li>)}
      </ul>
    </details>}
  </section>;
}
