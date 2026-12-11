/**
 * GET /api/admin/health-detail
 *
 * Detalhe operacional completo que antes era exposto pelo GET /api/health
 * público (service/version/environment/timestamp/escuta/semanticSearch,
 * além do readiness que o público ainda precisa manter para os workflows).
 * Mesmo gate do diagnóstico de cripto: admin global ou a identidade E2E
 * reservada (sentinela técnica reader, sem membership, revalidada pelo
 * middleware) — é essa identidade que os workflows de auditoria já usam,
 * o que permite migrá-los do health público para cá numa etapa seguinte.
 * Nunca devolve segredo, dado clínico nem conteúdo de paciente.
 */
import { getContextUser, isAdmin } from "../auth/_authorization";
import { isReservedTechnicalEmail } from "../tenant/_core";
import { buildHealthDetail } from "../health";

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export const onRequestGet: PagesFunction<Parameters<typeof buildHealthDetail>[0]> =
  async (context) => {
    const user = getContextUser(context);
    if (!user) {
      return json({ error: "Não autenticado.", code: "UNAUTHENTICATED" }, 401);
    }

    const technicalSentinel =
      user.role === "reader" &&
      isReservedTechnicalEmail(context.env, user.email);

    if (!isAdmin(user) && !technicalSentinel) {
      return json({ error: "Acesso restrito.", code: "FORBIDDEN" }, 403);
    }

    const { degraded, body } = await buildHealthDetail(context.env);
    return json(body, degraded ? 503 : 200);
  };
