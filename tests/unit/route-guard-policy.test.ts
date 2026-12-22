import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getAccessLevel, OPEN_ACCESS } from "../../client/src/security/accessPolicy.ts";
import {
  canRenderNavigationItem,
  decideRouteAccess,
  isReaderClinicalRoute,
  isRouteSensitive,
  isVisitorRoute,
  READER_CLINICAL_ROUTES,
  SENSITIVE_ROUTES,
  VISITOR_HOME,
  VISITOR_ROUTES,
} from "../../client/src/security/routeGuardPolicy.ts";
import { isLiveUnavailableNavRoute, LIVE_UNAVAILABLE_NAV_ROUTES } from "../../client/src/security/liveUnavailableRoutes.ts";

// Modo ACESSO ABERTO (decisão do autor): sem qualquer senha, TODA rota é pública
// e o RouteGuard sempre libera. As asserções de fail-closed abaixo (o modelo
// seguro por padrão) valem apenas quando OPEN_ACCESS === false.
if (OPEN_ACCESS) {
  for (const path of ["/", "/prontuario", "/pacientes", "/documentos", "/mchat", "/filtro", "/receita-c1"]) {
    assert.equal(getAccessLevel(path), "public", `${path} deve abrir sem senha no modo aberto`);
    assert.equal(
      decideRouteAccess({ path, accessMode: "remote", isAuthenticated: false, isLoading: false }),
      "allow",
      `${path} deve liberar no modo aberto`,
    );
  }
  assert.equal(decideRouteAccess({ path: "/renderizador", accessMode: "remote", isAuthenticated: false, isLoading: false }), "login");
  assert.equal(decideRouteAccess({ path: "/renderizador", accessMode: "local", isAuthenticated: false, isLoading: false, localPinConfigured: true, localPinUnlocked: true }), "forbidden");
  // Referencia os símbolos importados para não disparar no-unused sob o early-exit.
  void isReaderClinicalRoute; void isRouteSensitive; void READER_CLINICAL_ROUTES; void SENSITIVE_ROUTES; void readFileSync;
  console.log("✓ modo ACESSO ABERTO: app inteiro libera sem PIN nem login");
  process.exit(0);
}

for (const path of [
  "/",
  "/mchat",
  "/cars",
  "/generic-scale/smfq",
  "/recepcao",
  "/prontuario",
  "/documentos",
  "/assinatura-digital",
  "/satisfacao-medicacao",
  "/plano-terapeutico",
  "/plano-intervencao",
  "/fichas-registro",
  "/laudo-neuroped",
  "/receita-c1",
  "/receita-c1-express",
  "/diario-escola",
  "/inventarios-escola",
  "/rota-clinica-adicionada-no-futuro",
  "/familiares",
  "/login-admin",
  "/login/admin",
  "/login%2Fadmin",
  "/familia/prontuario",
  "/pre-consulta/interno",
  "/verificar/relatorio",
  "/filtro/paciente",
  "/caa/prontuario",
  "/portal-familia/paciente/123",
  "/portal-familia/novidades/interno",
]) {
  assert.equal(getAccessLevel(path), "clinical", `${path} deve falhar fechado`);
}

for (const path of [
  "/login",
  "/login?next=%2Fpacientes",
  "/sessao-expirada",
  "/termos",
  "/familia",
  "/brincando-e-aprendendo",
  "/missao-saude",
  "/pre-retorno",
  "/efeitos-colaterais",
  "/verificar",
  "/portal-familia/novidades",
  "/portal-familia/novidades/",
  "/portal-familia/acesso",
  "/portal-familia/acesso?origem=app",
]) {
  assert.equal(
    getAccessLevel(path),
    "public",
    `${path} deve permanecer pública`,
  );
}

