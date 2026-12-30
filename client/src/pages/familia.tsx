import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import type { LucideIcon } from "lucide-react";
import {
  Heart, Baby, BookText, MessageCircle, FileText, ShieldCheck, ArrowRight, Sparkles, PlayCircle, Gamepad2, HeartPulse, CalendarDays,
} from "lucide-react";
import { ParentTour } from "@/components/ParentTour";
import { AreaIllustration } from "@/components/AreaIllustration";
import { BRASAO } from "@/lib/brasaoAssets";
import { brandAssets } from "@/components/BrandAssets";
import { hasSeenParentTour } from "@/data/parentTour";
import { visibleInAndroidApp } from "@/lib/androidApp";

interface FamilyLink {
  href: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  gradient: string;
}

// Atalhos públicos (educativos) para as famílias. Todos abrem sem PIN.
// Curvas de crescimento saíram daqui na curadoria de 15/12/2026 (só equipe,
// até existirem as tabelas oficiais da OMS).
const LINKS: FamilyLink[] = [
  { href: "/orientacao-parental", title: "Orientação aos Pais", desc: "Guias práticos por tema, em linguagem simples.", icon: Heart, gradient: "from-primary to-chart-2" },
  { href: "/marcos-desenvolvimento", title: "Marcos do Desenvolvimento", desc: "O que esperar em cada idade (base OMS/CDC).", icon: Baby, gradient: "from-primary to-chart-2" },
  { href: "/glossario", title: "Glossário", desc: "Termos da neuropediatria explicados sem jargão.", icon: BookText, gradient: "from-primary to-chart-2" },
  { href: "/caa", title: "CAA · Vou Falar", desc: "Comunicação alternativa para apoiar a fala.", icon: MessageCircle, gradient: "from-primary to-chart-2" },
  { href: "/portal-familia", title: "Portal e orientações", desc: "Conteúdos para a família; documentos individuais seguem por canal seguro.", icon: FileText, gradient: "from-primary to-chart-2" },
  { href: "/brincando-e-aprendendo", title: "Brincando e Aprendendo", desc: "Jogos curtos por idade, sem registro de respostas.", icon: Gamepad2, gradient: "from-primary to-chart-2" },
  { href: "/missao-saude", title: "Missão Saúde", desc: "Três estações para conversar e brincar em família.", icon: HeartPulse, gradient: "from-primary to-chart-2" },
  { href: "/marcacao", title: "Contato e lista de espera", desc: "Fale com a recepção. O pedido não reserva horário.", icon: CalendarDays, gradient: "from-primary to-chart-2" },
];

