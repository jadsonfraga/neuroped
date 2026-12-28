import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useClinic } from "@/contexts/ClinicContext";
import { authFetch } from "@/lib/authClient";
import { localIsoDate } from "@/lib/clinicalDate";
import type { EvolutionChart } from "@shared/family-evolution";
import { FamilyEvolutionChart } from "./FamilyEvolutionChart";

/**
 * Login da família (6 meses) no contexto do paciente: gerar/regerar/revogar a
 * credencial, revelar o código gerado automaticamente na conclusão da
 * consulta (uma única vez), conversar com a família, ver o diário entre
 * consultas, os envios (exames/FAROL) e o gráfico de evolução.
 * Painel aditivo: vive ao lado do Portal da Família, sem substituí-lo.
 */

interface CredentialItem {
  id: string;
  login: string;
  consultationDate: string;
  status: "active" | "expired" | "revoked";
  expiresAt: string;
  lastLoginAt: string | null;
  revealPending: boolean;
  createdAt: string;
}

interface ThreadMessage {
  id: string;
  authorType: "family" | "staff" | "system";
  body: string;
  createdAt: string;
}
interface DiaryItem {
  id: string;
  entryDate: string;
  medicationName?: string | null;
  doseText?: string | null;
  takenAt?: string | null;
  medicationTaken?: boolean | null;
  sleepNotes?: string | null;
  behaviorNotes?: string | null;
}
interface UploadItem {
  id: string;
  kind: string;
  fileName: string;
  sizeBytes: number;
  isNew: boolean;
  createdAt: string;
}

async function readJson<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!response.ok)
    throw new Error(
      (data as { error?: string }).error ?? "Não foi possível concluir agora.",
    );
  return data;
}

