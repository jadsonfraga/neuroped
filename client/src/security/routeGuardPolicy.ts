import { isClinicalRoute } from "@/security/accessPolicy";
import { LEGACY_DIRECT_TEST_REDIRECTS } from "@/data/legacyInstrumentRoutes";
import { isLiveUnavailableNavRoute } from "@/security/liveUnavailableRoutes";

export type RouteAccessMode = "checking" | "remote" | "local";
export type RouteUserRole = "admin" | "professional" | "reader" | "operator" | "visitor";
export type RouteAccessDecision = "allow" | "checking" | "login" | "forbidden";

const ASSISTANT_EXAM_ROUTES = [
  "/exame-via-assistente", "/avaliar-direto", "/so-tablet", "/observacao-motora", "/guia-neurologico", "/eon-digital", "/amanda",
  "/superpowers",
  // Roteiros Superpowers: uma rota por aba (ver shared/superpowers/catalog.ts). Mesmo acesso do hub.
  "/superpowers-trilha-6-12-ed1", "/superpowers-trilha-6-12-ed2", "/superpowers-trilha-6-12-ed3",
  "/superpowers-trilha-6-12-ed4", "/superpowers-trilha-6-12-ed5",
  "/superpowers-circuito-visual-2-6", "/superpowers-circuito-habilidades-2-6", "/superpowers-circuito-habilidades-6-13",
  "/superpowers-oficina-descobertas-2-6", "/superpowers-oficina-descobertas-6-17",
] as const;

const GUIDED_ACTIVITY_ROUTES = ["/atividades-guiadas", "/atividades-guiadas/:atividade"] as const;

export const SENSITIVE_ROUTES = [
  "/exame-neurologico-mental",
  ...ASSISTANT_EXAM_ROUTES,
  ...GUIDED_ACTIVITY_ROUTES,
  "/alfabeto",
  "/numeros",
  "/super-neuropad-game",
  "/super-neuropad-nao-verbal",
  "/neuropad-arena",
  "/dyslexia-risk",
  "/avaliacao-pre-consulta-faixa-etaria",
  // Versão para os pais: o profissional abre no aparelho da família. Tornar
  // pública é decisão clínica pendente (risco de treino antes da consulta).
  "/jogos-familia",
  "/pant",
  // Laboratório de rastreamento ocular (Dr. Jadson Eye): usa a câmera e gera
  // observação da atenção visual — superfície sensível, só admin/profissional.
  "/eye-lab",
  "/renderizador",
  "/assinatura-digital",
  "/documentos",
  "/escuta-clinica",
  "/pacientes",
  "/memoria-clinica",
  "/paciente",
  "/prontuario",
  "/calculadora-dose",
  "/farmacologia",
  "/medicamentos",
  "/satisfacao-medicacao",
  "/plano-terapeutico",
  "/plano-intervencao",
  "/avaliacao-multiprofissional",
  "/fichas-registro",
  "/laudo-neuroped", "/laudo-super", "/laudo-um-clique", "/evolucao-escalas", "/resumo-pre-consulta", "/checagem-dose",
  "/receita-a1",
  "/receita-b1",
  "/receita-c1",
  "/receita-c1-express",
  "/diario-escola",
  "/neuroacompanhamento",
  "/inventarios-escola",
  "/testes-diretos",
  "/testes-reconhecimento",
  "/direct5",
  "/testes-cognitivos",
  "/cognitiva",
  "/social-mind",
  "/habilidades-sociais",
  "/pragmatica",
  "/expressoes-idiomaticas",
  "/por-faixa-etaria",
  "/epilepsia",
  "/cefaleia",
  "/diario-sono",
  "/diario-alimentar",
  "/diario-aderencia",
  "/diario-desregulacao",
  "/diario-dieta-sensorial",
  "/recepcao",
  // Curadoria de 15/12/2026: fora da área livre dos pais.
  "/pre-consulta",
  "/conecta",
  "/agenda",
] as const;

/**
 * Rotas clínicas já existentes nas quais o papel `reader` preserva acesso à UI.
 * A allowlist é exata; escritas continuam bloqueadas pelo backend.
 */
