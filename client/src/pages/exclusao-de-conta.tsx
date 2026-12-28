/**
 * Exclusão de conta — página pública (link web exigido pelo Google Play) e,
 * para quem já está autenticado, o formulário da solicitação.
 *
 * A solicitação registra o pedido no servidor
 * (POST /api/auth/account-deletion-request) com confirmação de identidade
 * (sessão + senha atual + confirmação digitada). Ela não apaga nada sozinha:
 * a conta e o acesso são removidos no processamento, após conferência, com
 * resposta em até 15 dias. O prontuário NÃO é apagado por este caminho: vale
 * a guarda legal de 20 anos do último registro (Lei 13.787/2018, art. 6º) e
 * a eliminação definitiva é decisão do responsável/jurídico.
 */
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authFetch, getAccessToken, getStoredUser } from "@/lib/authClient";

interface DeletionRequestStatus {
  id: string;
  status: string;
  requestedAt: string;
  responseDueAt: string;
  alreadyRequested?: boolean;
}

const STATUS_LABEL: Record<string, string> = {
  requested: "Solicitação registrada, aguardando conferência",
  approved: "Solicitação aprovada, aguardando processamento",
  processing: "Solicitação em processamento",
  completed: "Solicitação concluída",
  rejected: "Solicitação não atendida (veja a resposta enviada)",
};

function dayBr(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }).format(d);
}

export default function ExclusaoDeContaPage() {
  const [loggedIn, setLoggedIn] = useState<boolean>(() => Boolean(getAccessToken()));
  const [existing, setExisting] = useState<DeletionRequestStatus | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const user = getStoredUser();

  useEffect(() => {
    if (!getAccessToken()) {
      setLoggedIn(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const response = await authFetch("/api/auth/account-deletion-request");
        if (cancelled) return;
        if (response.ok) {
          const payload = (await response.json().catch(() => null)) as { request?: DeletionRequestStatus | null } | null;
          setExisting(payload?.request ?? null);
          setLoggedIn(true);
        } else {
          setLoggedIn(false);
        }
      } catch {
        if (!cancelled) setLoggedIn(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const canSubmit =
    loggedIn && Boolean(currentPassword) && confirmation.trim().toUpperCase() === "EXCLUIR" && !busy && !existing;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await authFetch("/api/auth/account-deletion-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, confirmation: confirmation.trim().toUpperCase() }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (DeletionRequestStatus & { error?: string })
        | null;
      if (!response.ok || !payload?.id) {
        throw new Error(payload?.error || `Não foi possível registrar a solicitação (${response.status}).`);
      }
      setExisting(payload);
      setCurrentPassword("");
      setConfirmation("");
      setMessage({
        kind: "ok",
        text: payload.alreadyRequested
          ? "Você já tinha uma solicitação aberta; ela segue valendo, sem duplicar."
          : `Solicitação registrada. Responderemos em até 15 dias (até ${dayBr(payload.responseDueAt)}).`,
      });
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "Falha ao registrar a solicitação." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8" data-testid="account-deletion-page">
      <header className="space-y-3">
        <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> NeuroPed · sua conta
        </p>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Excluir minha conta</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Você pode pedir a exclusão da sua conta do NeuroPed por esta página, sem precisar do aplicativo.
          O pedido é feito com a sua conta autenticada e a confirmação da sua identidade.
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">O que acontece com o pedido</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
          <li>
            <strong className="text-foreground">O que apaga:</strong> a conta e o acesso ao NeuroPed
            (login, sessões e vínculos de acesso), após a conferência do pedido.
          </li>
          <li>
            <strong className="text-foreground">Prazo:</strong> respondemos em até <strong className="text-foreground">15 dias</strong> do
            registro da solicitação.
          </li>
          <li>
            <strong className="text-foreground">O que é preservado por lei:</strong> o prontuário e os
            documentos clínicos têm guarda legal mínima de <strong className="text-foreground">20 anos</strong> do
            último registro (Lei 13.787/2018, art. 6º). Excluir a conta não apaga o prontuário dentro desse
            prazo; dados com guarda legal são retidos pelo prazo da lei e isso é informado na resposta ao pedido.
          </li>
          <li>
            Pedidos sobre dados de pacientes devem ser feitos à clínica que realiza o atendimento.
          </li>
        </ul>
      </section>

      <div role="note" className="flex gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <p className="text-muted-foreground">
          Registrar a solicitação não apaga nada na hora e não encerra assinatura nem atendimento em curso.
          Se você é a única pessoa gestora de uma clínica, fale com o suporte antes: pode ser preciso transferir
          a gestão para não deixar a clínica sem acesso.
        </p>
      </div>

      {existing ? (
        <section className="space-y-2 rounded-2xl border bg-card p-5" data-testid="account-deletion-status">
          <h2 className="text-lg font-bold">Sua solicitação</h2>
          <p className="text-sm text-muted-foreground">
            {STATUS_LABEL[existing.status] ?? existing.status} · registrada em {dayBr(existing.requestedAt)} ·
            resposta em até 15 dias (até {dayBr(existing.responseDueAt)}).
          </p>
          {message && (
            <p role={message.kind === "ok" ? "status" : "alert"} className={message.kind === "ok" ? "text-sm font-medium text-foreground" : "text-sm font-medium text-destructive"}>
              {message.text}
            </p>
          )}
        </section>
      ) : loggedIn ? (
        <form
          noValidate
          className="space-y-4 rounded-2xl border bg-card p-5"
          data-testid="account-deletion-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit) void submit();
          }}
        >
          <h2 className="text-lg font-bold">Solicitar exclusão da conta</h2>
          {user?.email && (
            <p className="text-sm text-muted-foreground">
              Conta autenticada: <strong className="text-foreground">{user.email}</strong>
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="account-deletion-password">Senha atual (confirmação de identidade)</Label>
            <Input
              id="account-deletion-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="account-deletion-confirmation">Digite EXCLUIR para confirmar</Label>
            <Input
              id="account-deletion-confirmation"
              type="text"
              autoComplete="off"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </div>
          {message && (
            <p role={message.kind === "ok" ? "status" : "alert"} className={message.kind === "ok" ? "text-sm font-medium text-foreground" : "text-sm font-medium text-destructive"}>
              {message.text}
            </p>
          )}
          <Button type="submit" disabled={!canSubmit} data-testid="button-account-deletion">
            {busy ? "Registrando…" : "Solicitar exclusão da minha conta"}
          </Button>
        </form>
      ) : (
        <section className="space-y-3 rounded-2xl border bg-card p-5" data-testid="account-deletion-login">
          <h2 className="text-lg font-bold">Entre para solicitar</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Para confirmar que a conta é sua, entre com seu e-mail e senha e volte a esta página. Se você não
            consegue mais entrar, fale com a clínica que cadastrou seu acesso ou com o suporte do NeuroPed.
          </p>
          <Button asChild>
            <Link href="/login">Entrar na minha conta</Link>
          </Button>
        </section>
      )}

      <footer className="flex flex-wrap gap-x-4 gap-y-2 border-t pt-4 text-sm">
        <Link href="/privacidade" className="font-semibold text-primary underline-offset-2 hover:underline">
          Política de Privacidade
        </Link>
        <Link href="/termos-de-uso" className="font-semibold text-primary underline-offset-2 hover:underline">
          Termos de Uso
        </Link>
      </footer>
    </article>
  );
}
