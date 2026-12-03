import { cn } from "@/lib/utils";

export type GuidedStep<Id extends string> = {
  id: Id;
  label: string;
  hint: string;
  disabled?: boolean;
};

export function GuidedSteps<Id extends string>({ label, steps, active, onStep, className }: {
  label: string;
  steps: readonly GuidedStep<Id>[];
  active: Id;
  onStep: (id: Id) => void;
  className?: string;
}) {
  const index = steps.findIndex(step => step.id === active);
  const current = steps[index];
  return (
    <nav aria-label={label} className={cn("space-y-2 rounded-xl border bg-card p-3", className)}>
      {current && <div className="space-y-1" aria-live="polite" aria-atomic="true">
        <p className="text-xs font-semibold text-primary">Etapa {index + 1} de {steps.length}</p>
        <p className="text-sm text-muted-foreground">{current.hint}</p>
      </div>}
      <ol className="grid gap-2 sm:grid-cols-3">
        {steps.map((step, ordinal) => (
          <li key={step.id}>
            <button type="button" onClick={() => onStep(step.id)} disabled={step.disabled}
              aria-current={step.id === active ? "step" : undefined}
              className={cn("flex min-h-11 w-full items-center gap-2 rounded-lg border px-2 py-1 text-left text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50",
                step.id === active ? "border-primary/45 bg-primary/10 text-primary" : "bg-background hover:bg-muted")}>
              <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full border border-current text-xs">{ordinal + 1}</span>
              {step.label}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
