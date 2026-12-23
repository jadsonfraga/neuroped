import { useCallback, useEffect, useRef, useState } from "react";
import { Shield } from "lucide-react";
import { markEntryCoverDismissed } from "@/data/entryCover";
import { BRASAO } from "@/lib/brasaoAssets";
import { brandAssets } from "@/components/BrandAssets";
import "./EntryCover.css";

/** Duração da saída cerimonial da capa (Camada C1) — casar com o CSS. */
const COVER_EXIT_MS = 520;

/**
 * Capa de entrada obrigatória do NeuroPed.
 *
 * Tela cheia na porta de entrada (rota raiz), uma vez por sessão: mostra
 * a identidade NeuroPed SDG e só sai por ação deliberada da pessoa —
 * escolha entre família e profissional ou tecla ESC (profissional). Não
 * altera a autorização das rotas privadas nem
 * nas demais camadas (splash vem antes; aviso legal, onboarding e a tour
 * dos pais seguem o fluxo de sempre, depois da capa).
 *
 * Camada C1 (Dossiê Visual Premium, 2026-12-18): a dispensa ganha uma
 * saída cerimonial curta — o brasão faz um gesto de assentimento e a
 * capa se despede em fade enquanto o conteúdo do app sobe (marca
 * `np-cover-entered` no App). Com prefers-reduced-motion, a saída é
 * imediata, como antes.
 */
type EntryDestination = "/portal-familia" | "/login";

export function EntryCover({ onEnter }: { onEnter: (destination: EntryDestination) => void }) {
  const enterRef = useRef<HTMLButtonElement>(null);
  const exitTimerRef = useRef<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  const dismiss = useCallback((destination: EntryDestination) => {
    if (exitTimerRef.current !== null) return;
    markEntryCoverDismissed();
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      onEnter(destination);
      return;
    }
    setLeaving(true);
    exitTimerRef.current = window.setTimeout(() => onEnter(destination), COVER_EXIT_MS);
  }, [onEnter]);

  useEffect(() => {
    enterRef.current?.focus();
  }, []);

  useEffect(
    () => () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss("/login");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismiss]);

  return (
    <div
      className={leaving ? "entry-cover entry-cover--leaving" : "entry-cover"}
      role="dialog"
      aria-modal="true"
      aria-label="Capa de entrada do NeuroPed"
      data-testid="entry-cover"
    >
      <svg
        className="entry-cover__mesh"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="entry-cover-mesh"
            x="40"
            y="40"
            width="80"
            height="80"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="40" cy="40" r="1" fill="var(--splash-mesh-stroke)" />
            <path
              d="M 20 40 Q 40 20, 60 40 T 100 40"
              stroke="var(--splash-mesh-stroke)"
              strokeWidth="0.5"
              fill="none"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#entry-cover-mesh)" />
      </svg>

      {/* Camada Escola: formas flutuantes suaves sobre a paleta da capa.
          Decorativas, somem em prefers-reduced-motion (escola.css). */}
      <div className="np-escola-shapes" aria-hidden="true">
        <span className="np-escola-shape np-escola-shape--sun" />
        <span className="np-escola-shape np-escola-shape--blob" />
        <span className="np-escola-shape np-escola-shape--ring" />
        <span className="np-escola-shape np-escola-shape--dot" />
      </div>

      <div className="entry-cover__card">
        {/* Camada Brasão (2026-12-17): a peça vertical azul-marinho é a
            composição principal da capa — placa emoldurada sobre o fundo
            da abertura, sem substituir título, créditos nem o botão. */}
        <figure className="entry-cover__brasao entry-cover__rise">
          <img
            src={BRASAO.capaEscura}
            alt="Brasão do Dr. Jadson Fraga — Neurologia Infantil"
            className="entry-cover__brasao-img"
            width={720}
            height={720}
          />
        </figure>

        <figure className="entry-cover__photo entry-cover__rise entry-cover__rise--1">
          <img
            src={brandAssets.photography.capaJalecoEscudo}
            alt="Dr. Jadson Fraga de jaleco com o escudo NeuroPed SDG, segurando um martelo de reflexos e sorrindo no consultório"
            className="entry-cover__photo-img"
            width={720}
            height={901}
          />
        </figure>

        <div className="entry-cover__rise entry-cover__rise--1">
          <h1 className="entry-cover__title">
            NeuroPed <span className="entry-cover__title-accent">SDG</span>
          </h1>
          <p className="entry-cover__subtitle">
            Neuropediatria e desenvolvimento infantil
          </p>
        </div>

        <div
          className="entry-cover__divider entry-cover__rise entry-cover__rise--2"
          aria-hidden="true"
        />

        <div className="entry-cover__credits entry-cover__rise entry-cover__rise--2">
          <div className="entry-cover__doctor">
            <Shield className="entry-cover__doctor-icon" strokeWidth={2} />
            <span>Dr. Jadson Fraga Araújo Júnior</span>
          </div>
          <p className="entry-cover__credentials">
            Especialista em Neuropediatria · CRM-PE 25227 · RQE 17756
          </p>
          <p className="entry-cover__motto">Soli Deo Gloria</p>
        </div>

        <div className="entry-cover__choices entry-cover__rise entry-cover__rise--3">
          <button ref={enterRef} type="button" className="entry-cover__enter"
            onClick={() => dismiss("/portal-familia")} data-testid="entry-cover-family">
            Sou da família
          </button>
          <button type="button" className="entry-cover__enter"
            onClick={() => dismiss("/login")} data-testid="entry-cover-professional">
            Sou profissional
          </button>
        </div>
      </div>
    </div>
  );
}
