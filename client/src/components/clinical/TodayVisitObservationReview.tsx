import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { loadProntuarioActiveEvents } from "@/lib/prontuarioActiveEvents";
import { todayVisitObservationKeys, todayVisitObservationSchema } from "@shared/today-visit-observation";

type Props = {
  clinicId: string;
  patientId: string;
  appointmentId: string;
  draft: string | null;
  existing: string | null;
  canApprove: boolean;
  onDiscard: () => void;
};

export function TodayVisitObservationReview({ clinicId, patientId, appointmentId, draft, existing, canApprove, onDiscard }: Props) {
  const keys = todayVisitObservationKeys(appointmentId);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [replaying, setReplaying] = useState(false);
  const running = useRef(false);
  const occurredAt = useRef<string | null>(null);

  const approved = saved ?? existing;
  if (approved) return <section className="mb-4 space-y-2 rounded-xl border bg-card p-4" data-testid="consulta-hoje-gravada">
    <h2 className="font-semibold">Observação aprovada no prontuário</h2>
    <p className="text-sm text-muted-foreground">Exame via Assistente · registro descritivo deste atendimento.</p>
    <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words font-sans text-sm">{approved}</pre>
  </section>;
  if (!canApprove || !keys || !draft) return null;
  const validation = todayVisitObservationSchema.safeParse(draft);

  async function approve() {
    if (!keys || !validation.success || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const text = validation.data;
      occurredAt.current ??= new Date().toISOString();
      const response = await apiRequest("POST", "/api/live/events", {
        ...keys, clinicId, patientId, eventType: "observation", occurredAt: occurredAt.current,
        provenanceKind: "documented", provenanceSource: "clinician",
        payload: { domain: "other", findingStatus: "not_assessed", todayVisitObservation: text },
      });
      const answer = await response.json() as { id?: string; duplicate?: boolean; encounterId?: string; clinicId?: string; patientId?: string };
      if (typeof answer?.id !== "string" || !answer.id
        || (response.status === 200 ? answer.duplicate !== true
          : response.status !== 201 || answer.encounterId !== keys.encounterId || answer.clinicId !== clinicId || answer.patientId !== patientId)) {
        throw new Error("Resposta de gravação inesperada");
      }
      const { data } = await loadProntuarioActiveEvents(clinicId, patientId,
        async path => (await apiRequest("GET", path)).json(), () => false);
      const matches = data.filter(row => row.encounterId === keys.encounterId && row.eventType === "observation");
      if (matches.length !== 1 || matches[0].id !== answer.id || matches[0].payload?.todayVisitObservation !== text) {
        throw new Error("A releitura não confirmou a observação");
      }
      setSaved(text);
      onDiscard();
    } catch (cause) {
      const status = typeof cause === "object" && cause && "status" in cause ? cause.status : null;
      if (status === 409) {
        setError("Há uma gravação diferente para este atendimento. Reabra o prontuário para conferir.");
      } else if (status === 403 || status === 404) {
        setError("O vínculo do atendimento ou a autorização não foi confirmado. Não houve confirmação de gravação.");
      } else {
        setReplaying(true);
        setError("Não foi possível confirmar a gravação. Tente confirmar novamente sem alterar o texto.");
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return <section className="mb-4 space-y-2 rounded-xl border bg-card p-4" aria-label="Revisão da Consulta de hoje" data-testid="consulta-hoje-revisao">
    <h2 className="font-semibold">Observações do Exame via Assistente</h2>
    <p className="text-sm text-muted-foreground">Revise o texto. Só o botão de aprovação grava esta observação no prontuário, sem emitir laudo nem concluir a agenda.</p>
    <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words font-sans text-sm">{draft}</pre>
    {!validation.success && <p role="alert">O texto excede o limite de gravação ou está vazio. Não foi gravado.</p>}
    {error && <div role="alert"><p>{error}</p></div>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={busy || !validation.success} onClick={() => void approve()}>
        {busy ? "Confirmando…" : replaying ? "Tentar confirmar gravação" : "Aprovar e gravar observação"}
      </Button>
      {!replaying && <Button type="button" disabled={busy} variant="outline" onClick={onDiscard}>Descartar rascunho</Button>}
    </div>
  </section>;
}