// Curadoria de 15/12/2026: estas saíram da área livre dos pais e pedem login.
{
  const remote = (path: string, userRole?: "admin" | "professional" | "reader" | "operator", authenticated = Boolean(userRole)) =>
    decideRouteAccess({ path, accessMode: "remote", isAuthenticated: authenticated, isLoading: false, userRole });
  for (const path of ["/pre-consulta", "/filtro", "/filtro-escalas", "/curvas-crescimento"]) {
    assert.equal(getAccessLevel(path), "clinical", `${path} não pode voltar a ser pública`);
    assert.equal(remote(path), "login", `${path} sem login deve ir para a tela de login`);
    assert.equal(remote(path, "professional"), "allow", `${path} abre para o profissional`);
    assert.equal(remote(path, "admin"), "allow", `${path} abre para o administrador`);
  }
  // A recepção continua preenchendo a pré-consulta; filtro e curvas não são dela.
  assert.equal(remote("/pre-consulta", "operator"), "allow");
  assert.equal(remote("/pre-consulta", "reader"), "forbidden");
  for (const path of ["/filtro", "/filtro-escalas", "/curvas-crescimento"]) {
    assert.equal(remote(path, "reader"), "allow", `${path} mantém a leitura do reader`);
    assert.equal(remote(path, "operator"), "forbidden", `${path} não abre para a recepção`);
  }
}

assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "checking",
    isAuthenticated: false,
    isLoading: true,
  }),
  "checking",
);

const REQUIRED_SENSITIVE_ROUTES = [
  "/exame-neurologico-mental",
  "/exame-via-assistente",
  "/avaliacao-pre-consulta-faixa-etaria",
  "/pant",
  "/renderizador",
  "/assinatura-digital",
  "/documentos",
  "/pacientes",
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
  "/laudo-neuroped",
  "/receita-c1",
  "/receita-c1-express",
  "/diario-escola",
  "/inventarios-escola",
  "/testes-diretos",
  "/testes-reconhecimento",
  "/testes-cognitivos",
  "/cognitiva",
  "/epilepsia",
  "/cefaleia",
  "/diario-sono",
  "/diario-alimentar",
  "/diario-aderencia",
  "/diario-desregulacao",
  "/diario-dieta-sensorial",
  "/recepcao",
] as const;
const sensitiveRouteSet = new Set<string>(SENSITIVE_ROUTES);
assert.equal(sensitiveRouteSet.size, SENSITIVE_ROUTES.length);
for (const path of REQUIRED_SENSITIVE_ROUTES) {
  assert.equal(
    sensitiveRouteSet.has(path),
    true,
    `${path} não pode desaparecer do inventário sensível`,
  );
  assert.equal(isRouteSensitive(path), true);
}

const appSource = readFileSync(
  new URL("../../client/src/App.tsx", import.meta.url),
  "utf8",
);
const registeredRoutePatterns = [
  ...appSource.matchAll(/<Route\s+path="([^"]+)"/g),
].map((match) => match[1]);
const registeredRouteSet = new Set(registeredRoutePatterns);
assert.equal(registeredRouteSet.size, registeredRoutePatterns.length);
// As origens dos redirects legados de instrumento são <Route> reais no App,
// renderizadas data-driven a partir do mapa (não aparecem como literal no
// fonte). Sem elas o inventário reader reprovaria rotas que existem de fato.
const { LEGACY_INSTRUMENT_REDIRECTS, LEGACY_DIRECT_TEST_REDIRECTS } = await import(
  "../../client/src/data/legacyInstrumentRoutes.ts"
);
for (const from of [
  ...Object.keys(LEGACY_INSTRUMENT_REDIRECTS),
  ...Object.keys(LEGACY_DIRECT_TEST_REDIRECTS),
]) {
  assert.equal(
    registeredRouteSet.has(from),
    false,
    `${from} não pode ser redirect legado e <Route> literal ao mesmo tempo`,
  );
  registeredRouteSet.add(from);
}

const materializeRoute = (route: string) =>
  route.replace(/:[^/]+/g, "__test_param__");
const clinicalRouteSamples = registeredRoutePatterns
  .map(materializeRoute)
  .filter((path) => getAccessLevel(path) === "clinical");

