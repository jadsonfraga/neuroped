import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { BrincaMente } from "@/components/family/BrincaMente";
import type { BrincaSession } from "../../../shared/brincamente";

/**
 * Aba BrincaMente do Portal das Famílias. Sem guardar o relato no navegador:
 * a sessão familiar (a mesma do Login da Família, em sessionStorage) é quem
 * diz ao servidor qual criança é — a família nunca escolhe a criança aqui.
 * Sem sessão, a página só orienta o acesso; com a flag desligada no servidor,
 * mostra o aviso de indisponibilidade.
 */
const STORAGE_KEY = "family-access-session";

type LoadState =
  | { kind: "loading" }
  | { kind: "no-session" }
  | { kind: "disabled" }
  | { kind: "session-expired" }
  | { kind: "error" }
  | { kind: "ready"; ageMonths: number | null; releasedIds: string[] };

export default function BrincaMenteFamiliaPage() {
  const [token] = useState<string>(() => sessionStorage.getItem(STORAGE_KEY) ?? "");
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const load = useCallback(async () => {
    if (!token) {
      setState({ kind: "no-session" });
      return;
    }
    try {
      const response = await fetch("/api/public-brincamente", {
        headers: { Authorization: `Family ${token}` },
      });
      if (response.status === 503) {
        setState({ kind: "disabled" });
        return;
      }
      if (response.status === 401 || response.status === 410) {
        setState({ kind: "session-expired" });
        return;
      }
      if (!response.ok) throw new Error("load failed");
      const data = (await response.json()) as { ageMonths: number | null; releasedIds: string[] };
      setState({ kind: "ready", ageMonths: data.ageMonths, releasedIds: data.releasedIds ?? [] });
    } catch {
      setState({ kind: "error" });
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = useCallback(
    async (session: BrincaSession) => {
      // Uma confirmação pode se perder mesmo depois do commit. Preserve na
      // aba só o UUID e uma impressão vinculada à sessão, nunca o texto.
      const bytes = new TextEncoder().encode(JSON.stringify([token, session]));
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const key = "brincamente-pending:" + btoa(String.fromCharCode(...new Uint8Array(digest)));
      const clientRequestId = sessionStorage.getItem(key) ?? crypto.randomUUID();
      sessionStorage.setItem(key, clientRequestId);
      const response = await fetch("/api/public-brincamente", {
        method: "POST",
        headers: {
          Authorization: `Family ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...session, clientRequestId }),
      });
      if (!response.ok) throw new Error("save failed");
      sessionStorage.removeItem(key);
    },
    [token],
  );

  return (
    <div className="proportion-safe-page mx-auto max-w-5xl space-y-5 px-3 pb-20 pt-4 sm:px-6">
      <Link
        href="/portal-familia"
        className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Portal das Famílias
      </Link>

      {state.kind === "loading" && <p role="status">Carregando as brincadeiras…</p>}

      {state.kind === "no-session" && (
        <section className="rounded-3xl border bg-card p-5 sm:p-8">
          <h1 className="text-2xl font-bold">BrincaMente</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            As brincadeiras do BrincaMente são liberadas pela equipe da clínica para a sua criança.
            Para abrir as suas, entre primeiro na área da família com o login e o código entregues
            pela clínica.
          </p>
          <Link
            href="/area-familia"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
          >
            Entrar na área da família
          </Link>
        </section>
      )}

      {state.kind === "disabled" && (
        <section className="rounded-3xl border bg-card p-5 sm:p-8">
          <h1 className="text-2xl font-bold">BrincaMente</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            O BrincaMente ainda não foi ligado pela clínica. Quando a equipe liberar as brincadeiras
            da sua criança, elas aparecem aqui.
          </p>
        </section>
      )}

      {state.kind === "session-expired" && (
        <section className="rounded-3xl border bg-card p-5 sm:p-8">
          <h1 className="text-2xl font-bold">BrincaMente</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Seu acesso da família venceu ou foi encerrado. Entre novamente na área da família com o
            login e o código entregues pela clínica.
          </p>
          <Link
            href="/area-familia"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
          >
            Entrar na área da família
          </Link>
        </section>
      )}

      {state.kind === "error" && (
        <section className="rounded-3xl border bg-card p-5 sm:p-8">
          <h1 className="text-2xl font-bold">BrincaMente</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Não foi possível carregar as brincadeiras agora. Confira a conexão e tente novamente.
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
          >
            Tentar novamente
          </button>
        </section>
      )}

      {state.kind === "ready" && (
        <BrincaMente
          enabled
          ageMonths={state.ageMonths ?? -1}
          releasedIds={state.releasedIds}
          onSave={save}
        />
      )}
    </div>
  );
}
