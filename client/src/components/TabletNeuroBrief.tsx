import { Activity } from "lucide-react";
import { briefNeuroForBand } from "@/data/assistantTabletNeuro";

const labels = {
  presencial: "Não examinado no tablet",
  indireta: "Observação indireta",
  parcial: "Observação parcial",
} as const;

export function TabletNeuroBrief({ band, initiallyOpen = false }: { band: string; initiallyOpen?: boolean }) {
  const domains = briefNeuroForBand(band);
  if (!domains) return null;
  return <details data-testid="tablet-neuro-brief" open={initiallyOpen || undefined} className="rounded-xl border border-primary/30 bg-card">
    <summary className="cursor-pointer px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
      <Activity aria-hidden="true" className="mr-2 inline size-4 text-primary" /> Guia neurológico rápido
    </summary>
    <div className="space-y-3 border-t px-4 py-3 text-sm">
      <p><strong>Só para a equipe · {band}.</strong> Aproveite a situação habitual, sem acrescentar manobras. Se não houve condição para observar, não registre achado negativo. Interrompa se houver dor, desconforto ou recusa.</p>
      <dl className="m-0 grid gap-3">
        {domains.map(x => <div key={x.id} className="rounded-xl border border-border bg-muted/30 p-3" data-testid="tablet-neuro-domain">
          <dt className="flex flex-wrap items-baseline justify-between gap-1 font-semibold">{x.title}
            <span className="rounded-md border border-border bg-card px-2 py-0.5 text-xs text-muted-foreground">{labels[x.status]}</span>
          </dt>
          <dd className="mt-1">{x.observe}<p className="mt-1 text-xs text-muted-foreground">{x.limit}</p></dd>
        </div>)}
      </dl>
      <p className="text-muted-foreground">Se algo ocorreu, anote na atividade o gesto, o lado visível, o apoio e o contexto. O guia não gera conclusões nem preenche o registro.</p>
    </div>
  </details>;
}