export const READER_CLINICAL_ROUTES = [
  "/",
  "/onboarding",
  "/configuracoes",
  "/mchat",
  "/cars",
  "/snap",
  "/denver",
  "/sdq",
  "/scared",
  "/conners",
  "/fluxograma",
  "/cdi2",
  "/phqa",
  "/cssrs",
  "/crafft",
  "/cbcl",
  "/vanderbilt",
  "/brief2",
  "/abc",
  "/asq3",
  "/pedsql",
  "/gmfcs",
  "/cshq",
  "/ygtss",
  "/tea",
  "/tea-comportamentos",
  "/observa-tea-2a6",
  "/psiquiatria",
  "/bateria-jadson",
  "/emdi",
  "/eaf",
  "/ecsm",
  "/ips",
  "/ecar-si",
  "/edi",
  "/eai",
  "/easi",
  "/ems",
  "/etare",
  "/eaah",
  "/escalas-neuropsiquiatria",
  "/neuropsicologia",
  "/pac",
  "/ahsd-tea",
  "/tde2",
  "/inventarios-auto",
  "/psc17",
  "/gad7",
  "/aq10",
  "/aq50",
  "/classificacao/:id",
  "/ballard",
  "/biblioteca-clinica",
  "/novidades-neuropediatria",
  "/biblioteca-instrumentos",
  "/espasticidade",
  "/classificacoes",
  "/fluxogramas",
  "/valores-referencia",
  "/pdae",
  "/eusm10",
  "/instrumentos-padronizados",
  "/qualidade",
  // Superfície canônica de instrumento (ficha/aplicação). O reader sempre teve
  // acesso às páginas de escala (/mchat, /cars, /cbcl…) e às antigas fichas
  // nominais (/vineland, /wisc5…); ao consolidar tudo em /generic-scale/:id,
  // negar aqui removeria acesso que o papel já tinha. Escritas continuam
  // bloqueadas pelo backend e o registro autoral segue atrás do PIN master.
  "/generic-scale/:id",
  // Origens dos redirects legados de instrumento: precisam liberar o reader,
  // senão o guard bloqueia o bookmark antes do <Redirect> canônico rodar.
  "/wisc5",
  "/bayley",
  "/vineland",
  "/vineland-completo",
  "/leiter3",
  "/raven",
  "/wppsi",
  "/nepsy2",
  "/griffiths",
  "/masc2",
  "/rcads",
  "/tde",
  "/confias",
  "/pedicat",
  "/portage",
  "/cbcl-interativo",
  // Curadoria de 15/12/2026: saíram da área livre dos pais. O reader mantém a
  // leitura que já tinha quando eram públicas (filtro e curvas não gravam nada).
  "/filtro",
  "/filtro-escalas",
  "/curvas-crescimento",
] as const;

/**
 * Login de visitante: abre SOMENTE as escalas. Lista exata e explícita (nada é
 * derivado de READER_CLINICAL_ROUTES, para uma rota nova nunca vazar por
 * herança). Vale também para rotas públicas: o visitante logado não navega por
 * páginas de famílias, agenda, termos etc. O servidor nega tudo fora da
 * allowlist de /api (auth/_visitor.ts), então isto é conveniência de UI, não a
 * única barreira.
 */
export const VISITOR_HOME = "/biblioteca-instrumentos";
export const VISITOR_ROUTES = [
  // Catálogo e triagem de escalas
  "/biblioteca-instrumentos",
  "/instrumentos-padronizados",
  "/filtro",
  "/filtro-escalas",
  "/escalas-neuropsiquiatria",
  "/inventarios-auto",
  // Superfície canônica de instrumento e origens dos redirects legados
  "/generic-scale/:id",
  "/wisc5",
  "/bayley",
  "/vineland",
  "/vineland-completo",
  "/leiter3",
  "/raven",
  "/wppsi",
  "/nepsy2",
  "/griffiths",
  "/masc2",
  "/rcads",
  "/tde",
  "/confias",
  "/pedicat",
  "/portage",
  "/cbcl-interativo",
  // Escalas e inventários com página própria
  "/mchat",
  "/cars",
  "/snap",
  "/denver",
  "/sdq",
  "/scared",
  "/conners",
  "/cdi2",
  "/phqa",
  "/cssrs",
  "/crafft",
  "/cbcl",
  "/vanderbilt",
  "/brief2",
  "/abc",
  "/asq3",
  "/pedsql",
  "/gmfcs",
  "/cshq",
  "/ygtss",
  "/tea",
  "/tea-comportamentos",
  "/bateria-jadson",
  "/emdi",
  "/eaf",
  "/ecsm",
  "/ips",
  "/ecar-si",
  "/edi",
  "/eai",
  "/easi",
  "/ems",
  "/etare",
  "/eaah",
  "/pac",
  "/ahsd-tea",
  "/tde2",
  "/psc17",
  "/gad7",
  "/aq10",
  "/aq50",
  "/ballard",
  "/pdae",
  "/eusm10",
] as const;

