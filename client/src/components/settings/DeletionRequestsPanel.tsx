import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { authFetch } from "@/lib/authClient";
import { queryClient } from "@/lib/queryClient";

/**
 * Eliminação LGPD do titular (art. 18, VI), ponta a ponta sobre o workflow que o
 * servidor já impõe: pedido → aprovação por OUTRO gestor → execução.
 * O servidor recusa a eliminação enquanto valer a guarda do prontuário
 * (Lei 13.787/2018, art. 6º) ou um legal hold; esta tela só mostra isso com
 * clareza, nunca contorna. Ao registrar o pedido, o paciente é arquivado
 * (some das listas), o que NÃO é eliminação.
 */

interface DeletionRequest {
  id: string;
  patient_id: string | null;
  scope: string;
  status: string;
  requested_by_user_id: string | null;
  requested_at: string;
  completed_at: string | null;
}
interface Eligibility {
  patientStatus: string;
  legalHold: boolean;
  lastRecordAt: string | null;
  releaseAt: string | null;
  blockedBy: "LEGAL_HOLD" | "RETENTION_PENDING" | null;
}
interface PatientOption {
  id: string;
  profile?: { name?: string };
}

const STATUS_LABEL: Record<string, string> = {
  requested: "Aguardando aprovação de outro gestor",
  approved: "Aprovado",
  processing: "Em execução",
  completed: "Eliminado",
  rejected: "Recusado",
};

const ERROR_TEXT: Record<string, string> = {
  FOUR_EYES_REQUIRED: "A aprovação precisa ser feita por outro gestor, diferente de quem pediu.",
  RETENTION_PENDING: "Ainda vale a guarda legal do prontuário (20 anos do último registro). Nada foi apagado.",
  LEGAL_HOLD: "Há bloqueio legal (legal hold) nesta clínica. Nada foi apagado.",
  TENANT_FORBIDDEN: "Somente gestores da clínica podem fazer isso.",
};

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as ({ error?: string; code?: string } & T) | null;
  if (!response.ok) {
    const code = payload?.code ?? "";
    throw new Error(ERROR_TEXT[code] || payload?.error || `Falha na API (${response.status}).`);
  }
  return payload as T;
}
function day(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }).format(d);
}

