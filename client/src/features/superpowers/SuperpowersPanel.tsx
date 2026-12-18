import { useEffect, useRef, useState } from "react";
import { authFetch } from "@/lib/authClient";
import type { SuperpowersTab } from "@shared/superpowers/catalog";
import {
  SUPERPOWERS_FRAME_ALLOW,
  SUPERPOWERS_FRAME_SANDBOX,
  SUPERPOWERS_FRAME_URL,
  isFrameReadyMessage,
  renderMessage,
} from "./frameProtocol";

type DocState =
  | { status: "loading" }
  | { status: "ready"; html: string; sha256: string }
  | { status: "forbidden" }
  | { status: "error" }
  | { status: "frame-error" };

const FRAME_READY_DEADLINE_MS = 8_000;

/**
 * Um roteiro na moldura isolada. A busca acontece na montagem: quem monta este componente
 * decide quando o roteiro é carregado, e o rascunho dura enquanto ele permanecer montado.
 */
export function SuperpowersPanel({ tab }: { tab: SuperpowersTab }) {
  const [attempt, setAttempt] = useState(0);
  const [doc, setDoc] = useState<DocState>({ status: "loading" });
  const [frameReady, setFrameReady] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const postedRef = useRef(false);

  useEffect(() => {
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
  }, [tab.id, attempt]);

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

  // "load" também ocorre numa página de erro; só a confirmação do shell prova
  // que há um roteiro a quem entregar o HTML.
  useEffect(() => {
    if (doc.status !== "ready" || frameReady) return;
    const timer = window.setTimeout(() => setDoc({ status: "frame-error" }), FRAME_READY_DEADLINE_MS);
    return () => window.clearTimeout(timer);
  }, [doc, frameReady]);

  // Entrega o HTML uma única vez por carregamento da moldura.
  useEffect(() => {
    if (doc.status !== "ready" || !frameReady || postedRef.current) return;
    const target = frameRef.current?.contentWindow;
    if (!target) return;
    postedRef.current = true;
    target.postMessage(renderMessage(doc.html), "*");
  }, [doc, frameReady]);

  if (doc.status === "forbidden") {
    return (
      <p role="alert" className="rounded-lg border border-border p-4 text-sm">
        Acesso não autorizado a este roteiro para o seu perfil.
      </p>
    );
  }
  if (doc.status === "error" || doc.status === "frame-error") {
    return (
      <div role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-border p-4 text-sm">
        <p>{doc.status === "frame-error" ? "Não foi possível abrir o roteiro na tela." : "Não foi possível carregar este roteiro."}</p>
        <button
          type="button"
          className="rounded-md border border-border px-3 py-1 font-medium hover:bg-muted"
          onClick={() => setAttempt((value) => value + 1)}
        >
          Tentar novamente
        </button>
      </div>
    );
  }
  if (doc.status === "loading") {
    return (
      <p role="status" className="p-4 text-sm text-muted-foreground">
        Carregando roteiro…
      </p>
    );
  }
  return (
    <>
      {!frameReady && <p role="status" className="p-4 text-sm text-muted-foreground">Abrindo roteiro na tela…</p>}
      <iframe
        ref={frameRef}
        title={`Roteiro ${tab.groupLabel} · ${tab.label}`}
        src={SUPERPOWERS_FRAME_URL}
        sandbox={SUPERPOWERS_FRAME_SANDBOX}
        allow={SUPERPOWERS_FRAME_ALLOW}
        referrerPolicy="no-referrer"
        data-superpowers-id={tab.id}
        className={frameReady ? "h-[75vh] min-h-[560px] w-full rounded-xl border border-border bg-white" : "hidden"}
      />
      {frameReady && <p className="text-xs text-muted-foreground">
        Versão do arquivo {doc.sha256.slice(0, 12)} · os campos existem só nesta tela; o app não grava o conteúdo.
      </p>}
    </>
  );
}
