import {
  ArrowRight,
  BadgeCheck,
  BrainCircuit,
  CalendarClock,
  Copy,
  Mail,
  MapPin,
  Phone,
  Share2,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mascote } from "@/components/Mascote";
import { PUBLIC_IDENTITY } from "@shared/public-identity";
import { drJadsonMasterShieldLogo } from "@/assets/drJadsonMasterShieldLogo";
import { useToast } from "@/hooks/use-toast";

const focusAreas = [
  { title: "Neurodesenvolvimento", text: "Avaliação do desenvolvimento, da aprendizagem e da funcionalidade em cada etapa da infância e da adolescência." },
  { title: "TEA e TDAH", text: "Investigação multidimensional, com história clínica, contexto familiar e escolar e exame neuropediátrico." },
  { title: "Epilepsia", text: "Avaliação e acompanhamento clínico de crises e episódios paroxísticos, com orientação à família." },
  { title: "Linguagem e aprendizagem", text: "Sinais de linguagem, leitura, escrita e desempenho escolar interpretados no contexto da criança." },
  { title: "Altas habilidades", text: "Reconhecimento de potencialidades e necessidades específicas, sem rótulos apressados." },
  { title: "Orientação às famílias", text: "Conduta explicada em linguagem clara, com próximos passos combinados com a família." },
];

