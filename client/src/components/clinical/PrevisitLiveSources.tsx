import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { authFetch, getAuthSessionEpoch } from "@/lib/authClient";
import { formatIsoDateBr } from "@/lib/clinicalDate";
import { REPORTER_LABELS } from "@/lib/liveDiaryClient";
import { isLiveDiaryId, LIVE_DIARY_REPORTERS, type LiveDiaryId } from "@shared/live-diaries";
import { getRemoteIntakeTemplate, isRemoteIntakeFormKind, isRemoteIntakeRespondentKind } from "@shared/remote-intake";
import {
  PREVISIT_INTAKE_LIMIT, PREVISIT_SUMMARY_VIEW, type PrevisitDiarySummary, type PrevisitIntakeSummary,
} from "@shared/previsit-summary";

const diaryTitles: Record<LiveDiaryId, string> = {
  "diario-sono": "Diário de sono",
  "diario-alimentar": "Diário alimentar",
  "diario-aderencia": "Diário de aderência",
  "diario-desregulacao": "Diário de desregulação",
  "diario-dieta-sensorial": "Diário da dieta sensorial",
  "diario-escola": "Diário Escolar",
  "diario-epilepsia": "Diário de epilepsia",
  "calendario-cefaleia": "Calendário de cefaleia",
};

type Scope = { clinicId: string; patientId: string; userId: string; epoch: number };
type Endpoint = "intake" | "diaries";
const API_PATH: Record<Endpoint, string> = { intake: "/api/live/intake", diaries: "/api/live/diaries" };

function invalidResponse(): never {
  throw new Error("Resposta de pré-consulta incompatível.");
}

async function read<T>(scope: Scope, endpoint: Endpoint, signal: AbortSignal, decode: (value: unknown) => T): Promise<T> {
  const { clinicId, patientId } = scope;
  if (scope.epoch !== getAuthSessionEpoch()) invalidResponse();
  const params = new URLSearchParams({ clinicId, patientId, view: PREVISIT_SUMMARY_VIEW });
  const response = await authFetch(`${API_PATH[endpoint]}?${params}`, {
    signal, cache: "no-store", headers: { "X-Tenant-Id": clinicId },
  });
  if (!response.ok) invalidResponse();
  const body: unknown = await response.json();
  if (signal.aborted || scope.epoch !== getAuthSessionEpoch() || !body || typeof body !== "object" || Array.isArray(body)) invalidResponse();
  const wire = body as Record<string, unknown>;
  if (wire.view !== PREVISIT_SUMMARY_VIEW || wire.clinicId !== clinicId || wire.patientId !== patientId) invalidResponse();
  return decode(wire);
}

function decodeIntake(value: unknown): Pick<PrevisitIntakeSummary, "data" | "hasMore"> {
  const wire = value as Partial<PrevisitIntakeSummary>;
  const data = wire.data;
  if (typeof wire.hasMore !== "boolean" || !Array.isArray(data) || data.length > PREVISIT_INTAKE_LIMIT
    || (wire.hasMore && data.length !== PREVISIT_INTAKE_LIMIT)) invalidResponse();
  const seen = new Set<string>();
  for (const row of data) {
    if (!row || typeof row.id !== "string" || !row.id || seen.has(row.id)
      || !isRemoteIntakeRespondentKind(row.respondentKind) || !isRemoteIntakeFormKind(row.formKind)
      || typeof row.submittedAt !== "string" || !formatIsoDateBr(row.submittedAt)) invalidResponse();
    seen.add(row.id);
  }
  return {
    data: data.map(({ id, respondentKind, formKind, submittedAt }) => ({ id, respondentKind, formKind, submittedAt })),
    hasMore: wire.hasMore,
  };
}

