import "./home-editorial-pilot.css";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpRight,
  Brain,
  ClipboardCheck,
  Clock3,
  FileText,
  Eye,
  Filter,
  HeartHandshake,
  LineChart,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { SafeAssetImage, brandAssets } from "@/components/BrandAssets";
import { FavoritesRecents } from "@/components/FavoritesRecents";
import { MeuDiaPanel } from "@/components/clinical/MeuDiaPanel";
import { ClinicalCockpit } from "@/components/clinical/ClinicalCockpit";
import { OnboardingProgressCard } from "@/components/OnboardingProgressCard";
import { useAuth } from "@/contexts/AuthContext";
import { appMetrics } from "@/data/appMetrics";
import { navigablePages } from "@/data/navigation";
import { isLiveUnavailableNavRoute } from "@/security/liveUnavailableRoutes";
import type { ScaleEntry } from "@/data/scaleFilter";
import { haptic } from "@/lib/haptic";
import { easing, duration } from "@/lib/motion";
import { softTap } from "@/lib/softSounds";

interface ClinicalFlow {
  href: string;
  title: string;
  subtitle: string;
  action: string;
  useCase: string;
  icon: LucideIcon;
  emphasis: "primary" | "gold" | "teal" | "blue" | "slate";
}

/** Pilares da marca, na mesma ordem e redação da arte institucional. */
const trustPillars = [
  { icon: Brain, title: "Experiência", note: "e atualização constante" },
  { icon: HeartHandshake, title: "Atendimento", note: "humano e individualizado" },
  { icon: Users, title: "Família", note: "sempre no centro" },
  { icon: ShieldCheck, title: "Ciência que acolhe", note: "infâncias reais" },
  { icon: Sparkles, title: "Mais possibilidades", note: "para o amanhã" },
] as const;

const clinicalFlows: ClinicalFlow[] = [
  {
    href: "/snap",
    title: "Aplicar escala",
    subtitle:
      "Abra um instrumento implementado e registre o resultado no atendimento.",
    action: "Avaliar agora",
    useCase: "Consulta em andamento",
    icon: ClipboardCheck,
    emphasis: "primary",
  },
  {
    href: "/filtro",
    title: "Encontrar a escala ideal",
    subtitle: "Filtre por idade, queixa, objetivo e contexto de aplicação.",
    action: "Abrir filtro clínico",
    useCase: "Escolher instrumento",
    icon: Filter,
    emphasis: "gold",
  },
  {
    // As antigas cartas "Avaliação Cognitiva Infantil" e "Reconhecimento
    // Visual Infantil" apontavam para páginas já esvaziadas na convergência
    // dos testes diretos — ambas renderizavam a própria Sonda Dez. Uma carta
    // honesta substitui as duas.
    href: "/testes-diretos",
    title: "Sonda Dez — Avaliação Direta",
    subtitle:
      "Testagem direta pré-consulta por faixa etária, com banco visual e registro observacional estruturado.",
    action: "Abrir Sonda Dez",
    useCase: "Triagem direta com a criança",
    icon: Eye,
    emphasis: "blue",
  },
  {
    href: "/marcos-desenvolvimento",
    title: "Marcos do Desenvolvimento",
    subtitle:
      "Checklist por idade (base OMS/CDC) para acompanhar o desenvolvimento.",
    action: "Ver marcos",
    useCase: "Desenvolvimento",
    icon: LineChart,
    emphasis: "slate",
  },
];

// Acento sutil por fluxo: fundo tonal + ícone colorido + anel fino. Sem
// gradientes escuros pesados — leveza e coerência (nível premium).
const accentClasses: Record<ClinicalFlow["emphasis"], string> = {
  primary: "bg-primary/10 text-primary ring-primary/15",
  gold: "bg-amber-500/10 text-amber-600 ring-amber-500/15 dark:text-amber-400",
  teal: "bg-teal-500/10 text-teal-600 ring-teal-500/15 dark:text-teal-400",
  blue: "bg-blue-500/10 text-blue-600 ring-blue-500/15 dark:text-blue-400",
  slate: "bg-slate-500/10 text-slate-600 ring-slate-500/15 dark:text-slate-300",
};

