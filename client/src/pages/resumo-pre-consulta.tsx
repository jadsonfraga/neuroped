import { PrevisitLiveSources } from "@/components/clinical/PrevisitLiveSources";
import { useQuery } from "@tanstack/react-query";
import type { Appointment, OperationsDashboard } from "@shared/operations";
import { TodayVisitWorkspace } from "@/components/clinical/TodayVisitWorkspace";
import { dashboardKeyFor } from "@/lib/agendaProvider";
import { resolveTodayVisit } from "@/lib/todayVisit";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ClipboardCopy, ClipboardList, Info, MessageCircleQuestion } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { getAuthSessionEpoch } from "@/lib/authClient";
import { boaconsultaHistoryUrl, openBoaConsultaHistory } from "@/lib/boaconsultaHistoryLink";
import { stagePrevisitFollowupDraft, type PrevisitFollowupDraft } from "@/lib/previsitFollowupHandoff";
import { formatIsoDateBr } from "@/lib/clinicalDate";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/PageHero";
import { ChildOpeningSummary } from "@/components/clinical/OpenChildEncounterPanel";
import { childOpeningEventKeys, childOpeningSchema } from "@shared/child-encounter-opening";
import { PrevisitDiscoverPanel } from "@/components/clinical/PrevisitDiscoverPanel";
import { ConsultaProsaPanel } from "@/components/clinical/ConsultaProsaPanel";
import { gerarPreConsultaProsa, hashTexto } from "@/lib/consultaProsa";
import { EvolucaoEscalasPanel } from "@/components/EvolucaoEscalasPanel";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { AVISO_ESCALAS_INDISPONIVEIS, AVISO_RESUMO, montarResumo, ROTULO_SUGESTAO } from "@/lib/resumoPreConsulta";
import { loadAllPatientResults } from "@/lib/patientResultsPagination";
import { apiRequest } from "@/lib/queryClient";
import { readRouteParam } from "@/lib/routeQuery";
import { roleHasPermission } from "@shared/permissions";

function childOpeningForVisit(events: unknown[], appointmentId: string) {
  const key = childOpeningEventKeys(appointmentId)?.encounterId;
  if (!key) return null;
  const matches = events.filter((event): event is { payload?: { childOpening?: unknown } } => {
    if (!event || typeof event !== "object") return false;
    const row = event as Record<string, unknown>;
    return row.status === "active" && row.eventType === "observation" && row.encounterId === key;
  });
  if (matches.length !== 1) return null;
  const parsed = childOpeningSchema.safeParse(matches[0].payload?.childOpening);
  return parsed.success ? parsed.data : null;
}

interface Carga { nome: string; nascimento: string; cid: string; eventos: unknown[]; resultados: unknown[] | null }

const br = (iso: string): string => formatIsoDateBr(iso) ?? "—";