function decodeDiary(value: unknown): Pick<PrevisitDiarySummary, "data"> {
  const wire = value as Partial<PrevisitDiarySummary>;
  const row = wire.data;
  if (row !== null && (!row || typeof row.id !== "string" || !row.id || !isLiveDiaryId(row.diaryId)
    || !LIVE_DIARY_REPORTERS.includes(row.reportedBy)
    || typeof row.entryDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.entryDate) || !formatIsoDateBr(row.entryDate)
    || typeof row.createdAt !== "string" || !formatIsoDateBr(row.createdAt))) invalidResponse();
  return {
    data: row ? { id: row.id, diaryId: row.diaryId, entryDate: row.entryDate, reportedBy: row.reportedBy, createdAt: row.createdAt } : null,
  };
}

function ReadError({ message, retry }: { message: string; retry: () => void }) {
  return <div role="alert" className="space-y-1 text-sm">
    <p>{message}</p>
    <Button type="button" variant="outline" size="sm" onClick={retry}>Tentar novamente</Button>
  </div>;
}

export function PrevisitLiveSources(scope: Scope) {
  const scopeKey = [scope.userId, scope.epoch, scope.clinicId, scope.patientId];
  const intake = useQuery({
    queryKey: ["previsit-live-intake", ...scopeKey],
    queryFn: ({ signal }) => read(scope, "intake", signal, decodeIntake),
    staleTime: 0, gcTime: 0,
  });
  const diary = useQuery({
    queryKey: ["previsit-live-diary", ...scopeKey],
    queryFn: ({ signal }) => read(scope, "diaries", signal, decodeDiary),
    staleTime: 0, gcTime: 0,
  });
  const last = diary.data?.data;
  return (
    <section aria-label="Fontes do prontuário LIVE" data-testid="previsit-live-metadata" className="space-y-3 rounded-2xl border bg-card/80 p-4">
      <h2 className="text-sm font-bold">Respostas remotas e último diário</h2>
      <p className="text-xs text-muted-foreground">Indicadores de origem e data. Relatos não revisados não entram no resumo copiado nem são achados clínicos.</p>
      <section data-testid="previsit-intake" aria-label="Respostas aguardando revisão" className="space-y-2">
        <h3 className="text-sm font-semibold">Respostas aguardando revisão</h3>
        {intake.isFetching || intake.isPending ? <p role="status" className="text-sm">Consultando respostas remotas…</p>
          : intake.isError ? <ReadError message="Não foi possível consultar as respostas aguardando revisão." retry={() => void intake.refetch()} />
            : !intake.data.data.length ? <p className="text-sm">Nenhuma resposta aguardando revisão.</p>
              : <>
                <ul className="list-disc pl-5 text-sm">
                  {intake.data.data.map(row => <li key={row.id}>{getRemoteIntakeTemplate(row.formKind).title} · {REPORTER_LABELS[row.respondentKind]} · Recebida em {formatIsoDateBr(row.submittedAt)}</li>)}
                </ul>
                {intake.data.hasMore && <p className="text-xs text-muted-foreground">Mostrando as {PREVISIT_INTAKE_LIMIT} respostas pendentes mais recentes.</p>}
              </>}
        <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline" href={`/paciente/${encodeURIComponent(scope.patientId)}`}>Abrir ficha para revisar respostas</Link>
      </section>
      <section data-testid="previsit-latest-diary" aria-label="Último diário" className="space-y-2 border-t pt-3">
        <h3 className="text-sm font-semibold">Último diário</h3>
        {diary.isFetching || diary.isPending ? <p role="status" className="text-sm">Consultando diários…</p>
          : diary.isError ? <ReadError message="Não foi possível consultar o último diário." retry={() => void diary.refetch()} />
            : !last ? <p className="text-sm">Nenhum diário ativo registrado.</p>
              : <p className="text-sm"><strong>{diaryTitles[last.diaryId]}</strong> · Data relatada: {formatIsoDateBr(last.entryDate)} · Fonte informada: {REPORTER_LABELS[last.reportedBy]} · Lançado em {formatIsoDateBr(last.createdAt)}</p>}
      </section>
    </section>
  );
}
