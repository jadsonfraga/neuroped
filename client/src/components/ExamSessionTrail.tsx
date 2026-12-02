import { useState } from "react";
import { BookOpen, Compass, ListChecks, Shapes } from "lucide-react";

const icons = { choose: Compass, prepare: ListChecks, activities: Shapes, record: BookOpen, review: BookOpen };
type Step = { id: keyof typeof icons; label: string; target?: string };

export function ExamSessionTrail({ steps, current, illustrated = false }: { steps: readonly Step[]; current?: Step["id"]; illustrated?: boolean }) {
  const [station, setStation] = useState<Step["id"] | null>(null);
  const activeStation = illustrated ? station ?? steps[0]?.id : current;
  const Region = current ? "section" : "nav";
  const visibleSteps = current ? steps.filter(step => step.id === current) : steps;

  return (
    <Region role={current ? "group" : undefined} aria-label="Trilha da sessão"
      className={illustrated ? "rounded-2xl border border-primary/25 bg-card p-3 shadow-sm" : "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-card px-3 py-1.5"}>
      {illustrated ? <div data-testid="assistant-journey" className="border-l-4 border-primary/40 pl-3">
        <p className="text-sm font-bold">Trilha da atividade</p>
        <p className="text-xs text-muted-foreground">Escolha uma etapa. Você pode voltar, pular ou encerrar.</p>
      </div> : <p className="text-xs font-semibold text-muted-foreground">{current ? "Etapa atual" : "Atalhos da sessão"}</p>}
      <ol className={illustrated ? "mt-3 grid gap-2 sm:grid-cols-3" : "flex flex-wrap gap-1.5"}>
        {visibleSteps.map(({ id, label, target }, index) => {
          const Icon = icons[id];
          const active = activeStation === id;
          const styles = illustrated
            ? "flex min-h-11 w-full items-center gap-2 rounded-xl border px-2 text-left text-sm font-semibold " + (active ? "border-primary/45 bg-primary/10 text-primary" : "border-border bg-background")
            : "inline-flex items-center gap-1.5 rounded-lg px-2 text-left text-sm font-medium " +
              (active ? "py-1 font-semibold text-primary" : "min-h-11 underline decoration-primary/40 underline-offset-4");
          const content = <>{illustrated && <span aria-hidden="true" className={"grid size-6 shrink-0 place-items-center rounded-full border text-xs font-bold " + (active ? "border-primary/30 bg-primary/10" : "bg-muted")}>{index + 1}</span>}<Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" /><span>{label}</span></>;
          return <li key={id} aria-current={active ? "step" : undefined} className="sm:flex-1">
            {target ? <button type="button"
              className={styles + " hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"}
              onClick={() => {
                if (illustrated) setStation(id);
                const destination = document.getElementById(target);
                destination?.focus({ preventScroll: true });
                destination?.scrollIntoView({ block: "start" });
              }}>{content}</button> : <span className={styles}>{content}</span>}
          </li>;
        })}
      </ol>
    </Region>
  );
}
