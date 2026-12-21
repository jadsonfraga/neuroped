import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import type { RegistroConteudo } from "../../../shared/inventario-tea";

/**
 * Inventário TEA no Portal das Famílias. A sessão familiar (a mesma do Login
 * da Família, em sessionStorage) é quem diz ao servidor qual criança é — a
 * família nunca escolhe a criança nem a aplicação. O servidor devolve apenas
 * as perguntas transversais e as da faixa autorizada; as respostas são o
 * relato da família, sem nota e sem classificação.
 */
const STORAGE_KEY = "family-access-session";

type Item = { id: string; tipo: "T" | "P"; tema: string | null; texto: string };
type Resposta = {
  id: string;
  itemId: string;
  conteudo: RegistroConteudo;
  perdaHabilidade: boolean;
  createdAt: string;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "no-session" }
  | { kind: "disabled" }
  | { kind: "session-expired" }
  | { kind: "error" }
  | { kind: "no-aplicacao" }
  | { kind: "ready"; itens: Item[]; respostas: Resposta[]; alerta: string | null };

export default function InventarioTeaFamiliaPage() {
  const [token] = useState<string>(() => sessionStorage.getItem(STORAGE_KEY) ?? "");
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [rascunhos, setRascunhos] = useState<Record<string, string>>({});
  const [perdas, setPerdas] = useState<Record<string, boolean>>({});
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [erroItem, setErroItem] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) {
      setState({ kind: "no-session" });
      return;
    }
    try {
      const response = await fetch("/api/public-inventario-tea", {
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
      const data = (await response.json()) as {
        aplicacao: { id: string; faixaId: string } | null;
        itens: Item[];
        respostas: Resposta[];
      };
      if (!data.aplicacao) {
        setState({ kind: "no-aplicacao" });
        return;
      }
      setState({ kind: "ready", itens: data.itens ?? [], respostas: data.respostas ?? [], alerta: null });
    } catch {
      setState({ kind: "error" });
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = useCallback(
    async (item: Item) => {
      const relato = (rascunhos[item.id] ?? "").trim();
      if (!relato) {
        setErroItem(item.id);
        return;
      }
      setBusyItem(item.id);
      setErroItem(null);
      try {
        // Reenvio após falha de rede: o mesmo clientRequestId (derivado da
        // sessão + item + texto) devolve o registro já gravado, sem duplicar.
        const bytes = new TextEncoder().encode(JSON.stringify([token, item.id, relato, perdas[item.id] === true]));
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const clientRequestId =
          "fam-" + Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
        const response = await fetch("/api/public-inventario-tea", {
          method: "POST",
          headers: {
            Authorization: `Family ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            itemId: item.id,
            conteudo: { relato, comportamento: "", adaptacoes: "", impacto: "", incerteza: "" },
            perdaHabilidade: perdas[item.id] === true,
            clientRequestId,
          }),
        });
        if (!response.ok) throw new Error("save failed");
        const data = (await response.json()) as { alertaRegressao?: string | null };
        const alerta = data.alertaRegressao ?? null;
        await load();
        if (alerta) {
          setState((prev) => (prev.kind === "ready" ? { ...prev, alerta } : prev));
        }
      } catch {
        setErroItem(item.id);
      } finally {
        setBusyItem(null);
      }
    },
    [token, rascunhos, perdas, load],
  );

  const shell = (children: React.ReactNode) => (
    <div className="proportion-safe-page mx-auto max-w-5xl space-y-5 px-3 pb-20 pt-4 sm:px-6">
      <Link
        href="/portal-familia"
        className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Portal das Famílias
      </Link>
      {children}
    </div>
  );

  if (state.kind === "ready") {
    const respondidos = new Map(state.respostas.map((r) => [r.itemId, r]));
    return shell(
      <section className="rounded-3xl border bg-card p-5 sm:p-8">
        <h1 className="text-2xl font-bold">Inventário TEA — perguntas para a família</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Conte, com as suas palavras, como a sua criança é no dia a dia. Não há resposta certa ou
          errada: o que vale é o exemplo concreto da rotina. A equipe lê tudo junto, sem nota e sem
          classificação automática.
        </p>
        {state.alerta && (
          <p role="alert" className="mt-4 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm font-semibold text-destructive">
            ⚠ {state.alerta} Fale com a clínica o quanto antes.
          </p>
        )}
        <ol className="mt-6 grid gap-4">
          {state.itens.map((item) => {
            const resposta = respondidos.get(item.id);
            return (
              <li key={item.id} className="rounded-2xl border bg-background p-4">
                {item.tema && <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{item.tema}</p>}
                <p className="mt-1 font-medium">{item.texto}</p>
                {resposta ? (
                  <div className="mt-3 rounded-xl bg-primary/5 p-3 text-sm">
                    <p className="font-semibold">Seu relato:</p>
                    <p className="mt-1">{resposta.conteudo.relato}</p>
                    {resposta.perdaHabilidade && (
                      <p className="mt-1 font-semibold text-destructive">Perda de habilidade marcada neste relato.</p>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 grid gap-2">
                    <textarea
                      value={rascunhos[item.id] ?? ""}
                      onChange={(e) => setRascunhos((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      rows={3}
                      className="w-full rounded-xl border bg-card px-3 py-2 text-sm"
                      placeholder="Conte um exemplo da rotina…"
                    />
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={perdas[item.id] === true}
                        onChange={(e) => setPerdas((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                      />
                      Neste relato, houve perda de uma habilidade que a criança já tinha
                    </label>
                    {erroItem === item.id && (
                      <p role="alert" className="text-sm font-medium text-destructive">
                        Escreva o relato antes de enviar. Se já escreveu, confira a conexão e tente de novo.
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={busyItem === item.id}
                      onClick={() => void save(item)}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      {busyItem === item.id ? "Enviando…" : "Enviar relato"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>,
    );
  }

  const messages: Record<string, { titulo: string; texto: string; cta?: boolean }> = {
    loading: { titulo: "Inventário TEA", texto: "Carregando as perguntas…" },
    "no-session": {
      titulo: "Inventário TEA",
      texto: "As perguntas do Inventário TEA são abertas pela equipe da clínica para a sua criança. Para responder, entre primeiro na área da família com o login e o código entregues pela clínica.",
      cta: true,
    },
    disabled: {
      titulo: "Inventário TEA",
      texto: "O Inventário TEA ainda não foi ligado pela clínica. Quando a equipe abrir as perguntas da sua criança, elas aparecem aqui.",
    },
    "session-expired": {
      titulo: "Inventário TEA",
      texto: "Seu acesso da família venceu ou foi encerrado. Entre novamente na área da família com o login e o código entregues pela clínica.",
      cta: true,
    },
    error: {
      titulo: "Inventário TEA",
      texto: "Não foi possível carregar as perguntas agora. Confira a conexão e tente novamente.",
    },
    "no-aplicacao": {
      titulo: "Inventário TEA",
      texto: "A equipe ainda não abriu o Inventário TEA da sua criança. Quando abrir, as perguntas aparecem aqui.",
    },
  };
  const message = messages[state.kind];
  return shell(
    <section className="rounded-3xl border bg-card p-5 sm:p-8">
      <h1 className="text-2xl font-bold">{message.titulo}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{message.texto}</p>
      {message.cta && (
        <Link
          href="/area-familia"
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
        >
          Entrar na área da família
        </Link>
      )}
      {state.kind === "error" && (
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
        >
          Tentar novamente
        </button>
      )}
    </section>,
  );
}