/** Telas de autenticação que o visitante ainda precisa alcançar (entrar e sair). */
const VISITOR_AUTH_ROUTES = ["/login", "/sessao-expirada"] as const;

export function isVisitorRoute(path: string): boolean {
  const pathname = normalizePathname(path);
  return (
    VISITOR_AUTH_ROUTES.some((route) => pathname === route) ||
    VISITOR_ROUTES.some((pattern) => matchesExactRoutePattern(pathname, pattern))
  );
}

const DEFAULT_CLINICAL_ROLES: readonly RouteUserRole[] = ["admin", "professional"];
const READER_CLINICAL_ROLES: readonly RouteUserRole[] = ["admin", "professional", "reader"];
// A Sonda Dez foi desenhada para aplicação pela assistente. Ela não persiste
// dados e entrega somente registro observacional para revisão médica.
const DIRECT_TEST_ROLES: readonly RouteUserRole[] = [
  "admin",
  "professional",
  "operator",
];
const CLINICAL_ROLE_OVERRIDES: ReadonlyArray<{
  route: string;
  roles: readonly RouteUserRole[];
}> = [
  // Configurações da conta e da clínica usam as permissões da membership
  // retornadas pelo backend. Abrir a tela não concede acesso ao prontuário.
  { route: "/configuracoes", roles: ["admin", "professional", "reader", "operator"] },
  { route: "/recepcao", roles: ["admin", "professional", "operator"] },
  // Pré-consulta (curadoria de 15/12/2026): fora da área livre dos pais; a
  // recepção continua preenchendo junto com a família no aparelho da clínica.
  { route: "/pre-consulta", roles: ["admin", "professional", "operator"] },
  // Superpowers (hub e roteiros) recebe DIRECT_TEST_ROLES pelo map abaixo: admin, profissional e operator.
  // reader e visitor ficam de fora. Os roteiros estão em ASSISTANT_EXAM_ROUTES, portanto são remote-only.
  ...ASSISTANT_EXAM_ROUTES.map(route => ({ route, roles: DIRECT_TEST_ROLES })),
  { route: "/alfabeto", roles: DIRECT_TEST_ROLES },
  { route: "/numeros", roles: DIRECT_TEST_ROLES },
  // A secretária opera a agenda administrativa sem receber acesso ao prontuário.
  { route: "/agenda", roles: ["admin", "professional", "operator"] },
  { route: "/super-neuropad-game", roles: DIRECT_TEST_ROLES },
  { route: "/super-neuropad-nao-verbal", roles: DIRECT_TEST_ROLES },
  { route: "/neuropad-arena", roles: DIRECT_TEST_ROLES },
  { route: "/testes-diretos", roles: DIRECT_TEST_ROLES },
  { route: "/testes-reconhecimento", roles: DIRECT_TEST_ROLES },
  { route: "/testes-cognitivos", roles: DIRECT_TEST_ROLES },
  { route: "/cognitiva", roles: DIRECT_TEST_ROLES },
  { route: "/direct5", roles: DIRECT_TEST_ROLES },
  { route: "/por-faixa-etaria", roles: DIRECT_TEST_ROLES },
  { route: "/avaliacao-pre-consulta-faixa-etaria", roles: DIRECT_TEST_ROLES },
  { route: "/jogos-familia", roles: DIRECT_TEST_ROLES },
  // As origens de redirect legado da Sonda Dez herdam a política do destino:
  // sem isso o guard decidiria a origem pelos papéis default (sem operator)
  // e bloquearia o bookmark da assistente antes de o <Redirect> rodar. Antes
  // desta unificação, 13 dessas rotas ainda liberavam o papel reader por
  // shim — acesso incidental que a rota canônica nunca concedeu.
  ...Object.keys(LEGACY_DIRECT_TEST_REDIRECTS).map((route) => ({
    route,
    roles: DIRECT_TEST_ROLES,
  })),
];

