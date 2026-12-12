import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";

/** Evita que uma resposta nova seja sobrescrita enquanto o rascunho é aberto. */
export function ScaleDraftLoading() {
  return (
    <Card className="border-card-border" role="status" aria-live="polite">
      <CardContent className="p-6 text-sm text-muted-foreground">
        Preparando rascunho protegido…
      </CardContent>
    </Card>
  );
}

/**
 * Descartar rascunho nunca é um clique só: o primeiro clique pede
 * confirmação mostrando quantas respostas serão apagadas (dossiê 11/12,
 * item 15 — 18 respostas restauradas foram apagadas sem aviso).
 */
export function ConfirmClearDraftButton({
  answerCount,
  onClear,
}: {
  answerCount: number;
  onClear: () => void | Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="shrink-0 rounded-lg border border-amber-400/70 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/40"
        data-testid="button-clear-draft"
      >
        Começar do zero
      </button>
    );
  }
  return (
    <span
      className="flex shrink-0 flex-wrap items-center gap-1.5"
      role="alert"
      data-testid="confirm-clear-draft"
    >
      <span className="text-xs font-bold text-amber-900 dark:text-amber-100">
        Apagar {answerCount}{" "}
        {answerCount === 1 ? "resposta" : "respostas"}?
      </span>
      <button
        type="button"
        onClick={() => {
          setConfirming(false);
          void onClear();
        }}
        className="rounded-lg bg-red-700 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-red-800"
        data-testid="button-clear-draft-confirm"
      >
        Apagar
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="rounded-lg border border-amber-400/70 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/40"
        data-testid="button-clear-draft-cancel"
      >
        Manter respostas
      </button>
    </span>
  );
}

export function ScaleDraftRestoredNotice({
  visible,
  onClear,
  answerCount,
}: {
  visible: boolean;
  onClear: () => void | Promise<void>;
  answerCount: number;
}) {
  if (!visible) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 dark:border-amber-800/50 dark:bg-amber-950/30">
      <p className="text-xs text-amber-800 dark:text-amber-200">
        Rascunho protegido restaurado. Confirme que pertence a esta aplicação.
      </p>
      <ConfirmClearDraftButton answerCount={answerCount} onClear={onClear} />
    </div>
  );
}