const readerRouteSet = new Set<string>(READER_CLINICAL_ROUTES);
assert.equal(readerRouteSet.size, READER_CLINICAL_ROUTES.length);
for (const route of READER_CLINICAL_ROUTES) {
  assert.equal(
    registeredRouteSet.has(route),
    true,
    `${route} deve corresponder a uma rota real antes de liberar reader`,
  );
  const samplePath = materializeRoute(route);
  assert.equal(getAccessLevel(samplePath), "clinical");
  assert.equal(isRouteSensitive(samplePath), false);
  assert.equal(isReaderClinicalRoute(samplePath), true);
}

// Matrix independente do código de produção: apenas as páginas observacionais
// já autorizadas para assistentes, sem acesso às rotas do exame médico.
const operatorClinicalRoutes = new Set([
  "/recepcao", "/pre-consulta", "/exame-via-assistente", "/avaliar-direto", "/so-tablet", "/observacao-motora",
  "/guia-neurologico", "/eon-digital", "/amanda", "/alfabeto", "/numeros", "/agenda", "/super-neuropad-game",
  "/super-neuropad-nao-verbal", "/neuropad-arena", "/testes-diretos",
  "/testes-reconhecimento", "/testes-cognitivos", "/cognitiva", "/direct5", "/por-faixa-etaria",
  "/avaliacao-pre-consulta-faixa-etaria",
  // Versão para os pais da Sonda 10/OBS-10: mesmo acesso das versões da equipe.
  "/jogos-familia",
  "/superpowers",
  "/superpowers-trilha-6-12-ed1", "/superpowers-trilha-6-12-ed2", "/superpowers-trilha-6-12-ed3",
  "/superpowers-trilha-6-12-ed4", "/superpowers-trilha-6-12-ed5",
  "/superpowers-circuito-visual-2-6", "/superpowers-circuito-habilidades-2-6", "/superpowers-circuito-habilidades-6-13",
  "/superpowers-oficina-descobertas-2-6", "/superpowers-oficina-descobertas-6-17",
]);

for (const path of clinicalRouteSamples) {
  assert.equal(
    isRouteSensitive(path) || isReaderClinicalRoute(path),
    true,
    `${path} precisa ser classificada explicitamente como sensível ou reader`,
  );

  for (const userRole of ["reader", "operator"] as const) {
    const expected =
      path === "/configuracoes" || (userRole === "reader" && isReaderClinicalRoute(path))
        ? "allow"
        : operatorClinicalRoutes.has(path) && userRole === "operator"
          ? "allow"
          : "forbidden";
    assert.equal(
      decideRouteAccess({
        path,
        accessMode: "remote",
        isAuthenticated: true,
        isLoading: false,
        userRole,
      }),
      expected,
      `${userRole} recebeu decisão incorreta em ${path}`,
    );
  }
  for (const userRole of ["admin", "professional"] as const) {
    assert.equal(
      decideRouteAccess({
        path,
        accessMode: "remote",
        isAuthenticated: true,
        isLoading: false,
        userRole,
        userIsAppOwner: userRole === "admin" && path === "/renderizador",
      }),
      path === "/renderizador" && userRole !== "admin" ? "forbidden" : "allow",
      `${userRole} recebeu decisão incorreta em ${path}`,
    );
  }
}

// Apenas a identidade proprietária autenticada abre o renderizador; a senha/PIN local não basta.
for (const input of [
  { accessMode: "remote", isAuthenticated: true, userRole: "admin", userIsAppOwner: false, expected: "forbidden" },
  { accessMode: "remote", isAuthenticated: true, userRole: "professional", userIsAppOwner: true, expected: "forbidden" },
  { accessMode: "local", isAuthenticated: false, userRole: undefined, userIsAppOwner: false, expected: "forbidden" },
] as const) {
  assert.equal(decideRouteAccess({ path: "/renderizador", isLoading: false, ...input }), input.expected);
  assert.equal(canRenderNavigationItem({ path: "/renderizador", isLoading: false, ...input }), false);
}
assert.equal(decideRouteAccess({ path: "/renderizador", accessMode: "remote", isAuthenticated: true, isLoading: false, userRole: "admin", userIsAppOwner: true }), "allow");
assert.equal(canRenderNavigationItem({ path: "/renderizador", accessMode: "remote", isAuthenticated: true, isLoading: false, userRole: "admin", userIsAppOwner: true }), true);

