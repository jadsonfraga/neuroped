import { isGuidedCatalogueJourney } from "@/features/atividades-guiadas/manifest";
import { GuidedCatalogueFilterScope } from "@/features/atividades-guiadas/CatalogueFilters";
import { KidActivityFrame } from "@/components/kid/KidActivityFrame";
import { lazy, Suspense, useState, useEffect } from "react";
import { Switch, Route, Router, Redirect, useLocation } from "wouter";
import { ANDROID_HIDDEN_FALLBACK, isAndroidApp, isHiddenRouteInAndroid } from "@/lib/androidApp";
import {
  LEGACY_DIRECT_TEST_REDIRECTS,
  LEGACY_INSTRUMENT_REDIRECTS,
} from "@/data/legacyInstrumentRoutes";
import { useAppHashLocation } from "@/lib/hashLocation";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { routeTitle } from "@/lib/routeTitles";
import { ClinicProvider } from "@/contexts/ClinicContext";
import {
  AvisoLegalGate,
  hasAcceptedLegalNotice,
} from "@/components/AvisoLegalGate";
import { hasDismissedEntryCover, professionalLogoutRootPending, setProfessionalLogoutRootPending } from "@/data/entryCover";
import { ToastProvider } from "@/components/Toast";
import { SkeletonShimmer } from "@/components/SkeletonShimmer";

import { PrivateGate } from "@/components/PrivateGate";
import { BRASAO } from "@/lib/brasaoAssets";
import { RouteGuard } from "@/components/RouteGuard";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { ServiceWorkerManager } from "@/components/ServiceWorkerManager";

import NotFound from "@/pages/not-found";
// O shell reúne ícones, menu longo e animações. Carregá-lo junto à rota ativa
// preserva o primeiro frame e mantém o catálogo clínico fora do entrypoint.
const Layout = lazy(() =>
  import("@/components/Layout").then(({ Layout: Component }) => ({ default: Component })),
);
const PageTransition = lazy(() =>
  import("@/components/PageTransition").then(({ PageTransition: Component }) => ({
    default: Component,
  })),
);
const MotionPreferences = lazy(() =>
  import("@/components/MotionPreferences").then(({ MotionPreferences: Component }) => ({
    default: Component,
  })),
);
// Fluxos de exceção (login/sessão/LGPD) saem da carga inicial: raramente são a
// primeira tela e, no modo ACESSO ABERTO, quase nunca abrem.
const LoginPage = lazy(() => import("@/pages/login"));
const PlanosPage = lazy(() => import("@/pages/planos"));
const CadastroPage = lazy(() => import("@/pages/cadastro"));
const InvitePage = lazy(() => import("@/pages/invite"));
const OnboardingPage = lazy(() => import("@/pages/onboarding"));
const ConfiguracoesPage = lazy(() => import("@/pages/configuracoes"));
const BillingRetornoPage = lazy(() => import("@/pages/billing-retorno"));
const SessionExpiredPage = lazy(() => import("@/pages/session-expired"));
const ForgotPasswordPage = lazy(() => import("@/pages/esqueci-senha"));
const ResetPasswordPage = lazy(() => import("@/pages/redefinir-senha"));
const VerifyEmailPage = lazy(() => import("@/pages/verificar-email"));
const LgpdConsentPage = lazy(() => import("@/pages/lgpd-consent"));
const PreferencesPanel = lazy(() =>
  import("@/components/PreferencesPanel").then(({ PreferencesPanel }) => ({
    default: PreferencesPanel,
  })),
);

