import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useLocation } from "wouter";

/** Páginas de consulta com dezenas de telas de altura (auditoria 28/12/2026). */
const LONG_ROUTES = new Set(["/biblioteca-clinica", "/farmacologia", "/qualidade", "/biblioteca-instrumentos", "/instrumentos-padronizados"]);

/** Volta ao início, onde ficam a busca e o índice. Só aparece depois de duas telas de rolagem. */
export function BackToTop() {
  const [location] = useLocation();
  const enabled = LONG_ROUTES.has(location.split("?")[0]);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const update = () => setVisible(window.scrollY > window.innerHeight * 2);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [enabled]);
  if (!enabled || !visible) return null;
  return (
    <button
      type="button"
      data-testid="button-voltar-ao-topo"
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.getElementById("main-content")?.focus({ preventScroll: true });
      }}
      className="fixed bottom-5 right-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg print:hidden"
    >
      <ArrowUp className="h-4 w-4" aria-hidden="true" /> Topo
    </button>
  );
}