export function DeletionRequestsPanel({ clinicId }: { clinicId: string }) {
  const headers = (json: boolean) => ({ ...(json ? { "Content-Type": "application/json" } : {}), "X-Tenant-Id": clinicId });
  const listUrl = `/api/live/governance?clinicId=${encodeURIComponent(clinicId)}`;
  const list = useQuery<{ deletions: DeletionRequest[] }>({
    queryKey: [listUrl],
    queryFn: async () => readJson(await authFetch(listUrl, { headers: headers(false) })),
  });
  const [search, setSearch] = useState("");
  const patientsUrl = `/api/live/patients?clinicId=${encodeURIComponent(clinicId)}&q=${encodeURIComponent(search.trim())}`;
  const patients = useQuery<{ data: PatientOption[] }>({
    queryKey: [patientsUrl],
    queryFn: async () => readJson(await authFetch(patientsUrl, { headers: headers(false) })),
    enabled: search.trim().length >= 2,
  });
  const [patientId, setPatientId] = useState("");
  const [reason, setReason] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: [listUrl] });

  const create = useMutation({
    mutationFn: async () => {
      const created = await readJson<{ id: string }>(
        await authFetch("/api/live/governance", {
          method: "POST",
          headers: headers(true),
          body: JSON.stringify({ clinicId, requestType: "delete", scope: "patient", patientId, reason: reason.trim() }),
        }),
      );
      // Arquivar tira o titular das listas enquanto o pedido corre. Já arquivado (404) não é falha.
      const archive = await authFetch(`/api/live/patients/${encodeURIComponent(patientId)}?clinicId=${encodeURIComponent(clinicId)}`, {
        method: "DELETE",
        headers: headers(false),
      });
      return { id: created.id, archived: archive.ok };
    },
    onSuccess: () => {
      setMessage({ kind: "ok", text: "Pedido registrado e paciente arquivado. A eliminação só acontece depois da aprovação de outro gestor e do fim da guarda legal." });
      setPatientId("");
      setReason("");
      setConfirmText("");
      setSearch("");
      refresh();
    },
    onError: (e: Error) => setMessage({ kind: "error", text: e.message }),
  });

  const canCreate = Boolean(patientId) && reason.trim().length >= 10 && confirmText.trim().toUpperCase() === "ELIMINAR" && !create.isPending;

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-5" data-testid="deletion-card">
      <h2 className="flex items-center gap-2 text-sm font-bold"><Trash2 className="h-4 w-4" /> Eliminação definitiva (LGPD art. 18, VI)</h2>
      <p className="text-xs text-muted-foreground">
        Arquivar não é eliminar. A eliminação apaga de vez o prontuário do titular e só roda depois da aprovação de outro gestor
        e do fim da guarda legal de 20 anos do último registro (Lei 13.787/2018, art. 6º; LGPD art. 16, I). Antes disso, o pedido fica registrado e o paciente arquivado. Com um único gestor na clínica, o pedido fica registrado aguardando até existir um segundo gestor para aprovar.
      </p>

      <div className="space-y-2 rounded-xl border p-3 text-xs" data-testid="deletion-form">
        <label className="block">Buscar paciente (mínimo 2 letras)
          <input data-testid="deletion-search" className="mt-1 w-full rounded-md border bg-background px-2 py-1" value={search} onChange={(e) => { setSearch(e.target.value); setPatientId(""); }} />
        </label>
        {search.trim().length >= 2 ? (
          <select aria-label="Paciente" data-testid="deletion-patient" className="w-full rounded-md border bg-background px-2 py-1" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">{patients.isLoading ? "Carregando…" : "Selecione o paciente"}</option>
            {(patients.data?.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.profile?.name?.trim() || "Paciente"}</option>)}
          </select>
        ) : null}
        <label className="block">Motivo do pedido (mínimo 10 caracteres; fica cifrado)
          <textarea data-testid="deletion-reason" className="mt-1 w-full rounded-md border bg-background px-2 py-1" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <label className="block">Digite ELIMINAR para confirmar
          <input data-testid="deletion-confirm" className="mt-1 w-40 rounded-md border bg-background px-2 py-1" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
        </label>
        <Button type="button" size="sm" variant="destructive" disabled={!canCreate} onClick={() => { setMessage(null); create.mutate(); }} data-testid="deletion-create">
          Registrar pedido de eliminação
        </Button>
      </div>

      {message ? (
        <p role={message.kind === "error" ? "alert" : "status"} className={`text-xs font-semibold ${message.kind === "error" ? "text-destructive" : "text-emerald-700"}`} data-testid="deletion-message">{message.text}</p>
      ) : null}
      {list.error ? <p role="alert" className="text-xs font-semibold text-destructive">{(list.error as Error).message}</p> : null}

      <ul className="space-y-2" data-testid="deletion-list">
        {(list.data?.deletions ?? []).filter((d) => d.scope === "patient").map((d) => (
          <DeletionRow key={d.id} clinicId={clinicId} request={d} onChanged={refresh} onMessage={setMessage} headers={headers} />
        ))}
      </ul>
    </section>
  );
}