// Regressão Codex/PR #866: consolidar as fichas nominais em /generic-scale/:id
// não pode custar ao reader o acesso que ele já tinha (bookmarks /vineland,
// /wisc5… e a própria superfície canônica).
assert.equal(isRouteSensitive("/generic-scale/vineland"), false);
assert.equal(isReaderClinicalRoute("/generic-scale/vineland"), true);
assert.equal(isReaderClinicalRoute("/generic-scale/vineland/extra"), false);
assert.equal(isReaderClinicalRoute("/vineland"), true);
assert.equal(
  decideRouteAccess({
    path: "/generic-scale/vineland",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "reader",
  }),
  "allow",
  "reader deve manter acesso à ficha canônica que substituiu as rotas nominais",
);

// Consolidação Sonda Dez: as origens de redirect herdam a política do destino
// (operator aplica; reader nunca foi papel da rota canônica /testes-diretos).
for (const legacyOrigin of ["/atencao-concentracao", "/cognitive-lab", "/cognitive-lab/tarefa-x"]) {
  assert.equal(
    decideRouteAccess({
      path: legacyOrigin,
      accessMode: "remote",
      isAuthenticated: true,
      isLoading: false,
      userRole: "operator",
    }),
    "allow",
    `operator deve poder seguir o bookmark legado ${legacyOrigin} até a Sonda Dez`,
  );
  assert.equal(
    decideRouteAccess({
      path: legacyOrigin,
      accessMode: "remote",
      isAuthenticated: true,
      isLoading: false,
      userRole: "reader",
    }),
    "forbidden",
    `reader não herda a Sonda Dez pela origem legada ${legacyOrigin}`,
  );
}

assert.equal(
  decideRouteAccess({
    path: "/testes-reconhecimento",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "operator",
  }),
  "allow",
  "operator deve poder abrir o reconhecimento visual dedicado",
);
assert.equal(
  decideRouteAccess({
    path: "/testes-reconhecimento",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "reader",
  }),
  "forbidden",
  "reader não deve receber acesso à aplicação direta",
);

// Testes cognitivos por faixa etária: superfície própria com a mesma política
// dos testes diretos; o bookmark antigo herda a política do novo destino.
for (const path of ["/testes-cognitivos", "/avaliacao-cognitiva-infantil", "/direct5"]) {
  assert.equal(
    decideRouteAccess({
      path,
      accessMode: "remote",
      isAuthenticated: true,
      isLoading: false,
      userRole: "operator",
    }),
    "allow",
    `operator deve poder abrir os testes cognitivos por ${path}`,
  );
  assert.equal(
    decideRouteAccess({
      path,
      accessMode: "remote",
      isAuthenticated: true,
      isLoading: false,
      userRole: "reader",
    }),
    "forbidden",
    `reader não deve receber acesso à aplicação direta por ${path}`,
  );
}

assert.equal(isReaderClinicalRoute("/classificacao/exemplo"), true);
assert.equal(isReaderClinicalRoute("/classificacao/exemplo/extra"), false);
assert.equal(isReaderClinicalRoute("/mchat?origem=menu"), true);
assert.equal(isReaderClinicalRoute("/mchat/"), true);
assert.equal(isReaderClinicalRoute("/mchat/interno"), false);
assert.equal(isReaderClinicalRoute("/rota-clinica-adicionada-no-futuro"), false);
assert.equal(isRouteSensitive("/pant"), true);
assert.equal(isRouteSensitive("/pant/relatorio?print=1"), true);
assert.equal(isRouteSensitive("/pantanal"), false, "prefixo deve respeitar segmento");
assert.equal(isRouteSensitive("/paciente-feliz"), false, "prefixo deve respeitar segmento");
assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "remote",
    isAuthenticated: false,
    isLoading: true,
  }),
  "checking",
);
assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: true,
  }),
  "checking",
);
assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "remote",
    isAuthenticated: false,
    isLoading: false,
  }),
  "login",
);
assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
  }),
  "forbidden",
  "sessão remota sem papel atribuído deve falhar fechada",
);
assert.equal(
  decideRouteAccess({
    path: "/rota-clinica-adicionada-no-futuro",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "reader",
  }),
  "forbidden",
  "rota clínica futura não pode herdar acesso reader",
);

