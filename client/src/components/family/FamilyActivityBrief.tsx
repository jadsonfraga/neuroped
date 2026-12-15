import { useId, useState } from "react";
import { MODALITY_LABEL, directActivityById, type DirectActivity } from "../../data/directActivities";

/**
 * Cartão "Antes de começar": o que vão fazer, quem conduz, duração definida na
 * fonte, material, aparelho, preparo em até 3 passos, o que fazer, o que não
 * fazer, pausa e saída, e o que acontece depois.
 *
 * Contrato:
 * - Não inicia tarefa, cronômetro nem registro. A única ação recolhe o cartão.
 * - Não bloqueia a página: o fluxo existente continua abaixo, intacto.
 * - Não contém resposta-alvo, gabarito, escore nem convite a repetir.
 * - Mostra na própria tela por que a aplicação em casa não está liberada.
 */
export function FamilyActivityBrief({ activity, defaultOpen = true }: { activity: DirectActivity; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const titleId = useId();
  const { brief } = activity;
  const testid = `family-brief-${activity.id}`;

  if (!open) {
    return (
      <div data-testid={testid} className="rv-no-print mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-card/70 px-4 py-2 text-sm">
        <span className="text-muted-foreground">Antes de começar: {brief.whoLeads}</span>
        <button type="button" data-testid={`${testid}-reopen`} className="min-h-11 rounded-xl px-3 font-semibold underline underline-offset-4" onClick={() => setOpen(true)}>
          Ver de novo como preparar
        </button>
      </div>
    );
  }

  return (
    <section aria-labelledby={titleId} data-testid={testid} data-modality={activity.modality} className="rv-no-print mb-5 rounded-3xl border border-border/70 bg-card/80 p-4 text-foreground shadow-sm sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Antes de começar · {activity.title}</p>
      <h2 id={titleId} className="mt-1 text-lg font-bold leading-snug">{brief.what}</h2>

      <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold">Quem conduz</dt><dd>{brief.whoLeads}</dd></div>
        <div><dt className="font-semibold">Duração</dt><dd>{brief.duration ?? "A fonte não define um tempo. Pare quando a criança cansar."}</dd></div>
        <div><dt className="font-semibold">Material</dt><dd>{brief.material}</dd></div>
        <div><dt className="font-semibold">Aparelho</dt><dd>{brief.device}</dd></div>
      </dl>

      <p data-testid={`${testid}-restriction`} className="mt-3 rounded-2xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
        <strong>Em casa:</strong> {activity.homeRestriction}
        <span className="sr-only"> Modalidade: {MODALITY_LABEL[activity.modality]}.</span>
      </p>

      <h3 className="mt-4 text-sm font-bold">Prepare em até 3 passos</h3>
      <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
        {brief.prepare.slice(0, 3).map((step) => <li key={step}>{step}</li>)}
      </ol>

      <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <h3 className="font-bold">Durante, faça</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">{brief.doList.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div>
          <h3 className="font-bold">Durante, não faça</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">{brief.dontList.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      </div>

      <h3 className="mt-3 text-sm font-bold">Pausa e saída</h3>
      <p className="mt-1 text-sm">{brief.pauseAndExit}</p>
      <h3 className="mt-3 text-sm font-bold">Depois</h3>
      <p className="mt-1 text-sm">{brief.after}</p>

      <button type="button" data-testid={`${testid}-ok`} className="mt-4 min-h-12 w-full rounded-2xl bg-primary px-5 text-base font-bold text-primary-foreground sm:w-auto" onClick={() => setOpen(false)}>
        Entendi, mostrar a atividade
      </button>
    </section>
  );
}

/** Atalho por id do inventário; não renderiza nada se o id não existir. */
export function FamilyActivityBriefFor({ id }: { id: string }) {
  const activity = directActivityById(id);
  return activity ? <FamilyActivityBrief activity={activity} /> : null;
}
