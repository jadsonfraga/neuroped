import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Clipboard, Link2, RefreshCw, Send, Share2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { authFetch } from "@/lib/authClient";
import { queryClient } from "@/lib/queryClient";
import {
  REMOTE_SCALE_SUMMARIES,
  REMOTE_SCALE_INVITE_MAX_HOURS,
  remoteScaleRespondentKinds,
  remoteScaleMatchesRespondent,
  type RemoteScaleId,
  type RemoteScaleRespondentKind,
} from "@shared/remoteScaleCatalog";

interface ScaleResponseAnswer {
  label: string;
  value: string;
}

interface ScaleResponse {
  id: string;
  answers: ScaleResponseAnswer[];
  reviewStatus: "pending" | "reviewed" | null;
  reviewedAt: string | null;
  submittedAt: string | null;
}

interface ScaleInvitationItem {
  invitationId: string;
  respondentKind: RemoteScaleRespondentKind;
  scaleId: RemoteScaleId;
  scaleName: string;
  invitationStatus: "pending" | "submitted" | "revoked" | "expired";
  expiresAt: string;
  createdAt: string;
  response: ScaleResponse | null;
  /** Lembrete por e-mail (lacuna 7); só vem quando o servidor tem a flag ligada. */
  reminder?: { status: "scheduled" | "sending" | "sent" | "failed" | "uncertain" | "cancelled"; dueAt: string; sentAt: string | null } | null;
}

interface ScaleListResponse {
  data: ScaleInvitationItem[];
  reminderEnabled?: boolean;
}

const respondentLabels: Record<RemoteScaleRespondentKind, string> = {
  family: "Pais/cuidador",
  patient: "Paciente (autorrelato)",
};

const invitationStatusLabels: Record<ScaleInvitationItem["invitationStatus"], string> = {
  pending: "Aguardando",
  submitted: "Respondido",
  revoked: "Revogado",
  expired: "Expirado",
};

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

async function readApiJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as ({ error?: string } & T) | null;
  if (!response.ok) {
    throw new Error(payload?.error || `Falha na API (${response.status}).`);
  }
  return payload as T;
}

function publicScaleOrigin(): string {
  const configured = (import.meta.env?.VITE_API_URL ?? "").replace(/\/$/, "");
  if (!configured) return window.location.origin;
  try {
    return new URL(configured, window.location.origin).origin;
  } catch {
    return window.location.origin;
  }
}

export function RemoteScalePanel({ patientId }: { patientId: string }) {
  const { accessMode, isAuthenticated, user } = useAuth();
  const { activeClinicId } = useClinic();
  if (accessMode !== "remote" || !isAuthenticated || !user?.id || !activeClinicId || !patientId) return null;
  return <RemoteScaleWorkspace
    key={JSON.stringify([user.id, activeClinicId, patientId])}
    userId={user.id}
    activeClinicId={activeClinicId}
    patientId={patientId}
  />;
}

function reminderStatusText(reminder: NonNullable<ScaleInvitationItem["reminder"]>): string {
  switch (reminder.status) {
    case "scheduled": return `Lembrete por e-mail previsto para ${formatDateTime(reminder.dueAt)} (sai quando a equipe abrir a agenda ou esta lista).`;
    case "sending": return "Lembrete por e-mail em envio.";
    case "sent": return `Lembrete por e-mail enviado em ${formatDateTime(reminder.sentAt)}.`;
    case "failed": return "O lembrete por e-mail não foi aceito pelo provedor. Avise a família pelo canal da recepção.";
    case "uncertain": return "Não foi possível confirmar o envio do lembrete; ele não será repetido automaticamente.";
    case "cancelled": return "Lembrete por e-mail não enviado: o convite foi respondido, revogado ou venceu.";
  }
}