assert.equal(
  decideRouteAccess({
    path: "/recepcao",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "reader",
    allowedRoles: ["admin", "professional", "operator"],
  }),
  "forbidden",
);
assert.equal(
  decideRouteAccess({
    path: "/recepcao",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "operator",
    allowedRoles: ["admin", "professional", "operator"],
  }),
  "allow",
);
assert.equal(
  decideRouteAccess({
    path: "/testes-diretos",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "operator",
  }),
  "allow",
  "assistente/operator deve poder abrir a Sonda Dez sem ampliar acesso às demais rotas clínicas",
);
assert.equal(
  decideRouteAccess({
    path: "/agenda",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "operator",
  }),
  "allow",
  "secretária/operator vinculada deve poder operar a agenda sem ampliar acesso clínico",
);

assert.equal(
  decideRouteAccess({
    path: "/recepcao/interno",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "operator",
  }),
  "forbidden",
  "descendente futuro da recepção não pode herdar a exceção de operator",
);
assert.equal(
  decideRouteAccess({
    path: "/familia",
    accessMode: "remote",
    isAuthenticated: false,
    isLoading: true,
  }),
  "allow",
);
assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "local",
    isAuthenticated: false,
    isLoading: false,
  }),
  "forbidden",
  "modo local sem PIN configurado deve falhar fechado",
);
assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "local",
    isAuthenticated: false,
    isLoading: false,
    localPinConfigured: false,
    localPinUnlocked: true,
  }),
  "forbidden",
  "marcador de desbloqueio antigo não substitui um verificador configurado",
);
assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "local",
    isAuthenticated: false,
    isLoading: false,
    localPinConfigured: true,
    localPinUnlocked: false,
  }),
  "forbidden",
);
assert.equal(
  decideRouteAccess({
    path: "/mchat",
    accessMode: "local",
    isAuthenticated: false,
    isLoading: false,
    localPinConfigured: true,
    localPinUnlocked: true,
  }),
  "allow",
);

assert.equal(
  decideRouteAccess({
    path: "/documentos",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "reader",
    allowedRoles: ["admin", "professional"],
  }),
  "forbidden",
  "perfil reader não pode ignorar o RBAC declarado pela rota",
);
assert.equal(
  decideRouteAccess({
    path: "/documentos",
    accessMode: "remote",
    isAuthenticated: true,
    isLoading: false,
    userRole: "professional",
    allowedRoles: ["admin", "professional"],
  }),
  "allow",
);

console.log(
  "✓ rotas remotas falham fechadas, preservam reader inventariado e aplicam RBAC defensivo",
);

// OBS-10 is an exact operator exception, never a public or descendant route.
for (const path of ["/avaliacao-pre-consulta-faixa-etaria/interno", "/avaliacao-pre-consulta-faixa-etaria-extra"]) {
  assert.equal(decideRouteAccess({ path, accessMode: "remote", isAuthenticated: true, isLoading: false, userRole: "operator" }), "forbidden");
}

