/**
 * GET /api/tools/boaconsulta-history-ticket
 *
 * Emite o cookie de acesso ao histórico local da BoaConsulta para a equipe
 * logada (admin, profissional e recepção). Sem sessão: o _middleware.ts da API
 * já responde 401; aqui a checagem se repete e falha fechada.
 * Ver functions/api/tools/_boaconsultaHistoryTicket.ts.
 */
import { getContextUser } from "../auth/_authorization";
import { TICKET_ROLES, issueTicket, ticketCookie, usableSecret } from "./_boaconsultaHistoryTicket";

interface Env {
  NEUROPED_JWT_SECRET?: string;
}

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const user = getContextUser(context);
  if (!user) return json(401, { error: "Não autenticado.", code: "UNAUTHENTICATED" });
  if (!TICKET_ROLES.has(user.role)) return json(403, { error: "Perfil sem acesso ao histórico.", code: "FORBIDDEN" });
  const secret = usableSecret(context.env.NEUROPED_JWT_SECRET);
  if (!secret) return json(503, { error: "Autenticação do servidor não configurada.", code: "AUTH_NOT_CONFIGURED" });
  const ticket = await issueTicket(secret, user.id);
  const secure = new URL(context.request.url).protocol === "https:";
  return json(200, { ok: true, path: "/historico-boaconsulta/index.html" }, { "Set-Cookie": ticketCookie(ticket, secure) });
};
