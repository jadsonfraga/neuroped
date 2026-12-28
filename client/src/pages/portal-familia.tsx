import { lazy, Suspense, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/VisualStates";
import { PremiumVisualPanel } from "@/components/PremiumVisualPanel";
import { brandAssets } from "@/components/BrandAssets";
import { RECEPTION_PHONE_DISPLAY } from "@/components/PublicBookingFallback";
import { planoFamiliaEnabled } from "@/features/familia-plano/flag";

// Lacunas 3, 20 e 18 (VITE_PLANO_FAMILIA desligada por padrão): só carrega com a flag.
const PlanoDaFamilia = lazy(() => import("@/features/familia-plano/PlanoDaFamilia"));
import {
  BookOpen,
  Calendar,
  ClipboardList,
  Eye,
  FileText,
  HeartHandshake,
  Info,
  KeyRound,
  Link2,
  Lock,
  LogIn,
  MessageCircle,
  Newspaper,
  Puzzle,
  ShieldCheck,
} from "lucide-react";
import { visibleInAndroidApp } from "@/lib/androidApp";

interface FamilyDocument {
  id: string;
  patient_id: string;
  type: string;
  title: string;
  content: string | null;
  is_family_visible: 1;
  created_at: string;
}

function fmtDate(d: string | undefined): string {
  if (!d) return "—";
  try {
    return format(new Date(d), "dd/MM/yyyy");
  } catch {
    return "—";
  }
}

const DOC_TYPE_LABELS: Record<string, string> = {
  laudo: "Laudo",
  relatorio: "Relatório",
  encaminhamento: "Encaminhamento",
  prescricao: "Prescrição",
  atestado: "Atestado",
  orientacao: "Orientação",
};

// Camada A3 (2026-12-17): selos por tipo de documento na paleta assinatura
// (teal/vinho/marinho/dourado/terracota dos tokens), sem arco-íris Tailwind.
const DOC_TYPE_COLORS: Record<string, string> = {
  laudo: "bg-chart-2/10 text-chart-2 dark:bg-chart-2/20",
  relatorio: "bg-chart-3/10 text-chart-3 dark:bg-chart-3/20",
  encaminhamento: "bg-chart-5/10 text-chart-5 dark:bg-chart-5/20",
  prescricao: "bg-primary/10 text-primary dark:bg-primary/20",
  atestado: "bg-muted text-muted-foreground dark:bg-muted/60",
  orientacao: "bg-chart-4/10 text-chart-4 dark:bg-chart-4/20",
};

// Dossiê 11/12/2026 (P1): o Portal não dizia como a família entra. Não existe
// login de família — o acesso a conteúdo individual é sempre pelo link seguro
// que a clínica gera na ficha do paciente (portal.html#token=…, com validade,
// limite de aberturas e consentimento LGPD). Este bloco deixa os três caminhos
// explícitos sem criar credencial nova.
const FAMILY_NEW_LINK_WHATSAPP_URL =
  "https://wa.me/5587991097371?text=" +
  encodeURIComponent("Olá, preciso de um novo link do Portal da Família.");

const parentResources = [
  {
    href: "/portal-familia/alfabetizacao",
    title: "Do som à leitura",
    description: "Brincadeiras com sons, letras e palavras para fazer em família. Sem login ou registro de dados.",
    icon: BookOpen,
  },
  {
    href: "/portal-familia/brincamente",
    title: "BrincaMente",
    description: "Brincadeiras liberadas pela equipe para a sua criança, com guia do adulto e registro da família. Requer o acesso da família entregue pela clínica.",
    icon: Puzzle,
  },
  {
    href: "/portal-familia/inventario-tea",
    title: "Inventário TEA",
    description: "Perguntas abertas pela equipe para a família contar, com exemplos da rotina, como a criança é no dia a dia. Requer o acesso da família entregue pela clínica.",
    icon: ClipboardList,
  },
  {
    href: "/orientacao-parental",
    title: "Orientação parental",
    description: "Rotina, escola, sono, linguagem, comportamento e sinais de alerta por tema.",
    icon: HeartHandshake,
  },
  {
    href: "/portal-familia/novidades",
    title: "Novidades e artigos",
    description: "Conteúdo educativo geral para famílias, sem dados de prontuário.",
    icon: Newspaper,
  },
  {
    href: "/caa",
    title: "CAA · Vou Falar",
    description: "Comunicação alternativa e aumentativa para apoio familiar e terapêutico.",
    icon: MessageCircle,
  },
  {
    href: "/marcos-desenvolvimento",
    title: "Marcos do desenvolvimento",
    description: "Informação educativa sobre marcos e sinais de alerta por idade.",
    icon: BookOpen,
  },
  {
    href: "/portal-familia/acesso",
    title: "Política de acesso",
    description: "Entenda o que é livre, o que é protegido e o que exige liberação médica.",
    icon: KeyRound,
  },
];

export default function PortalFamiliaPage() {
  const { accessMode, isAuthenticated } = useAuth();
  const [patientId, setPatientId] = useState("");
  const [inputValue, setInputValue] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ID de paciente nunca é credencial familiar. A consulta só existe como
  // demonstração local fictícia ou prévia de um profissional autenticado.
  // Em LIVE a prévia legada (/api/documents, tabelas *_demo por dono) fica
  // desligada: documentos para a família são liberados na ficha do paciente,
  // pelo painel do Portal da família vinculado à clínica.
  const canPreviewDocuments = accessMode === "local";
  const liveProfessional = accessMode === "remote" && isAuthenticated;

  const {
    data: documents = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<FamilyDocument[]>({
    queryKey: [`/api/documents?patient_id=${patientId}&family_only=true`],
    enabled: canPreviewDocuments && !!patientId,
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/documents?patient_id=${patientId}&family_only=true`,
      );
      if (!res.ok) throw new Error("Erro ao buscar documentos.");
      const data = await res.json();
      // A API retorna { data: [...] }; aceita 'documents' e array puro por robustez.
      const list = Array.isArray(data) ? data : (data.data ?? data.documents ?? []);
      return list.filter(
        (d: any) => d.is_family_visible === 1 || d.is_family_visible === true,
      );
    },
  });

  function handleSearch() {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    setPatientId(trimmed);
  }

  return (
    <div className="proportion-safe-page mx-auto max-w-5xl space-y-7 py-4">
      <PremiumVisualPanel
        src={brandAssets.illustrations.childDevelopment}
        badge="Portal da família"
        title="Apoio claro para a rotina, a escola e os próximos passos."
        subtitle="Orientações educativas ficam acessíveis às famílias; documentos individuais continuam protegidos e só aparecem quando houver liberação adequada."
        className="min-h-48"
        headingLevel="h1"
        portrait="familia"
        action={(
          <Button asChild className="min-h-11">
            <Link href="/area-familia" data-testid="portal-familia-hero-entrar">
              Entrar na área da família
              <LogIn className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        )}
      />

      <div className="flex items-start gap-3 rounded-[1.4rem] border border-primary/15 bg-primary/[0.035] p-4 shadow-sm sm:p-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/10">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="max-w-3xl space-y-1.5">
          <p className="text-sm font-semibold text-foreground">Área segura para famílias</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Aqui ficam psicoeducação, orientações para o dia a dia, materiais escolares e documentos expressamente liberados. Prontuário e informações clínicas sensíveis permanecem fora da área aberta.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            O ID do paciente nunca funciona como senha. O acesso a documentos individuais exige autenticação própria ou um canal seguro autorizado.
          </p>
        </div>
      </div>

      <section
        className="rounded-[1.4rem] border border-border/70 bg-card/95 p-4 shadow-sm sm:p-5"
        aria-labelledby="family-access-title"
        data-testid="portal-familia-como-acessar"
      >
        <h2 id="family-access-title" className="text-base font-semibold text-foreground">
          Como acessar
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5 rounded-xl border border-border/60 p-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Link2 className="h-4 w-4 text-primary" aria-hidden="true" /> Recebi o link da clínica
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Abra pelo link da mensagem que a clínica enviou. Ele é pessoal, tem prazo de validade e não precisa de senha. Se a clínica entregou login e código na consulta, use o botão no topo desta página.
            </p>
          </div>
          <div className="space-y-1.5 rounded-xl border border-border/60 p-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" /> Link expirou ou não chegou
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Peça um novo link à recepção pelo WhatsApp {RECEPTION_PHONE_DISPLAY}.
            </p>
            <a
              href={FAMILY_NEW_LINK_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-primary underline-offset-2 hover:underline"
              data-testid="portal-familia-novo-link"
            >
              Pedir novo link
            </a>
          </div>
          <div className="space-y-1.5 rounded-xl border border-border/60 p-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <LogIn className="h-4 w-4 text-primary" aria-hidden="true" /> Sou da equipe da clínica
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Profissionais entram com a conta da clínica para liberar documentos na ficha do paciente.
            </p>
            {isAuthenticated ? (
              <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-primary" data-testid="portal-familia-area-profissional">
                Ir para a área profissional
              </Link>
            ) : (
              <Link href="/login" className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-primary" data-testid="portal-familia-entrar">
                Entrar
              </Link>
            )}
          </div>
        </div>
      </section>

      {planoFamiliaEnabled(import.meta.env?.VITE_PLANO_FAMILIA) && (
        <Suspense fallback={null}>
          <PlanoDaFamilia />
        </Suspense>
      )}

      <section className="space-y-3" aria-labelledby="family-resources-title">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
            Para o dia a dia
          </p>
          <h2
            id="family-resources-title"
            className="mt-1 text-xl font-semibold tracking-tight text-foreground"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Orientações e recursos
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Acesse diretamente o conteúdo mais útil para acompanhar desenvolvimento, comunicação e rotina.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleInAndroidApp(parentResources, (r) => r.href).map((resource) => {
            const Icon = resource.icon;
            return (
              <Link key={resource.href} href={resource.href}>
                <Card className="h-full cursor-pointer border-border/70 bg-card/90 transition-colors hover:border-primary/30">
                  <CardContent className="flex items-start gap-3 p-4 sm:p-5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/10">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground">{resource.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{resource.description}</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      <Card className="border-border/70 bg-card/95">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            Documentos individuais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
          {!canPreviewDocuments ? (
            <div
              className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground"
              role="status"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span data-testid={liveProfessional ? "portal-live-preview-blocked" : undefined}>
                {liveProfessional
                  ? "A prévia por código não funciona com a sua conta aberta. Para liberar ou revisar documentos da família, abra a ficha do paciente e use o painel Portal da família."
                  : "Por segurança, esta instalação não abre documentos usando ID, data de nascimento ou sobrenome. Solicite o documento pelo canal seguro informado pelo consultório."}
              </span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {accessMode === "local"
                    ? "Demonstração com dados fictícios: use demo-001."
                    : "Prévia profissional autenticada: informe o ID interno do paciente."}
                </span>
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder={accessMode === "local" ? "ID fictício (ex.: demo-001)" : "ID interno do paciente"}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSearch();
                  }}
                  className="h-10 flex-1"
                  aria-label="ID interno do paciente para prévia"
                  data-testid="input-family-access-code"
                />
                <Button
                  onClick={handleSearch}
                  disabled={!inputValue.trim()}
                  className="h-10 gap-2"
                  data-testid="button-search-documents"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" /> Visualizar
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {patientId && (
        <>
          {isLoading && <LoadingState rows={3} label="Buscando documentos..." />}
          {isError && (
            <ErrorState
              message="Não foi possível carregar os documentos. Verifique o código e tente novamente."
              onRetry={refetch}
            />
          )}
          {!isLoading && !isError && documents.length === 0 && (
            <EmptyState
              icon={<Lock className="h-7 w-7 text-muted-foreground" />}
              title="Nenhum documento disponível"
              description="O médico responsável não liberou documentos para visualização neste momento, ou o código de acesso é inválido."
            />
          )}
          {!isLoading && !isError && documents.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-primary">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {documents.length} documento{documents.length !== 1 ? "s" : ""} autorizado{documents.length !== 1 ? "s" : ""} pelo médico
                </span>
              </div>

              {documents.map((doc) => (
                <Card key={doc.id} className="border-border transition-shadow hover:shadow-sm">
                  <CardHeader className="p-4 pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={`text-xs font-medium ${DOC_TYPE_COLORS[doc.type] ?? "bg-muted text-muted-foreground"}`}>
                            {DOC_TYPE_LABELS[doc.type] ?? doc.type}
                          </Badge>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Calendar className="h-3 w-3" aria-hidden="true" />
                            {fmtDate(doc.created_at)}
                          </span>
                        </div>
                        <h2 className="text-base font-semibold text-foreground">{doc.title}</h2>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setExpandedId(expandedId === doc.id ? null : doc.id)}
                      >
                        <FileText className="mr-1 h-4 w-4" aria-hidden="true" />
                        {expandedId === doc.id ? "Ocultar" : "Ver"}
                      </Button>
                    </div>
                  </CardHeader>
                  {expandedId === doc.id && (
                    <CardContent className="p-4 pt-0">
                      <div className="whitespace-pre-wrap rounded-xl bg-muted p-4 text-sm leading-relaxed text-foreground">
                        {doc.content || "Documento sem conteúdo textual disponível."}
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
