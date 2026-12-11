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
 * Aviso de rascunho restaurado. O rascunho não guarda paciente (só as
 * respostas), então a tela identifica o que foi restaurado — quando foi
 * salvo e quantas respostas — e pede confirmação explícita antes de as
 * respostas serem usadas ("Manter respostas") ou descartadas
 * ("Começar do zero").
 */
export function ScaleDraftRestoredNotice({
  visible,
  onClear,
  onKeep,
  restoredAt,
  answeredCount,
  totalCount,
}: {
  visible: boolean;
  onClear: () => void | Promise<void>;
  onKeep?: () => void;
  restoredAt?: number | null;
  answeredCount?: number;
  totalCount?: number;
}) {
  if (!visible) return null;
  const details = [
    restoredAt ? `salvo em ${formatRestoredAt(restoredAt)}` : null,
    typeof answeredCount === "number" && typeof totalCount === "number"
      ? `${answeredCount} de ${totalCount} respostas`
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
        <button
          type="button"
          onClick={() => void onClear()}
          className="rounded-lg border border-amber-400/70 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/40"
          data-testid="button-clear-draft"
        >
          Começar do zero
        </button>
      </div>
    </div>
  );
}
