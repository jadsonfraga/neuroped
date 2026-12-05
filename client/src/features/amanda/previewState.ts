import type { AmandaFinding } from "./observation";

/**
 * Rascunho da prévia médica, mantido só em memória pela sessão da Amanda.
 * `edit.source` identifica os achados (id e texto) sobre os quais a médica editou;
 * `edit.titles` guarda os títulos para nomear achados que deixarem de ser elegíveis.
 */
export type AmandaPreviewEdit = { source: string; text: string; titles: Array<[string, string]>; revisedAfterChange: boolean; lostAtRevision?: string[] };
export type AmandaPreviewDraft = { selected: Record<string, boolean>; edit: AmandaPreviewEdit | null };
export const emptyAmandaPreviewDraft: AmandaPreviewDraft = { selected: {}, edit: null };

export type AmandaPreviewStatus = "empty" | "composed" | "edited" | "stale";
export type AmandaPreviewView = {
  status: AmandaPreviewStatus;
  /** Valor do campo de texto: a edição vigente ou o texto montado pelos achados atuais, nunca a edição desatualizada. */
  text: string;
  editable: boolean;
  composed: string;
  source: string;
  /** Edição feita para outros achados: só para consulta até a médica escolher revisar ou remontar. */
  previous: AmandaPreviewEdit | null;
  /** Achados da edição anterior que não estão mais entre os elegíveis. */
  lost: string[];
  revisedAfterChange: boolean;
  /** Achados que já não eram elegíveis quando a médica escolheu retomar a edição: seguem nomeados para conferência. */
  lostAtRevision: string[];
};

const sourceOf = (selected: AmandaFinding[]) => JSON.stringify(selected.map(({ id, text }) => [id, text]));

export function amandaPreviewView(findings: readonly AmandaFinding[], draft: AmandaPreviewDraft): AmandaPreviewView {
  const selected = findings.filter(finding => draft.selected[finding.id]);
  const source = sourceOf(selected);
  const composed = selected.map(finding => finding.text).join("\n\n");
  const edit = draft.edit;
  if (edit && edit.source !== source) {
    const eligible = new Set(findings.map(finding => finding.id));
    const lost = edit.titles.filter(([id]) => !eligible.has(id)).map(([, title]) => title);
    return { status: "stale", text: composed, editable: false, composed, source, previous: edit, lost, revisedAfterChange: false, lostAtRevision: [] };
  }
  if (edit) return { status: "edited", text: edit.text, editable: true, composed, source, previous: null, lost: [], revisedAfterChange: edit.revisedAfterChange, lostAtRevision: edit.lostAtRevision ?? [] };
  return { status: composed ? "composed" : "empty", text: composed, editable: true, composed, source, previous: null, lost: [], revisedAfterChange: false, lostAtRevision: [] };
}

/** Mudar a seleção nunca apaga a edição: ela fica preservada e a prévia passa a ser marcada como desatualizada. */
export function amandaPreviewToggle(draft: AmandaPreviewDraft, id: string, checked: boolean): AmandaPreviewDraft {
  return { ...draft, selected: { ...draft.selected, [id]: checked } };
}

const selectedTitles = (findings: readonly AmandaFinding[], draft: AmandaPreviewDraft) =>
  findings.filter(f => draft.selected[f.id]).map(f => [f.id, f.title] as [string, string]);

/** Edição manual sobre os achados selecionados agora. */
export function amandaPreviewEditText(draft: AmandaPreviewDraft, findings: readonly AmandaFinding[], text: string): AmandaPreviewDraft {
  const source = sourceOf(findings.filter(f => draft.selected[f.id]));
  const keep = draft.edit?.source === source && draft.edit.revisedAfterChange;
  return { ...draft, edit: { source, text, titles: selectedTitles(findings, draft), revisedAfterChange: keep, lostAtRevision: keep ? draft.edit?.lostAtRevision : undefined } };
}

/** Escolha explícita: retomar a edição anterior sobre os achados atuais, sinalizada para conferência. */
export function amandaPreviewReviseEdit(draft: AmandaPreviewDraft, findings: readonly AmandaFinding[]): AmandaPreviewDraft {
  if (!draft.edit) return draft;
  const source = sourceOf(findings.filter(f => draft.selected[f.id]));
  const eligible = new Set(findings.map(f => f.id));
  const lost = draft.edit.titles.filter(([id]) => !eligible.has(id)).map(([, title]) => title);
  const lostAtRevision = [...new Set([...(draft.edit.lostAtRevision ?? []), ...lost])];
  return { ...draft, edit: { ...draft.edit, source, titles: selectedTitles(findings, draft), revisedAfterChange: true, lostAtRevision } };
}

/** Escolha explícita: descartar a edição e remontar pelos achados atuais. A seleção é mantida. */
export function amandaPreviewRebuild(draft: AmandaPreviewDraft): AmandaPreviewDraft {
  return { ...draft, edit: null };
}
