import { useState } from "react";
import { Award, Calendar, ChevronLeft, ChevronRight, Mail, MapPin, Phone, Shield, Sparkles, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PUBLIC_IDENTITY } from "@shared/public-identity";
import { drJadsonMasterShieldLogo } from "@/assets/drJadsonMasterShieldLogo";
import { drJadsonSignatureDecorative } from "@/assets/drJadsonSignatureDecorative";
import { BRASAO } from "@/lib/brasaoAssets";
import neuralAbstractImg from "@assets/images/neural-abstract.webp";
import drSelfie from "@assets/images/dr-jadson-selfie.jpeg";
import drArte from "@assets/images/dr-jadson-arte.jpeg";
import drLogoSuper from "@assets/images/dr-jadson-logo-super.jpeg";
import { brandAssets } from "@/components/BrandAssets";

const photos = [
  // Fotos exatas enviadas e aprovadas pelo Dr. Jadson em 13/12/2026 primeiro
  // (a do retrato sentado foi apontada como a mais realista); depois as fotos
  // profissionais aprovadas em 12/12/2026; acervo existente integral depois.
  { src: brandAssets.photography.exataRetrato, alt: "Dr. Jadson Fraga sentado à mesa do consultório, sorrindo", caption: "Dr. Jadson Fraga — neuropediatra" },
  { src: brandAssets.photography.exataEscrevendo, alt: "Dr. Jadson Fraga escrevendo no caderno à mesa do consultório", caption: "No consultório — registro e escuta" },
  { src: brandAssets.photography.exataEmPe, alt: "Dr. Jadson Fraga em pé no consultório, de blazer", caption: "NeuroPed SDG — apresentação" },
  { src: brandAssets.photography.exataBracosCruzados, alt: "Dr. Jadson Fraga de braços cruzados à mesa do consultório", caption: "No consultório" },
  { src: brandAssets.photography.sobreDiplomas, alt: "Dr. Jadson Fraga em pé no consultório, com diplomas e certificados emoldurados ao fundo", caption: "Formação e credibilidade — os diplomas no consultório" },
  { src: brandAssets.photography.retratoCinza, alt: "Dr. Jadson Fraga de blazer cinza sentado à mesa do consultório, sorrindo", caption: "Dr. Jadson Fraga — retrato" },
  { src: brandAssets.photography.livroBege, alt: "Dr. Jadson Fraga de blazer bege segurando um livro no consultório", caption: "Estudo, método e conhecimento" },
  { src: brandAssets.photography.escrevendoMarinho, alt: "Dr. Jadson Fraga de blazer azul-marinho escrevendo no caderno à mesa do consultório", caption: "Registro clínico — documentos e laudos" },
  { src: brandAssets.photography.retratoEditorial, alt: "Dr. Jadson Fraga de jaleco branco em retrato editorial", caption: "Dr. Jadson Fraga — neuropediatra" },
  { src: brandAssets.photography.corredorCapa, alt: "Dr. Jadson Fraga de jaleco vermelho com capa no corredor da clínica", caption: "NeuroPed SDG — apresentação" },
  { src: brandAssets.photography.consultorioCapa, alt: "Dr. Jadson Fraga de jaleco vermelho com capa no consultório", caption: "No consultório" },
  { src: brandAssets.photography.selfieBrinquedos, alt: "Dr. Jadson Fraga sorrindo junto à mesa com brinquedos", caption: "Atendimento lúdico, perto da criança" },
  { src: brandAssets.photography.consultorioExecutivo, alt: "Dr. Jadson Fraga de blazer sentado à mesa do consultório", caption: "No consultório — escuta e ciência" },
  { src: brandAssets.photography.recepcaoLogo, alt: "Dr. Jadson Fraga na recepção da clínica, com o logo ao fundo", caption: "NeuroPed SDG — recepção" },
  { src: brandAssets.photography.ultraConsultorio, alt: "Dr. Jadson Fraga escrevendo no caderno à mesa do consultório", caption: "Registro e escuta — consultório" },
  { src: brandAssets.photography.ultraMesa, alt: "Dr. Jadson Fraga sentado à mesa do consultório, braços cruzados sobre a mesa", caption: "À mesa — consultório" },
  { src: brandAssets.photography.ultraEmPe, alt: "Dr. Jadson Fraga de pé junto à mesa do consultório", caption: "No consultório — de pé" },
  { src: brandAssets.photography.ultraRetrato, alt: "Dr. Jadson Fraga sentado à mesa do consultório, mãos entrelaçadas", caption: "Dr. Jadson Fraga — retrato no consultório" },
  { src: brandAssets.photography.consultorioRealista, alt: "Dr. Jadson Fraga de blazer azul-marinho sentado à mesa do consultório, sorrindo", caption: "Dr. Jadson Fraga — no consultório" },
  { src: drLogoSuper, alt: "Mascote SuperNeuroPed — arte original", caption: "SuperNeuroPed — o mascote original do app" },
  { src: drSelfie, alt: "Dr. Jadson Fraga", caption: "Dr. Jadson Fraga Araújo Júnior" },
  { src: drArte, alt: "Dr. Jadson — Arte", caption: "Além da medicina — arte e criatividade" },
];

