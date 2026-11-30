import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { authFetch, getAuthSessionEpoch } from "@/lib/authClient";
import { prepareDiaryOrigin } from "@/lib/diaryOriginHandoff";
import { formatIsoDateBr } from "@/lib/clinicalDate";
import { REPORTER_LABELS } from "@/lib/liveDiaryClient";
import {
  DIARY_RETURN_LIMIT, DIARY_RETURN_STATUS, DIARY_RETURN_TITLES, DIARY_RETURN_VIEW,
  type DiaryReturnEvidence,
} from "@shared/diary-return";

type ReturnData = { view: string; clinicId: string; patientId: string; data: DiaryReturnEvidence[]; hasMore: boolean };
type Load = { state: "loading" } | { state: "error" } | { state: "ok"; returned: ReturnData };

export function DiaryReturnPanel({ patientId }: { patientId: string }) {
  const { user, accessMode, isAuthenticated } = useAuth();
  const { activeClinic } = useClinic();
  if (accessMode !== "remote" || !isAuthenticated || !user || !activeClinic || !patientId ||
    !["owner", "clinic_admin", "professional"].includes(activeClinic.role)) return null;
  const epoch = getAuthSessionEpoch();
  const scope = JSON.stringify([epoch, user.id, activeClinic.id, patientId]);
  return <ScopedDiaryReturn key={scope} clinicId={activeClinic.id} patientId={patientId} authorId={user.id} authEpoch={epoch} />;
}

function ScopedDiaryReturn(props: Parameters<typeof DiaryReturnResults>[0]) {
  const [opened, setOpened] = useState(false);
  return (
    <section aria-labelledby="diary-return-heading" className="space-y-3 rounded-xl border bg-card p-4" data-testid="diary-return">
      <h3 id="diary-return-heading" className="text-sm font-bold">Diários para revisar no retorno</h3>
      <p className="text-xs text-muted-foreground">Reúna os registros recentes de escola e aderência antes de conversar sobre o que mudou.</p>
      <button type="button" aria-expanded={opened} aria-controls={opened ? "diary-return-results" : undefined}
        className="min-h-11 rounded-lg border px-3 text-sm font-medium"
        onClick={() => setOpened(previous => !previous)}>
        {opened ? "Fechar registros dos diários" : "Consultar registros dos diários"}
      </button>
      {opened && <DiaryReturnResults {...props} />}
    </section>
  );
}

function DiaryReturnResults({ clinicId, patientId, authorId, authEpoch }: { clinicId: string; patientId: string; authorId: string; authEpoch: number }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && authEpoch === getAuthSessionEpoch();
    const url = "/api/live/diaries?" + new URLSearchParams({ clinicId, patientId, view: DIARY_RETURN_VIEW });
    void (async () => {
      try {
        const response = await authFetch(url, {
          signal: controller.signal, cache: "no-store", headers: { "X-Tenant-Id": clinicId },
        });
        if (!response.ok) throw new Error("Diários indisponíveis.");
        const returned: ReturnData = await response.json();
        if (returned?.view !== DIARY_RETURN_VIEW || returned.clinicId !== clinicId || returned.patientId !== patientId ||
          !Array.isArray(returned.data) || typeof returned.hasMore !== "boolean") throw new Error("Resposta incompatível.");
        if (current()) setLoad({ state: "ok", returned });
      } catch {
        if (current()) setLoad({ state: "error" });
      }
    })();
    return () => controller.abort();
  }, [clinicId, patientId, authEpoch, attempt]);

  function retry() {
    setLoad({ state: "loading" });
    setAttempt(previous => previous + 1);
  }

  return (
    <div id="diary-return-results" className="space-y-3">
      <p className="text-xs text-muted-foreground">São relatos, não conclusões. O diário não registra revisão médica; datas próximas não provam causa. “Não observado” não indica dificuldade nem explica por que não foi observado.</p>
      {load.state === "loading" && <p role="status" className="text-sm">Consultando diários…</p>}
      {load.state === "error" && <div role="alert" className="space-y-1 text-sm">
        <p>Não foi possível confirmar os registros dos diários.</p>
        <button type="button" onClick={retry} className="min-h-11 underline">Tentar consultar novamente</button>
      </div>}
      {load.state === "ok" && <>
        {load.returned.data.length === 0
          ? <p className="text-sm">Nenhum registro ativo encontrado nesses dois diários.</p>
          : <ol className="space-y-2">
            {load.returned.data.map(row => {
              const source = Object.hasOwn(REPORTER_LABELS, row.source) ? REPORTER_LABELS[row.source as keyof typeof REPORTER_LABELS] : "Não identificada";
              return (
                <li key={row.id} className="space-y-2 rounded-lg border p-3 text-sm" data-testid="diary-return-entry">
                  <p className="font-semibold">{DIARY_RETURN_TITLES[row.diaryId]} · {DIARY_RETURN_STATUS[row.status]}</p>
                  <p className="text-xs text-muted-foreground">Data informada: {formatIsoDateBr(row.observedOn) ?? "Não informada"} · Lançado em: {formatIsoDateBr(row.recordedAt) ?? "Não informado"}</p>
                  <p className="text-xs"><strong>Fonte informada:</strong> {source}</p>
                  {row.facts.length > 0 && <dl className="space-y-1">
                    {row.facts.map(fact => <div key={fact.label} className="break-words"><dt className="inline font-medium">{fact.label}: </dt><dd className="inline whitespace-pre-line">{fact.value}</dd></div>)}
                  </dl>}
                  <details className="break-words text-xs text-muted-foreground">
                    <summary className="min-h-9 cursor-pointer py-2 font-medium">Quem lançou o registro?</summary>
                    <p>{row.authorUserId === authorId ? "Sua conta clínica." : row.authorUserId ? "Identificador da conta: " + row.authorUserId : "Conta não identificada."} A conta que lançou não identifica quem relatou.</p>
                  </details>
                  <Link className="inline-flex min-h-11 items-center text-sm text-primary underline" href={`/${row.diaryId}`}
                    onClick={(event) => {
                      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
                        getAuthSessionEpoch() !== authEpoch) return;
                      prepareDiaryOrigin({ epoch: authEpoch, userId: authorId, clinicId, patientId, diaryId: row.diaryId, entryId: row.id });
                    }}>
                    Abrir diário de origem
                  </Link>
                </li>
              );
            })}
          </ol>}
        {load.returned.hasMore && <p className="text-xs text-muted-foreground">Mostrando os {DIARY_RETURN_LIMIT} registros mais recentes do recorte. Abra os diários de origem para consultar outros registros.</p>}
      </>}
    </div>
  );
}