function normalizePathname(path: string): string {
  const pathname = path.split(/[?#]/, 1)[0] || "/";
  return pathname !== "/" ? pathname.replace(/\/+$/, "") : "/";
}

function matchesExactRoutePattern(pathname: string, pattern: string): boolean {
  const pathSegments = pathname.split("/").filter(Boolean);
  const patternSegments = pattern.split("/").filter(Boolean);
  return (
    pathSegments.length === patternSegments.length &&
    patternSegments.every(
      (segment, index) => segment.startsWith(":") || segment === pathSegments[index],
    )
  );
}

export function isRouteSensitive(path: string): boolean {
  const pathname = normalizePathname(path);
  return SENSITIVE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export function isReaderClinicalRoute(path: string): boolean {
  const pathname = normalizePathname(path);
  return READER_CLINICAL_ROUTES.some((pattern) =>
    matchesExactRoutePattern(pathname, pattern),
  );
}

function getDefaultClinicalRoles(path: string): readonly RouteUserRole[] {
  const pathname = normalizePathname(path);
  const override = CLINICAL_ROLE_OVERRIDES.find(({ route }) =>
    matchesExactRoutePattern(pathname, route),
  );
  if (override) return override.roles;
  return isReaderClinicalRoute(pathname) ? READER_CLINICAL_ROLES : DEFAULT_CLINICAL_ROLES;
}

interface RouteAccessInput {
  path: string;
  accessMode: RouteAccessMode;
  isAuthenticated: boolean;
  isLoading: boolean;
  userRole?: RouteUserRole | null;
  userIsAppOwner?: boolean;
  allowedRoles?: readonly RouteUserRole[];
  localPinConfigured?: boolean;
  localPinUnlocked?: boolean;
}

export function decideRouteAccess({
  path,
  accessMode,
  isAuthenticated,
  isLoading,
  userRole,
  userIsAppOwner = false,
  allowedRoles,
  localPinConfigured = false,
  localPinUnlocked = false,
}: RouteAccessInput): RouteAccessDecision {
  // O visitante autenticado só vê escalas, inclusive no lugar de rotas públicas.
  if (accessMode === "remote" && isAuthenticated && userRole === "visitor") {
    return isVisitorRoute(path) ? "allow" : "forbidden";
  }
  // O renderizador pertence à conta administradora configurada no servidor.
  // PIN local, modo aberto e demais contas admin não concedem esta permissão.
  if (normalizePathname(path) === "/renderizador") {
    if (accessMode === "checking" || isLoading) return "checking";
    if (accessMode !== "remote") return "forbidden";
    if (!isAuthenticated) return "login";
    return userRole === "admin" && userIsAppOwner ? "allow" : "forbidden";
  }
  // A aba da assistente é exclusiva de sessão remota, inclusive em builds de demonstração.
  // Novas atividades autorais não herdam as exceções da assistente
  // para operadores administrativos. Catálogo e links diretos usam o mesmo gate.
  const pathname = normalizePathname(path);
  if (GUIDED_ACTIVITY_ROUTES.some(route => matchesExactRoutePattern(pathname, route))) {
    if (accessMode === "checking" || isLoading) return "checking";
    if (accessMode !== "remote") return "forbidden";
    if (!isAuthenticated) return "login";
    return userRole && DEFAULT_CLINICAL_ROLES.includes(userRole) ? "allow" : "forbidden";
  }
  const assistantExam = ASSISTANT_EXAM_ROUTES.some(route => route === pathname);
  if (!assistantExam && !isClinicalRoute(path)) return "allow";
  if (accessMode === "checking" || isLoading) return "checking";
  if (accessMode === "local") {
    return !assistantExam && localPinConfigured && localPinUnlocked ? "allow" : "forbidden";
  }
  if (!isAuthenticated) return "login";
  const effectiveRoles = allowedRoles ?? getDefaultClinicalRoles(path);
  if (effectiveRoles?.length && (!userRole || !effectiveRoles.includes(userRole))) {
    return "forbidden";
  }
  return "allow";
}

export function canRenderNavigationItem({
  path,
  accessMode,
  isAuthenticated,
  isLoading,
  userRole,
  userIsAppOwner = false,
  localPinConfigured = false,
  localPinUnlocked = false,
}: Omit<RouteAccessInput, "allowedRoles">): boolean {
  if (accessMode === "remote" && isAuthenticated && isLiveUnavailableNavRoute(path)) return false;
  return (
    decideRouteAccess({
      path,
      accessMode,
      isAuthenticated,
      isLoading,
      userRole,
      userIsAppOwner,
      localPinConfigured,
      localPinUnlocked,
    }) === "allow"
  );
}