function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}
function fmtDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export function FamilyAccessPanel({ patientId }: { patientId: string }) {
  const { activeClinicId } = useClinic();
  const queryClient = useQueryClient();
  // Dia local da consulta (a validade de 6 meses conta a partir dele).
  const [consultationDate, setConsultationDate] = useState(() =>
    localIsoDate(),
  );
  const [revealed, setRevealed] = useState<{
    login: string;
    code: string;
  } | null>(null);
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  // As consultas só disparam quando o painel entra na tela: a ficha abre
  // vários painéis e o limite global da API é compartilhado — montar este
  // painel não pode consumir o orçamento de quem nem rolou até ele.
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const base = `clinicId=${encodeURIComponent(activeClinicId ?? "")}&patientId=${encodeURIComponent(patientId)}`;
  const headers = (json: boolean) => ({
    ...(json ? { "Content-Type": "application/json" } : {}),
    ...(activeClinicId ? { "X-Tenant-Id": activeClinicId } : {}),
  });
  const url = (view?: string) =>
    `/api/live/family-access?${base}${view ? `&view=${view}` : ""}`;

  const credentialsQuery = useQuery({
    queryKey: [url(), "family-access"],
    queryFn: async ({ signal }) =>
      readJson<{
        data: CredentialItem[];
        unseenUploads: number;
        unreadFamilyMessages: number;
      }>(await authFetch(url(), { headers: headers(false), signal })),
    enabled: Boolean(activeClinicId) && inView,
  });
  const messagesQuery = useQuery({
    queryKey: [url("messages"), "family-access"],
    queryFn: async ({ signal }) =>
      readJson<{ data: ThreadMessage[] }>(
        await authFetch(url("messages"), { headers: headers(false), signal }),
      ),
    enabled: Boolean(activeClinicId) && inView,
  });
  const diaryQuery = useQuery({
    queryKey: [url("diary"), "family-access"],
    queryFn: async ({ signal }) =>
      readJson<{ data: DiaryItem[] }>(
        await authFetch(url("diary"), { headers: headers(false), signal }),
      ),
    enabled: Boolean(activeClinicId) && inView,
  });
  const uploadsQuery = useQuery({
    queryKey: [url("uploads"), "family-access"],
    queryFn: async ({ signal }) =>
      readJson<{ data: UploadItem[]; unseenCount: number }>(
        await authFetch(url("uploads"), { headers: headers(false), signal }),
      ),
    enabled: Boolean(activeClinicId) && inView,
  });
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState("");
  async function downloadUpload(item: UploadItem) {
    setDownloadError("");
    setDownloadingId(item.id);
    try {
      const { data } = await readJson<{
        data: { fileName: string; mimeType: string; contentBase64: string };
      }>(
        await authFetch(
          `${url("upload-file")}&uploadId=${encodeURIComponent(item.id)}`,
          { headers: headers(false) },
        ),
      );
      const binary = atob(data.contentBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      const href = URL.createObjectURL(new Blob([bytes], { type: data.mimeType }));
      const link = document.createElement("a");
      link.href = href;
      link.download = data.fileName;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
    } catch (e) {
      setDownloadError(
        e instanceof Error ? e.message : "Não foi possível abrir o arquivo.",
      );
    } finally {
      setDownloadingId(null);
    }
  }
  const evolutionQuery = useQuery({
    queryKey: [url("evolution"), "family-access"],
    queryFn: async ({ signal }) =>
      readJson<{ data: EvolutionChart }>(
        await authFetch(url("evolution"), { headers: headers(false), signal }),
      ),
    enabled: Boolean(activeClinicId) && inView,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: [url(), "family-access"] });
    void queryClient.invalidateQueries({
      queryKey: [url("messages"), "family-access"],
    });
  };

  const generateMutation = useMutation({
    mutationFn: async () =>
      readJson<{ id: string; login: string; code: string; expiresAt: string }>(
        await authFetch("/api/live/family-access", {
          method: "POST",
          headers: headers(true),
          body: JSON.stringify({
            clinicId: activeClinicId,
            patientId,
            consultationDate,
          }),
        }),
      ),
    onSuccess: (data) => {
      setRevealed({ login: data.login, code: data.code });
      setError("");
      invalidate();
    },
    onError: (e: Error) => setError(e.message),
  });

  const revealMutation = useMutation({
    mutationFn: async (credentialId: string) =>
      readJson<{ code: string }>(
        await authFetch("/api/live/family-access?view=reveal", {
          method: "POST",
          headers: headers(true),
          body: JSON.stringify({
            clinicId: activeClinicId,
            patientId,
            credentialId,
          }),
        }),
      ),
    onSuccess: (data, credentialId) => {
      const login =
        credentialsQuery.data?.data.find((c) => c.id === credentialId)?.login ??
        "";
      setRevealed({ login, code: data.code });
      invalidate();
    },
    onError: (e: Error) => setError(e.message),
  });

  const revokeMutation = useMutation({
    mutationFn: async (credentialId: string) =>
      readJson(
        await authFetch("/api/live/family-access", {
          method: "PATCH",
          headers: headers(true),
          body: JSON.stringify({
            clinicId: activeClinicId,
            patientId,
            credentialId,
            action: "revoke",
          }),
        }),
      ),
    onSuccess: () => invalidate(),
    onError: (e: Error) => setError(e.message),
  });

  const replyMutation = useMutation({
    mutationFn: async () =>
      readJson(
        await authFetch("/api/live/family-access?view=messages", {
          method: "POST",
          headers: headers(true),
          body: JSON.stringify({
            clinicId: activeClinicId,
            patientId,
            body: reply,
          }),
        }),
      ),
    onSuccess: () => {
      setReply("");
      invalidate();
    },
    onError: (e: Error) => setError(e.message),
  });

  const credentials = credentialsQuery.data?.data ?? [];
  const active = credentials.find((c) => c.status === "active");

  return (
    <Card ref={rootRef} className="np-pro border-card-border">
      <CardHeader className="pb-2">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          Acesso da família (6 meses)
          {credentialsQuery.data && credentialsQuery.data.unseenUploads > 0 && (
            <Badge variant="destructive">
              {credentialsQuery.data.unseenUploads} envio(s) novo(s)
            </Badge>
          )}
          {credentialsQuery.data &&
            credentialsQuery.data.unreadFamilyMessages > 0 && (
              <Badge variant="secondary">
                {credentialsQuery.data.unreadFamilyMessages} mensagem(ns)
                nova(s)
              </Badge>
            )}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Login e código gerados na consulta, válidos por 6 meses. A família
          acessa a própria área (contato com a clínica, diário, envios,
          documentos liberados e gráfico). Este acesso não agenda consultas.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && <p className="text-sm text-destructive">{error}</p>}

        <section className="space-y-2">
          {active ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge>Acesso ativo</Badge>
              <span>
                Login <strong>{active.login}</strong> · consulta de{" "}
                {fmtDay(`${active.consultationDate}T12:00:00-03:00`)} · vale até{" "}
                {fmtDay(active.expiresAt)}
                {active.lastLoginAt
                  ? ` · último acesso ${fmtDateTime(active.lastLoginAt)}`
                  : " · família ainda não entrou"}
              </span>
              {active.revealPending && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={revealMutation.isPending}
                  onClick={() => revealMutation.mutate(active.id)}
                >
                  Mostrar código (uma única vez)
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={revokeMutation.isPending}
                onClick={() => revokeMutation.mutate(active.id)}
              >
                Cancelar acesso
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nenhum acesso ativo para esta família.
            </p>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1 text-xs">
              <span className="font-medium">Data da consulta</span>
              <Input
                type="date"
                value={consultationDate}
                onChange={(e) => setConsultationDate(e.target.value)}
                className="w-44"
              />
            </label>
            <Button
              type="button"
              size="sm"
              disabled={generateMutation.isPending || !consultationDate}
              onClick={() => generateMutation.mutate()}
            >
              {active
                ? "Gerar novo acesso (nova consulta)"
                : "Gerar acesso da família"}
            </Button>
          </div>
          {revealed && (
            <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:bg-amber-950">
              <p>
                Entregue à família agora — o código{" "}
                <strong>não aparece de novo</strong>:
              </p>
              <p>
                Login: <strong>{revealed.login}</strong> · Código:{" "}
                <strong>{revealed.code}</strong>
              </p>
              <p className="text-xs">
                Endereço da área da família: /area-familia. O app não envia
                nada; a entrega é da recepção.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setRevealed(null)}
              >
                Já entreguei
              </Button>
            </div>
          )}
          {credentials.filter((c) => c.status !== "active").length > 0 && (
            <ul className="text-xs text-muted-foreground">
              {credentials
                .filter((c) => c.status !== "active")
                .map((c) => (
                  <li key={c.id}>
                    {c.login} —{" "}
                    {c.status === "revoked" ? "cancelado" : "expirado"}{" "}
                    (consulta de{" "}
                    {fmtDay(`${c.consultationDate}T12:00:00-03:00`)})
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="space-y-2">
          <p className="text-sm font-semibold">Contato com a família</p>
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-3">
            {(messagesQuery.data?.data ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nenhuma mensagem ainda.
              </p>
            )}
            {(messagesQuery.data?.data ?? []).map((m) => (
              <div
                key={m.id}
                className={`rounded-md p-2 text-sm ${m.authorType === "family" ? "bg-muted" : m.authorType === "system" ? "bg-blue-50 dark:bg-blue-950" : "bg-emerald-50 dark:bg-emerald-950"}`}
              >
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {m.authorType === "family"
                    ? "Família"
                    : m.authorType === "system"
                      ? "Clínica (automático)"
                      : "Equipe"}{" "}
                  · {fmtDateTime(m.createdAt)}
                </p>
                <p className="whitespace-pre-wrap">{m.body}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Responder à família…"
              rows={2}
              className="flex-1"
            />
            <Button
              type="button"
              disabled={!reply.trim() || replyMutation.isPending}
              onClick={() => replyMutation.mutate()}
            >
              Enviar
            </Button>
          </div>
        </section>

        <section className="space-y-2">
          <p className="text-sm font-semibold">
            Diário entre consultas (família)
          </p>
          {(diaryQuery.data?.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhum registro do diário.
            </p>
          )}
          <ul className="space-y-1 text-sm">
            {(diaryQuery.data?.data ?? []).map((d) => (
              <li key={d.id} className="rounded-md bg-muted/50 p-2">
                <strong>{fmtDay(`${d.entryDate}T12:00:00-03:00`)}</strong>
                {d.medicationName
                  ? ` · ${d.medicationName}${d.doseText ? ` ${d.doseText}` : ""}${d.takenAt ? ` às ${d.takenAt}` : ""} — ${d.medicationTaken ? "tomou" : d.medicationTaken === false ? "não tomou" : ""}`
                  : ""}
                {d.sleepNotes ? ` · Sono: ${d.sleepNotes}` : ""}
                {d.behaviorNotes ? ` · Comportamento: ${d.behaviorNotes}` : ""}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          <p className="text-sm font-semibold">
            Envios da família (exames e relatório da escola)
          </p>
          {(uploadsQuery.data?.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum envio.</p>
          )}
          {downloadError && (
            <p role="alert" className="text-sm text-destructive">
              {downloadError}
            </p>
          )}
          <ul className="space-y-1 text-sm">
            {(uploadsQuery.data?.data ?? []).map((u) => (
              <li key={u.id} className="flex items-center gap-2">
                {u.isNew && <Badge variant="destructive">novo</Badge>}
                <span>
                  {u.kind === "relatorio-escola"
                    ? "Relatório da escola (FAROL)"
                    : "Exame"}{" "}
                  — {u.fileName} · {Math.max(1, Math.round(u.sizeBytes / 1024))}{" "}
                  KB · {fmtDateTime(u.createdAt)}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={downloadingId === u.id}
                  aria-label={`Baixar ${u.fileName}`}
                  onClick={() => void downloadUpload(u)}
                >
                  {downloadingId === u.id ? "Abrindo…" : "Baixar"}
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          <p className="text-sm font-semibold">Gráfico da criança</p>
          {evolutionQuery.data ? (
            <FamilyEvolutionChart chart={evolutionQuery.data.data} />
          ) : evolutionQuery.isError ? (
            <p className="text-sm text-muted-foreground">
              Gráfico indisponível agora.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Carregando o gráfico…
            </p>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