export default function ResumoPreConsultaPage() {
  // Inscreve-se nas duas formas de navegação com query que o app aceita.
  useHashLocation();
  useSearch();
  const hintedPatientId = readRouteParam("patientId") || null;
  const appointmentId = readRouteParam("appointmentId");
  const { accessMode, isAuthenticated, user } = useAuth();
  const { activeClinicId, activeClinic, isLoading: loadingClinic } = useClinic();
  const [, navegar] = useLocation();
  const sessionEpoch = getAuthSessionEpoch();
  const remoto = accessMode === "remote";
  const canReadLiveSources = Boolean(remoto && isAuthenticated && user?.id && activeClinicId
    && !loadingClinic && activeClinic?.id === activeClinicId && activeClinic.status === "active"
    && roleHasPermission(activeClinic.role, "clinical.read"));
  const canReadVisit = Boolean(appointmentId && canReadLiveSources);
  const agenda = useQuery<OperationsDashboard>({
    queryKey: ["consulta-de-hoje", user?.id, activeClinicId, sessionEpoch, appointmentId],
    queryFn: async () => (await apiRequest("GET", dashboardKeyFor(null))).json(),
    enabled: canReadVisit,
    staleTime: 0,
    gcTime: 0,
  });
  const visit = resolveTodayVisit(agenda.data, appointmentId, {clinicId: activeClinicId, userId: user?.id}, hintedPatientId);
  const patientId = appointmentId ? visit?.patientId ?? null : hintedPatientId;
  const prontoParaLer = accessMode === "local" || (remoto && isAuthenticated && Boolean(user?.id && activeClinicId));
  // Trechos e rascunhos não podem sobreviver à troca de paciente, conta,
  // clínica ou modo, inclusive enquanto a nova requisição estiver pendente.
  const chave = JSON.stringify([accessMode, isAuthenticated, user?.id, activeClinicId, patientId, sessionEpoch, appointmentId]);
  const podePreparar = prontoParaLer && remoto && user?.id && activeClinicId && patientId && activeClinic?.id === activeClinicId && activeClinic.status === "active"
    && roleHasPermission(activeClinic.role, "clinical.write");
  const abrirCombinado = podePreparar ? (draft: PrevisitFollowupDraft) => {
    if (!stagePrevisitFollowupDraft({ userId: user.id, clinicId: activeClinicId, patientId, appointmentId: appointmentId || null, sessionEpoch }, draft)) return false;
    navegar(`/prontuario?patientId=${encodeURIComponent(patientId)}&followupDraft=1${appointmentId ? `&appointmentId=${encodeURIComponent(appointmentId)}` : ""}`);
    return true;
  } : undefined;
  // A revalidação de um vínculo já confirmado não deve desmontar a consulta
  // enquanto a resposta chega. Erro, troca de identidade ou vínculo inválido
  // continuam fechando o acesso abaixo e a chave não carrega notas entre visitas.
  if (appointmentId && (loadingClinic || (canReadVisit && agenda.isPending))) return <p role="status">Conferindo vínculo da agenda…</p>;
  if (appointmentId && (!canReadVisit || !visit || agenda.isError)) return <section data-testid="consulta-hoje-indisponivel">
    <p role="alert">Não foi possível confirmar o vínculo nesta agenda. Nenhum prontuário foi aberto.</p>
    {agenda.isError && canReadVisit && <Button onClick={() => void agenda.refetch()}>Tentar novamente</Button>}
    <Link href="/agenda" className="underline">Voltar à agenda</Link>
  </section>;
  const sourcesScope = canReadLiveSources && user?.id && activeClinicId && patientId
    ? { userId: user.id, epoch: sessionEpoch, clinicId: activeClinicId, patientId }
    : null;
  return <ResumoPreConsultaWorkspace key={chave} appointment={visit} canReview={Boolean(podePreparar)}
    quem={user?.name?.trim() || "equipe"}
    {...{ patientId, remoto, activeClinicId, prontoParaLer, abrirCombinado, sourcesScope }} />;
}

