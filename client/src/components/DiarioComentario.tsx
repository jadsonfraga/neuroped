/**
 * Comentário do clínico num registro do diário (lacuna 16). Só aparece na
 * sessão LIVE com VITE_DIARIO_COMENTARIO ligada. O comentário entra por
 * sucessão do registro (o relato não muda); o marcado "para a família" passa
 * pela trava de termos do Portal e pode ser copiado para as orientações do
 * próximo link da família — nada é enviado automaticamente.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { commentLiveDiaryEntry } from "@/lib/liveDiaryClient";
import { DIARY_COMMENT_FAMILY_KEY, DIARY_COMMENT_MAX, DIARY_COMMENT_TEXT_KEY } from "@shared/live-diaries";

export function DiarioComentario({ entry, clinicId, patientId, diaryId, onSaved }: {
  entry: Record<string, string | number>;
  clinicId: string;
  patientId: string;
  diaryId: string;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const current = typeof entry[DIARY_COMMENT_TEXT_KEY] === "string" ? String(entry[DIARY_COMMENT_TEXT_KEY]) : "";
  const currentForFamily = entry[DIARY_COMMENT_FAMILY_KEY] === "Sim";
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(current);
  const [forFamily, setForFamily] = useState(currentForFamily);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await commentLiveDiaryEntry({ clinicId, patientId, diaryId, entryId: String(entry.id), comment: text, forFamily });
      toast({ title: text.trim() ? "Comentário salvo no registro" : "Comentário retirado" });
      setOpen(false);
      onSaved();
    } catch (error) {
      toast({ title: "Comentário não salvo", description: error instanceof Error ? error.message : "Tente de novo.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-2 border-t pt-2" data-testid="diario-comentario">
      {current && !open && (
        <div className="rounded-lg bg-primary/5 p-2 text-sm">
          <p className="text-xs font-semibold text-primary">
            Comentário do clínico{currentForFamily ? " · para a família" : " · só equipe"}
          </p>
          <p className="whitespace-pre-wrap">{current}</p>
          {currentForFamily && (
            <button type="button" className="mt-1 text-xs font-semibold text-primary underline"
              onClick={() => void navigator.clipboard?.writeText(current).then(() => toast({ title: "Copiado. Cole nas orientações do próximo link da família." }))}>
              Copiar para as orientações do link da família
            </button>
          )}
        </div>
      )}
      {!open ? (
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(true)}>
          {current ? "Editar comentário" : "Comentar este registro"}
        </Button>
      ) : (
        <div className="space-y-2">
          <textarea aria-label="Comentário do clínico" maxLength={DIARY_COMMENT_MAX} value={text}
            onChange={(event) => setText(event.target.value)} className="min-h-20 w-full rounded-md border bg-background p-2 text-sm" />
          <label className="flex items-start gap-2 text-xs">
            <input type="checkbox" checked={forFamily} onChange={(event) => setForFamily(event.target.checked)} className="mt-0.5" />
            <span>Para a família (sem diagnóstico, classificação, escore, promessa ou dose). Ela recebe quando você incluir o texto no próximo link do Portal.</span>
          </label>
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>{busy ? "Salvando…" : "Salvar comentário"}</Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setOpen(false); setText(current); setForFamily(currentForFamily); }}>Cancelar</Button>
          </div>
          <p className="text-[11px] text-muted-foreground">O relato original fica preservado no histórico; o comentário não altera o que foi relatado.</p>
        </div>
      )}
    </div>
  );
}