const HomePage = lazy(() => import("@/pages/home"));
const BrincandoAprendendoPage = lazy(() => import("@/pages/brincando-e-aprendendo"));
const MissaoSaudePage = lazy(() => import("@/pages/missao-saude"));
const SplashScreen = lazy(() =>
  import("@/components/SplashScreen").then(({ SplashScreen }) => ({
    default: SplashScreen,
  })),
);
const EntryCover = lazy(() =>
  import("@/components/EntryCover").then(({ EntryCover }) => ({
    default: EntryCover,
  })),
);
const SnapPage = lazy(() => import("@/pages/snap"));
const PantPage = lazy(() => import("@/pages/pant"));
const RenderizadorPage = lazy(() => import("@/pages/renderizador"));
const FluxogramaPage = lazy(() => import("@/pages/fluxograma"));
const PhqaPage = lazy(() => import("@/pages/phqa"));
const CssrsPage = lazy(() => import("@/pages/cssrs"));
const GmfcsPage = lazy(() => import("@/pages/gmfcs"));
const YgtssPage = lazy(() => import("@/pages/ygtss"));
const EpilepsyDiaryPage = lazy(() => import("@/pages/epilepsy-diary"));
const NeuropedAcompanhamentoPage = lazy(() => import("@/pages/neuroped-acompanhamento"));
const HeadacheCalendarPage = lazy(() => import("@/pages/headache-calendar"));
const TeaPage = lazy(() => import("@/pages/tea"));
const TeaBehaviorsPage = lazy(() => import("@/pages/tea-behaviors"));
const TrilhaTeaPage = lazy(() => import("@/pages/trilha-tea"));
const PsiquiatriaGuiaPage = lazy(() => import("@/pages/psiquiatria-guia"));
const BateriaJadsonPage = lazy(() => import("@/pages/bateria-jadson"));
const EmdiPage = lazy(() => import("@/pages/emdi"));
const EafPage = lazy(() => import("@/pages/eaf"));
const EcsmPage = lazy(() => import("@/pages/ecsm"));
const IpsPage = lazy(() => import("@/pages/ips"));
const EcarSiPage = lazy(() => import("@/pages/ecar-si"));
const EdiPage = lazy(() => import("@/pages/edi"));
const EaiPage = lazy(() => import("@/pages/eai"));
const EasiPage = lazy(() => import("@/pages/easi"));
const EmsPage = lazy(() => import("@/pages/ems"));
const EtarePage = lazy(() => import("@/pages/etare"));
const EaahPage = lazy(() => import("@/pages/eaah"));
const FiltroPage = lazy(() => import("@/pages/filtro"));
const EscalasNeuropsiquiatriaPage = lazy(
  () => import("@/pages/escalas-neuropsiquiatria"),
);
const CaaPage = lazy(() => import("@/pages/caa"));
const DiarioSonoPage = lazy(() => import("@/pages/diario-sono"));
const DiarioAlimentarPage = lazy(() => import("@/pages/diario-alimentar"));
const DiarioAderenciaPage = lazy(() => import("@/pages/diario-aderencia"));
const DiarioDesregulacaoPage = lazy(() => import("@/pages/diario-desregulacao"));
const DiarioDietaSensorialPage = lazy(() => import("@/pages/diario-dieta-sensorial"));
const SobrePage = lazy(() => import("@/pages/sobre"));
const ServicosClinicaPage = lazy(() => import("@/pages/servicos-clinica"));
const TermosPage = lazy(() => import("@/pages/termos"));
const TermosDeUsoPage = lazy(() => import("@/pages/termos-de-uso"));
const PrivacidadePage = lazy(() => import("@/pages/privacidade"));
const ExclusaoDeContaPage = lazy(() => import("@/pages/exclusao-de-conta"));
const NeuropsicologiaPage = lazy(() => import("@/pages/neuropsicologia"));
const PacPage = lazy(() => import("@/pages/pac"));
const AhsdTeaPage = lazy(() => import("@/pages/ahsd-tea"));
const Tde2Page = lazy(() => import("@/pages/tde2"));
const SuperNeuroPadGamePage = lazy(() => import("@/pages/super-neuropad-game"));
const SuperNeuroPadNaoVerbalPage = lazy(() => import("@/pages/superneuropad-nao-verbal"));
const NeuroPadArenaPage = lazy(() => import("@/pages/neuropad-arena"));
const DyslexiaRiskPage = lazy(() => import("@/pages/dyslexia-risk"));
const TestesDiretosPage = lazy(() => import("@/pages/sonda-dez-daily"));
const TestesReconhecimentoPage = lazy(() => import("@/pages/teste-reconhecimento-visual"));
const TestesCognitivosPage = lazy(() => import("@/pages/testes-cognitivos-faixa-etaria"));
const CognitivaPage = lazy(() => import("@/pages/cognitiva"));
const AmandaPage = lazy(() => import("@/features/amanda/Amanda"));
const SuperpowersPage = lazy(() => import("@/features/superpowers/SuperpowersPage"));
const SuperpowersToolPage = lazy(() => import("@/features/superpowers/SuperpowersToolPage"));
const AtividadesGuiadas = lazy(() => import("@/features/atividades-guiadas/AtividadesGuiadas"));
const Direct5Page = lazy(() => import("@/features/direct5/Direct5"));
const ExpressoesIdiomaticasPage = lazy(() => import("@/pages/expressoes-idiomaticas"));
const SocialMindPage = lazy(() => import("@/features/social-mind/SocialMind"));
const EonDigitalPage = lazy(() => import("@/features/eon-digital/EonDigital"));
const PorFaixaEtariaPage = lazy(() => import("@/pages/por-faixa-etaria"));
const InventariosAutoPage = lazy(() => import("@/pages/inventarios-auto"));
const AjudaPage = lazy(() => import("@/pages/ajuda"));
const CurvasCrescimentoPage = lazy(() => import("@/pages/curvas-crescimento"));
const OrientacaoParentalPage = lazy(
  () => import("@/pages/orientacao-parental"),
);
const Psc17Page = lazy(() => import("@/pages/psc17"));
const Gad7Page = lazy(() => import("@/pages/gad7"));
const Aq10Page = lazy(() => import("@/pages/aq10"));
const Aq50Page = lazy(() => import("@/pages/aq50"));
const ClassificacaoPage = lazy(() => import("@/pages/classificacao"));
const BallardPage = lazy(() => import("@/pages/ballard"));
const BibliotecaClinicaPage = lazy(() => import("@/pages/biblioteca-clinica"));
const NovidadesNeuropediatriaPage = lazy(
  () => import("@/pages/novidades-neuropediatria"),
);
const BibliotecaInstrumentosPage = lazy(
  () => import("@/pages/biblioteca-instrumentos"),
);
const EspasticidadePage = lazy(() => import("@/pages/espasticidade"));
const ClassificacoesPage = lazy(() => import("@/pages/classificacoes"));
const FluxogramasPage = lazy(() => import("@/pages/fluxogramas"));
const MarcosDesenvolvimentoPage = lazy(
  () => import("@/pages/marcos-desenvolvimento"),
);
const ValoresReferenciaPage = lazy(() => import("@/pages/valores-referencia"));
const PdaePage = lazy(() => import("@/pages/pdae"));

