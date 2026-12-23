import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, Check, Heart, Lock, Sparkles, X } from "lucide-react";
import neuropedLogo from "@assets/neuroped-logo.webp";
import {
  PARENT_TOUR_STEPS,
  markParentTourSeen,
  type ParentTourStep,
} from "@/data/parentTour";
import "./ParentTour.css";

/**
 * Tour guiada do Espaço das Famílias.
 *
 * Camada aditiva sobre /familia: abre na primeira visita, pode ser pulada
 * ou fechada a qualquer momento e não volta a abrir sozinha — quem já viu
 * reabre quando quer pelo botão "Rever a tour". Cada passo tem uma cena
 * animada leve (o "vídeo lúdico" no formato que o app já usa), a marca do
 * Dr. Jadson Fraga e uma única frase de benefício.
 */

const MASCOT_SRC = "/dr-jadson-mascot-guide.webp";

function SceneArt({ step }: { step: ParentTourStep }) {
  switch (step.scene) {
    case "welcome":
      return (
        <svg viewBox="0 0 320 180" className="h-full w-full" role="img" aria-label="Mascote do NeuroPed acenando para a família">
          <circle className="pt-sun" cx="278" cy="34" r="16" fill="var(--tour-yellow)" opacity="0.9" />
          <ellipse className="pt-cloud" cx="60" cy="30" rx="30" ry="11" fill="var(--tour-white)" opacity="0.85" />
          <ellipse className="pt-cloud pt-cloud--b" cx="215" cy="20" rx="22" ry="9" fill="var(--tour-white)" opacity="0.7" />
          <rect x="0" y="146" width="320" height="34" fill="hsl(var(--primary) / 0.12)" />
          <image href={MASCOT_SRC} x="118" y="38" width="84" height="112" aria-hidden="true" />
          <g stroke="var(--tour-amber)" strokeWidth="3" strokeLinecap="round">
            <path className="pt-heart" d="M96 62 l0 -8" />
            <path className="pt-heart pt-heart--2" d="M86 74 l-7 -5" />
            <path className="pt-heart pt-heart--3" d="M228 66 l0 -8" />
          </g>
          <g fill="var(--tour-pink)">
            <path className="pt-heart" transform="translate(226 96) scale(0.9)" d="M0 6 C-8 -4 -22 2 0 16 C22 2 8 -4 0 6 Z" />
            <path className="pt-heart pt-heart--2" transform="translate(86 108) scale(0.65)" d="M0 6 C-8 -4 -22 2 0 16 C22 2 8 -4 0 6 Z" />
            <path className="pt-heart pt-heart--3" transform="translate(248 128) scale(0.5)" d="M0 6 C-8 -4 -22 2 0 16 C22 2 8 -4 0 6 Z" />
          </g>
        </svg>
      );
    case "growth":
      return (
        <svg viewBox="-54 -30 428 240" className="h-full w-full" role="img" aria-label="Escadinha de crescimento: bebê, criança pequena, criança maior e adolescente">
          <ellipse className="pt-cloud" cx="52" cy="28" rx="26" ry="10" fill="var(--tour-white)" opacity="0.8" />
          <g>
            <rect className="pt-step-dot" x="36" y="118" width="52" height="30" rx="8" fill="hsl(var(--primary) / 0.35)" />
            <rect className="pt-step-dot pt-step-dot--2" x="102" y="94" width="52" height="54" rx="8" fill="hsl(var(--primary) / 0.5)" />
            <rect className="pt-step-dot pt-step-dot--3" x="168" y="70" width="52" height="78" rx="8" fill="hsl(var(--primary) / 0.65)" />
            <rect className="pt-step-dot pt-step-dot--4" x="234" y="46" width="52" height="102" rx="8" fill="hsl(var(--primary) / 0.85)" />
          </g>
          <g fill="var(--tour-ink)">
            <circle className="pt-step-dot" cx="62" cy="102" r="9" fill="var(--tour-amber)" />
            <circle className="pt-step-dot pt-step-dot--2" cx="128" cy="74" r="10" fill="var(--tour-green)" />
            <circle className="pt-step-dot pt-step-dot--3" cx="194" cy="48" r="11" fill="var(--tour-sky)" />
            <circle className="pt-step-dot pt-step-dot--4" cx="260" cy="22" r="12" fill="var(--tour-violet)" />
          </g>
          <path d="M62 92 Q128 52 194 34 T292 8" stroke="var(--tour-pink)" strokeWidth="3" strokeDasharray="6 7" fill="none" strokeLinecap="round" />
          {/* Sujeitos da cena (regressão 23/12/2026): as crianças que a
              aria-label anuncia — bebê engatinhando rumo ao próximo marco,
              criança pequena, criança maior e adolescente — diante de cada
              degrau, em alturas crescentes. Figuras ESTÁTICAS, sem classe de
              animação: visíveis no estado-base, no frame 0, com ou sem
              animação rodando (contrato da Rodada 3). */}
          <g className="pt-kid" fill="var(--tour-amber)">
            <ellipse cx="52" cy="141" rx="13" ry="6" />
            <circle cx="68" cy="135" r="6" />
            <ellipse cx="44" cy="146" rx="5" ry="2.5" />
            <ellipse cx="60" cy="146" rx="5" ry="2.5" />
          </g>
          <g className="pt-kid" fill="var(--tour-green)">
            <circle cx="128" cy="125" r="7" />
            <rect x="121" y="132" width="14" height="16" rx="6" />
          </g>
          <g className="pt-kid" fill="var(--tour-sky)">
            <circle cx="194" cy="115" r="8" />
            <rect x="186" y="123" width="16" height="25" rx="7" />
          </g>
          <g className="pt-kid" fill="var(--tour-violet)">
            <circle cx="260" cy="107" r="9" />
            <rect x="251" y="116" width="18" height="32" rx="8" />
          </g>
        </svg>
      );
    case "checklist":
      return (
        <svg viewBox="0 0 320 180" className="h-full w-full" role="img" aria-label="Prancheta de questionário sendo preenchida em casa, com itens marcados">
          <path d="M52 66 L96 34 L140 66 V140 a8 8 0 0 1 -8 8 H60 a8 8 0 0 1 -8 -8 Z" fill="var(--tour-white)" opacity="0.65" />
          <g transform="translate(168 22)">
            <rect x="0" y="0" width="104" height="136" rx="12" fill="var(--tour-white)" stroke="hsl(var(--primary) / 0.4)" strokeWidth="2" />
            <rect x="30" y="-8" width="44" height="18" rx="8" fill="hsl(var(--primary))" />
            {[0, 1, 2].map((i) => (
              <g key={i} transform={`translate(16 ${34 + i * 34})`}>
                <rect x="0" y="0" width="18" height="18" rx="5" fill="hsl(var(--primary) / 0.12)" />
                <path className={`pt-check${i > 0 ? ` pt-check--${i + 1}` : ""}`} d="M4 9 l4 4 l7 -8" stroke="var(--tour-green)" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <rect x="26" y="3" width="46" height="5" rx="2.5" fill="var(--tour-slate-300)" />
                <rect x="26" y="12" width="34" height="5" rx="2.5" fill="var(--tour-slate-200)" />
              </g>
            ))}
          </g>
          <g fill="var(--tour-pink)">
            <path className="pt-heart pt-heart--2" transform="translate(120 130) scale(0.6)" d="M0 6 C-8 -4 -22 2 0 16 C22 2 8 -4 0 6 Z" />
          </g>
        </svg>
      );
    case "documents":
      return (
        <svg viewBox="0 0 320 180" className="h-full w-full" role="img" aria-label="Pasta com documentos organizados e um cadeado de proteção">
          <g transform="translate(66 44)">
            <path d="M0 14 a10 10 0 0 1 10 -10 h52 l14 16 h104 a10 10 0 0 1 10 10 v74 a10 10 0 0 1 -10 10 H10 a10 10 0 0 1 -10 -10 Z" fill="var(--tour-amber)" opacity="0.85" />
            <g className="pt-paper">
              <rect x="26" y="-16" width="66" height="84" rx="7" fill="var(--tour-white)" stroke="var(--tour-slate-200)" strokeWidth="2" />
              <rect x="38" y="0" width="42" height="5" rx="2.5" fill="var(--tour-slate-400)" />
              <rect x="38" y="12" width="42" height="5" rx="2.5" fill="var(--tour-slate-300)" />
              <rect x="38" y="24" width="30" height="5" rx="2.5" fill="var(--tour-slate-300)" />
            </g>
            <g className="pt-paper pt-paper--2">
              <rect x="104" y="-8" width="66" height="84" rx="7" fill="var(--tour-white)" stroke="var(--tour-slate-200)" strokeWidth="2" />
              <rect x="116" y="8" width="42" height="5" rx="2.5" fill="var(--tour-slate-400)" />
              <rect x="116" y="20" width="42" height="5" rx="2.5" fill="var(--tour-slate-300)" />
              <rect x="116" y="32" width="30" height="5" rx="2.5" fill="var(--tour-slate-300)" />
            </g>
            <path d="M0 34 h190 v70 a10 10 0 0 1 -10 10 H10 a10 10 0 0 1 -10 -10 Z" fill="var(--tour-yellow)" />
          </g>
          <g transform="translate(238 108)">
            <circle r="24" fill="hsl(var(--primary))" />
            <rect x="-9" y="-2" width="18" height="14" rx="3" fill="var(--tour-white)" />
            <path d="M-5 -2 v-5 a5 5 0 0 1 10 0 v5" stroke="var(--tour-white)" strokeWidth="3" fill="none" />
          </g>
        </svg>
      );
    case "chart":
      return (
        <svg viewBox="-54 -30 428 240" className="h-full w-full" role="img" aria-label="Gráfico de evolução subindo, consulta após consulta">
          <g stroke="var(--tour-slate-300)" strokeWidth="2" strokeLinecap="round">
            <line x1="44" y1="18" x2="44" y2="146" />
            <line x1="44" y1="146" x2="292" y2="146" />
          </g>
          <path className="pt-line" d="M56 128 L124 106 L188 78 L262 40" stroke="hsl(var(--primary))" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <g fill="var(--tour-white)" stroke="hsl(var(--primary))" strokeWidth="4">
            <circle className="pt-chart-dot" cx="56" cy="128" r="8" />
            <circle className="pt-chart-dot pt-chart-dot--2" cx="124" cy="106" r="8" />
            <circle className="pt-chart-dot pt-chart-dot--3" cx="188" cy="78" r="8" />
            <circle className="pt-chart-dot pt-chart-dot--4" cx="262" cy="40" r="8" />
          </g>
          <path transform="translate(262 14) scale(0.75)" fill="var(--tour-pink)" d="M0 6 C-8 -4 -22 2 0 16 C22 2 8 -4 0 6 Z" />
        </svg>
      );
    case "chat":
      return (
        <svg viewBox="0 0 320 180" className="h-full w-full" role="img" aria-label="Conversa simples com a recepção da clínica pelo celular">
          <g transform="translate(52 18)">
            <rect x="0" y="0" width="86" height="144" rx="14" fill="var(--tour-ink)" />
            <rect x="6" y="10" width="74" height="124" rx="9" fill="var(--tour-paper)" />
            <g className="pt-bubble">
              <rect x="12" y="22" width="44" height="18" rx="8" fill="var(--tour-slate-200)" />
            </g>
            <g className="pt-bubble pt-bubble--2">
              <rect x="30" y="48" width="44" height="18" rx="8" fill="hsl(var(--primary) / 0.75)" />
            </g>
            <g className="pt-bubble pt-bubble--3">
              <rect x="12" y="74" width="38" height="18" rx="8" fill="var(--tour-slate-200)" />
            </g>
          </g>
          <image href={MASCOT_SRC} x="196" y="34" width="76" height="102" aria-hidden="true" />
          <g fill="var(--tour-pink)">
            <path className="pt-heart" transform="translate(176 44) scale(0.6)" d="M0 6 C-8 -4 -22 2 0 16 C22 2 8 -4 0 6 Z" />
          </g>
        </svg>
      );
    default:
      return null;
  }
}