function RemoteScaleWorkspace({ userId, activeClinicId, patientId }: {
  userId: string;
  activeClinicId: string;
  patientId: string;
}) {
  const { toast } = useToast();
  const [respondentKind, setRespondentKind] = useState<RemoteScaleRespondentKind>("family");
  const [requestedScaleId, setScaleId] = useState<RemoteScaleId>(REMOTE_SCALE_SUMMARIES[0].id);
  const eligibleScales = REMOTE_SCALE_SUMMARIES.filter(({ id }) => remoteScaleMatchesRespondent(id, respondentKind));
  const scaleId = eligibleScales.find(({ id }) => id === requestedScaleId)?.id ?? eligibleScales[0]?.id;
  const [share, setShare] = useState<{ link: string; expiresAt: string; invitationId: string } | null>(null);
  const shareLink = share?.link ?? "";
  const [reminderEmail, setReminderEmail] = useState("");

  const queryKey = ["remote-scale-invitations", userId, activeClinicId, patientId] as const;
  const queryUrl = `/api/live/scale-invitations?clinicId=${encodeURIComponent(activeClinicId ?? "")}&patientId=${encodeURIComponent(patientId)}`;

  async function scaleRequest<T>(method: "GET" | "POST" | "PATCH", url: string, body?: unknown): Promise<T> {
    const response = await authFetch(url, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(activeClinicId ? { "X-Tenant-Id": activeClinicId } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return readApiJson<T>(response);
  }

  const listQuery = useQuery<ScaleListResponse>({
    queryKey,
    queryFn: () => scaleRequest<ScaleListResponse>("GET", queryUrl),
    // No background polling. While waiting on a reply, keep the visible panel current.
    refetchInterval: (query) => query.state.data?.data.some((item) => item.invitationStatus === "pending") ? 30_000 : false,
    refetchIntervalInBackground: false,
  });
  const items = useMemo(() => listQuery.data?.data ?? [], [listQuery.data]);
  // O campo só aparece quando o servidor liga o lembrete (flag desligada = tela de sempre).
  const reminderAvailable = listQuery.data?.reminderEnabled === true && respondentKind === "family";

  const createMutation = useMutation({
    onMutate: () => setShare(null),
    mutationFn: () =>
      scaleRequest<{ id: string; token: string; expiresAt: string }>("POST", "/api/live/scale-invitations", {
        clinicId: activeClinicId,
        patientId,
        respondentKind,
        scaleId,
        expiresInHours: REMOTE_SCALE_INVITE_MAX_HOURS,
        ...(reminderAvailable && reminderEmail.trim() ? { reminderEmail: reminderEmail.trim() } : {}),
      }),
    onSuccess: (data) => {
      setReminderEmail("");
      const link = `${publicScaleOrigin()}/escala.html#token=${encodeURIComponent(data.token)}`;
      setShare({ link, expiresAt: data.expiresAt, invitationId: data.id });
      toast({
        title: "Link seguro criado",
        description: "Copie e envie agora: o token não poderá ser recuperado depois.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Não foi possível criar o link",
        description: error instanceof Error ? error.message : "Falha inesperada.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const actionMutation = useMutation({
    mutationFn: (input: { action: "revoke" | "review"; invitationId?: string; responseId?: string }) =>
      scaleRequest<{ id: string }>("PATCH", "/api/live/scale-invitations", {
        clinicId: activeClinicId,
        patientId,
        ...input,
      }),
    onSuccess: (_data, variables) => {
      if (variables.action === "revoke") {
        setShare((current) => current?.invitationId === variables.invitationId ? null : current);
      }
      const labels = { revoke: "Convite revogado", review: "Resposta marcada como revisada" } as const;
      toast({ title: labels[variables.action] });
    },
    onError: (error: unknown) => {
      toast({
        title: "Não foi possível concluir a ação",
        description: error instanceof Error ? error.message : "Falha inesperada.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  async function copyShareLink() {
    if (!shareLink) return;
    try {
      await navigator.clipboard.writeText(shareLink);
      toast({ title: "Link copiado" });
    } catch {
      toast({
        title: "Copie o link manualmente",
        description: "O navegador não autorizou acesso à área de transferência.",
        variant: "destructive",
      });
    }
  }

  async function shareLinkWithDevice() {
    if (!shareLink || typeof navigator.share !== "function") return;
    try {
      await navigator.share({ title: "Questionário da clínica", url: shareLink });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast({ title: "Compartilhamento indisponível", description: "Copie o link e envie pelo canal da clínica." });
    }
  }

  const pendingReviews = items.filter((item) => item.response?.reviewStatus === "pending").length;

  return (
    <Card className="border-card-border" data-testid="remote-scale-panel">
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-bold">Escala para responder em casa</p>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
              Gere um link de {REMOTE_SCALE_INVITE_MAX_HOURS} horas para um questionário disponível para uso em casa. A família responde sem login e você revisa as respostas aqui.
            </p>
          </div>
          <Badge variant="secondary">Revisão do profissional</Badge>
        </div>

        <div className="grid gap-3 md:grid-cols-[0.8fr_1.2fr_auto] md:items-end">
          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            Respondente
            <select
              value={respondentKind}
              onChange={(event) => setRespondentKind(event.target.value as RemoteScaleRespondentKind)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            >
              {remoteScaleRespondentKinds.map((kind) => (
                <option key={kind} value={kind}>{respondentLabels[kind]}</option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
            Escala
            <select
              value={scaleId}
              onChange={(event) => setScaleId(event.target.value as RemoteScaleId)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            >
              {eligibleScales.map((summary) => (
                <option key={summary.id} value={summary.id}>{summary.name} — {summary.fullName} · {summary.ageLabel}</option>
              ))}
            </select>
          </label>

          {reminderAvailable && (
            <label className="grid gap-1 text-xs font-semibold text-muted-foreground md:col-span-3" data-testid="remote-scale-reminder-email">
              E-mail para um lembrete (opcional)
              <input
                type="email"
                autoComplete="off"
                maxLength={254}
                value={reminderEmail}
                onChange={(event) => setReminderEmail(event.target.value)}
                placeholder="Só se a família autorizou receber e-mail"
                className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
              />
              <span className="font-normal">
                Se não houver resposta até a metade do prazo, a família recebe um único e-mail avisando que o questionário está pendente. O e-mail não leva o link, o nome da criança, o nome da escala nem qualquer resultado.
              </span>
            </label>
          )}

          <Button
            type="button"
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending || !scaleId}
            className="gap-2"
          >
            <Send className="h-4 w-4" />
            {createMutation.isPending ? "Criando…" : `Gerar link · ${REMOTE_SCALE_INVITE_MAX_HOURS} horas`}
          </Button>
        </div>

        {share && (
          <div className="rounded-xl border border-border bg-muted/35 p-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Link2 className="h-4 w-4" /> Link exibido uma única vez
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={shareLink}
                aria-label="Link temporário da escala"
                className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-xs"
                onFocus={(event) => event.currentTarget.select()}
              />
              <Button type="button" variant="outline" onClick={copyShareLink} className="gap-2">
                <Clipboard className="h-4 w-4" /> Copiar
              </Button>
              {typeof navigator.share === "function" && (
                <Button type="button" variant="outline" onClick={() => void shareLinkWithDevice()} className="gap-2">
                  <Share2 className="h-4 w-4" aria-hidden="true" /> Compartilhar
                </Button>
              )}
              <Button type="button" variant="ghost" onClick={() => setShare(null)}>Ocultar</Button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Válido até {formatDateTime(share.expiresAt)} ou até o primeiro envio. Compartilhe apenas com o respondente autorizado: quem estiver com o link pode abrir o questionário. Se perder o link, revogue o convite e gere outro.
            </p>
          </div>
        )}

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Convites recentes</p>
              <p className="mt-1 text-xs text-muted-foreground" role="status">
                {pendingReviews} resposta{pendingReviews === 1 ? "" : "s"} para revisar
              </p>
            </div>
            <Button type="button" size="sm" variant="outline"
              onClick={() => void listQuery.refetch()} disabled={listQuery.isFetching} className="gap-2">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {listQuery.isFetching ? "Atualizando…" : "Atualizar respostas"}
            </Button>
          </div>

          {listQuery.isLoading ? (
            <p className="text-xs text-muted-foreground">Carregando…</p>
          ) : listQuery.isError ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
              Convites indisponíveis neste momento. Nenhum dado foi simulado.
            </p>
          ) : items.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
              Nenhuma escala remota criada para este paciente.
            </p>
          ) : (
            items.map((item) => {
              const reviewPending = item.response?.reviewStatus === "pending";
              return (
                <div key={item.invitationId} className="rounded-xl border border-border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">{item.scaleName}</p>
                        <Badge variant="outline">{respondentLabels[item.respondentKind]}</Badge>
                        <Badge variant={item.invitationStatus === "submitted" ? "secondary" : "outline"}>
                          {invitationStatusLabels[item.invitationStatus]}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Criado em {formatDateTime(item.createdAt)} · expira em {formatDateTime(item.expiresAt)}
                      </p>
                      {item.reminder && (
                        <p className="mt-1 text-[11px] text-muted-foreground" data-testid="remote-scale-reminder-status">
                          {reminderStatusText(item.reminder)}
                        </p>
                      )}
                    </div>
                    {item.invitationStatus === "pending" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={actionMutation.isPending}
                        onClick={() => actionMutation.mutate({ action: "revoke", invitationId: item.invitationId })}
                      >
                        Revogar
                      </Button>
                    )}
                  </div>

                  {item.response && (
                    <div className="mt-3 border-t border-border pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold">Resposta recebida · {formatDateTime(item.response.submittedAt)}</p>
                        <Badge variant={item.response.reviewStatus === "reviewed" ? "secondary" : "outline"}>
                          {item.response.reviewStatus === "reviewed" ? "Revisada" : "Pendente de revisão"}
                        </Badge>
                      </div>

                      {item.response.answers.length > 0 && (
                        <dl className="mt-3 space-y-2">
                          {item.response.answers.map((answer, index) => (
                            <div key={`${item.invitationId}-${index}`} className="rounded-lg bg-muted/35 p-2.5">
                              <dt className="text-[11px] font-semibold text-muted-foreground">{answer.label}</dt>
                              <dd className="mt-1 text-xs leading-relaxed text-foreground">{answer.value}</dd>
                            </div>
                          ))}
                        </dl>
                      )}

                      {reviewPending && (
                        <div className="mt-3">
                          <Button
                            type="button"
                            size="sm"
                            className="gap-2"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ action: "review", responseId: item.response?.id })}
                          >
                            <Check className="h-4 w-4" /> Marcar como revisada
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