const FarmacologiaPage = lazy(() => import("@/pages/farmacologia"));
const MedicamentosPage = lazy(() => import("@/pages/medicamentos"));
const Eusm10Page = lazy(() => import("@/pages/eusm10"));
const GenericScalePage = lazy(() => import("@/pages/generic-scale"));
const AvaliacaoMultiprofissionalPage = lazy(
  () => import("@/pages/avaliacao-multiprofissional"),
);
const CalculadoraDosePage = lazy(() => import("@/pages/calculadora-dose"));
const PortalFamiliaPage = lazy(() => import("@/pages/portal-familia"));
const AlfabetizacaoFamiliaPage = lazy(() => import("@/pages/alfabetizacao-familia"));
const BrincaMenteFamiliaPage = lazy(() => import("@/pages/brincamente-familia"));
const InventarioTeaFamiliaPage = lazy(() => import("@/pages/inventario-tea-familia"));
const FamiliaPage = lazy(() => import("@/pages/familia"));
const PortalNovidadesPage = lazy(() => import("@/pages/portal-novidades-safe"));
const PortalAcessoPage = lazy(() => import("@/pages/portal-acesso"));
const AreaFamiliaPage = lazy(() => import("@/pages/area-familia"));
const AcessibilidadePage = lazy(() => import("@/pages/acessibilidade"));
const SobreNeuropedPage = lazy(() => import("@/pages/sobre-neuroped"));
const GlossarioPage = lazy(() => import("@/pages/glossario"));
const InstrumentosPadronizadosPage = lazy(
  () => import("@/pages/instrumentos-padronizados"),
);
const QualidadePage = lazy(() => import("@/pages/qualidade"));
const PacientesPage = lazy(() => import("@/pages/pacientes"));
const PacienteDetalhePage = lazy(() => import("@/pages/paciente-detalhe"));
const ConectaPage = lazy(() => import("@/pages/conecta"));
const AgendaPage = lazy(() => import("@/pages/agenda"));
const MemoriaClinicaPage = lazy(() => import("@/pages/memoria-clinica"));
const AgendarPage = lazy(() => import("@/pages/agendar"));
const MarcacaoPage = lazy(() => import("@/pages/marcacao"));
const EspecialidadesPremiumPage = lazy(() => import("@/pages/especialidades-premium"));
const EyeLabPage = lazy(() => import("@/pages/eye-lab"));
const RecepcaoPage = lazy(() => import("@/pages/recepcao"));
const ExamePorIdade = lazy(() => import("@/pages/exame-por-idade"));
const HabilidadesSociais = lazy(() => import("@/pages/habilidades-sociais"));
const ExameViaAssistente = lazy(() => import("@/pages/exame-via-assistente"));
const AvaliarDireto = lazy(() => import("@/pages/avaliar-direto"));
const TabletToolsPage = lazy(() => import("@/pages/ferramenta-tablet"));
const Alfabeto = lazy(() => import("@/pages/alfabeto"));
const Numeros = lazy(() => import("@/pages/numeros"));
const PreConsultaPage = lazy(() => import("@/pages/pre-consulta"));
const PreConsultaObs10Page = lazy(() => import("@/pages/pre-consulta-obs10"));
const JogosFamiliaPage = lazy(() => import("@/pages/jogos-familia"));
const PreRetornoPage = lazy(() => import("@/pages/pre-retorno"));
const ProntuarioPage = lazy(() => import("@/pages/prontuario"));
const EscutaClinicaPage = lazy(() => import("@/pages/escuta-clinica"));
const DocumentosPage = lazy(() => import("@/pages/documentos"));
const AssinaturaDigitalPage = lazy(() => import("@/pages/assinatura-digital"));
const SatisfacaoMedicacaoPage = lazy(
  () => import("@/pages/satisfacao-medicacao"),
);
const PlanoTerapeuticoPage = lazy(() => import("@/pages/plano-terapeutico"));
const PlanoIntervencaoPage = lazy(() => import("@/pages/plano-intervencao"));
const FichasRegistroPage = lazy(() => import("@/pages/fichas-registro"));
const LaudoNeuropedPage = lazy(() => import("@/pages/laudo-neuroped"));
const LaudoSuperPage = lazy(() => import("@/pages/laudo-super"));
const LaudoUmCliquePage = lazy(() => import("@/pages/laudo-um-clique"));
const EvolucaoEscalasPage = lazy(() => import("@/pages/evolucao-escalas"));
const ResumoPreConsultaPage = lazy(() => import("@/pages/resumo-pre-consulta"));
const ChecagemDosePage = lazy(() => import("@/pages/checagem-dose"));
const ReceitaC1Page = lazy(() => import("@/pages/receita-c1"));
const ReceitaA1Page = lazy(() => import("@/pages/receita-notificacao").then((m) => ({ default: m.ReceitaA1Page })));
const ReceitaB1Page = lazy(() => import("@/pages/receita-notificacao").then((m) => ({ default: m.ReceitaB1Page })));
const ReceitaC1ExpressPage = lazy(() => import("@/pages/receita-c1-express"));
const VerificarPage = lazy(() => import("@/pages/verificar"));
const DiarioEscolaPage = lazy(() => import("@/pages/diario-escola"));
const InventariosEscolaPage = lazy(() => import("@/pages/inventarios-escola"));
const Onboarding = lazy(() =>
  import("@/components/Onboarding").then((mod) => ({
    default: mod.Onboarding,
  })),
);
const WelcomeTour = lazy(() =>
  import("@/components/WelcomeTour").then((mod) => ({
    default: mod.WelcomeTour,
  })),
);
const AmbientEffects = lazy(() =>
  import("@/components/AmbientEffects").then(({ AmbientEffects: Component }) => ({
    default: Component,
  })),
);
const InstallPrompt = lazy(() =>
  import("@/components/InstallPrompt").then(({ InstallPrompt: Component }) => ({
    default: Component,
  })),
);
const FloatingHelp = lazy(() =>
  import("@/components/FloatingHelp").then(({ FloatingHelp: Component }) => ({
    default: Component,
  })),
);
const CommandPalette = lazy(() =>
  import("@/components/CommandPalette").then((mod) => ({
    default: mod.CommandPalette,
  })),
);

function LoadingSpinner() {
  // O esqueleto é decorativo (aria-hidden) e muito claro sobre o fundo creme:
  // na carga de uma tela pesada (escalas, laudo) parecia tela em branco por
  // vários segundos. O aviso textual diz que a página está a caminho e é
  // anunciado por leitores de tela (auditoria 23/12/2026, P2).
  return (
    <div className="py-2">
      <p role="status" aria-live="polite" className="mb-3 text-sm text-muted-foreground">
        Carregando a página…
      </p>
      <SkeletonShimmer variant="page" />
    </div>
  );
}