const metricCards = [
  {
    label: "Escalas no catálogo",
    value: appMetrics.scaleCount,
    icon: ClipboardCheck,
  },
  {
    label: "Itens no filtro inteligente",
    value: appMetrics.filterableInstrumentCount,
    icon: Filter,
  },
  {
    label: "Testes diretos",
    value: appMetrics.directTestCount,
    icon: ClipboardCheck,
  },
  { label: "Páginas", value: appMetrics.pageCount, icon: FileText },
];

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function FlowCard({ flow, index, editorial }: { flow: ClinicalFlow; index: number; editorial: boolean }) {
  const Icon = flow.icon;
  return (
    <Link href={flow.href}>
      <motion.div
        initial={editorial ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: index * 0.05,
          duration: duration.normal,
          ease: easing.smooth,
        }}
        whileHover={editorial ? undefined : { y: -4 }}
        whileTap={editorial ? undefined : { scale: 0.99 }}
        onClick={() => {
          if (!editorial) {
            softTap();
            haptic.tap();
          }
        }}
        className="group relative flex h-full cursor-pointer flex-col gap-5 overflow-hidden rounded-[1.75rem] border border-white/75 bg-card/90 p-5 shadow-[0_18px_55px_-38px_rgba(38,24,53,0.38)] backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-300 hover:border-primary/20 hover:shadow-[0_24px_60px_-32px_rgba(87,37,113,0.3)] dark:border-white/10"
        data-testid={`home-flow-${index + 1}`}
      >
        <div className="flex items-start justify-between">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 transition-transform duration-300 group-hover:scale-105 ${accentClasses[flow.emphasis]}`}
          >
            <Icon
              className="h-[22px] w-[22px]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </div>
          <ArrowUpRight
            className="h-5 w-5 text-muted-foreground/40 transition-all duration-300 group-hover:text-foreground group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </div>
        <div className="flex flex-1 flex-col">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {flow.useCase}
          </p>
          <h2 className="mt-1.5 text-[17px] font-semibold leading-tight tracking-[-0.01em] text-foreground">
            {flow.title}
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            {flow.subtitle}
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground/70 transition-colors group-hover:text-primary">
            {flow.action}
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </span>
        </div>
      </motion.div>
    </Link>
  );
}

export default function HomePage() {
  const { accessMode, isAuthenticated } = useAuth();
  // A sessão clínica autenticada abre no cockpit; a vitrine institucional
  // continua intacta para visitantes, mirrors públicos e modo local.
  const inClinicalSession = accessMode === "remote" && isAuthenticated;
  const editorial = !inClinicalSession && import.meta.env.VITE_HOME_EDITORIAL_PILOT === "1";
  const [searchQuery, setSearchQuery] = useState("");
  const [scaleSearchCatalog, setScaleSearchCatalog] = useState<ScaleEntry[]>(
    [],
  );
  const q = normalize(searchQuery.trim());
  const isSearching = q.length >= 2;

  useEffect(() => {
    if (!isSearching || scaleSearchCatalog.length > 0) return;
    let cancelled = false;
    void Promise.all([
      import("@/data/filterableCatalog"),
      import("@/data/scaleFilter"),
    ])
      .then(([{ mergeFilterableCatalog }, { allScales }]) => {
        if (!cancelled)
          setScaleSearchCatalog(mergeFilterableCatalog(allScales));
      })
      .catch(() => {
        // A Home continua navegável mesmo se o chunk opcional da busca falhar.
        if (!cancelled) setScaleSearchCatalog([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isSearching, scaleSearchCatalog.length, setScaleSearchCatalog]);

  const searchResults = useMemo(() => {
    if (q.length < 2) return [];
    const pages = navigablePages
      .filter((page) => !(inClinicalSession && isLiveUnavailableNavRoute(page.href)))
      .filter((page) => normalize(`${page.label} ${page.href} ${(page.aliases ?? []).join(" ")}`).includes(q))
      .map((page) => ({
        href: page.href,
        title: page.label,
        detail: "Página do app",
      }));
    const scales = scaleSearchCatalog
      .filter((scale) =>
        normalize(
          `${scale.name} ${scale.fullName} ${scale.description} ${scale.queixas.join(" ")}`,
        ).includes(q),
      )
      .slice(0, 8)
      .map((scale) => ({
        href: scale.appRoute || "/filtro",
        title: scale.name,
        detail: scale.fullName,
      }));
    return [...pages, ...scales].slice(0, 10);
  }, [q, scaleSearchCatalog, inClinicalSession]);

  const clinicalHeader = (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duration.normal, ease: easing.smooth }}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1
            className="text-[1.6rem] font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-[1.9rem]"
            style={{ fontFamily: "var(--font-display)" }}
            data-testid="text-page-title"
          >
            Cockpit clínico
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Paciente em foco, contexto e a próxima ação — sem atravessar o menu.
          </p>
        </div>
        <div className="relative w-full max-w-md lg:mr-44" data-testid="search-container">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-primary" />
          <Input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar escala ou página…"
            aria-label="Buscar escala ou página"
            className="h-12 rounded-2xl border-border/70 bg-card/70 pl-11 pr-10 text-[14px]"
            data-testid="input-search"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Limpar busca"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      <OnboardingProgressCard />
      <MeuDiaPanel />
      <ClinicalCockpit />
    </motion.section>
  );

  return (
    <div
      className="page-enter proportion-safe-page space-y-9 pb-10"
      data-home-editorial-pilot={editorial ? "on" : undefined}
    >
      {inClinicalSession ? clinicalHeader : (
      <motion.section
        initial={editorial ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: duration.normal, ease: easing.smooth }}
        className="np-home-hero relative overflow-hidden rounded-[1.9rem] border p-6 sm:p-9 lg:p-11"
      >
        <div className="np-home-orb np-home-orb-one" aria-hidden="true" />
        <div className="np-home-orb np-home-orb-two" aria-hidden="true" />
        <div className="relative grid gap-9 lg:grid-cols-[1.04fr_0.96fr] lg:items-center">
          <div className="space-y-6">
            <div className="np-hero-eyebrow">
              <span>Cuidando de cada fase do desenvolvimento</span>
              <span className="np-hero-eyebrow__rule" aria-hidden="true" />
            </div>
            <div className="max-w-3xl space-y-4">
              <h1
                className="np-hero-title max-w-2xl"
                style={{ fontFamily: "var(--font-display)" }}
                data-testid="text-page-title"
              >
                Menos ruído.{" "}
                <span className="np-title-gradient">Mais clareza clínica.</span>
              </h1>
              <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
                Escalas, triagem e acompanhamento em uma jornada segura,
                acolhedora e feita para o ritmo do consultório.
              </p>
            </div>

            {/* Assinatura: a mesma credencial já publicada em /sobre-neuroped e
                /qualidade. Quem entra sabe de quem é o cuidado antes de clicar. */}
            <div className="np-hero-signature">
              <p className="np-hero-signature__name">Dr. Jadson Fraga</p>
              <p className="np-hero-signature__role">Neuropediatra</p>
              <p className="np-hero-signature__crm">CRM-PE 25227 · RQE 17756</p>
            </div>

            <div className="relative max-w-2xl" data-testid="search-container">
              {/* `z-10`: o input vem depois no DOM e tem fundo praticamente
                  opaco — sem elevar o ícone, a lupa era pintada por baixo dele
                  e simplesmente não aparecia no desktop. */}
              <Search className="pointer-events-none absolute left-5 top-1/2 z-10 h-[19px] w-[19px] -translate-y-1/2 text-primary" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar escala ou página…"
                aria-label="Buscar escala ou página"
                className="np-hero-search h-14 rounded-[1.15rem] pl-12 pr-10 text-[15px] backdrop-blur-xl transition-[box-shadow,border-color] placeholder:text-muted-foreground/70"
                data-testid="input-search"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="Limpar busca"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/filtro"
                className="np-primary-cta inline-flex min-h-11 items-center gap-2 rounded-2xl px-5 py-2.5 text-[13px] font-semibold text-white"
              >
                Encontrar escala ideal
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/filtro-escalas?mode=flash"
                className="np-hero-cta-ghost inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-semibold text-foreground"
              >
                <Clock3 className="h-4 w-4 text-primary" aria-hidden="true" />
                Triagem rápida
              </Link>
            </div>

            <div
              className="np-hero-metrics grid max-w-2xl grid-cols-2 gap-px overflow-hidden rounded-2xl sm:grid-cols-4"
              aria-label="Métricas do app"
            >
              {metricCards.map((metric) => (
                <div key={metric.label} className="np-hero-metrics__cell px-3.5 py-3.5">
                  <div className="text-xl font-semibold tracking-[-0.03em] text-foreground sm:text-2xl">
                    {metric.value}
                    <span className="ml-0.5 text-primary">+</span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] font-medium leading-tight text-muted-foreground">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
          {/* A fotografia deixou de ser `background-image` numa regra que
              alcançava `div:last-child` do grid: virou markup real, com <figure>
              e legenda, e por isso também aparece no celular. */}
          <div className="space-y-3.5">
            <figure className="np-hero-photo">
              <SafeAssetImage
                src={brandAssets.photography.consultorioCapa}
                alt="Dr. Jadson Fraga de jaleco vermelho com capa, sorrindo no consultório"
                className="np-hero-photo__img"
                width={720}
                height={1051}
                priority
              />
              <figcaption className="np-hero-photo__caption">
                Dr. Jadson Fraga · Neuropediatra
              </figcaption>
            </figure>
            <div className="np-hero-place">
              <span className="np-hero-place__pin" aria-hidden="true">
                <MapPin className="h-4 w-4" strokeWidth={2} />
              </span>
              <span className="np-hero-place__id">
                <span className="np-hero-place__kicker">Atendimento em</span>
                <span className="np-hero-place__city">Petrolina-PE</span>
              </span>
              <span className="np-hero-place__note">
                Cuidado técnico e humano, mais perto da sua família.
              </span>
            </div>
          </div>
        </div>

        {/* Faixa de confiança: os cinco pilares da marca, no mesmo lugar em que a
            arte institucional os coloca — fechando o hero em vez de largá-lo. */}
        <ul className="np-hero-trust" aria-label="Compromissos do atendimento">
          {trustPillars.map((pillar) => (
            <li key={pillar.title} className="np-hero-trust__item">
              <pillar.icon
                className="np-hero-trust__icon"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span>
                <span className="np-hero-trust__title">{pillar.title}</span>
                <span className="np-hero-trust__note">{pillar.note}</span>
              </span>
            </li>
          ))}
        </ul>
      </motion.section>
      )}

      {isSearching ? (
        <section className="space-y-4" aria-label="Resultados da busca da home">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
              Resultados rápidos
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {searchResults.length}
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {searchResults.length > 0 ? (
              searchResults.map((item) => (
                <Link key={`${item.href}-${item.title}`} href={item.href}>
                  <div className="group flex cursor-pointer items-center gap-3.5 rounded-2xl border border-border/60 bg-card/80 p-3.5 transition-all duration-200 hover:border-border hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.18)]">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Stethoscope className="h-[18px] w-[18px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[14px] font-medium text-foreground">
                        {item.title}
                      </h3>
                      <p className="truncate text-[12px] text-muted-foreground">
                        {item.detail}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground/50 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                </Link>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 p-5 text-[13px] text-muted-foreground sm:col-span-2">
                Nenhum atalho direto. Use o{" "}
                <Link
                  href="/filtro"
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Filtro Clínico
                </Link>{" "}
                para aproximar por idade e queixa.
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          <section className="space-y-4" aria-labelledby="fluxos-principais">
            <div className="flex items-end justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                  {inClinicalSession ? "Ferramentas" : "Sua jornada"}
                </p>
                <h2
                  id="fluxos-principais"
                  className={`font-semibold tracking-[-0.03em] text-foreground ${inClinicalSession ? "text-xl" : "text-2xl"}`}
                >
                  {inClinicalSession
                    ? "Instrumentos e triagens"
                    : "O cuidado começa por aqui"}
                </h2>
              </div>
              <span className="shrink-0 rounded-full border border-border/70 bg-card/75 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.08em] text-muted-foreground sm:hidden">
                Deslize →
              </span>
            </div>
            <div className="np-home-flow-grid grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {clinicalFlows.map((flow, index) => (
                <FlowCard key={flow.href} flow={flow} index={index} editorial={editorial} />
              ))}
            </div>
          </section>

          <section className="grid gap-3.5 lg:grid-cols-[1fr_0.8fr]">
            <div className="rounded-2xl border border-amber-200/50 bg-amber-50/50 p-4 dark:border-amber-900/30 dark:bg-amber-950/15">
              <p className="text-[12.5px] leading-relaxed text-amber-900/90 dark:text-amber-100/90">
                <strong className="font-semibold">Uso responsável.</strong> As
                escalas orientam rastreio, documentação e monitorização — não
                substituem julgamento clínico, anamnese, exame neurológico e
                integração com família e escola.
              </p>
            </div>
            <FavoritesRecents />
          </section>
        </>
      )}
    </div>
  );
}
