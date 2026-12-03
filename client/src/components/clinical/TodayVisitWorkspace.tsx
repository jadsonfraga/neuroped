import { lazy, Suspense, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { LiveDocumentsPanel } from "@/components/LiveDocumentsPanel";
import { FollowupAgreements } from "@/components/followup/FollowupAgreements";
import { Button } from "@/components/ui/button";
import type { Appointment } from "@shared/operations";
import { useAuth } from "@/contexts/AuthContext";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { stageTodayVisitHandoff } from "@/lib/todayVisitHandoff";
import { formatIsoDateBr } from "@/lib/clinicalDate";

const AssistantExam = lazy(() => import("@/pages/exame-via-assistente").then(m => ({default:m.AssistantExamSession})));
const steps = ["Preparar", "Avaliar", "Encerrar"] as const;
type Step = (typeof steps)[number];

export function TodayVisitWorkspace({ appointment, clinicId, canReview, summaryText, children }: { appointment: Appointment; clinicId: string; canReview: boolean; summaryText: string | null; children: ReactNode }) {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [step, setStep] = useState<Step>("Preparar");
  const [examOpened, setExamOpened] = useState(false);
  const [documentsOpened, setDocumentsOpened] = useState(false);
  const [closingOpened, setClosingOpened] = useState(false);
  const [observations, setObservations] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  useEffect(() => { setCopyStatus(""); }, [observations, summaryText]);

  const confirmLeave = (event: MouseEvent) => {
    if (observations && !window.confirm("Sair da consulta e descartar as observações temporárias? Se precisar delas, copie o rascunho antes de sair.")) event.preventDefault();
  };
  async function copyReviewText() {
    if (!summaryText) return;
    try {
      await navigator.clipboard.writeText([
        "RASCUNHO PARA REVISÃO MÉDICA — não incorporado ao prontuário",
        summaryText,
        ...(observations ? ["EXAME VIA ASSISTENTE — observação temporária, ainda não revisada", observations] : []),
      ].join("\n\n"));
      setCopyStatus("Rascunho copiado. Nenhum dado foi gravado no prontuário.");
    } catch {
      setCopyStatus("Não foi possível copiar. O rascunho continua disponível nesta tela.");
    }
  }
  const safeRecord = `/prontuario?patientId=${encodeURIComponent(appointment.patientId ?? "")}&appointmentId=${encodeURIComponent(appointment.id)}`;
  function openRecord(event: MouseEvent) {
    if (!observations || !canReview || !user?.id || !appointment.patientId) {
      confirmLeave(event);
      return;
    }
    event.preventDefault();
    if (!stageTodayVisitHandoff({ userId: user.id, clinicId, patientId: appointment.patientId,
      appointmentId: appointment.id, sessionEpoch: getAuthSessionEpoch() }, observations)) {
      setCopyStatus("Não foi possível transferir a nota. Ela continua nesta consulta.");
      return;
    }
    navigate(safeRecord + "&consultaReview=1");
  }
  return <div className="space-y-4" data-testid="consulta-hoje">
    <section className="space-y-2 rounded-2xl border bg-card p-4">
      <Link href="/agenda" onClick={confirmLeave} className="text-sm underline">Voltar à agenda</Link>
      <h1 className="text-xl font-bold">Consulta de hoje</h1>
      <p className="text-sm">{appointment.patientName || "Paciente vinculado"} · {formatIsoDateBr(appointment.startsAtLocal.slice(0,10))} às {appointment.startsAtLocal.slice(11,16)}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Etapas do atendimento">
        {steps.map(name => <Button key={name} type="button" variant={step===name?"default":"outline"} aria-pressed={step===name}
          aria-controls={`consulta-etapa-${steps.indexOf(name)}`} onClick={() => { setStep(name); if(name==="Avaliar")setExamOpened(true); if(name==="Encerrar")setClosingOpened(true); }}>{name}</Button>)}
      </div>
    </section>
    <div id="consulta-etapa-0" hidden={step!=="Preparar"} className="space-y-3">
      <details className="rounded-xl border bg-card p-4" onToggle={event => { if (event.currentTarget.open) setDocumentsOpened(true); }}>
        <summary className="cursor-pointer text-sm font-semibold">Consultar último laudo</summary>
        {documentsOpened && appointment.patientId && <div className="mt-3"><LiveDocumentsPanel clinicId={clinicId} patientId={appointment.patientId} latestReportOnly /></div>}
      </details>
      {children}
    </div>
    <section id="consulta-etapa-1" hidden={step!=="Avaliar"} className="space-y-3 rounded-2xl border bg-card p-4">
      <h2 className="font-semibold">Ferramentas da avaliação</h2>
      <p className="text-sm text-muted-foreground">O filtro abre em outra aba, sem dados do paciente. As notas ficam em memória. Em Encerrar, você pode levá-las à revisão do prontuário sem redigitar; nada é gravado automaticamente.</p>
      <Button variant="outline" asChild><a href={`${import.meta.env.BASE_URL}#/filtro`} target="_blank" rel="noopener noreferrer">Abrir Filtro de Escalas</a></Button>
      {examOpened && <Suspense fallback={<p role="status">Abrindo o guia…</p>}><AssistantExam onReviewText={setObservations} /></Suspense>}
    </section>
    <section id="consulta-etapa-2" hidden={step!=="Encerrar"} className="space-y-3 rounded-2xl border bg-card p-4">
      <h2 className="font-semibold">Revisar antes de encerrar</h2>
      <p className="text-sm">Confira medicações, documentos e combinados no prontuário do atendimento. Esta etapa não marca a agenda como concluída nem emite laudo.</p>
      {observations && <details className="rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-semibold">Observações do Exame via Assistente, ainda não revisadas</summary>
        <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm">{observations}</pre>
      </details>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!summaryText} onClick={() => void copyReviewText()}>Copiar rascunho para PRÉ/PANTY</Button>
        <Button variant="outline" asChild><Link href={safeRecord} onClick={openRecord}>Revisar no prontuário</Link></Button>
      </div>
      <p role="status" className="text-sm">{copyStatus}</p>
      {closingOpened && canReview && appointment.patientId && (
        <FollowupAgreements clinicId={clinicId} patientId={appointment.patientId} appointmentId={appointment.id} />
      )}
    </section>
  </div>;
}
