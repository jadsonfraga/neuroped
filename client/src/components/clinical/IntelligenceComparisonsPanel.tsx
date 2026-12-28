import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { authFetch, getAuthSessionEpoch } from "@/lib/authClient";
import { formatClinicalDateTime } from "@/lib/clinicalDate";
import type { IntelligenceComparisons } from "@shared/clinical-intelligence";

const SOURCE_LABELS: Record<string, string> = {
  patient: "Paciente", family: "Família", school: "Escola", therapist: "Terapeuta",
  clinician: "Clínico", instrument: "Instrumento", laboratory: "Laboratório",
  imaging: "Imagem", eeg: "EEG", genetics: "Genética", document: "Documento",
  device: "Dispositivo", system: "Sistema", other: "Outra fonte",
};
const TYPE_LABELS: Record<string, string> = {
  reported: "Relato", observed: "Observação", measured: "Medição",
};
const CONTEXT_LABELS: Record<string, string> = {
  clinic: "Clínica", home: "Casa", school: "Escola", therapy: "Terapia",
  telemedicine: "Telemedicina", other: "Outro",
};
const PAGE_SIZE = 10;
const formatValue = new Intl.NumberFormat("pt-BR", { maximumSignificantDigits: 15 }).format;
type State = { status: "idle" | "loading" | "error" } | { status: "ready"; data: IntelligenceComparisons };

export function IntelligenceComparisonsPanel({ clinicId, patientId }: { clinicId: string; patientId: string }) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [show, setShow] = useState(PAGE_SIZE);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function read() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const epoch = getAuthSessionEpoch();
    const current = () => !controller.signal.aborted && getAuthSessionEpoch() === epoch;
    setState({ status: "loading" });
    setShow(PAGE_SIZE);
    try {
      const query = new URLSearchParams({ clinicId, patientId, view: "comparisons" });
      const response = await authFetch("/api/live/intelligence?" + query, {
        cache: "no-store", signal: controller.signal, headers: { "X-Tenant-Id": clinicId },
      });
      if (!response.ok) throw new Error("INTELLIGENCE_READ_FAILED");
      const data = await response.json() as IntelligenceComparisons;
      if (data.version !== "neuroped-intelligence-comparisons-v1" || !Array.isArray(data.comparisons)
        || data.scope?.clinicId !== clinicId || data.scope.patientId !== patientId) {
        throw new Error("INTELLIGENCE_SCOPE_OR_VERSION_MISMATCH");
      }
      if (current()) setState({ status: "ready", data });
    } catch {
      if (current()) setState({ status: "error" });
    }
  }

  function clear() {
    request.current?.abort();
    setShow(PAGE_SIZE);
    setState({ status: "idle" });
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4" aria-label="Comparações com fontes">
      <h2 className="font-semibold">Comparações com fontes</h2>
      <p className="text-sm text-muted-foreground">
        Confira os registros que sustentam cada comparação. A diferença numérica não indica melhora, piora ou causa.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => void read()} disabled={state.status === "loading"}>
          {state.status === "ready" ? "Atualizar comparações" : "Consultar comparações"}
        </Button>
        {(state.status === "ready" || state.status === "loading") &&
          <Button type="button" variant="ghost" onClick={clear}>Fechar comparações</Button>}
      </div>
      {state.status === "loading" && <p role="status" className="text-sm">Consultando registros do prontuário…</p>}
      {state.status === "error" &&
        <p role="alert" className="text-sm">Comparações indisponíveis. Nenhum resultado foi exibido.</p>}
      {state.status === "ready" && (
        <div className="space-y-3">
          <p role="status" className="text-sm">
            {state.data.comparisons.length} comparações em {state.data.coverage.eligibleEventCount} registros elegíveis da janela consultada.
          </p>
          <p className="text-sm text-muted-foreground">
            {state.data.coverage.sourceWindowComplete
              ? "A consulta cobre apenas os registros retornados, não o histórico integral."
              : "Período consultado limitado; uma comparação ausente não indica ausência de dados."}
            {state.data.divergencePairsTruncated && " Nem todos os pares de fontes cabem na janela de revisão."}
          </p>
          {state.data.comparisons.length === 0 &&
            <p className="text-sm">Nenhuma comparação estruturada disponível nesta janela.</p>}
          {state.data.comparisons.slice(0, show).map(comparison => (
            <details key={JSON.stringify([comparison.kind, ...comparison.sources.map(source => source.eventId)])}
              className="rounded-lg border p-3">
              <summary className="min-h-11 cursor-pointer break-words py-3 text-sm font-medium">
                {comparison.measure} · {comparison.kind === "numeric_change" ? "Diferença numérica" : "Valores distintos entre fontes"} · Ver registros
              </summary>
              <div className="space-y-3 pt-2 text-sm">
                <p className="break-words">Contexto registrado: {CONTEXT_LABELS[comparison.context] ?? comparison.context}</p>
                <p>Janela da medição: {comparison.comparisonWindowDays === null
                  ? "Não informada" : `${comparison.comparisonWindowDays} dia(s)`}</p>
                <p className="break-words">Objetivo registrado: {comparison.goalId}</p>
                {comparison.kind === "numeric_change" && (
                  <p className="break-words">Diferença aritmética: {formatValue(comparison.difference)} {comparison.unit}.</p>
                )}
                <p className="text-muted-foreground">
                  Comparabilidade apenas estrutural. A autoria do lançamento não confirma a identidade de quem informou.
                </p>
                <ol className="space-y-2">
                  {comparison.sources.map(source => (
                    <li key={source.eventId} className="rounded-md border p-2">
                      <p className="font-medium break-words">{TYPE_LABELS[source.type] ?? "Registro"} · {SOURCE_LABELS[source.source] ?? "Fonte não rotulada"}: {formatValue(source.value)} {comparison.unit}</p>
                      <dl className="break-words">
                        <dt>Data do evento</dt><dd>{formatClinicalDateTime(new Date(source.observedAt))}</dd>
                        <dt>Data do lançamento</dt><dd>{formatClinicalDateTime(new Date(source.recordedAt))}</dd>
                        <dt>Autoria do lançamento (ID)</dt><dd>{source.recordedBy}</dd>
                        <dt>Consulta ou contexto (ID)</dt><dd>{source.encounterId ?? "Sem vínculo registrado"}</dd>
                        <dt>Referência do evento</dt><dd>{source.eventId}</dd>
                        <dt>Revisão desta comparação</dt><dd>Não registrada</dd>
                      </dl>
                    </li>
                  ))}
                </ol>
              </div>
            </details>
          ))}
          {show < state.data.comparisons.length &&
            <Button type="button" variant="outline" onClick={() => setShow(value => value + PAGE_SIZE)}>
              Mostrar mais comparações
            </Button>}
        </div>
      )}
    </section>
  );
}
