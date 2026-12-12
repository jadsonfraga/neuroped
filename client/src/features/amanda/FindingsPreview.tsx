import { SaveToolToProntuario } from "@/components/SaveToolToProntuario";
import { AMANDA_PRONTUARIO, buildToolReportItems } from "@/lib/toolReportProntuario";
import { useRef, type Dispatch, type SetStateAction } from "react";
import type { AmandaFinding, AmandaGap } from "./observation";
import {
  amandaPreviewEditText, amandaPreviewRebuild, amandaPreviewReviseEdit, amandaPreviewToggle, amandaPreviewView, type AmandaPreviewDraft,
} from "./previewState";

export { emptyAmandaPreviewDraft, type AmandaPreviewDraft } from "./previewState";

type Props = {
  findings: AmandaFinding[];
  gaps: AmandaGap[];
  draft: AmandaPreviewDraft;
  setDraft: Dispatch<SetStateAction<AmandaPreviewDraft>>;
};

/**
 * A sessão é dona do rascunho: voltar ao roteiro mantém seleção e edição em memória.
 * Se os achados mudarem depois da edição, a prévia fica desatualizada até a médica escolher revisar a edição ou remontar.
 */
export function AmandaFindingsPreview({ findings, gaps, draft, setDraft }: Props) {
  const previewField = useRef<HTMLTextAreaElement>(null);
  const view = amandaPreviewView(findings, draft);
  const stale = view.status === "stale";

  function rebuild(message: string) {
    if (!window.confirm(message)) return;
    setDraft(amandaPreviewRebuild);
    previewField.current?.focus();
  }
  function revise() {
    setDraft(current => amandaPreviewReviseEdit(current, findings));
    previewField.current?.focus();
  }

  return <section className="space-y-3 rounded-xl border p-3" aria-labelledby="amanda-findings-title" data-testid="amanda-findings" data-preview-state={view.status}>
    <h3 id="amanda-findings-title" className="text-lg font-semibold">Observação direta — Amanda · prévia para revisão médica</h3>
    <p className="text-sm">Temporária até você salvar no prontuário do paciente, sem cópia ou envio automático. Só entram achados com fato descrito; a decisão sobre o laudo é do médico.</p>
    {findings.length === 0
      ? <p className="text-sm">Nenhum registro elegível ainda. Veja as lacunas abaixo.</p>
      : <fieldset className="space-y-1">
        <legend className="text-sm font-medium">Achados elegíveis</legend>
        {findings.map(f => <label key={f.id} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(draft.selected[f.id])} onChange={e => {
            const checked = e.target.checked;
            setDraft(current => amandaPreviewToggle(current, f.id, checked));
          }} />
          {f.title}
        </label>)}
      </fieldset>}
    {stale && view.previous && <div id="amanda-preview-changed" className="space-y-2 rounded-lg border p-3 text-sm" role="status">
      <p><strong>Prévia desatualizada.</strong> Os achados mudaram depois da sua edição. O texto abaixo foi remontado pelos achados atuais e ainda não foi adotado; sua edição anterior está preservada.</p>
      {view.lost.length > 0 && <ul className="list-disc pl-5">{view.lost.map(title => <li key={title}>{title} deixou de ser elegível.</li>)}</ul>}
      <p>Escolha: revisar a edição anterior sobre os achados atuais, ou descartá-la e usar o texto remontado.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={revise}>Revisar edição anterior</button>
        <button type="button" className="min-h-11 text-sm underline" onClick={() => rebuild("Descartar a edição anterior da prévia? O texto editado será perdido e a prévia será remontada pelos achados atuais.")}>Descartar edição anterior</button>
      </div>
    </div>}
    {view.status === "edited" && view.revisedAfterChange && <p className="rounded-lg border p-3 text-sm" role="status">
      Edição anterior retomada após mudança dos achados. Confira o texto com os achados atuais antes de usá-lo.
      {view.lostAtRevision.length > 0 && <> O texto pode conter trechos de achados que deixaram de ser elegíveis: {view.lostAtRevision.join("; ")}.</>}
    </p>}
    <label className="block text-sm font-medium">{stale ? "Texto remontado pelos achados atuais (ainda não adotado)" : "Texto da prévia (editável)"}
      <textarea ref={previewField} className="mt-1 block min-h-32 w-full rounded-lg border bg-background px-3 py-2 text-foreground" value={view.text}
        readOnly={!view.editable} aria-describedby={stale ? "amanda-preview-changed" : undefined}
        onChange={e => {
          const edited = e.target.value;
          setDraft(current => amandaPreviewEditText(current, findings, edited));
        }} placeholder="Selecione achados acima para montar a prévia." data-testid="amanda-findings-text" />
    </label>
    {stale && view.previous && <details className="space-y-2 rounded-lg border px-3 pb-2">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Consultar edição anterior</summary>
      <label className="block text-sm font-medium">Edição anterior da prévia
        <textarea className="mt-1 block min-h-32 w-full rounded-lg border bg-background px-3 py-2 text-foreground" value={view.previous.text} readOnly />
      </label>
    </details>}
    {view.status === "edited" && view.revisedAfterChange && <details className="space-y-2 rounded-lg border px-3 pb-2">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Comparar com o texto dos achados atuais</summary>
      <label className="block text-sm font-medium">Texto montado pelos achados atuais
        <textarea className="mt-1 block min-h-32 w-full rounded-lg border bg-background px-3 py-2 text-foreground" value={view.composed} readOnly />
      </label>
    </details>}
    {view.status === "edited" && <button type="button" className="min-h-11 text-sm underline"
      onClick={() => rebuild("Desfazer as edições da prévia? O texto editado será perdido e a prévia será remontada pelos achados selecionados.")}>Desfazer edições e remontar pelos achados</button>}
    <SaveToolToProntuario {...AMANDA_PRONTUARIO} hidden={stale} items={buildToolReportItems([{ label: "Prévia de achados para revisão médica", text: view.text }])} />
    {gaps.length > 0 && <details>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Lacunas e registros fora da prévia ({gaps.length})</summary>
      <ul className="list-disc space-y-1 pl-5 text-sm" data-testid="amanda-findings-gaps">
        {gaps.map(g => <li key={g.id}><strong>{g.title}:</strong> {g.reason}</li>)}
      </ul>
    </details>}
  </section>;
}
