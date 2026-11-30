import { useId, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  SENSORIAL_ACTIVITIES,
  SENSORIAL_FIELDS,
  SENSORIAL_NATURE,
  SENSORIAL_STATUS,
  SENSORIAL_VERSION,
  sensorialOutcomeLabel,
  sensorialReview,
  type SensorialDraft,
  type SensorialOutcome,
  type SensorialRecord,
  type SensorialStatus,
} from "./sensorialObservation";

const EMPTY_DRAFT: SensorialDraft = { observed: "", caregiver: "", support: "", conditions: "" };
const MAX_FIELD = 500;

export function SensorialObservationPanel({ ageMonths, onDirty }: {
  ageMonths: number;
  onDirty: () => void;
}) {
  const headingId = useId();
  const stepRef = useRef<HTMLHeadingElement>(null);
  const reviewRef = useRef<HTMLHeadingElement>(null);
  const [records, setRecords] = useState<SensorialRecord[]>([]);
  const [draft, setDraft] = useState<SensorialDraft>(EMPTY_DRAFT);
  const [outcome, setOutcome] = useState<SensorialOutcome | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const activity = SENSORIAL_ACTIVITIES[records.length];

  function focusHeading(next: "step" | "review") {
    requestAnimationFrame(() => (next === "step" ? stepRef : reviewRef).current?.focus());
  }

  function record(status: SensorialStatus) {
    if (!activity || outcome) return;
    onDirty();
    setRecords(previous => previous.some(item => item.activityId === activity.id)
      ? previous : [...previous, { ...draft, activityId: activity.id, status }]);
    setDraft(EMPTY_DRAFT);
    if (status === "interrupted" || records.length + 1 === SENSORIAL_ACTIVITIES.length) {
      setOutcome(status === "interrupted" ? "interrupted" : "finished");
      focusHeading("review");
    } else {
      focusHeading("step");
    }
  }

  async function copyReview() {
    if (!outcome) return;
    try {
      await navigator.clipboard.writeText(sensorialReview(ageMonths, records, outcome));
      setCopyStatus("Rascunho copiado. Nada foi salvo no prontuário.");
    } catch {
      setCopyStatus("Não foi possível copiar. O rascunho continua nesta tela.");
    }
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <header className="space-y-2">
        <Badge variant="outline">Consultório · guia para o adulto</Badge>
        <h2 id={headingId} className="text-xl font-bold">Exploração sensório-motora mediada</h2>
        <p className="text-sm font-medium">Idade registrada: {ageMonths} meses</p>
        <p className="text-sm text-muted-foreground">{SENSORIAL_NATURE} Não use como teste normativo ou diagnóstico.</p>
        <p className="text-sm">
          Mantenha a tela com o adulto. Faça a brincadeira com supervisão direta e materiais adequados à idade, grandes
          e sem peças soltas ou risco de engasgo. Se a criança não quiser, pule ou interrompa, sem insistir.
        </p>
      </header>

      {!outcome && activity && (
        <div className="space-y-3 rounded-xl border bg-background p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Atividade {records.length + 1} de {SENSORIAL_ACTIVITIES.length}</p>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => record("interrupted")}>Interromper aplicação</Button>
          </div>
          <h3 ref={stepRef} tabIndex={-1} className="text-lg font-semibold">{activity.name}</h3>
          <dl className="space-y-2 text-sm">
            <div><dt className="font-semibold">Materiais</dt><dd>{activity.material}</dd></div>
            <div><dt className="font-semibold">Como oferecer</dt><dd>{ageMonths <= 17 ? activity.younger : activity.older}</dd></div>
            <div><dt className="font-semibold">O que descrever</dt><dd>{activity.focus}</dd></div>
          </dl>
          <div className="grid gap-3 sm:grid-cols-2">
            {SENSORIAL_FIELDS.map(field => {
              const id = `${headingId}-${field.key}`;
              return (
                <div key={field.key} className="space-y-1">
                  <Label htmlFor={id}>{field.edit}</Label>
                  <Textarea key={activity.id} id={id} value={draft[field.key]} maxLength={MAX_FIELD}
                    onChange={event => {
                      onDirty();
                      setDraft(current => ({ ...current, [field.key]: event.target.value }));
                    }} />
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11"
              disabled={!draft.observed.trim() && !draft.caregiver.trim()} onClick={() => record("recorded")}>Registrar observação</Button>
            <Button type="button" className="min-h-11" variant="outline"
              disabled={Boolean(draft.observed.trim())} onClick={() => record("no-response")}>Sem resposta observável</Button>
            <Button type="button" className="min-h-11" variant="outline"
              disabled={Boolean(draft.observed.trim())} onClick={() => record("no-opportunity")}>Sem oportunidade de observar</Button>
            <Button type="button" className="min-h-11" variant="outline" onClick={() => record("skipped")}>Pular atividade</Button>
          </div>
        </div>
      )}
      {outcome && (
        <section aria-label="Revisão descritiva" className="space-y-3 rounded-xl border bg-background p-3 sm:p-4">
          <h3 ref={reviewRef} tabIndex={-1} className="text-lg font-semibold">Revisão descritiva</h3>
          <p className="text-sm font-medium">{sensorialOutcomeLabel(outcome)}</p>
          {records.map(row => (
            <article key={row.activityId} className="space-y-1 rounded-lg border p-3 text-sm">
              <h4 className="font-semibold">{SENSORIAL_ACTIVITIES.find(item => item.id === row.activityId)?.name}</h4>
              <p>{SENSORIAL_STATUS[row.status]}</p>
              <dl className="grid gap-2 sm:grid-cols-2">
                {SENSORIAL_FIELDS.filter(field => row[field.key].trim()).map(field => (
                  <div className="min-w-0" key={field.key}>
                    <dt className="font-medium">{field.review}</dt>
                    <dd className="whitespace-pre-wrap break-words">{row[field.key].trim()}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
          <p className="text-xs text-muted-foreground">
            Rascunho desta tela · {SENSORIAL_VERSION}. Nenhuma conclusão automática.
            O texto copiado vai para a área de transferência do dispositivo. Confira o paciente antes de qualquer uso no prontuário.
          </p>
          <Button type="button" className="min-h-11" variant="outline" onClick={() => void copyReview()}>Copiar rascunho para revisão</Button>
          {copyStatus && <p role="status" className="text-sm">{copyStatus}</p>}
        </section>
      )}
    </section>
  );
}