export default function FamiliaPage() {
  // Tour dos pais: abre sozinha só na primeira visita; fechar, pular ou
  // concluir marca como vista (markParentTourSeen, dentro da tour) e ela
  // não volta a abrir — reabrir é sempre escolha da família, no botão abaixo.
  const [tourOpen, setTourOpen] = useState(false);
  const tourTriggerRef = useRef<HTMLButtonElement>(null);

  function closeTour() {
    setTourOpen(false);
    tourTriggerRef.current?.focus();
  }

  useEffect(() => {
    if (hasSeenParentTour()) return;
    const t = window.setTimeout(() => setTourOpen(true), 700);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="space-y-6 pb-10">
      <ParentTour open={tourOpen} onClose={closeTour} />
      {/* Hero */}
      <header className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/[0.08] via-card/70 to-chart-2/[0.06] p-6 shadow-sm backdrop-blur sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gradient-to-br from-primary/20 to-transparent blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-gradient-to-tr from-chart-2/15 to-transparent blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
          <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Espaço das Famílias
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Bem-vindo(a) ao <span className="text-primary">NeuroPed</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Conteúdo educativo para ajudar você a entender o desenvolvimento da sua criança e a
            acompanhar o cuidado. <strong className="font-semibold text-foreground">Não substitui</strong> a
            avaliação do seu médico — é um apoio para caminhar junto.
          </p>
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            ref={tourTriggerRef}
            data-testid="familia-rever-tour"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" /> Rever o tour do app
          </button>
          </div>
          {/* Camada Brasão (2026-12-17): a peça vertical creme recebe a
              família no cabeçalho — bloco de composição ao lado do texto,
              sem tocar na tour nem nas seções seguintes. */}
          <figure className="mt-5 w-40 shrink-0 self-center overflow-hidden rounded-2xl shadow-md ring-1 ring-black/5 sm:mt-0 sm:w-48">
            <img
              src={BRASAO.familiasClara}
              alt="Brasão do Dr. Jadson Fraga — Neurologia Infantil"
              width="640"
              height="640"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </figure>
          <figure className="m-0 shrink-0">
            <img
              src={brandAssets.photography.scrubMarinho}
              alt="Dr. Jadson Fraga de polo azul-marinho, gesticulando em conversa à mesa do consultório"
              width="720"
              height="720"
              loading="lazy"
              decoding="async"
              className="h-40 w-40 rounded-3xl object-cover object-top shadow-md ring-1 ring-primary/20 sm:h-48 sm:w-48"
            />
            <figcaption className="mt-2 max-w-40 text-center text-[11px] font-semibold text-muted-foreground sm:max-w-48">
              Dr. Jadson Fraga — o médico da sua família neste espaço
            </figcaption>
          </figure>
        </div>
      </header>

      <AreaIllustration area="familia" />

      <section aria-labelledby="family-welcome-video" className="overflow-hidden rounded-3xl border border-primary/20 bg-card p-4 shadow-sm sm:p-6">
        <div className="grid items-center gap-5 md:grid-cols-[1fr_1.15fr]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Boas-vindas em 30 segundos</p>
            <h2 id="family-welcome-video" className="mt-1.5 text-2xl font-bold text-foreground">Que bom ter você aqui!</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Conheça o Espaço das Famílias com o mascote do NeuroPed. O vídeo tem legendas e só começa quando você decidir assistir.
            </p>
            <details className="mt-3 text-sm text-muted-foreground">
              <summary className="cursor-pointer font-semibold text-primary">Ler a mensagem de boas-vindas</summary>
              <p className="mt-2 leading-relaxed">
                Oi, família! Que bom ter vocês aqui. Eu sou o mascote do doutor Jadson Fraga. Bem-vindos ao NeuroPed!
                No espaço da família, vocês encontram orientações e recursos para explorar com calma.
                Cada criança tem seu jeito de aprender, brincar e se comunicar. Por aqui, não tem pressa.
                Descubram um recurso de cada vez. Vamos começar juntos?
              </p>
            </details>
          </div>
          <video
            controls
            playsInline
            preload="none"
            aria-labelledby="family-welcome-video"
            poster="/acolhimento/boas-vindas-v1.jpg"
            width={1280}
            height={720}
            className="aspect-video w-full rounded-2xl bg-slate-950"
          >
            <source src="/acolhimento/boas-vindas-v1.mp4" type="video/mp4" />
            Seu navegador não consegue reproduzir este vídeo.
          </video>
        </div>
      </section>

      {/* Fotos profissionais (19/12/2026): retrato de terno cinza, sem
          jaleco — apresentação acolhedora do médico às famílias, em seção
          própria. Aditivo: não substitui o brasão nem a foto do cabeçalho. */}
      <section aria-labelledby="family-doctor" className="overflow-hidden rounded-3xl border border-primary/20 bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <figure className="m-0 shrink-0 self-center">
            <img
              src={brandAssets.photography.profissionalTerno}
              alt="Dr. Jadson Fraga de terno cinza, sentado e sorrindo, sem jaleco"
              width="864"
              height="1152"
              loading="lazy"
              decoding="async"
              className="h-56 w-[168px] rounded-3xl object-cover object-top shadow-md ring-1 ring-primary/20 sm:h-64 sm:w-48"
            />
            <figcaption className="mt-2 max-w-[168px] text-center text-[11px] font-semibold text-muted-foreground sm:max-w-48">
              Dr. Jadson Fraga — o médico da sua família
            </figcaption>
          </figure>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Quem cuida</p>
            <h2 id="family-doctor" className="mt-1.5 text-2xl font-bold text-foreground">O médico por trás do NeuroPed</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Neuropediatra em Petrolina, o Dr. Jadson Fraga recebe cada família com escuta,
              ciência e calma. Este espaço é a extensão desse cuidado: informação clara para
              você acompanhar o desenvolvimento da sua criança, no seu ritmo.
            </p>
            <Link
              href="/sobre"
              className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Conheça o Dr. Jadson <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Assinatura autoral: reconhecimento sem transformar o espaço em publicidade invasiva. */}
      <section aria-labelledby="author-story" className="rounded-3xl border border-primary/20 bg-card/80 p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-primary/15 to-chart-2/15 ring-1 ring-primary/15">
            <img
              src="/dr-jadson-mascot-guide.webp"
              alt="Dr. Jadson Fraga, criador do NeuroPed"
              width="256"
              height="256"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Projeto autoral</p>
            <h2 id="author-story" className="mt-1 text-lg font-bold tracking-tight text-foreground">
              Um espaço criado pelo Dr. Jadson Fraga
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              O NeuroPed reúne ciência, criatividade e experiência em neuropediatria para tornar o cuidado infantil mais compreensível para profissionais e famílias.
            </p>
          </div>
          <Link
            href="/sobre"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Conheça o autor <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Grade de atalhos */}
      <section aria-label="Conteúdo para famílias">
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {visibleInAndroidApp(LINKS, (l) => l.href).map((l) => (
            <Link key={l.href} href={l.href}>
              <div className="group flex h-full cursor-pointer flex-col gap-3 rounded-2xl border border-border/70 bg-card/90 p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${l.gradient} text-white shadow-sm ring-1 ring-white/20`}>
                  <l.icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                </div>
                <div className="flex-1">
                  <h2 className="text-base font-bold leading-tight text-foreground group-hover:text-primary">{l.title}</h2>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{l.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-primary/80 group-hover:text-primary">
                  Abrir <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Rodapé de confiança */}
      <div className="flex items-start gap-2 rounded-2xl border border-border/60 bg-muted/30 px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden="true" />
        <span>
          Em caso de urgência ou dúvida sobre a saúde da criança, procure sempre o seu médico ou
          serviço de saúde. Este espaço é informativo e educativo.
        </span>
      </div>
    </div>
  );
}
