export interface ExpressHealthEnvironment {
  NEUROPED_JWT_SECRET?: string;
}

/**
 * Contrato público mínimo, espelho do GET /api/health do Cloudflare:
 * só o que o cliente consome (status/database/authentication). Stack,
 * versão, ambiente e provedor de storage não são expostos sem autenticação.
 */
export function buildExpressHealth(
  env: ExpressHealthEnvironment = process.env as ExpressHealthEnvironment,
) {
  const jwtConfigured = (env.NEUROPED_JWT_SECRET?.trim().length ?? 0) >= 32;
  return {
    status: "ok",
    // Todas as rotas Express usam o mesmo adapter better-sqlite3. Produção
    // canônica usa Cloudflare Functions + D1; DATABASE_URL não é anunciado.
    database: "sqlite",
    authentication: {
      // Este servidor expõe prontuários/APIs clínicas protegidas. A ausência de
      // segredo é erro de configuração, nunca permissão para cair no PIN local.
      required: true,
      configured: jwtConfigured,
    },
  } as const;
}
