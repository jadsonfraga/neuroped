// @ts-check
/**
 * validate-public-split.mjs — Catraca da separação PÚBLICO × MÉDICO.
 *
 * Trava o invariante de segurança: rotas clínicas/sensíveis NUNCA podem cair na
 * allowlist pública (que dispensa PIN/JWT). A allowlist é exata: uma nova
 * subrota não herda acesso público silenciosamente.
 *
 * Executado via tsx: npm run validate:public (e dentro de `npm run verify`).
 */
import { readFileSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..", "..");

const { isPublicRoute, normalizePath, PUBLIC_ROUTES } = await import(
  pathToFileURL(resolve(repoRoot, "client/src/lib/publicRoutes.ts")).href
);
const appSource = readFileSync(resolve(repoRoot, "client/src/App.tsx"), "utf8");
const registeredRoutes = new Set(
  [...appSource.matchAll(/<Route\s+path="([^"]+)"/g)].map((match) => match[1]),
);

// Rotas que DEVEM ficar SEMPRE atrás do PIN (nunca públicas).
const MUST_BE_GATED = [
  "/", "/pacientes", "/prontuario", "/recepcao", "/agenda",
  "/receita-c1", "/receita-c1-express", "/laudo-neuroped", "/documentos",
  "/medicamentos", "/farmacologia", "/calculadora-dose", "/valores-referencia",
  "/pant", "/fichas-registro", "/prescricao",
  "/diario-escola", "/inventarios-escola", "/assinatura-digital",
  "/plano-terapeutico", "/plano-intervencao",
  "/mchat", "/cars", "/denver", "/vineland", "/bayley", "/wisc5",
  // Curadoria de 15/12/2026: fora da área livre dos pais.
  "/pre-consulta", "/filtro", "/filtro-escalas", "/curvas-crescimento",
];

// Rotas que DEVEM ficar públicas (para as famílias).
const MUST_BE_PUBLIC = [
  "/login", "/sessao-expirada",
  // Recuperação de senha self-service: por definição sem sessão; nenhuma tela
  // exibe dado clínico e o reset exige token de uso único enviado por e-mail.
  "/esqueci-senha", "/redefinir-senha",
  // Confirmação de posse do e-mail: quem abre o link do e-mail normalmente
  // ainda não tem sessão. A tela não exibe dado clínico algum — só consome o
  // token de uso único ou pede reenvio (resposta anti-enumeração).
  "/verificar-email",
  "/familia", "/agendar", "/marcacao", "/pre-retorno", "/efeitos-colaterais", "/verificar",
  "/orientacao-parental", "/glossario", "/portal-familia",
  "/portal-familia/novidades", "/portal-familia/acesso",
  // Novidades em Neuropediatria (frente da avaliação 7,5→9,0, 18/12/2026):
  // página editorial que só republica título, referência e link do PubMed,
  // com rótulo de tradução automática — nenhum dado clínico, nenhuma escrita.
  // O atalho /novidades só redireciona para a rota canônica.
  "/novidades", "/novidades-neuropediatria",
  // Área da família com login próprio (login + código gerados na consulta):
  // a página pública é só a casca de entrada; nenhum dado clínico é exibido
  // sem a credencial familiar válida, revalidada no servidor a cada chamada.
  "/area-familia",
  "/marcos-desenvolvimento", "/caa",
  "/brincando-e-aprendendo", "/missao-saude",
  "/sobre", "/sobre-neuroped", "/servicos-clinica", "/termos", "/ajuda", "/acessibilidade", "/consentimento-lgpd",
  // Qualidade e segurança (frente da avaliação 7,5→9,0, 18/12/2026): página
  // institucional de princípios e fotos aprovadas; o painel interno de
  // auditoria de assets segue restrito ao admin dentro da própria página.
  "/qualidade",
  // Especialidades (decisão do autor, 30/12/2026): página institucional das
  // áreas atendidas. Nenhum dado clínico; o próximo passo é o contato com a
  // recepção, que é quem agenda (paciente nunca se autoagenda).
  "/especialidades",
  // Termos de Uso da assinatura e Política de Privacidade: quem vai se cadastrar
  // precisa lê-los antes de existir uma conta. Texto institucional, sem dado clínico.
  "/termos-de-uso", "/privacidade",
  // Exclusão de conta: link web público exigido pelo Play; a página só
  // explica o caminho e a solicitação exige conta autenticada + senha atual.
  "/exclusao-de-conta",
  // Funil SaaS self-service (transformação SaaS, 2026-09): nenhuma das três
  // exibe dado clínico. /cadastro é só formulário (o backend decide se o
  // signup está habilitado); /invite é gated pelo token único do convite;
  // /billing/retorno mostra apenas o status do checkout, sem dados.
  // Página comercial: quem ainda não é cliente precisa descobrir o que o
  // produto é e quanto custa antes de existir uma conta. Nenhum dado clínico.
  "/planos",
  "/cadastro", "/invite", "/billing/retorno",
  // Material educativo para famílias, apenas em memória.
  "/portal-familia/alfabetizacao",
  // BrincaMente (conclusão da #1969, 19/12/2026): a página pública é só a
  // casca de entrada da área da família; nenhum dado clínico é exibido sem a
  // credencial familiar válida, revalidada no servidor a cada chamada — a
  // criança e a clínica derivam exclusivamente da sessão familiar e o
  // servidor falha fechado (503) sem a flag BRINCAMENTE_ENABLED.
  "/portal-familia/brincamente",
  // Inventário TEA (21/12/2026): mesmo desenho do BrincaMente — a página
  // pública é só a casca de entrada da área da família; nenhum dado clínico
  // é exibido sem a credencial familiar válida, revalidada no servidor a
  // cada chamada, e o servidor falha fechado (503) sem a flag
  // INVENTARIO_TEA_ENABLED. A família só vê/responde transversais e
  // perguntas da faixa autorizada da aplicação em andamento.
  "/portal-familia/inventario-tea",
];

const errors = [];
const expectedPublicRouteSet = new Set(MUST_BE_PUBLIC);

for (const route of MUST_BE_GATED) {
  if (isPublicRoute(route)) {
    errors.push(`Rota sensível "${route}" está PÚBLICA — deveria exigir PIN.`);
  }
}
for (const route of MUST_BE_PUBLIC) {
  if (!isPublicRoute(route)) {
    errors.push(`Rota de família "${route}" NÃO está pública — famílias ficariam travadas.`);
  }
}

if (new Set(PUBLIC_ROUTES).size !== PUBLIC_ROUTES.length) {
  errors.push("A allowlist pública contém rotas duplicadas.");
}

for (const route of PUBLIC_ROUTES) {
  if (!expectedPublicRouteSet.has(route)) {
    errors.push(`Rota pública não aprovada pelo contrato independente: "${route}".`);
  }
  if (normalizePath(route) !== route || route.includes(":") || route.includes("*")) {
    errors.push(`Entrada pública não canônica ou dinâmica: "${route}".`);
  }
  if (!registeredRoutes.has(route)) {
    errors.push(`Entrada pública sem rota correspondente em App.tsx: "${route}".`);
  }

  const descendantProbe = `${route}/__neuroped_access_regression_probe__`;
  if (isPublicRoute(descendantProbe)) {
    errors.push(
      `A subrota futura "${descendantProbe}" herdou acesso público de "${route}".`,
    );
  }
}

for (const registeredRoute of registeredRoutes) {
  const samplePath = registeredRoute.replace(/:[^/]+/g, "__test_param__");
  const expectedPublic = expectedPublicRouteSet.has(registeredRoute);
  if (isPublicRoute(samplePath) !== expectedPublic) {
    errors.push(
      `Classificação divergente em App.tsx: "${registeredRoute}" deveria ser ${expectedPublic ? "pública" : "clínica"}.`,
    );
  }
}

if (errors.length) {
  console.error(`\n[public-split] ✗ ${errors.length} problema(s):`);
  for (const error of errors) console.error(`  · ${error}`);
  console.error("\nRevise a allowlist em client/src/lib/publicRoutes.ts.");
  process.exit(1);
}

console.log(
  `[public-split] ✓ ${PUBLIC_ROUTES.length} rotas públicas exatas; ${MUST_BE_GATED.length} rotas sensíveis confirmadas atrás dos gates clínicos.`,
);