function PhotoCarousel() {
  const [current, setCurrent] = useState(0);
  const prev = () => setCurrent((c) => (c === 0 ? photos.length - 1 : c - 1));
  const next = () => setCurrent((c) => (c === photos.length - 1 ? 0 : c + 1));

  return (
    <div className="group relative">
      {/* Camada C3 (2026-12-18): o carrossel é a foto principal da página
          e adota a variante hero do sistema fotográfico (moldura única). */}
      <div className="asset-proportion-box cover-soft np-photo-frame np-photo-frame--hero aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
        <img
          src={photos[current].src}
          alt={photos[current].alt}
          loading="lazy"
          decoding="async"
          className="no-zoom-media h-full w-full transition-all duration-500"
        />
        <div className="text-overlay-safe np-photo-caption-bar absolute bottom-0 inset-x-0 p-4">
          <p className="text-sm font-medium text-white">{photos[current].caption}</p>
        </div>
      </div>
      <button
        onClick={prev}
        aria-label="Foto anterior"
        className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        onClick={next}
        aria-label="Próxima foto"
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
      <div className="mt-3 flex flex-wrap justify-center">
        {photos.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrent(i)}
            aria-label={`Ir para a foto ${i + 1}`}
            className="inline-flex h-7 min-w-7 items-center justify-center"
          >
            <span aria-hidden="true" className={`h-1.5 rounded-full transition-all ${i === current ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SobrePage() {
  return (
    <div className="proportion-safe-page space-y-8 pb-12">
      <div className="relative overflow-hidden rounded-3xl">
        <img src={neuralAbstractImg} alt="" className="h-56 w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        <div className="absolute bottom-0 inset-x-0 flex items-end gap-4 p-6">
          <div className="asset-proportion-box h-20 w-20 flex-shrink-0 overflow-hidden rounded-2xl border-4 border-background bg-white shadow-2xl">
            <img src={drJadsonMasterShieldLogo} alt="Dr. Jadson Fraga" className="no-zoom-media h-full w-full object-contain" />
          </div>
          <div className="min-w-0">
            <Badge className="mb-1 max-w-full whitespace-normal border-amber-500/30 bg-amber-500/20 text-amber-600 dark:text-amber-400">
              <Star className="mr-1 h-3 w-3" /> Neuropediatria infantil em Petrolina
            </Badge>
            <h1 className="text-xl font-bold text-foreground">{PUBLIC_IDENTITY.doctorName}</h1>
          </div>
        </div>
      </div>

      <Card className="overflow-hidden border-primary/20 shadow-lg">
        <div className="h-1.5 bg-gradient-to-r from-primary via-chart-2 to-primary" />
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-col items-center gap-5 sm:flex-row">
            {/* Camada C3: o retrato adota a variante portrait do sistema
                fotográfico — foco mais alto, onde fica o rosto. */}
            <div className="asset-proportion-box cover-soft np-photo-frame np-photo-frame--portrait h-28 w-28 flex-shrink-0 overflow-hidden rounded-2xl bg-muted">
              <img src={brandAssets.photography.capaJalecoEscudo} alt="Dr. Jadson Fraga de jaleco com o escudo NeuroPed SDG, segurando um martelo de reflexos" className="no-zoom-media h-full w-full" />
            </div>
            <div className="space-y-1.5 text-center sm:text-left">
              <h2 className="text-lg font-bold text-foreground">{PUBLIC_IDENTITY.specialty}</h2>
              <p className="text-xs font-semibold text-muted-foreground">{PUBLIC_IDENTITY.clinicName} · {PUBLIC_IDENTITY.credentials}</p>
              <p className="text-sm font-semibold text-primary">O SuperNeuroPed</p>
              <p className="text-xs italic text-muted-foreground">“Cada criança é um universo. Meu papel é decifrar esse universo com ciência, empatia e respeito.”</p>
            </div>
          </div>

          {/* Assinatura apenas decorativa, em baixa resolução: identidade
              visual da página, nunca assinatura de documento. */}
          <figure className="m-0 space-y-1 text-center sm:text-left">
            <img
              src={drJadsonSignatureDecorative}
              alt=""
              aria-hidden="true"
              draggable={false}
              loading="lazy"
              decoding="async"
              className="no-zoom-media np-signature-decorative pointer-events-none mx-auto w-full max-w-[320px] select-none rounded-lg sm:mx-0"
            />
            <figcaption className="text-[10px] text-muted-foreground">
              Assinatura decorativa, sem validade para documentos.
            </figcaption>
          </figure>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-2 rounded-xl border border-primary/10 bg-primary/5 p-3">
              <Shield className="h-4 w-4 text-primary" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">CRM-PE</p>
                <p className="text-sm font-bold text-foreground">{PUBLIC_IDENTITY.crm.replace("CRM-PE ", "")}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/10 bg-amber-500/5 p-3">
              <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">RQE</p>
                <p className="text-sm font-bold text-foreground">{PUBLIC_IDENTITY.rqe.replace("RQE ", "")}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fotos profissionais (19/12/2026): retrato de jaleco branco com o
          laço do autismo no bolso — retrato de credibilidade clínica logo
          após o cartão de credenciais. Aditivo: não substitui o retrato do
          cartão, a assinatura decorativa nem a placa do brasão. */}
      <figure className="m-0 mx-auto w-full max-w-sm overflow-hidden rounded-3xl border border-primary/20 bg-card shadow-lg">
        <div className="asset-proportion-box cover-soft np-photo-frame np-photo-frame--portrait aspect-[3/4] overflow-hidden bg-muted">
          <img
            src={brandAssets.photography.profissionalJaleco}
            alt="Dr. Jadson Fraga de jaleco branco, com o laço colorido do autismo no bolso, de braços cruzados"
            width="864"
            height="1152"
            loading="lazy"
            decoding="async"
            className="no-zoom-media h-full w-full"
          />
        </div>
        <figcaption className="px-4 py-3 text-center text-xs text-muted-foreground">
          Dr. Jadson Fraga — neuropediatra · NeuroPed SDG, Petrolina-PE
        </figcaption>
      </figure>

      {/* Camada Brasão (2026-12-17): placa institucional creme com moldura
          dourada logo após o cartão de credenciais (CRM/RQE) — a seção de
          credibilidade da página, sem competir com o herói nem com a
          assinatura decorativa do cartão principal. */}
      <figure className="overflow-hidden rounded-3xl border border-amber-500/20 shadow-lg">
        <img
          src={BRASAO.largoCreme}
          alt="Placa institucional do Dr. Jadson Fraga — Neurologia Infantil"
          width="960"
          height="540"
          loading="lazy"
          decoding="async"
          className="w-full object-cover"
        />
      </figure>

      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Sparkles className="h-4 w-4 text-amber-500" />
          Consultório e bastidores
        </h2>
        <PhotoCarousel />
      </div>

      {/* Todas as gerações de mascotes do app, lado a lado: o acervo é parte
          da identidade e permanece integral dentro do produto. */}
      <Card className="overflow-hidden border-primary/20 shadow-lg">
        <div className="h-1.5 bg-gradient-to-r from-chart-2 via-primary to-chart-2" />
        <CardContent className="space-y-4 p-6">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <Star className="h-4 w-4 text-chart-2" />
              Mascotes do NeuroPed
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Cada era do app deixou um personagem. Todos continuam em casa: o acervo aparece
              em cameos pelas páginas e o próprio Dr. Jadson, em desenho, guia a jornada atual.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <figure className="m-0 space-y-2 rounded-2xl border border-primary/15 bg-primary/[0.04] p-4 text-center">
              <div className="asset-proportion-box mx-auto h-28 w-28 overflow-hidden rounded-2xl bg-white/60 dark:bg-white/[0.06]">
                <img
                  src="/dr-jadson-mascot-guide.webp"
                  alt="Dr. Jadson Fraga em desenho, guia atual do NeuroPed"
                  loading="lazy"
                  decoding="async"
                  className="no-zoom-media h-full w-full object-contain"
                />
              </div>
              <figcaption className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">Dr. Jadson</p>
                <p className="text-[11px] leading-snug text-muted-foreground">Guia atual do NeuroPed — o próprio Dr. Jadson em desenho.</p>
              </figcaption>
            </figure>
            <figure className="m-0 space-y-2 rounded-2xl border border-border bg-muted/30 p-4 text-center">
              <div className="asset-proportion-box mx-auto h-28 w-28 overflow-hidden rounded-2xl bg-white/60 dark:bg-white/[0.06]">
                <img
                  src="/neuroped-mascot-premium.webp"
                  alt="Nino, mascote cerebral do NeuroPed, de jaleco e escudo"
                  loading="lazy"
                  decoding="async"
                  className="no-zoom-media h-full w-full object-contain"
                />
              </div>
              <figcaption className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">Nino</p>
                <p className="text-[11px] leading-snug text-muted-foreground">Guia anterior — hoje revezando no acervo em cameo.</p>
              </figcaption>
            </figure>
            <figure className="m-0 space-y-2 rounded-2xl border border-chart-2/15 bg-chart-2/[0.04] p-4 text-center">
              <div className="asset-proportion-box mx-auto h-28 w-28 overflow-hidden rounded-2xl bg-muted">
                <img
                  src={drLogoSuper}
                  alt="SuperNeuroPed, o mascote original do aplicativo"
                  loading="lazy"
                  decoding="async"
                  className="no-zoom-media h-full w-full object-cover object-top"
                />
              </div>
              <figcaption className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">SuperNeuroPed</p>
                <p className="text-[11px] leading-snug text-muted-foreground">O mascote original — herói da primeira era do app.</p>
              </figcaption>
            </figure>
            <figure className="m-0 space-y-2 rounded-2xl border border-amber-500/15 bg-amber-500/[0.04] p-4 text-center">
              <div className="asset-proportion-box mx-auto h-28 w-28 overflow-hidden rounded-2xl bg-muted">
                <img
                  src={drArte}
                  alt="Arte comemorativa do Dr. Jadson"
                  loading="lazy"
                  decoding="async"
                  className="no-zoom-media h-full w-full object-cover"
                />
              </div>
              <figcaption className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">Acervo em cameo</p>
                <p className="text-[11px] leading-snug text-muted-foreground">Sete artes históricas — incluindo o Nino — revezam no canto das páginas.</p>
              </figcaption>
            </figure>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-emerald-500/20 shadow-lg">
        <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-teal-500" />
        <CardContent className="space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
            <Phone className="h-4 w-4 text-emerald-600" />
            Agendamento e contato
          </h2>

          <div className="grid gap-3">
            <div className="space-y-2 rounded-xl border bg-muted/50 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                <span className="min-w-0 text-sm font-bold text-foreground">{PUBLIC_IDENTITY.clinicName} · {PUBLIC_IDENTITY.cityLine}</span>
                <Badge variant="outline" className="text-[10px]">Principal</Badge>
              </div>
              <p className="pl-6 text-xs text-muted-foreground">{PUBLIC_IDENTITY.addressLine}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a href={PUBLIC_IDENTITY.phoneHref}>
              <Button variant="outline" className="w-full gap-2">
                <Phone className="h-4 w-4" /> Ligar
              </Button>
            </a>
            <a href={PUBLIC_IDENTITY.emailHref}>
              <Button variant="outline" className="w-full gap-2">
                <Mail className="h-4 w-4" /> E-mail
              </Button>
            </a>
          </div>
          <address className="not-italic rounded-xl border border-border/70 bg-muted/30 p-4 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">{PUBLIC_IDENTITY.clinicName} · {PUBLIC_IDENTITY.doctorName} · {PUBLIC_IDENTITY.credentials}</p>
            <p>{PUBLIC_IDENTITY.addressLine}</p>
            <p>Telefone: <a className="underline underline-offset-2" href={PUBLIC_IDENTITY.phoneHref}>{PUBLIC_IDENTITY.phoneDisplay}</a></p>
            <p>WhatsApp da recepção: <a className="underline underline-offset-2" href={PUBLIC_IDENTITY.whatsappHref} target="_blank" rel="noopener noreferrer">{PUBLIC_IDENTITY.whatsappDisplay}</a></p>
            <p>E-mail: <a className="underline underline-offset-2" href={PUBLIC_IDENTITY.emailHref}>{PUBLIC_IDENTITY.email}</a></p>
            <p>Instagram: <a className="underline underline-offset-2" href={PUBLIC_IDENTITY.instagramHref} target="_blank" rel="noopener noreferrer">{PUBLIC_IDENTITY.instagramHandle}</a></p>
            <p className="mt-2">Agendamento exclusivamente pela recepção, pelo WhatsApp da clínica.</p>
          </address>

          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" /> Dados institucionais revisados para uso público no NeuroPed.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
