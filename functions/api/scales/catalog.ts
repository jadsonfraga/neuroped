/**
 * GET /api/scales/catalog
 *
 * Catálogo de referência de instrumentos neuropsiquiátricos (pontos de corte,
 * faixas etárias e uso clínico). Até a curadoria de 15/12/2026 o arquivo era
 * servido em client/public/data, ao alcance de qualquer pessoa. Agora só sai
 * por aqui, para sessão válida: o _middleware.ts já recusa requisição sem
 * sessão e este handler repete a checagem (fail-closed também quando o
 * middleware não autentica, por exemplo sem banco configurado).
 *
 * O conteúdo clínico não é alterado aqui; a fonte única é
 * data/neuroped_escalas_neuropsiquiatria_infantil_100.json.
 */
import catalog from "../../../data/neuroped_escalas_neuropsiquiatria_infantil_100.json";
import type { AuthContextData } from "../auth/_authorization";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "private, no-store",
};

export const onRequestGet: PagesFunction = async (context) => {
  const user = (context.data as AuthContextData | undefined)?.authUser;
  if (!user?.id) {
    return new Response(JSON.stringify({ error: "Não autenticado.", code: "UNAUTHENTICATED" }), {
      status: 401,
      headers: JSON_HEADERS,
    });
  }
  return new Response(JSON.stringify(catalog), { status: 200, headers: JSON_HEADERS });
};
