/**
 * Tranca do histórico local da BoaConsulta (curadoria de 15/12/2026).
 *
 * Os arquivos estáticos desta pasta só são servidos com o cookie emitido por
 * GET /api/tools/boaconsulta-history-ticket para a equipe logada. Sem cookie
 * válido, a página volta ao login do app; os scripts respondem 403. O
 * isolamento da página (CSP sem rede) é reaplicado aqui, porque respostas que
 * passam por Function não herdam garantidamente o client/public/_headers.
 */
import { TICKET_COOKIE, readCookie, usableSecret, verifyTicket } from "../api/tools/_boaconsultaHistoryTicket";

interface Env {
  NEUROPED_JWT_SECRET?: string;
}

const ISOLATION_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

export const LOGIN_REDIRECT = "/#/login?next=%2Fresumo-pre-consulta";

function denied(request: Request, status: 403 | 503): Response {
  const path = new URL(request.url).pathname;
  const isPage = path === "/historico-boaconsulta" || path.endsWith("/") || path.endsWith(".html");
  if (isPage && status === 403) {
    return new Response(null, { status: 302, headers: { ...ISOLATION_HEADERS, Location: LOGIN_REDIRECT } });
  }
  return new Response(status === 503 ? "Indisponível." : "Acesso restrito à equipe.", {
    status,
    headers: { ...ISOLATION_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const secret = usableSecret(context.env.NEUROPED_JWT_SECRET);
  if (!secret) return denied(context.request, 503);
  const ticket = readCookie(context.request.headers.get("Cookie"), TICKET_COOKIE);
  if (!(await verifyTicket(secret, ticket))) return denied(context.request, 403);
  const response = await context.next();
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(ISOLATION_HEADERS)) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};
