import { motorGuideForBand, motorLimits } from "@/data/assistantTabletMotor";

function MotorIllustration({ focus }: { focus: "hand" | "arms" | "feet" }) {
  return <svg aria-hidden="true" viewBox="0 0 92 76" className="h-16 w-20 shrink-0 rounded-xl bg-primary/10 p-2 text-primary"
    fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
    {focus === "arms" && <>
      <circle cx="46" cy="13" r="7" /><path d="M46 22v39m-16 8 16-8 16 8M18 47l12-17 16 1 16-1 12 17" />
      <path strokeDasharray="4 5" d="M18 47c0 8 5 13 13 18m43-18c0 8-5 13-13 18" />
    </>}
    {focus === "hand" && <>
      <path d="M30 59c-2-7-9-15-12-21-3-7 3-8 6-4l8 8V17c0-4 6-4 6 0v14-19c0-5 6-5 6 0v19-17c0-5 6-5 6 0v17-12c0-5 6-5 6 0v23l2-4c3-5 9-1 7 4l-7 17z" />
      <path strokeDasharray="4 5" d="M12 67h67" />
    </>}
    {focus === "feet" && <>
      <path d="M21 19c-4 9-2 22-7 30-7 14 10 19 16 7 6-9 8-21 7-32-1-10-13-14-16-5zm50 0c4 9 2 22 7 30 7 14-10 19-16 7-6-9-8-21-7-32 1-10 13-14 16-5z" />
      <path strokeDasharray="4 5" d="M9 69h74" />
    </>}
  </svg>;
}

export function TabletMotorGuide({ band, initiallyOpen = false }: { band: string; initiallyOpen?: boolean }) {
  const guide = motorGuideForBand(band);
  if (!guide) return null;
  return <details className="rounded-xl border border-border bg-card" data-testid="tablet-motor-guide" open={initiallyOpen || undefined}>
    <summary className="cursor-pointer px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Observação motora opcional</summary>
    <div className="space-y-3 border-t px-4 py-3 text-sm">
      <div className="flex items-center gap-3">
        <MotorIllustration focus={guide.focus} />
        <div>
          <p className="font-semibold">{guide.title}</p>
          <p className="text-muted-foreground">{guide.mode === "spontaneous" ? "Só para a equipe. Sem tela para o bebê." : "Só para a equipe. Aproveite a atividade virtual, sem pedir esforço."}</p>
        </div>
      </div>
      <p>{guide.observe}</p>
      <p><strong>Se ocorreu, anote na atividade:</strong> {guide.record}</p>
      <p className="text-muted-foreground">{motorLimits} Sem oportunidade não significa incapacidade.</p>
    </div>
  </details>;
}