export interface ParentTourProps {
  open: boolean;
  onClose: () => void;
}

export function ParentTour({ open, onClose }: ParentTourProps) {
  const [index, setIndex] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      setIndex(0);
      const t = window.setTimeout(() => closeRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [open ]);

  const finish = useCallback(() => {
    markParentTourSeen();
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, PARENT_TOUR_STEPS.length - 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, finish]);

  if (!open) return null;

  const step = PARENT_TOUR_STEPS[index];
  const isFirst = index === 0;
  const isLast = index === PARENT_TOUR_STEPS.length - 1;

  // O contêiner animado da rota pode virar a referência do elemento fixo.
  // A tour precisa seguir a janela, inclusive após rolar a página.
  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/55 p-3 sm:items-center sm:p-6"
      role="presentation"
      onClick={finish}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tour guiada do Espaço das Famílias"
        data-testid="parent-tour"
        className="np-escola flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-stage aspect-[16/9] shrink-0">
          <SceneArt step={step} />
          <img
            src={neuropedLogo}
            alt="Logo do Dr. Jadson Fraga — NeuroPed"
            className="absolute left-3 top-3 h-9 w-9 rounded-full bg-white/90 object-contain p-0.5 shadow"
            loading="lazy"
          />
          <button
            ref={closeRef}
            type="button"
            onClick={finish}
            aria-label="Fechar a tour"
            className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Conheça o NeuroPed · passo {index + 1} de {PARENT_TOUR_STEPS.length}
          </p>
          <h2 className="text-xl font-bold tracking-tight text-foreground">{step.title}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{step.benefit}</p>

          <div className="flex items-center justify-center gap-1.5 pt-1" aria-hidden="true">
            {PARENT_TOUR_STEPS.map((s, i) => (
              <span
                key={s.id}
                className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-primary" : "w-2 bg-primary/25"}`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={finish}
              aria-label="Pular a tour"
              className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Pular
            </button>
            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.max(i - 1, 0))}
                  aria-label="Voltar ao passo anterior"
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border px-3 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar
                </button>
              )}
              {isLast ? (
                <button
                  type="button"
                  onClick={finish}
                  aria-label="Começar a explorar o Espaço das Famílias"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Check className="h-4 w-4" aria-hidden="true" /> Começar a explorar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIndex((i) => Math.min(i + 1, PARENT_TOUR_STEPS.length - 1))}
                  aria-label="Ir para o próximo passo"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Próximo <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <Link
            href={step.href}
            onClick={finish}
            data-testid="parent-tour-step-link"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-primary/10 px-3 py-2.5 text-[13px] font-bold text-primary transition hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Heart className="h-3.5 w-3.5" aria-hidden="true" /> {step.cta}
          </Link>

          <p className="flex items-center justify-center gap-1 text-center text-[11px] text-muted-foreground">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Conteúdo educativo para famílias — não substitui a consulta com o médico.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