function DeletionRow({
  clinicId,
  request,
  onChanged,
  onMessage,
  headers,
}: {
  clinicId: string;
  request: DeletionRequest;
  onChanged: () => void;
  onMessage: (m: { kind: "ok" | "error"; text: string } | null) => void;
  headers: (json: boolean) => Record<string, string>;
}) {
  const open = request.status !== "completed" && request.status !== "rejected" && Boolean(request.patient_id);
  const eligibilityUrl = `/api/live/governance/deletion-eligibility?clinicId=${encodeURIComponent(clinicId)}&patientId=${encodeURIComponent(request.patient_id ?? "")}`;
  const eligibility = useQuery<Eligibility>({
    queryKey: [eligibilityUrl],
    queryFn: async () => readJson(await authFetch(eligibilityUrl, { headers: headers(false) })),
    enabled: open,
  });
  const patientUrl = `/api/live/patients/${encodeURIComponent(request.patient_id ?? "")}?clinicId=${encodeURIComponent(clinicId)}`;
  const patient = useQuery<{ profile?: { name?: string } }>({
    queryKey: [patientUrl],
    queryFn: async () => readJson(await authFetch(patientUrl, { headers: headers(false) })),
    enabled: open,
    retry: false,
  });
  const transition = useMutation({
    mutationFn: async (status: "approved" | "rejected") =>
      readJson(await authFetch("/api/live/governance", {
        method: "PATCH",
        headers: headers(true),
        body: JSON.stringify({ clinicId, requestId: request.id, requestType: "delete", status }),
      })),
    onSuccess: (_d, status) => { onMessage({ kind: "ok", text: status === "approved" ? "Pedido aprovado." : "Pedido recusado." }); onChanged(); },
    onError: (e: Error) => onMessage({ kind: "error", text: e.message }),
  });
  const run = useMutation({
    mutationFn: async () =>
      readJson<{ deletedCounts: Record<string, number> }>(await authFetch("/api/live/governance/run-deletion", {
        method: "POST",
        headers: headers(true),
        body: JSON.stringify({ clinicId, requestId: request.id }),
      })),
    onSuccess: () => { onMessage({ kind: "ok", text: "Eliminação concluída. A trilha de auditoria registra o pedido, sem dados do paciente." }); onChanged(); },
    onError: (e: Error) => { onMessage({ kind: "error", text: e.message }); onChanged(); },
  });

  const e = eligibility.data;
  const blocked = Boolean(e?.blockedBy);
  const name = request.status === "completed" ? "Titular eliminado" : patient.data?.profile?.name?.trim() || "Paciente";

  return (
    <li className="space-y-1 rounded-xl border p-3 text-xs" data-testid="deletion-row" data-status={request.status}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{name}</span>
        <Badge variant="outline">{STATUS_LABEL[request.status] ?? request.status}</Badge>
        <span className="text-muted-foreground">pedido em {day(request.requested_at)}</span>
      </div>
      {open && e ? (
        <p data-testid="deletion-release" data-blocked={e.blockedBy ?? ""}>
          {e.blockedBy === "LEGAL_HOLD"
            ? "Bloqueado por legal hold na clínica."
            : e.releaseAt
              ? `Último registro em ${day(e.lastRecordAt)}. Eliminação liberada a partir de ${day(e.releaseAt)}.`
              : "Sem registro sujeito à guarda legal."}
        </p>
      ) : null}
      {open && eligibility.error ? <p role="alert" className="text-destructive">{(eligibility.error as Error).message}</p> : null}
      {open ? (
        <div className="flex flex-wrap gap-2 pt-1">
          {request.status === "requested" ? (
            <>
              <Button type="button" size="sm" variant="outline" disabled={transition.isPending} onClick={() => transition.mutate("approved")} data-testid="deletion-approve">Aprovar (outro gestor)</Button>
              <Button type="button" size="sm" variant="ghost" disabled={transition.isPending} onClick={() => transition.mutate("rejected")} data-testid="deletion-reject">Recusar</Button>
            </>
          ) : null}
          {request.status === "approved" ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={blocked || run.isPending}
              title={blocked ? "Liberado só ao fim da guarda legal" : undefined}
              onClick={() => { if (window.confirm("Apagar definitivamente o prontuário deste titular? Não há como desfazer.")) run.mutate(); }}
              data-testid="deletion-run"
            >
              Eliminar definitivamente
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