function ResumoPreConsultaWorkspace({ appointment, canReview, quem, patientId, remoto, activeClinicId, prontoParaLer, abrirCombinado, sourcesScope }: {
  quem: string;
  appointment: Appointment | null;
  sourcesScope: Parameters<typeof PrevisitLiveSources>[0] | null;
  canReview: boolean;
  patientId: string | null;
  remoto: boolean;
  activeClinicId: string | null;
  prontoParaLer: boolean;
  abrirCombinado?: (rascunho: PrevisitFollowupDraft) => boolean;
}) {
  const [carga, setCarga] = useState<Carga | null>(null);
  const [estado, setEstado] = useState<"idle" | "carregando" | "ok" | "erro">("idle");
  const [historicoNegado, setHistoricoNegado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!patientId || !prontoParaLer) return;
    const controller = new AbortController();
    const signal = controller.signal;
    setCarga(null);
    setEstado("carregando");
    const clinic = encodeURIComponent(activeClinicId ?? "");
    const pid = encodeURIComponent(patientId);
    (async () => {
      try {
        const patientUrl = remoto ? `/api/live/patients/${pid}?clinicId=${clinic}` : `/api/patients/${pid}`;
        const eventsUrl = remoto ? `/api/live/events?clinicId=${clinic}&patientId=${pid}` : `/api/clinical-core/events?patient_id=${pid}&days=3650`;
        const [pRes, eRes] = await Promise.all([apiRequest("GET", patientUrl, undefined, signal), apiRequest("GET", eventsUrl, undefined, signal)]);
        const pPayload = await pRes.json();
        const ePayload = await eRes.json();
        const p = remoto && pPayload?.profile ? { ...pPayload.profile, ...pPayload } : (pPayload?.patient ?? pPayload?.data ?? pPayload);
        if (!Array.isArray(ePayload?.data)) throw new Error("Histórico indisponível.");
        let resultados: unknown[] | null = null;
        try {
          if (remoto) {
            const r = await (await apiRequest("GET", `/api/live/assessments?clinicId=${clinic}&patientId=${pid}`, undefined, signal)).json();
            if (!Array.isArray(r?.data)) throw new Error("Escalas indisponíveis.");
            // Hoje o salvamento LIVE grava só título/respostas (sem escore): sem escore, a escala fica pendente.
            resultados = r.data.map((a: any) => ({ id: a.id, payload: a.payload, scaleName: a.payload?.title ?? a.instrumentId, instrumentId: a.instrumentId, scaleVersion: a.instrumentVersion, provenanceSource: a.provenanceSource, appliedAt: a.appliedAt, totalScore: typeof a.totalScore === "number" ? a.totalScore : typeof a.payload?.totalScore === "number" ? a.payload.totalScore : null }));
          } else {
            resultados = await loadAllPatientResults(patientId, { request: url => apiRequest("GET", url, undefined, signal) });
          }
        } catch { /* mantém null: falha de leitura não é lista vazia */ }
        if (signal.aborted) return;
        setCarga({ nome: p?.name ?? "", nascimento: p?.birthDate ?? "", cid: p?.cid ?? p?.diagnosisCode ?? "", eventos: ePayload.data, resultados });
        setEstado("ok");
      } catch {
        if (!signal.aborted) setEstado("erro");
      }
    })();
    return () => controller.abort();
  }, [patientId, remoto, activeClinicId, prontoParaLer, tentativa]);

  const childOpening = remoto && appointment && carga ? childOpeningForVisit(carga.eventos, appointment.id) : null;
  const resumo = useMemo(() => (carga ? montarResumo({ paciente: { nome: carga.nome, dataNascimento: carga.nascimento, cid: carga.cid }, eventos: carga.eventos, remoto, resultados: carga.resultados }) : null), [carga, remoto]);

  const copiar = async () => {
    if (!resumo) return;
    try { await navigator.clipboard.writeText(resumo.texto); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { /* clipboard indisponível */ }
  };

  const content = (
    <div className="space-y-5 pb-8" data-testid="page-resumo-pre-consulta">
      <PageHero icon={ClipboardList} eyebrow="antes da consulta" title="Resumo pré-consulta" subtitle="Histórico, o que mudou desde a última visita, pendências, evolução das escalas e perguntas sugeridas, só com dados já salvos." gradient="from-primary to-chart-2" />
      <div role="note" data-testid="resumo-aviso" className="flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0" /><p>{AVISO_RESUMO} Nenhum dado sai do navegador: não há IA externa neste resumo.</p>
      </div>
      <section className="space-y-1 rounded-xl border bg-card p-3" aria-label="Histórico externo">
        <a
          className="text-sm font-semibold text-primary underline underline-offset-4"
          href={boaconsultaHistoryUrl()}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => {
            event.preventDefault();
            setHistoricoNegado(false);
            void openBoaConsultaHistory(remoto ? "remote" : "local")
              .then((result) => setHistoricoNegado(result === "denied"))
              .catch(() => setHistoricoNegado(true));
          }}
        >
          Abrir histórico da BoaConsulta (prévia local)
        </a>
        <p className="text-xs text-muted-foreground">Organiza uma exportação por ID original do paciente em nova aba. Não altera o prontuário ou a agenda.</p>
        {historicoNegado && <p role="alert" className="text-xs text-red-700" data-testid="resumo-historico-negado">Não foi possível abrir o histórico: o acesso é só da equipe logada. Entre de novo e tente outra vez.</p>}
      </section>
      {!patientId && <p className="text-sm text-muted-foreground" data-testid="resumo-sem-paciente">Abra esta tela a partir da ficha de um paciente. <Link href="/pacientes" className="underline">Ir para pacientes</Link></p>}
      {estado === "carregando" && <p className="text-xs text-muted-foreground">Carregando dados salvos…</p>}
      {estado === "erro" && <p role="alert" className="text-sm text-red-700" data-testid="resumo-erro">Não foi possível carregar os dados deste paciente.</p>}

      {resumo && (
        <>
          <section className="space-y-1 rounded-2xl border bg-card/80 p-4" data-testid="resumo-identificacao">
            <h2 className="text-sm font-bold">{resumo.paciente.nome || "Paciente sem nome"}{resumo.paciente.idade ? `, ${resumo.paciente.idade}` : ""}</h2>
            {resumo.paciente.cid && <p className="text-xs">CID registrado: {resumo.paciente.cid}</p>}
            {resumo.paciente.hipotese && <p className="text-xs">Hipótese registrada: {resumo.paciente.hipotese}</p>}
            <p className="text-xs text-muted-foreground" data-testid="resumo-ultima-visita">
              {resumo.ultimaVisita ? `Última consulta: ${br(resumo.ultimaVisita.data)} (há ${resumo.ultimaVisita.diasDesde} dia(s)) · ${resumo.totalVisitas} consulta(s) registrada(s)` : "Nenhuma consulta registrada."}
            </p>
          </section>

          {childOpening && (
            <section aria-label="Primeira palavra registrada neste atendimento" className="space-y-2 rounded-2xl border bg-card p-4">
              <h2 className="text-sm font-bold">Primeira palavra registrada neste atendimento</h2>
              <p className="text-xs text-muted-foreground">Consulte a origem de cada contribuição antes de escrever a pergunta. Nada deste quadro é copiado ao combinado.</p>
              <ChildOpeningSummary value={childOpening} />
            </section>
          )}
          <PrevisitDiscoverPanel descoberta={resumo.descoberta} abrirCombinado={abrirCombinado} />

          <section className="space-y-2 rounded-2xl border bg-card/80 p-4" data-testid="resumo-historico">
            <h2 className="text-sm font-bold">Histórico</h2>
            {resumo.historico.queixa && <p className="text-sm"><strong>Queixa principal:</strong> {resumo.historico.queixa}</p>}
            {resumo.historico.anamnese.filter((a) => a.rotulo !== "Queixa principal").map((a) => <p key={a.rotulo} className="text-sm"><strong>{a.rotulo}:</strong> {a.texto}</p>)}
            {resumo.historico.marcosAlerta.map((m) => <p key={m} className="flex gap-2 text-sm text-red-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{m}</p>)}
            {appointment && resumo.historico.medicacoes.length > 0 && <p className="text-xs text-muted-foreground">Fonte: medicações registradas no prontuário. Confira com a família o uso e a dose atuais antes de assumir que permanecem iguais.</p>}
            {([["Medicações", resumo.historico.medicacoes], ["Terapias", resumo.historico.terapias], ["Exames", resumo.historico.exames]] as const).map(([titulo, itens]) => itens.length > 0 && (
              <div key={titulo}><p className="text-xs font-semibold">{titulo}</p><ul className="list-disc pl-5 text-sm">{itens.map((i) => <li key={i}>{i}</li>)}</ul></div>
            ))}
            {!resumo.historico.queixa && resumo.historico.anamnese.length === 0 && resumo.historico.medicacoes.length === 0 && <p className="text-xs text-muted-foreground">Sem histórico estruturado salvo no prontuário.</p>}
          </section>

          <section className="space-y-2 rounded-2xl border bg-card/80 p-4" data-testid="resumo-mudancas">
            <h2 className="text-sm font-bold">O que mudou desde a última visita</h2>
            {resumo.mudancas.length ? <ul className="list-disc pl-5 text-sm">{resumo.mudancas.map((m, i) => <li key={i} data-tipo={m.tipo}>{m.texto}</li>)}</ul> : <p className="text-xs text-muted-foreground">Nenhuma mudança registrada nos dados salvos.</p>}
          </section>

          <section className="space-y-2 rounded-2xl border bg-card/80 p-4" data-testid="resumo-pendencias">
            <h2 className="text-sm font-bold">Pendências</h2>
            {resumo.pendencias.length ? <ul className="list-disc pl-5 text-sm">{resumo.pendencias.map((m, i) => <li key={i} data-tipo={m.tipo}>{m.texto}</li>)}</ul> : <p className="text-xs text-muted-foreground">Nenhuma pendência identificada nos dados salvos.</p>}
          </section>

          {sourcesScope && <PrevisitLiveSources {...sourcesScope} />}

          <section className="space-y-2" data-testid="resumo-evolucao">
            <h2 className="text-sm font-bold">Evolução das escalas</h2>
            {resumo.evolucao.indisponivel ? <div role="alert" className="space-y-1 text-sm">
              <p>{AVISO_ESCALAS_INDISPONIVEIS}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setTentativa(previous => previous + 1)}>Recarregar resumo e escalas</Button>
            </div> : <EvolucaoEscalasPanel series={resumo.evolucao.series} pendentes={resumo.evolucao.pendentes} />}
          </section>

          <section className="space-y-2 rounded-2xl border border-dashed bg-card/80 p-4" data-testid="resumo-perguntas">
            <h2 className="flex items-center gap-2 text-sm font-bold"><MessageCircleQuestion className="h-4 w-4" /> Perguntas sugeridas</h2>
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200" data-testid="resumo-rotulo-sugestao">{ROTULO_SUGESTAO}</p>
            <ul className="list-disc pl-5 text-sm">{resumo.perguntas.map((q) => <li key={q}>{q}</li>)}</ul>
          </section>

          {(() => {
            const textoPre = gerarPreConsultaProsa({
              pacienteNome: resumo.paciente.nome,
              idade: resumo.paciente.idade,
              campos: [
                { rotulo: "Queixa principal", valor: resumo.historico.queixa },
                ...resumo.historico.anamnese.filter((a) => a.rotulo !== "Queixa principal").map((a) => ({ rotulo: a.rotulo, valor: a.texto })),
                { rotulo: "Medicações registradas", valor: resumo.historico.medicacoes.join("; ") },
                { rotulo: "Terapias registradas", valor: resumo.historico.terapias.join("; ") },
                { rotulo: "Exames registrados", valor: resumo.historico.exames.join("; ") },
                { rotulo: "Mudanças desde a última visita", valor: resumo.mudancas.map((m) => m.texto).join(" ") },
              ],
              contradicoes: resumo.descoberta.ancoras.length === 2 ? [{
                rotulo: "relatos da família e da escola",
                valores: resumo.descoberta.ancoras.map((a) => ({ fonte: a.fonte === "family" ? "Família" : "Escola", valor: a.texto })),
              }] : [],
              pendencias: resumo.pendencias.map((p) => p.texto),
              perguntas: resumo.perguntas,
            });
            return (
              <ConsultaProsaPanel
                key={hashTexto(textoPre)}
                tipo="pre"
                titulo="PRÉ em prosa clínica (rascunho para revisão)"
                descricao="Prosa formal em primeira pessoa montada só com campos já registrados; faltante marcado e relatos lado a lado, sem concluir divergência. Revise, aprove e só então copie. Nenhum PDF é gerado automaticamente."
                textoInicial={textoPre}
                quem={quem}
                testId="resumo-pre-prosa"
              />
            );
          })()}

          <Button variant="outline" className="gap-2" onClick={copiar} data-testid="resumo-copiar"><ClipboardCopy className="h-4 w-4" />{copiado ? "Copiado" : "Copiar resumo"}</Button>
        </>
      )}
    </div>
  );
  return appointment && activeClinicId
    ? <TodayVisitWorkspace appointment={appointment} clinicId={activeClinicId} canReview={canReview} summaryText={resumo?.texto ?? null}>{content}</TodayVisitWorkspace>
    : content;
}
