import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { authFetch } from "@/lib/authClient";
import { SUPERPOWERS_STATUS, SUPERPOWERS_TABS, type SuperpowersTab } from "@shared/superpowers/catalog";
import {
  SUPERPOWERS_FRAME_ALLOW,
  SUPERPOWERS_FRAME_SANDBOX,
  SUPERPOWERS_FRAME_URL,
  isFrameReadyMessage,
  nextTabIndex,
  renderMessage,
} from "./frameProtocol";

type DocState =
  | { status: "loading" }
  | { status: "ready"; html: string; sha256: string }
  | { status: "forbidden" }
  | { status: "error" };

const tabDomId = (id: string) => `superpowers-tab-${id}`;
const panelDomId = (id: string) => `superpowers-panel-${id}`;

export default function SuperpowersPage() {
  const firstId = SUPERPOWERS_TABS[0].id;
  const [active, setActive] = useState<string>(firstId);
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set([firstId]));
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  const select = useCallback((id: string, focus: boolean) => {
    setActive(id);
    setVisited((previous) => (previous.has(id) ? previous : new Set([...previous, id])));
    if (focus) tabRefs.current.get(id)?.focus();
  }, []);

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = nextTabIndex(event.key, index, SUPERPOWERS_TABS.length);
    if (target === null) return;
    event.preventDefault();
    select(SUPERPOWERS_TABS[target].id, true);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-foreground">Superpowers</h1>
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{SUPERPOWERS_STATUS}</p>
      </header>
      <div role="tablist" aria-label="Roteiros Superpowers" className="flex flex-wrap gap-2">
        {SUPERPOWERS_TABS.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                if (node) tabRefs.current.set(tab.id, node);
                else tabRefs.current.delete(tab.id);
              }}
              type="button"
              role="tab"
              id={tabDomId(tab.id)}
              aria-selected={selected}
              aria-controls={panelDomId(tab.id)}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(tab.id, false)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              className={
                "min-w-[10rem] rounded-xl border-2 px-3 py-2 text-left transition " +
                (selected
                  ? "border-primary bg-primary text-primary-foreground shadow-md"
                  : "border-border bg-card text-foreground hover:border-primary/60")
              }
            >
              <span className="block text-[11px] font-semibold uppercase tracking-wide opacity-80">{tab.groupLabel}</span>
              <span className="block text-sm font-bold">{tab.label}</span>
            </button>
          );
        })}
      </div>
      {SUPERPOWERS_TABS.map((tab) => (
        <SuperpowersPanel key={tab.id} tab={tab} hidden={tab.id !== active} mounted={visited.has(tab.id)} />
      ))}
    </div>
  );
}

interface PanelProps {
  tab: SuperpowersTab;
  hidden: boolean;
  mounted: boolean;
}

function SuperpowersPanel({ tab, hidden, mounted }: PanelProps) {
  const [attempt, setAttempt] = useState(0);
  const [doc, setDoc] = useState<DocState>({ status: "loading" });
  const [frameReady, setFrameReady] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const postedRef = useRef(false);

  // Busca o roteiro só na primeira visita; depois a aba fica montada e preserva o rascunho.
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    setDoc({ status: "loading" });
    setFrameReady(false);
    postedRef.current = false;
    authFetch(`/api/superpowers/${encodeURIComponent(tab.id)}`, { headers: { Accept: "application/json" } })
      .then(async (response) => {
        if (cancelled) return;
        if (response.status === 403) {
          setDoc({ status: "forbidden" });
          return;
        }
        if (!response.ok) {
          setDoc({ status: "error" });
          return;
        }
        const body = (await response.json()) as { html?: unknown; sha256?: unknown };
        if (cancelled) return;
        if (typeof body.html !== "string" || typeof body.sha256 !== "string") {
          setDoc({ status: "error" });
          return;
        }
        setDoc({ status: "ready", html: body.html, sha256: body.sha256 });
      })
      .catch(() => {
        if (!cancelled) setDoc({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [tab.id, mounted, attempt]);

  // A moldura avisa quando está pronta. A mensagem só vale se vier da própria moldura.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = frameRef.current;
      if (!frame || event.source !== frame.contentWindow) return;
      if (isFrameReadyMessage(event.data)) setFrameReady(true);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Entrega o HTML uma única vez por carregamento da moldura.
  useEffect(() => {
    if (doc.status !== "ready" || !frameReady || postedRef.current) return;
    const target = frameRef.current?.contentWindow;
    if (!target) return;
    postedRef.current = true;
    target.postMessage(renderMessage(doc.html), "*");
  }, [doc, frameReady]);

  const panelClass = hidden ? "hidden" : "flex flex-col gap-2";

  return (
    <section id={panelDomId(tab.id)} role="tabpanel" aria-labelledby={tabDomId(tab.id)} className={panelClass}>
      {!mounted ? null : doc.status === "ready" ? (
        <>
          <iframe
            ref={frameRef}
            title={`Roteiro ${tab.groupLabel} · ${tab.label}`}
            src={SUPERPOWERS_FRAME_URL}
            sandbox={SUPERPOWERS_FRAME_SANDBOX}
            allow={SUPERPOWERS_FRAME_ALLOW}
            referrerPolicy="no-referrer"
            data-superpowers-id={tab.id}
            onLoad={() => setFrameReady(true)}
            className="h-[75vh] min-h-[560px] w-full rounded-xl border border-border bg-white"
          />
          <p className="text-xs text-muted-foreground">
            Versão do arquivo {doc.sha256.slice(0, 12)} · os campos existem só nesta tela; o app não grava o conteúdo.
          </p>
        </>
      ) : doc.status === "forbidden" ? (
        <p role="alert" className="rounded-lg border border-border p-4 text-sm">
          Acesso não autorizado a este roteiro para o seu perfil.
        </p>
      ) : doc.status === "error" ? (
        <div role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-border p-4 text-sm">
          <p>Não foi possível carregar este roteiro.</p>
          <button
            type="button"
            className="rounded-md border border-border px-3 py-1 font-medium hover:bg-muted"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <p role="status" className="p-4 text-sm text-muted-foreground">
          Carregando roteiro…
        </p>
      )}
    </section>
  );
}
