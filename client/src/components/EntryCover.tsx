import { useCallback, useEffect, useRef } from "react";
import { Shield } from "lucide-react";
import { markEntryCoverDismissed } from "@/data/entryCover";
import { BRASAO } from "@/lib/brasaoAssets";
import { brandAssets } from "@/components/BrandAssets";
import "./EntryCover.css";

/**
 * Capa de entrada obrigatória do NeuroPed.
 *
 * Tela cheia na porta de entrada (rota raiz), uma vez por sessão: mostra
 * a identidade NeuroPed SDG e só sai por ação deliberada da pessoa —
 * botão "Entrar" ou tecla ESC. Não interfere em rotas, autenticação nem
 * nas demais camadas (splash vem antes; aviso legal, onboarding e a tour
 * dos pais seguem o fluxo de sempre, depois da capa).
 */
export function EntryCover({ onEnter }: { onEnter: () => void }) {
  const enterRef = useRef<HTMLButtonElement>(null);

  const dismiss = useCallback(() => {
    markEntryCoverDismissed();
    onEnter();
  }, [onEnter]);

  useEffect(() => {
    enterRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dismiss]);

  return (
    <div
      className="entry-cover"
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

      <div className="entry-cover__card">
        {/* Camada Brasão (2026-12-17): a peça vertical azul-marinho é a
            composição principal da capa — placa emoldurada sobre o fundo
            da abertura, sem substituir título, créditos nem o botão. */}
        <figure className="entry-cover__brasao entry-cover__rise">
          <img
            src={BRASAO.capaEscura}
            alt="Brasão do Dr. Jadson Fraga — Neurologia Infantil"
            className="entry-cover__brasao-img"
          />
        </figure>

        <figure className="entry-cover__photo entry-cover__rise entry-cover__rise--1">
          <img
            src={brandAssets.photography.capaJalecoEscudo}
            alt="Dr. Jadson Fraga de jaleco com o escudo NeuroPed SDG, segurando um martelo de reflexos e sorrindo no consultório"
            className="entry-cover__photo-img"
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

        <button
          ref={enterRef}
          type="button"
          className="entry-cover__enter entry-cover__rise entry-cover__rise--3"
          onClick={dismiss}
          data-testid="entry-cover-enter"
        >
          Entrar
        </button>
      </div>
    </div>
  );
}