function AppRouter({ professionalLogoutLanding }: { professionalLogoutLanding: boolean }) {
  const [location, navigate] = useLocation();
  const { accessMode, isAuthenticated, isLoading } = useAuth();
  useEffect(() => {
    // Ao trocar de rota (ex.: abrir uma escala a partir do filtro), sobe ao topo.
    // Sem isso, a nova página abre na mesma posição de rolagem e parece que
    // "não abriu" — especialmente saindo de páginas longas como o /filtro.
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      document.scrollingElement?.scrollTo?.(0, 0);
    } catch {
      /* ambiente sem window (SSR/testes) — ignora */
    }
  }, [location]);
  useEffect(() => {
    const title = routeTitle(location);
    if (title) document.title = title;
  }, [location]);
  // App Android (18+): módulos que a criança usa sozinha ficam só no site.
  if (isAndroidApp() && isHiddenRouteInAndroid(location)) {
    return <Redirect to={ANDROID_HIDDEN_FALLBACK} />;
  }

  // A experiência infantil é um microsite público completo, com header/main/footer
  // próprios. Mantê-la dentro do Layout clínico criaria dois landmarks <main> e
  // carregaria navegação clínica desnecessária para uma rota sem dados sensíveis.
  if (location === "/brincando-e-aprendendo") {
    return (
      <Suspense fallback={<LoadingSpinner />}>
        <Switch>
          <Route path="/brincando-e-aprendendo" component={BrincandoAprendendoPage} />
        </Switch>
      </Suspense>
    );
  }

  // A Missão Saúde é uma experiência educativa pública, com landmarks próprios,
  // estado somente em memória e sem acesso à navegação clínica do Neuroped.
  if (location === "/missao-saude") {
    return (
      <Suspense fallback={<LoadingSpinner />}>
        <Switch>
          <Route path="/missao-saude" component={MissaoSaudePage} />
        </Switch>
      </Suspense>
    );
  }

  // A marcação pública é uma porta administrativa independente do shell clínico.
  // A página já possui seu próprio landmark <main>; mantê-la fora do Layout evita
  // duplicidade de landmarks e não expõe navegação ou dados clínicos.
  if (location === "/marcacao") {
    return (
      <Suspense fallback={<LoadingSpinner />}>
        <MarcacaoPage />
      </Suspense>
    );
  }

  // Especialidades é vitrine institucional pública: header, landmark <main>
  // e rodapé próprios, sem dado clínico. Fora do Layout (como /marcacao), em
  // vez de portada por cima dele pela tela de rota inexistente, para não
  // deixar a navegação clínica montada e focável por baixo.
  if (location === "/especialidades") {
    return (
      <Suspense fallback={<LoadingSpinner />}>
        <div className="min-h-screen bg-background" data-testid="especialidades-premium-surface">
          <EspecialidadesPremiumPage />
        </div>
      </Suspense>
    );
  }

  // A animação inicial continua uma vez por sessão. Ao voltar à raiz,
  // quem está sem sessão pode escolher sem montar a página clínica da raiz.
  if (location === "/" && accessMode === "remote" && !isLoading && !isAuthenticated &&
      !isAndroidApp() && !professionalLogoutLanding) {
    return (
      <main className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col items-center justify-center gap-5 px-5 py-8 text-center">
        {/* Auditoria visual 31/12/2026, item 1: quem volta à raiz sem sessão
            vê a mesma marca da capa (brasão creme, nome em Cormorant e lema),
            estática e sem animação. Destinos e lógica dos botões inalterados. */}
        <img
          src={BRASAO.familiasClara}
          alt="Brasão do Dr. Jadson Fraga — Neurologia Infantil"
          width="640"
          height="640"
          decoding="async"
          className="h-32 w-32 rounded-2xl object-cover shadow-md ring-1 ring-black/5 sm:h-36 sm:w-36"
        />
        <div className="space-y-1">
          <h1 className="text-4xl font-semibold tracking-[-0.02em]" style={{ fontFamily: "var(--font-display)" }}>
            NeuroPed SDG
          </h1>
          <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Neuropediatria e desenvolvimento infantil
          </p>
        </div>
        <p className="text-muted-foreground">Como você quer entrar?</p>
        <div className="grid w-full gap-3 sm:grid-cols-2">
          <button
            type="button"
            className="min-h-12 rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={() => navigate("/portal-familia")}
          >
            Sou da família
          </button>
          <button
            type="button"
            className="min-h-12 rounded-lg border border-input bg-background px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={() => navigate("/login")}
          >
            Sou profissional
          </button>
        </div>
        <p className="text-sm italic text-muted-foreground" style={{ fontFamily: "var(--font-display)" }}>
          Soli Deo Gloria
        </p>
      </main>
    );
  }

  const isGuidedCatalogue = isGuidedCatalogueJourney(location);
  const guardedRoutes = (
          <RouteGuard>
          <KidActivityFrame>
            <PageTransition>
          <Switch>
            <Route path="/login" component={LoginPage} />
            <Route path="/esqueci-senha" component={ForgotPasswordPage} />
            <Route path="/redefinir-senha" component={ResetPasswordPage} />
            <Route path="/verificar-email" component={VerifyEmailPage} />
            <Route path="/planos" component={PlanosPage} />
            <Route path="/cadastro" component={CadastroPage} />
            <Route path="/invite" component={InvitePage} />
            <Route path="/onboarding" component={OnboardingPage} />
            <Route path="/configuracoes" component={ConfiguracoesPage} />
            <Route path="/billing/retorno" component={BillingRetornoPage} />
            <Route path="/sessao-expirada" component={SessionExpiredPage} />
            <Route path="/consentimento-lgpd" component={LgpdConsentPage} />

            <Route path="/" component={HomePage} />
            <Route path="/snap" component={SnapPage} />
            <Route path="/pant" component={PantPage} />
            <Route path="/renderizador" component={RenderizadorPage} />
            <Route path="/fluxograma" component={FluxogramaPage} />
            <Route path="/phqa" component={PhqaPage} />
            <Route path="/cssrs" component={CssrsPage} />
            <Route path="/gmfcs" component={GmfcsPage} />
            <Route path="/ygtss" component={YgtssPage} />
            <Route path="/epilepsia" component={EpilepsyDiaryPage} />
            <Route path="/neuroacompanhamento" component={NeuropedAcompanhamentoPage} />
            <Route path="/cefaleia" component={HeadacheCalendarPage} />
            <Route path="/tea" component={TeaPage} />
            <Route path="/tea-comportamentos" component={TeaBehaviorsPage} />
            <Route path="/observa-tea-2a6" component={TrilhaTeaPage} />
            <Route path="/psiquiatria" component={PsiquiatriaGuiaPage} />
            <Route path="/bateria-jadson" component={BateriaJadsonPage} />
            <Route path="/eye-lab" component={EyeLabPage} />
            <Route path="/emdi" component={EmdiPage} />
            <Route path="/eaf" component={EafPage} />
            <Route path="/ecsm" component={EcsmPage} />
            <Route path="/ips" component={IpsPage} />
            <Route path="/ecar-si" component={EcarSiPage} />
            <Route path="/edi" component={EdiPage} />
            <Route path="/eai" component={EaiPage} />
            <Route path="/easi" component={EasiPage} />
            <Route path="/ems" component={EmsPage} />
            <Route path="/etare" component={EtarePage} />
            <Route path="/eaah" component={EaahPage} />
            <Route path="/filtro" component={FiltroPage} />
            <Route path="/filtro-escalas" component={FiltroPage} />
            <Route
              path="/escalas-neuropsiquiatria"
              component={EscalasNeuropsiquiatriaPage}
            />
            <Route path="/caa" component={CaaPage} />
            <Route path="/diario-sono" component={DiarioSonoPage} />
            <Route path="/diario-alimentar" component={DiarioAlimentarPage} />
            <Route path="/diario-aderencia" component={DiarioAderenciaPage} />
            <Route path="/diario-desregulacao" component={DiarioDesregulacaoPage} />
            <Route path="/diario-dieta-sensorial" component={DiarioDietaSensorialPage} />
            <Route path="/sobre" component={SobrePage} />
            <Route path="/servicos-clinica" component={ServicosClinicaPage} />
            {/* Montada antes do Layout (bloco /especialidades acima); a rota fica
                registrada aqui também, como /marcacao, para os guardas de rota. */}
            <Route path="/especialidades" component={EspecialidadesPremiumPage} />
            <Route path="/termos" component={TermosPage} />
            <Route path="/termos-de-uso" component={TermosDeUsoPage} />
            <Route path="/privacidade" component={PrivacidadePage} />
            <Route path="/exclusao-de-conta" component={ExclusaoDeContaPage} />
            <Route path="/neuropsicologia" component={NeuropsicologiaPage} />
            <Route path="/pac" component={PacPage} />
            <Route path="/ahsd-tea" component={AhsdTeaPage} />
            <Route path="/tde2" component={Tde2Page} />
            <Route path="/super-neuropad-game" component={SuperNeuroPadGamePage} />
            <Route path="/super-neuropad-nao-verbal" component={SuperNeuroPadNaoVerbalPage} />
            <Route path="/neuropad-arena" component={NeuroPadArenaPage} />
            <Route path="/dyslexia-risk" component={DyslexiaRiskPage} />
            <Route path="/testes-diretos" component={TestesDiretosPage} />
            <Route path="/testes-reconhecimento" component={TestesReconhecimentoPage} />
            <Route path="/testes-cognitivos" component={TestesCognitivosPage} />
            <Route path="/cognitiva" component={CognitivaPage} />
            <Route path="/atividades-guiadas/:atividade" component={AtividadesGuiadas} />
            <Route path="/atividades-guiadas" component={AtividadesGuiadas} />
            <Route path="/amanda" component={AmandaPage} />
            <Route path="/superpowers" component={SuperpowersPage} />
            <Route path="/superpowers-trilha-6-12-ed1">{() => <SuperpowersToolPage toolId="trilha-observacao-6-a-12" />}</Route>
            <Route path="/superpowers-trilha-6-12-ed2">{() => <SuperpowersToolPage toolId="trilha-observacao-6-a-12-v2" />}</Route>
            <Route path="/superpowers-trilha-6-12-ed3">{() => <SuperpowersToolPage toolId="trilha-observacao-6-a-12-v3" />}</Route>
            <Route path="/superpowers-trilha-6-12-ed4">{() => <SuperpowersToolPage toolId="trilha-observacao-6-a-12-v4" />}</Route>
            <Route path="/superpowers-trilha-6-12-ed5">{() => <SuperpowersToolPage toolId="trilha-observacao-6-a-12-v5" />}</Route>
            <Route path="/superpowers-circuito-visual-2-6">{() => <SuperpowersToolPage toolId="circuito-visual-2-a-6" />}</Route>
            <Route path="/superpowers-circuito-habilidades-2-6">{() => <SuperpowersToolPage toolId="circuito-de-habilidades-2-a-6" />}</Route>
            <Route path="/superpowers-circuito-habilidades-6-13">{() => <SuperpowersToolPage toolId="circuito-de-habilidades-6-a-13" />}</Route>
            <Route path="/superpowers-oficina-descobertas-2-6">{() => <SuperpowersToolPage toolId="oficina-de-descobertas-2-a-6" />}</Route>
            <Route path="/superpowers-oficina-descobertas-6-17">{() => <SuperpowersToolPage toolId="oficina-de-descobertas-6-a-17" />}</Route>
            <Route path="/direct5" component={Direct5Page} />
            <Route path="/social-mind">{() => <SocialMindPage />}</Route>
            <Route path="/habilidades-sociais" component={HabilidadesSociais} />
            <Route path="/expressoes-idiomaticas" component={ExpressoesIdiomaticasPage} />
            <Route path="/pragmatica">{() => <SocialMindPage pragmaticsOnly />}</Route>
            <Route path="/por-faixa-etaria" component={PorFaixaEtariaPage} />
            <Route path="/memoria-clinica" component={MemoriaClinicaPage} />
            <Route path="/inventarios-auto" component={InventariosAutoPage} />
            <Route path="/ajuda" component={AjudaPage} />
            <Route
              path="/curvas-crescimento"
              component={CurvasCrescimentoPage}
            />
            <Route
              path="/orientacao-parental"
              component={OrientacaoParentalPage}
            />
            <Route path="/psc17" component={Psc17Page} />
            <Route path="/gad7" component={Gad7Page} />
            <Route path="/aq10" component={Aq10Page} />
            <Route path="/aq50" component={Aq50Page} />
            <Route path="/classificacao/:id" component={ClassificacaoPage} />
            <Route path="/ballard" component={BallardPage} />
            <Route
              path="/biblioteca-instrumentos"
              component={BibliotecaInstrumentosPage}
            />
            <Route path="/biblioteca-clinica" component={BibliotecaClinicaPage} />
            <Route
              path="/novidades-neuropediatria"
              component={NovidadesNeuropediatriaPage}
            />
            <Route path="/novidades">
              <Redirect to="/novidades-neuropediatria" replace />
            </Route>
            <Route path="/espasticidade" component={EspasticidadePage} />
            <Route path="/classificacoes" component={ClassificacoesPage} />
            <Route path="/fluxogramas" component={FluxogramasPage} />
            <Route
              path="/marcos-desenvolvimento"
              component={MarcosDesenvolvimentoPage}
            />
            <Route
              path="/valores-referencia"
              component={ValoresReferenciaPage}
            />
            <Route path="/pdae" component={PdaePage} />

            <Route path="/medicamentos" component={MedicamentosPage} />
            <Route path="/farmacologia" component={FarmacologiaPage} />
            <Route path="/calculadora-dose" component={CalculadoraDosePage} />
            <Route path="/eusm10" component={Eusm10Page} />
            <Route
              path="/avaliacao-multiprofissional"
              component={AvaliacaoMultiprofissionalPage}
            />
            <Route path="/generic-scale/:id" component={GenericScalePage} />
            {/* Rotas nominais legadas de instrumentos: uma única superfície
                canônica (/generic-scale/:id ou aplicação dedicada), preservando
                bookmarks antigos. Mapa em data/legacyInstrumentRoutes.ts. */}
            {Object.entries({
              ...LEGACY_INSTRUMENT_REDIRECTS,
              ...LEGACY_DIRECT_TEST_REDIRECTS,
            }).map(([from, to]) => (
              <Route key={from} path={from}>
                <Redirect to={to} replace />
              </Route>
            ))}

            <Route path="/avaliacao-pre-consulta-faixa-etaria" component={PreConsultaObs10Page} />
            {/* Versão para os pais (Sonda 10 e OBS-10 objetivos). Mesmo acesso das versões da equipe. */}
            <Route path="/jogos-familia" component={JogosFamiliaPage} />
            <Route path="/exame-neurologico-mental"><RouteGuard roles={["admin", "professional"]}><ExamePorIdade /></RouteGuard></Route>
            <Route path="/exame-via-assistente" component={ExameViaAssistente} />
            <Route path="/avaliar-direto" component={AvaliarDireto} />
            <Route path="/so-tablet">{() => <TabletToolsPage tool="tablet" />}</Route>
            <Route path="/eon-digital" component={EonDigitalPage} />
            <Route path="/observacao-motora">{() => <TabletToolsPage tool="motor" />}</Route>
            <Route path="/guia-neurologico">{() => <TabletToolsPage tool="neuro" />}</Route>
            <Route path="/alfabeto" component={Alfabeto} />
            <Route path="/numeros" component={Numeros} />
            <Route path="/pre-consulta" component={PreConsultaPage} />
            <Route path="/pre-retorno" component={PreRetornoPage} />
            <Route path="/efeitos-colaterais" component={PreRetornoPage} />
            <Route path="/recepcao">
              <RouteGuard roles={["admin", "professional", "operator"]}>
                <RecepcaoPage />
              </RouteGuard>
            </Route>
            <Route path="/prontuario">
              <RouteGuard roles={["admin", "professional"]}>
                <ProntuarioPage />
              </RouteGuard>
            </Route>
            <Route path="/escuta-clinica">
              <RouteGuard roles={["admin", "professional"]}>
                <EscutaClinicaPage />
              </RouteGuard>
            </Route>
            <Route path="/documentos">
              <RouteGuard roles={["admin", "professional"]}>
                <DocumentosPage />
              </RouteGuard>
            </Route>
            <Route path="/assinatura-digital">
              <RouteGuard roles={["admin", "professional"]}>
                <AssinaturaDigitalPage />
              </RouteGuard>
            </Route>
            <Route path="/satisfacao-medicacao">
              <RouteGuard roles={["admin", "professional"]}>
                <SatisfacaoMedicacaoPage />
              </RouteGuard>
            </Route>
            <Route path="/plano-terapeutico">
              <RouteGuard roles={["admin", "professional"]}>
                <PlanoTerapeuticoPage />
              </RouteGuard>
            </Route>
            <Route path="/plano-intervencao">
              <RouteGuard roles={["admin", "professional"]}>
                <PlanoIntervencaoPage />
              </RouteGuard>
            </Route>
            <Route path="/fichas-registro">
              <RouteGuard roles={["admin", "professional"]}>
                <FichasRegistroPage />
              </RouteGuard>
            </Route>
            <Route path="/laudo-neuroped">
              <RouteGuard roles={["admin", "professional"]}>
                <LaudoNeuropedPage />
              </RouteGuard>
            </Route>
            <Route path="/laudo-um-clique">
              <RouteGuard roles={["admin", "professional"]}>
                <LaudoUmCliquePage />
              </RouteGuard>
            </Route>
            <Route path="/evolucao-escalas">
              <RouteGuard roles={["admin", "professional"]}>
                <EvolucaoEscalasPage />
              </RouteGuard>
            </Route>
            <Route path="/resumo-pre-consulta">
              <RouteGuard roles={["admin", "professional"]}>
                <ResumoPreConsultaPage />
              </RouteGuard>
            </Route>
            <Route path="/checagem-dose">
              <RouteGuard roles={["admin", "professional"]}>
                <ChecagemDosePage />
              </RouteGuard>
            </Route>
            <Route path="/laudo-super">
              <RouteGuard roles={["admin", "professional"]}>
                <LaudoSuperPage />
              </RouteGuard>
            </Route>
            <Route path="/receita-c1">
              <RouteGuard roles={["admin", "professional"]}>
                <ReceitaC1Page />
              </RouteGuard>
            </Route>
            <Route path="/receita-a1">
              <RouteGuard roles={["admin", "professional"]}>
                <ReceitaA1Page />
              </RouteGuard>
            </Route>
            <Route path="/receita-b1">
              <RouteGuard roles={["admin", "professional"]}>
                <ReceitaB1Page />
              </RouteGuard>
            </Route>
            <Route path="/receita-c1-express">
              <RouteGuard roles={["admin", "professional"]}>
                <ReceitaC1ExpressPage />
              </RouteGuard>
            </Route>
            <Route path="/verificar" component={VerificarPage} />
            <Route path="/diario-escola">
              <RouteGuard roles={["admin", "professional"]}>
                <DiarioEscolaPage />
              </RouteGuard>
            </Route>
            <Route path="/inventarios-escola">
              <RouteGuard roles={["admin", "professional"]}>
                <InventariosEscolaPage />
              </RouteGuard>
            </Route>
            <Route path="/conecta">
              <RouteGuard roles={["admin", "professional"]}>
                <ConectaPage />
              </RouteGuard>
            </Route>
            <Route path="/agenda">
              <RouteGuard roles={["admin", "professional"]}>
                <AgendaPage />
              </RouteGuard>
            </Route>
            <Route path="/agendar" component={AgendarPage} />
            <Route path="/marcacao" component={MarcacaoPage} />

            <Route path="/familia" component={FamiliaPage} />
            <Route path="/portal-familia" component={PortalFamiliaPage} />
            <Route path="/portal-familia/alfabetizacao" component={AlfabetizacaoFamiliaPage} />
            <Route path="/portal-familia/brincamente" component={BrincaMenteFamiliaPage} />
            <Route path="/portal-familia/inventario-tea" component={InventarioTeaFamiliaPage} />
            <Route
              path="/portal-familia/novidades"
              component={PortalNovidadesPage}
            />
            <Route path="/portal-familia/acesso" component={PortalAcessoPage} />
            <Route path="/area-familia" component={AreaFamiliaPage} />
            <Route path="/acessibilidade" component={AcessibilidadePage} />
            <Route path="/sobre-neuroped" component={SobreNeuropedPage} />
            <Route path="/glossario" component={GlossarioPage} />
            <Route
              path="/instrumentos-padronizados"
              component={InstrumentosPadronizadosPage}
            />
            <Route path="/qualidade" component={QualidadePage} />
            <Route path="/pacientes" component={PacientesPage} />
            <Route path="/paciente/:id" component={PacienteDetalhePage} />
            <Route component={NotFound} />
          </Switch>
            </PageTransition>
          </KidActivityFrame>
          </RouteGuard>
  );
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <Layout>
        <Suspense fallback={<LoadingSpinner />}>
          {isGuidedCatalogue ? <GuidedCatalogueFilterScope>{guardedRoutes}</GuidedCatalogueFilterScope> : guardedRoutes}
        </Suspense>
      </Layout>
    </Suspense>
  );
}

