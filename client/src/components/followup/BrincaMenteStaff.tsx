import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { releasedBrincaActivities, type BrincaOutcome } from "@shared/brincamente";
import catalog from "@shared/brincamente/catalog.json";

type Scope = { clinicId: string; patientId: string };
type Assignment = { id: string; activityId: string; createdAt: string; revokedAt: string | null };
type Session = { id: string; activityId: string; outcome: BrincaOutcome; engagementSeconds: number | null; observation: string | null; createdAt: string };
type Capability = { ageMonths: number | null; assignments: Assignment[]; sessions: Session[] };

const path = "/api/live/brincamente";
const knownIds = catalog.map((activity) => activity.id);
const titles = new Map(catalog.map((activity) => [activity.id, activity.title]));
const title = (id: string) => titles.get(id) ?? "Brincadeira";
const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Data não registrada" : date.toLocaleString("pt-BR", {
    dateStyle: "short", timeStyle: "short", timeZone: "America/Recife",
  });
};

function readCapability(payload: unknown): Capability {
  const data = (payload as { data?: Partial<Capability> } | null)?.data;
  if (!data || !Array.isArray(data.assignments) || !Array.isArray(data.sessions) ||
    (data.ageMonths !== null && (typeof data.ageMonths !== "number" ||
      !Number.isSafeInteger(data.ageMonths) || data.ageMonths < 0))) {
    throw new Error("Resposta indisponível.");
  }
  return { ageMonths: data.ageMonths, assignments: data.assignments, sessions: data.sessions };
}