// ── Login de visitante: abre SOMENTE as escalas ────────────────────────────
{
  const visitor = (path: string, authenticated = true) =>
    decideRouteAccess({ path, accessMode: "remote", isAuthenticated: authenticated, isLoading: false, userRole: "visitor" });

  for (const path of [
    "/biblioteca-instrumentos",
    "/instrumentos-padronizados",
    "/filtro",
    "/filtro-escalas",
    "/generic-scale/smfq",
    "/mchat",
    "/cars",
    "/snap",
    "/cdi2",
    "/vineland",
    "/escalas-neuropsiquiatria",
    "/login",
    "/sessao-expirada",
  ]) {
    assert.equal(visitor(path), "allow", `${path} deve abrir para o visitante`);
  }

  // Nada além das escalas: clínico, administrativo, público e conta.
  for (const path of [
    "/",
    "/onboarding",
    "/configuracoes",
    "/pacientes",
    "/paciente/abc",
    "/prontuario",
    "/documentos",
    "/laudo-neuroped",
    "/receita-c1",
    "/assinatura-digital",
    "/agenda",
    "/recepcao",
    "/exame-via-assistente",
    "/testes-diretos",
    "/direct5",
    "/super-neuropad-game",
    "/medicamentos",
    "/calculadora-dose",
    "/fluxograma",
    "/valores-referencia",
    "/qualidade",
    "/familia",
    "/agendar",
    "/planos",
    "/cadastro",
    "/privacidade",
    "/caa",
    "/mchat/extra",
    "/generic-scale",
  ]) {
    assert.equal(visitor(path), "forbidden", `${path} não pode abrir para o visitante`);
  }

  // Lista exata: nenhuma rota sensível ou de conta entra por engano.
  for (const route of VISITOR_ROUTES) {
    assert.equal(isRouteSensitive(route), false, `${route} está em SENSITIVE_ROUTES e não pode ser do visitante`);
    assert.ok(
      (READER_CLINICAL_ROUTES as readonly string[]).includes(route),
      `${route} precisa ser uma rota que o papel reader já tinha`,
    );
  }
  assert.ok(isVisitorRoute(VISITOR_HOME), "o destino pós-login precisa ser permitido");

  // Visitante só existe em sessão remota autenticada: local/anônimo não muda.
  assert.equal(
    decideRouteAccess({ path: "/mchat", accessMode: "remote", isAuthenticated: false, isLoading: false, userRole: "visitor" }),
    "login",
  );
  assert.equal(decideRouteAccess({ path: "/pacientes", accessMode: "remote", isAuthenticated: true, isLoading: false, userRole: "professional" }), "allow");

  console.log("✓ visitante: abre somente as escalas; clínico, conta e páginas públicas ficam fora");
}

// Diagnóstico 07/11/2026, achado 4: telas que só exibem o aviso de bloqueio em
// LIVE não são oferecidas no menu/dock/paleta; a rota em si continua liberada
// (o aviso explica o motivo) e o modo local/anônimo não muda.
{
  const live = { accessMode: "remote" as const, isAuthenticated: true, isLoading: false, userRole: "professional" as const };
  for (const route of LIVE_UNAVAILABLE_NAV_ROUTES) {
    assert.equal(canRenderNavigationItem({ ...live, path: route }), false, `${route} fora do menu em LIVE`);
    assert.equal(canRenderNavigationItem({ ...live, accessMode: "local", localPinConfigured: true, localPinUnlocked: true, path: route }), true, `${route} segue no menu local`);
  }
  assert.equal(isLiveUnavailableNavRoute("/recepcao?x=1"), true);
  assert.equal(canRenderNavigationItem({ ...live, path: "/pacientes" }), true);
  assert.equal(canRenderNavigationItem({ ...live, path: "/neuroacompanhamento" }), true, "página-guia continua no menu");
  assert.equal(canRenderNavigationItem({ ...live, path: "/conecta" }), true, "Conecta ancora o atalho DrJadsoneye e segue no menu");
  assert.equal(decideRouteAccess({ ...live, path: "/recepcao" }), "allow", "a rota mostra o aviso, não é negada");
  // Os seis diários do DiarioClinico gravam no prontuário da clínica (0039) e
  // voltam ao menu LIVE; a política não pode voltar a escondê-los.
  for (const route of ["/diario-sono", "/diario-alimentar", "/diario-aderencia", "/diario-desregulacao", "/diario-dieta-sensorial", "/diario-escola", "/epilepsia", "/cefaleia"]) {
    assert.equal(canRenderNavigationItem({ ...live, path: route }), true, `${route} no menu LIVE`);
  }
  // As rotas ainda listadas precisam de fato bloquear a persistência em LIVE.
  for (const file of ["pre-consulta", "pre-retorno", "recepcao"]) {
    assert.match(readFileSync(`client/src/pages/${file}.tsx`, "utf8"), /localPersistenceEnabled = !\(accessMode === "remote" && isAuthenticated\)/);
  }
  console.log("✓ menu LIVE: telas sem armazenamento da clínica não aparecem; rota segue explicando o bloqueio");
}