function getCurrentHashPath(): string {
  if (typeof window === "undefined") return "/";
  return window.location.hash.replace(/^#/, "") || "/";
}

function canSkipSplash(): boolean {
  if (typeof window === "undefined") return false;
  if (getCurrentHashPath() !== "/") return true;
  // Aviso legal pendente: o portão cobre a tela inteira assim que o App
  // monta (fica acima do splash na pilha visual). Esperar a duração
  // mínima do splash (~1,1s) para só então revelar o aviso atrasava o
  // LCP da primeira visita sem mostrar nada a mais ao visitante — com o
  // aviso pendente, o splash é pulado e o aviso entra no primeiro render.
  if (!hasAcceptedLegalNotice()) return true;
  try {
    return localStorage.getItem("neuroped:onboarding-seen") === "1";
  } catch {
    return false;
  }
}

function shouldShowOnboarding(): boolean {
  if (typeof window === "undefined" || getCurrentHashPath() !== "/") {
    return false;
  }
  try {
    return localStorage.getItem("neuroped:onboarding-seen") !== "1";
  } catch {
    return false;
  }
}

/**
 * Leva ao App (que fica fora do AuthProvider) se há sessão profissional.
 * O tour "Bem-vindo" anuncia escalas e fármacos: é da área profissional e
 * não abre para visitante sem login na raiz (auditoria de 31/12/2026, A4).
 * Fora do modo remoto (instalação local, sem login) segue como antes.
 */
function ProfessionalSessionBridge({ onChange }: { onChange: (signedIn: boolean) => void }) {
  const { accessMode, isAuthenticated, isLoading } = useAuth();
  const signedIn = !isLoading && (accessMode !== "remote" || isAuthenticated);
  useEffect(() => {
    onChange(signedIn);
  }, [signedIn, onChange]);
  return null;
}

function App() {
  const [showOnboarding, setShowOnboarding] = useState(shouldShowOnboarding);
  const [professionalSignedIn, setProfessionalSignedIn] = useState(false);
  const [splashComplete, setSplashComplete] = useState(canSkipSplash);
  const [professionalLogoutLanding, setProfessionalLogoutLanding] = useState(professionalLogoutRootPending);
  const [coverDismissed, setCoverDismissed] = useState(hasDismissedEntryCover);
  // A porta de entrada é a rota inicial: a raiz redireciona ao login em
  // ~1s, então a decisão da capa congela o caminho de ENTRADA, não o atual.
  const [enteredAtRoot] = useState(() => getCurrentHashPath() === "/");
  const [appReady, setAppReady] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(hasAcceptedLegalNotice);
  const [currentPath, setCurrentPath] = useState(getCurrentHashPath);

  useEffect(() => {
    const t = setTimeout(() => setAppReady(true), 50);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!professionalLogoutLanding) return;
    setProfessionalLogoutRootPending(false);
    if (currentPath !== "/") setProfessionalLogoutLanding(false);
  }, [currentPath, professionalLogoutLanding]);

  useEffect(() => {
    const syncCurrentPath = () => {
      const nextPath = getCurrentHashPath();
      if (nextPath === "/" && shouldShowOnboarding()) {
        setShowOnboarding(true);
      }
      setCurrentPath(nextPath);
    };
    window.addEventListener("hashchange", syncCurrentPath);
    syncCurrentPath();
    return () => window.removeEventListener("hashchange", syncCurrentPath);
  }, []);

  function dismissOnboarding() {
    setShowOnboarding(false);
    try {
      localStorage.setItem("neuroped:onboarding-seen", "1");
    } catch {
      /* storage indisponível (modo privado/cota) — silencioso */
    }
  }

  function handleCoverEnter(destination: "/portal-familia" | "/login") {
    // A escolha explícita antecede a montagem do roteador, que na raiz
    // encaminharia o visitante ao login profissional.
    window.location.hash = destination;
    setCoverDismissed(true);
    // Camada C1 (Dossiê Visual Premium): marca a entrada por ~1s para o
    // conteúdo subir em fade sob a saída cerimonial da capa — a regra
    // vive na seção motion-coherence de signature-shell.css e se apaga
    // sozinha; com reduced-motion ela não anima nada.
    try {
      document.documentElement.classList.add("np-cover-entered");
      window.setTimeout(() => {
        document.documentElement.classList.remove("np-cover-entered");
      }, 1000);
    } catch {
      /* a marca é só cerimônia visual — silencioso */
    }
  }

  // O hash real também entra na condição para que o clique em "Ler Termos"
  // esconda o onboarding já no mesmo render em que registra o aceite.
  const isRootRoute = currentPath === "/" && getCurrentHashPath() === "/";
  // Capa de entrada obrigatória: só para quem entra pela porta da frente
  // (raiz), uma vez por sessão, depois do splash — links profundos nunca
  // passam por ela.
  // Uma janela por vez: com o aviso legal pendente, a capa espera o aceite
  // (antes as duas abriam juntas como diálogos modais sobrepostos).
  const coverVisible = splashComplete && legalAccepted && enteredAtRoot && !coverDismissed;
  // O tour "Bem-vindo" espera a capa fechar: antes os dois abriam juntos,
  // um por trás do outro.
  const onboardingVisible =
    splashComplete && legalAccepted && showOnboarding && isRootRoute && !coverVisible &&
    professionalSignedIn;
  const auxiliarySurfacesVisible =
    splashComplete && legalAccepted && !onboardingVisible;

  return (
    <AppErrorBoundary>
      <Suspense fallback={<LoadingSpinner />}>
        <MotionPreferences>
          <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ProfessionalSessionBridge onChange={setProfessionalSignedIn} />
            <ClinicProvider>
            <TooltipProvider>
              <ToastProvider>
                <Suspense fallback={null}>
                  <AmbientEffects />
                </Suspense>
                <Toaster />
                {!splashComplete && (
                  <Suspense fallback={null}>
                    <SplashScreen
                      awaiting={!appReady}
                      onComplete={() => setSplashComplete(true)}
                    />
                  </Suspense>
                )}
                {coverVisible && (
                  <Suspense fallback={null}>
                    <EntryCover onEnter={handleCoverEnter} />
                  </Suspense>
                )}
                {onboardingVisible && (
                  <Suspense fallback={null}>
                    <Onboarding onComplete={dismissOnboarding} />
                  </Suspense>
                )}
                {!(enteredAtRoot && !coverDismissed) && <PrivateGate>
                  <Router hook={useAppHashLocation}>
                    <AppRouter professionalLogoutLanding={professionalLogoutLanding} />
                  </Router>
                  {auxiliarySurfacesVisible && (
                    <Suspense fallback={null}>
                      <CommandPalette />
                    </Suspense>
                  )}
                  {auxiliarySurfacesVisible && (
                    <Suspense fallback={null}>
                      <WelcomeTour />
                    </Suspense>
                  )}
                </PrivateGate>}
                {splashComplete && (
                  <AvisoLegalGate onAccepted={() => setLegalAccepted(true)} />
                )}
                {auxiliarySurfacesVisible && (
                  <>
                    <Suspense fallback={null}>
                      <InstallPrompt />
                      <PreferencesPanel />
                      <FloatingHelp />
                    </Suspense>
                  </>
                )}
                <ServiceWorkerManager />
              </ToastProvider>
            </TooltipProvider>
            </ClinicProvider>
          </AuthProvider>
          </QueryClientProvider>
        </MotionPreferences>
      </Suspense>
    </AppErrorBoundary>
  );
}

export default App;
