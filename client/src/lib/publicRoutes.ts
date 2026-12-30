// Separação PÚBLICO × MÉDICO.
//
// SEGURO POR PADRÃO: só as rotas exatas listadas aqui ficam abertas (sem PIN) —
// para as famílias. QUALQUER outra rota, inclusive uma subrota nova sob um
// caminho público, é tratada como área médica e exige o PIN. Assim, nenhum
// conteúdo clínico (escalas, receitas, prontuário, doses…) vaza por esquecimento.
//
// ATENÇÃO DE SEGURANÇA: num site estático o PIN é apenas uma tranca de UI — o
// conteúdo já está no bundle. Isolamento REAL exige autenticação no servidor
// (ex.: Cloudflare Access num subdomínio médico). Ver docs/SEGURANCA-ACESSO.md.

// Curadoria de 15/12/2026 (decisão do autor): pré-consulta, filtro de escalas
// (/filtro e /filtro-escalas) e curvas de crescimento saíram desta lista e
// passaram a exigir login da equipe. Voltar qualquer uma delas exige nova
// decisão clínica, não só mudança de código (trava: public-curadoria-static).
export const PUBLIC_ROUTES = [
  "/login", // Entrada da autenticação remota
  "/esqueci-senha", // Solicita link de redefinição — por definição, sem sessão
  "/redefinir-senha", // Consome o token de redefinição enviado por e-mail
  "/verificar-email", // Consome o token de confirmação de posse do e-mail
  "/planos", // Página comercial pública: o que é, para quem, preço e CTA — sem dado clínico
  "/cadastro", // Cadastro self-service do SaaS (o backend decide se está habilitado)
  "/invite", // Aceite de convite de clínica (gated pelo token do convite)
  "/billing/retorno", // Retorno do checkout de assinatura; não exibe dado algum
  "/sessao-expirada", // Recuperação de sessão remota
  "/familia", // Capa pública (home das famílias)
  "/brincando-e-aprendendo", // Experiência educativa infantil sem dados clínicos
  "/missao-saude", // Percurso educativo em três estações, sem dados nem avaliação clínica
  "/agendar", // Contato/lista de espera; agendamento exclusivamente pela recepção; consultar/cancelar reserva existente
  "/marcacao", // Mesma página de contato com a recepção
  "/pre-retorno", // Atualização familiar antes do retorno
  "/efeitos-colaterais", // Alias familiar seguro do pré-retorno
  "/verificar", // Validação pública de documento/QR; processamento somente local
  "/orientacao-parental", // Orientação aos Pais
  "/glossario", // Glossário (linguagem acessível)
  "/portal-familia", // Portal da Família (home pública)
  "/portal-familia/alfabetizacao", // Brincadeiras de alfabetização, sem dados de pacientes
  "/portal-familia/brincamente", // BrincaMente: a página só mostra brincadeiras após login familiar validado no servidor; sem sessão, só orienta o acesso
  "/portal-familia/inventario-tea", // Inventário TEA: a página só mostra perguntas após login familiar validado no servidor; sem sessão, só orienta o acesso
  "/portal-familia/novidades", // Conteúdo editorial público do portal
  "/novidades", // Atalho curto das Novidades em Neuropediatria (redireciona para a rota canônica)
  "/novidades-neuropediatria", // Artigos do PubMed coletados por robô: título, referência e link da fonte, com rótulo de tradução automática — conteúdo editorial da fonte, sem dado clínico nem de paciente
  "/portal-familia/acesso", // Orientação pública de acesso ao portal
  "/area-familia", // Área da família: a página só abre dados após login familiar validado no servidor
  "/marcos-desenvolvimento", // Marcos do Desenvolvimento
  "/caa", // CAA · Vou Falar
  "/qualidade", // Qualidade e segurança: página institucional (princípios e fotos aprovadas); o painel interno de auditoria de assets segue restrito ao admin na própria página
  "/sobre", // Sobre
  "/servicos-clinica", // Serviços institucionais do NeuroPed SDG
  "/especialidades", // Especialidades atendidas (decisão do autor, 30/12/2026): página institucional, contato pela recepção, sem autoagendamento nem dado clínico
  "/termos", // Termos de uso e aviso legal público
  "/termos-de-uso", // Termos de Uso da assinatura (versionados, aceitos no cadastro)
  "/privacidade", // Política de Privacidade (versionada, aceita no cadastro)
  "/exclusao-de-conta", // Exclusão de conta: link web público (Play); solicitação exige login + senha atual
  "/sobre-neuroped", // Sobre o NeuroPed
  "/ajuda", // Ajuda
  "/acessibilidade", // Acessibilidade
  "/consentimento-lgpd", // Consentimento LGPD
] as const;

const PUBLIC_ROUTE_SET = new Set<string>(PUBLIC_ROUTES);

/** Home pública para onde mandamos as famílias a partir da tela do PIN. */
export const PUBLIC_HOME = "/familia";

export function normalizePath(input: string | null | undefined): string {
  const raw = (input || "/").replace(/^#/, "");
  const path = raw.split("?")[0]?.split("#")[0] || "/";
  const withSlash = path.startsWith("/") ? path : `/${path}`;
  return withSlash !== "/" ? withSlash.replace(/\/+$/, "") : "/";
}

/** Rota pública? Somente igualdade após normalização; subrotas não herdam acesso. */
export function isPublicRoute(input: string | null | undefined): boolean {
  return PUBLIC_ROUTE_SET.has(normalizePath(input));
}

/** Caminho da rota atual a partir do hash (roteamento por hash). */
export function currentHashPath(): string {
  if (typeof window === "undefined") return "/";
  return normalizePath(window.location.hash || "/");
}