export function BrincaMenteStaff(scope: Scope) {
  const { clinicId, patientId } = scope;
  const [data, setData] = useState<Capability | null>(null);
  const [activityId, setActivityId] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const lock = useRef(false);
  const lifecycle = useRef<AbortController | null>(null);
  const query = new URLSearchParams({ clinicId, patientId }).toString();

  const fetchCapability = useCallback(async (signal: AbortSignal) =>
    readCapability(await (await apiRequest("GET", `${path}?${query}`, undefined, signal)).json()), [query]);

  useEffect(() => {
    const active = new AbortController();
    lifecycle.current = active;
    setData(null);
    setActivityId("");
    setStatus("");
    setNeedsRefresh(false);
    void fetchCapability(active.signal).then((next) => {
      if (!active.signal.aborted) setData(next);
    }).catch(() => {
      if (!active.signal.aborted) setData(null);
    });
    return () => active.abort();
  }, [fetchCapability]);

  async function change(method: "POST" | "PATCH", target: string) {
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted || lock.current || needsRefresh) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    const requested = method === "POST" ? { activityId: target } : { assignmentId: target };
    try {
      const response = await apiRequest(method, path, { clinicId, patientId, ...requested }, signal);
      const confirmed = (await response.json() as { data?: { id?: unknown; revoked?: unknown } } | null)?.data;
      if (typeof confirmed?.id !== "string" || !confirmed.id.trim() ||
        (method === "POST" && response.status !== 201) ||
        (method === "PATCH" && (confirmed.id !== target || confirmed.revoked !== true))) {
        throw new Error("Alteração não confirmada.");
      }
      const next = await fetchCapability(signal);
      if (signal.aborted) return;
      setData(next);
      const verified = method === "POST"
        ? next.assignments.some((assignment) => assignment.id === confirmed.id && assignment.activityId === target && assignment.revokedAt === null)
        : !next.assignments.some((assignment) => assignment.id === target && assignment.revokedAt === null);
      if (!verified) {
        setNeedsRefresh(true);
        setStatus("Não foi possível confirmar a alteração na lista atual. Atualize a lista.");
        return;
      }
      if (method === "POST") setActivityId("");
      setStatus(method === "POST" ? "Brincadeira liberada." : "Liberação revogada.");
    } catch {
      if (!signal.aborted) {
        setNeedsRefresh(true);
        setStatus("Alteração não confirmada. Atualize a lista antes de repetir.");
      }
    } finally {
      lock.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  async function refresh() {
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted || lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    try {
      const next = await fetchCapability(signal);
      if (!signal.aborted) {
        setData(next);
        setNeedsRefresh(false);
      }
    } catch (error) {
      if (!signal.aborted) {
        const statusCode = (error as { status?: number } | null)?.status;
        if (statusCode === 401 || statusCode === 403 || statusCode === 404) setData(null);
        else setStatus("Não foi possível atualizar a lista.");
      }
    } finally {
      lock.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  // A flag e a permissão são verificadas pelo servidor; 404 nunca exibe o painel.
  if (!data) return null;
  const open = data.assignments.filter((row) => row.revokedAt === null);
  const eligible = data.ageMonths === null ? [] : releasedBrincaActivities(data.ageMonths, knownIds);
  const choices = eligible.filter((activity) => !open.some((row) => row.activityId === activity.id));
  const selected = choices.find((activity) => activity.id === activityId);

  return (
    <section aria-label="BrincaMente no seguimento" className="mt-6 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <header>
        <h3 className="text-base font-bold text-foreground">BrincaMente no seguimento</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Libere brincadeiras para esta criança e acompanhe apenas o que a família registrou.
        </p>
      </header>
      {data.ageMonths === null && <p className="text-sm">Confirme a data de nascimento antes de liberar uma atividade.</p>}
      {eligible.length > 0 && (
        <div className="grid gap-3">
          <label className="text-sm font-medium">
            Escolher brincadeira para liberar
            <select className="mt-1 block min-h-12 w-full rounded-md border bg-background p-2"
              value={selected?.id ?? ""} onChange={(event) => setActivityId(event.target.value)} disabled={busy}>
              <option value="">Selecione uma brincadeira</option>
              {choices.map((activity) => <option key={activity.id} value={activity.id}>{activity.title}</option>)}
            </select>
          </label>
          {selected && (
            <div className="rounded-xl border bg-background p-3 text-sm">
              <h4 className="font-semibold">Guia do adulto</h4>
              <dl className="mt-2 grid gap-1">
                <div><dt className="inline font-semibold">Como apresentar: </dt><dd className="inline">{selected.guide.present}</dd></div>
                <div><dt className="inline font-semibold">O que observar: </dt><dd className="inline">{selected.guide.observe}</dd></div>
                <div><dt className="inline font-semibold">Quando parar: </dt><dd className="inline">{selected.guide.whenToStop}</dd></div>
                <div><dt className="inline font-semibold">Como elogiar: </dt><dd className="inline">{selected.guide.praise}</dd></div>
                <div><dt className="inline font-semibold">Sem tela: </dt><dd className="inline">{selected.guide.withoutScreen}</dd></div>
              </dl>
            </div>
          )}
          <Button type="button" className="min-h-12 w-fit" disabled={busy || needsRefresh || !selected}
            onClick={() => selected && void change("POST", selected.id)}>
            Liberar brincadeira
          </Button>
        </div>
      )}
      {open.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold">Liberações ativas</h4>
          <ul className="mt-2 grid gap-2">
            {open.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 rounded-xl border bg-background p-3 text-sm">
                <span>{title(row.activityId)} · {formatDate(row.createdAt)}</span>
                <Button type="button" className="min-h-12" variant="outline"
                  aria-label={`Revogar liberação: ${title(row.activityId)}`} disabled={busy || needsRefresh}
                  onClick={() => void change("PATCH", row.id)}>Revogar liberação</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <h4 className="text-sm font-semibold">Relatos de brincadeiras</h4>
        {data.sessions.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Nenhum registro da família ainda.</p> : (
          <ol className="mt-2 grid gap-2">
            {data.sessions.map((item) => (
              <li key={item.id} className="rounded-xl border bg-background p-3 text-sm">
                <p className="font-semibold">Registro da família · {title(item.activityId)}</p>
                <p>{formatDate(item.createdAt)} · {item.outcome}</p>
                <p>Tempo de engajamento: {item.engagementSeconds === null ? "não informado" : `${item.engagementSeconds} s`}</p>
                {item.observation && <p className="mt-1 whitespace-pre-wrap break-words">{item.observation}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
      <Button type="button" className="min-h-12" variant="outline" disabled={busy} onClick={() => void refresh()}>Atualizar relatos</Button>
      {status && <p role="status" className="text-sm">{status}</p>}
    </section>
  );
}
