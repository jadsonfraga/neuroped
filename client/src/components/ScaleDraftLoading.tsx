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

function formatRestoredAt(restoredAt: number): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(restoredAt));
}

/**
 * Descartar rascunho nunca é um clique só: o primeiro clique pede
 * confirmação mostrando quantas respostas serão apagadas (dossiê 11/12,
 * item 15 — 18 respostas restauradas foram apagadas sem aviso).
 */
export function ConfirmClearDraftButton({
  answerCount,
  onClear,
  cancelLabel = "Manter respostas",
}: {
  answerCount: number;
  onClear: () => void | Promise<void>;
  /** Quando o aviso já oferece "Manter respostas", o cancelamento não repete o mesmo nome. */
  cancelLabel?: string;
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
        {cancelLabel}
      </button>
    </span>
  );
}

/**
 * Aviso de rascunho restaurado. O rascunho não guarda paciente (só as
 * respostas), então a tela identifica o que foi restaurado — quando foi
 * salvo e quantas respostas — e pede confirmação explícita antes de as
 * respostas serem usadas ("Manter respostas") ou descartadas
 * ("Começar do zero", que por sua vez pede confirmação com a contagem).
 */
export function ScaleDraftRestoredNotice({
  visible,
  onClear,
  onKeep,
  restoredAt,
  answerCount = 0,
  totalCount,
}: {
  visible: boolean;
  onClear: () => void | Promise<void>;
  onKeep?: () => void;
  restoredAt?: number | null;
  answerCount?: number;
  totalCount?: number;
}) {
  if (!visible) return null;
  const details = [
    restoredAt ? `salvo em ${formatRestoredAt(restoredAt)}` : null,
    typeof totalCount === "number"
      ? `${answerCount} de ${totalCount} respostas`
      : null,
    "sem paciente vinculado",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 dark:border-amber-800/50 dark:bg-amber-950/30"
      role="alert"
    >
      <p className="text-xs text-amber-800 dark:text-amber-200">
        Rascunho restaurado ({details}). Confirme que pertence a esta
        aplicação antes de continuar — novo paciente, comece do zero.
      </p>
      <div className="flex shrink-0 gap-2">
        {onKeep && (
          <button
            type="button"
            onClick={onKeep}
            className="rounded-lg border border-amber-500 bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900 transition hover:bg-amber-200 dark:bg-amber-900/50 dark:text-amber-100 dark:hover:bg-amber-900/80"
            data-testid="button-keep-draft"
          >
            Manter respostas
          </button>
        )}
        <ConfirmClearDraftButton
          answerCount={answerCount}
          onClear={onClear}
          cancelLabel={onKeep ? "Cancelar" : undefined}
        />
      </div>
    </div>
  );
}