export default function ServicosClinicaPage() {
  const { toast } = useToast();
  const shareUrl = typeof window !== "undefined"
    ? `${window.location.origin}${window.location.pathname}#/servicos-clinica`
    : "https://neuroped.pages.dev/#/servicos-clinica";
  const shareText = `Conheça o NeuroPed e o trabalho do ${PUBLIC_IDENTITY.clinicName}: escuta clínica, ciência e cuidado responsável. Agendamento exclusivamente pela recepção.`;

  async function sharePage() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `NeuroPed · ${PUBLIC_IDENTITY.clinicName}`, text: shareText, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      toast({ title: "Link copiado", description: "Você já pode compartilhar a apresentação." });
    } catch {
      toast({ title: "Compartilhamento cancelado", description: "O conteúdo continua disponível pelo link desta página." });
    }
  }

  async function copyPageLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ title: "Link copiado", description: "A página institucional foi copiada para a área de transferência." });
    } catch {
      toast({ title: "Não foi possível copiar o link", variant: "destructive" });
    }
  }

  return (
    <div className="proportion-safe-page space-y-7 pb-12" data-testid="servicos-clinica-page">
      <section className="relative overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-br from-primary/[0.12] via-card to-chart-2/[0.12] p-5 shadow-[0_26px_70px_-40px_hsl(var(--primary)/0.75)] sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-chart-2/15 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="gap-1.5 border-primary/25 bg-primary/10 text-primary hover:bg-primary/15">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> {PUBLIC_IDENTITY.clinicName}
              </Badge>
              <Badge variant="outline" className="border-chart-2/30 bg-chart-2/10 text-chart-2">Conheça o trabalho</Badge>
            </div>
            <div className="space-y-3">
              <h1 className="max-w-3xl text-3xl font-black tracking-tight text-foreground sm:text-4xl">Serviços que aproximam a avaliação da vida real.</h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Uma apresentação institucional do trabalho realizado no {PUBLIC_IDENTITY.clinicName}, com escuta clínica e cuidado para investigar sinais e sintomas com responsabilidade. {PUBLIC_IDENTITY.doctorName} · {PUBLIC_IDENTITY.specialty} · {PUBLIC_IDENTITY.credentials}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a href={PUBLIC_IDENTITY.whatsappHref} target="_blank" rel="noopener noreferrer">
                <Button className="gap-2 rounded-xl bg-gradient-to-r from-primary to-chart-2 shadow-lg shadow-primary/20">
                  <Phone className="h-4 w-4" aria-hidden="true" /> WhatsApp da recepção
                </Button>
              </a>
              <Link href="/sobre">
                <Button variant="outline" className="gap-2 rounded-xl border-primary/25 bg-card/70">
                  Conhecer o Dr. Jadson <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>
            <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
              Esta página é informativa. A indicação, interpretação e conduta pertencem à consulta e à equipe habilitada; nenhum serviço descrito aqui substitui avaliação clínica individual.
            </p>
          </div>
          <Mascote contexto="home" size="lg" fala="Tecnologia só faz sentido quando ajuda a compreender melhor cada criança e cada família." className="hidden lg:flex" />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Pilares do NeuroPed SDG">
        {[
          { icon: Stethoscope, title: "Escuta clínica", text: "História, contexto e funcionalidade vêm antes de qualquer resultado." },
          { icon: BrainCircuit, title: "Tecnologia com critério", text: "Escalas e registros organizam hipóteses; não substituem o raciocínio clínico." },
          { icon: BadgeCheck, title: "Autoria e cuidado", text: "Conteúdo e fluxos do NeuroPed são desenvolvidos no trabalho autoral do NeuroPed SDG." },
        ].map(({ icon: Icon, title, text }) => (
          <Card key={title} className="border-primary/15 bg-card/80 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
            <CardContent className="space-y-3 p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <h2 className="font-bold text-foreground">{title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="space-y-4" aria-label="Áreas de atuação">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-foreground">Áreas de atuação</h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            A consulta neuropediátrica integra história, exame e contexto. Nenhuma área abaixo é um exame isolado nem substitui a avaliação individual.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {focusAreas.map(({ title, text }) => (
            <Card key={title} className="border-primary/15 bg-card/80 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
              <CardContent className="space-y-2 p-5">
                <h3 className="font-bold text-foreground">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1fr_0.85fr]">
        <Card className="border-primary/15 shadow-sm">
          <CardHeader className="p-5 sm:p-6">
            <CardTitle className="flex items-center gap-2 text-lg"><CalendarClock className="h-5 w-5 text-primary" /> Como entrar em contato</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5 pt-0 sm:p-6 sm:pt-0">
            <p className="text-sm leading-relaxed text-muted-foreground">O agendamento é feito exclusivamente pela recepção. Fale com a equipe pelo WhatsApp da clínica para marcar, remarcar ou tirar dúvidas.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <a href={PUBLIC_IDENTITY.whatsappHref} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl border border-primary/15 bg-primary/[0.04] p-3 transition hover:-translate-y-0.5 hover:shadow-md"><Phone className="h-4 w-4 text-primary" aria-hidden="true" /><span><strong className="block text-sm text-foreground">WhatsApp da recepção</strong><span className="text-xs text-muted-foreground">{PUBLIC_IDENTITY.whatsappDisplay}</span></span></a>
              <a href={PUBLIC_IDENTITY.emailHref} className="flex items-center gap-3 rounded-xl border border-primary/15 bg-primary/[0.04] p-3 transition hover:-translate-y-0.5 hover:shadow-md"><Mail className="h-4 w-4 text-primary" aria-hidden="true" /><span><strong className="block text-sm text-foreground">E-mail</strong><span className="text-xs text-muted-foreground">{PUBLIC_IDENTITY.email}</span></span></a>
            </div>
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> {PUBLIC_IDENTITY.addressLine}</p>
            <Link href="/sobre"><Button variant="outline" className="gap-2 rounded-xl">Ver apresentação profissional <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button></Link>
          </CardContent>
        </Card>
        <Card className="border-chart-2/20 bg-gradient-to-br from-chart-2/[0.09] to-primary/[0.06] shadow-sm">
          <CardContent className="flex h-full flex-col justify-between gap-5 p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <img src={drJadsonMasterShieldLogo} alt="Marca do Dr. Jadson Fraga" className="h-16 w-16 object-contain" />
              <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Presença profissional</p><h2 className="mt-1 text-lg font-bold text-foreground">Ciência, autoria e cuidado em um só lugar.</h2></div>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">O NeuroPed é um projeto autoral desenvolvido a partir da prática do {PUBLIC_IDENTITY.clinicName}. Instagram oficial: {PUBLIC_IDENTITY.instagramHandle}.</p>
            <Link href="/sobre-neuroped"><Button className="w-fit gap-2 rounded-xl bg-gradient-to-r from-primary to-chart-2">Conhecer a história do NeuroPed <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button></Link>
          </CardContent>
        </Card>
      </section>

      <Card className="border-primary/15 bg-gradient-to-r from-primary/[0.07] via-card to-chart-2/[0.07] shadow-sm">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Share2 className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <h2 className="font-bold text-foreground">Divulgação responsável</h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">Compartilhe esta apresentação com famílias, profissionais e parceiros. O conteúdo é informativo, gratuito e não substitui consulta.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" className="gap-2 rounded-xl" onClick={sharePage}><Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Compartilhar</Button>
            <Button type="button" size="sm" variant="outline" className="gap-2 rounded-xl" onClick={copyPageLink}><Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copiar link</Button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`} target="_blank" rel="noreferrer">
              <Button type="button" size="sm" variant="outline" className="rounded-xl border-emerald-500/30 text-emerald-700 hover:bg-emerald-500/10">WhatsApp</Button>
            </a>
            <a href={`mailto:?subject=${encodeURIComponent(`NeuroPed · ${PUBLIC_IDENTITY.clinicName}`)}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`}>
              <Button type="button" size="sm" variant="outline" className="rounded-xl">E-mail</Button>
            </a>
          </div>
        </CardContent>
      </Card>

      <footer className="space-y-2 border-t border-border pt-5 text-[11px] leading-relaxed text-muted-foreground">
        <p>Conteúdo institucional do {PUBLIC_IDENTITY.clinicName} · {PUBLIC_IDENTITY.doctorName} · {PUBLIC_IDENTITY.specialty} · {PUBLIC_IDENTITY.credentials}. O NeuroPed não substitui consulta, diagnóstico, prescrição ou atendimento de urgência.</p>
        <p>{PUBLIC_IDENTITY.addressLine} · WhatsApp da recepção: {PUBLIC_IDENTITY.whatsappDisplay} · Instagram: {PUBLIC_IDENTITY.instagramHandle}</p>
      </footer>
    </div>
  );
}
