import { useState } from "react";
import { FileUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/queryClient";
import { userFacingErrorMessage } from "@/lib/apiErrorMessage";
import type { BookingService } from "@shared/operations";
import {
  IMPORT_BATCH_SIZE,
  parseBoaConsultaAppointments,
  type ImportRejection,
  type ParsedImport,
} from "@shared/receptionImport";

const COLUMN_LABEL: Record<string, string> = {
  date: "data", time: "horário", datetime: "data e hora", patientName: "criança", guardianName: "responsável",
  guardianPhone: "telefone", guardianEmail: "e-mail", status: "situação", serviceName: "tipo de consulta",
  birthDate: "nascimento", payer: "convênio", city: "cidade",
};

interface Result {
  imported: number;
  duplicates: number;
  rejected: ImportRejection[];
  stoppedAt: number | null;
}

/**
 * Importação dos agendamentos exportados do BoaConsulta (CSV). O arquivo é
 * lido no navegador; ao servidor vão só as linhas mapeadas, em lotes. Nada é
 * enviado à família. Relatório: importadas, duplicadas e recusadas (motivo).
 */
export function ReceptionImport(props: {
  services: ReadonlyArray<BookingService>;
  operationsUrl: string;
  onImported: () => void;
}) {
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [fileName, setFileName] = useState("");
  const [defaultServiceId, setDefaultServiceId] = useState("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  async function readFile(file: File | undefined) {
    setResult(null);
    setError("");
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError("Arquivo maior que 8 MB. Exporte um período menor.");
      return;
    }
    setFileName(file.name);
    setParsed(parseBoaConsultaAppointments(await file.text()));
  }

  async function runImport() {
    if (!parsed) return;
    setRunning(true);
    setError("");
    const total: Result = { imported: 0, duplicates: 0, rejected: [...parsed.rejected], stoppedAt: null };
    try {
      for (let index = 0; index < parsed.rows.length; index += IMPORT_BATCH_SIZE) {
        const batch = parsed.rows.slice(index, index + IMPORT_BATCH_SIZE);
        let response: Response;
        try {
          response = await apiRequest("POST", props.operationsUrl, { action: "appointment_import", defaultServiceId, rows: batch });
        } catch (failure) {
          // Lote sem resposta pode ter sido gravado: parar e dizer de onde retomar.
          total.stoppedAt = batch[0]?.ref ?? null;
          setError(`A importação parou na linha ${total.stoppedAt}: ${userFacingErrorMessage(failure, "falha de conexão")}. As linhas anteriores foram gravadas; ao importar de novo, as já gravadas aparecem como duplicadas.`);
          break;
        }
        const body = await response.json() as { imported: number; duplicates: number; rejected: ImportRejection[] };
        total.imported += body.imported;
        total.duplicates += body.duplicates;
        total.rejected.push(...body.rejected);
        setProgress(Math.min(parsed.rows.length, index + batch.length));
      }
    } finally {
      total.rejected.sort((a, b) => a.ref - b.ref);
      setResult(total);
      setRunning(false);
      props.onImported();
    }
  }

  return (
    <Card data-testid="reception-import">
      <CardHeader>
        <CardTitle className="text-base">Importar agendamentos do BoaConsulta</CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          Exporte a agenda do BoaConsulta em CSV e escolha o arquivo. Ele é lido aqui no navegador; só as linhas reconhecidas vão para a agenda. Nenhuma mensagem é enviada às famílias. Consultas futuras sem situação entram como solicitadas; consultas passadas sem situação (atendida, faltou ou cancelada) são recusadas, para nada ser presumido.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="flex w-fit cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm hover:bg-muted">
          <FileUp className="h-4 w-4" />
          <span>{fileName || "Escolher arquivo CSV"}</span>
          <input type="file" accept=".csv,text/csv" className="sr-only" disabled={running} onChange={(event) => void readFile(event.target.files?.[0])} />
        </label>
        {error && <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs" role="alert">{error}</p>}
        {parsed && (
          <div className="space-y-2 text-sm">
            <p className="text-xs text-muted-foreground">
              Colunas reconhecidas: {parsed.recognized.length ? parsed.recognized.map((key) => COLUMN_LABEL[key] ?? key).join(", ") : "nenhuma"}.
              {parsed.ignored.length > 0 && ` Não usadas: ${parsed.ignored.join(", ")}.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{parsed.rows.length} linha(s) prontas</Badge>
              <Badge variant="outline">{parsed.rejected.length} recusada(s) na leitura</Badge>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Serviço para linhas sem tipo de consulta reconhecido</span>
              <select className="min-h-10 w-full max-w-sm rounded-xl border bg-background px-3 text-sm" value={defaultServiceId} onChange={(event) => setDefaultServiceId(event.target.value)}>
                <option value="">Nenhum (recusar a linha)</option>
                {props.services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
              </select>
            </label>
            <Button disabled={running || parsed.rows.length === 0} onClick={() => void runImport()}>
              {running ? `Importando… ${progress}/${parsed.rows.length}` : `Importar ${parsed.rows.length} linha(s)`}
            </Button>
          </div>
        )}
        {result && (
          <div className="space-y-2 rounded-xl border p-3 text-sm" data-testid="import-report">
            <p className="font-semibold">Resultado da importação</p>
            <div className="flex flex-wrap gap-2">
              <Badge>{result.imported} importada(s)</Badge>
              <Badge variant="secondary">{result.duplicates} duplicada(s), não importadas</Badge>
              <Badge variant="outline">{result.rejected.length} recusada(s)</Badge>
            </div>
            {result.rejected.length > 0 && (
              <ul className="max-h-64 space-y-0.5 overflow-y-auto text-xs text-muted-foreground" tabIndex={0} aria-label="Linhas recusadas">
                {result.rejected.map((item, index) => <li key={`${item.ref}-${index}`}>Linha {item.ref}: {item.reason}</li>)}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
