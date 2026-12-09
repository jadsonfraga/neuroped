/**
 * GET /api/superpowers/:id — roteiro observacional autoral (documento HTML).
 *
 * Somente leitura: nenhum dado de paciente, nenhuma escrita e nenhum cache
 * público (o middleware de /api já aplica no-store). O documento é entregue
 * para renderização isolada no cliente, em moldura sem origem, sem rede e sem
 * armazenamento. Autenticação vem do middleware de /api; o papel é validado aqui.
 */
import { getContextUser } from "../auth/_authorization";
import { json as jsonResponse } from "../_request";
import { canReadSuperpowers } from "./_access";
import { SUPERPOWERS_DOCS } from "./_content.generated";

export const onRequestGet: PagesFunction = async (context) => {
  const user = getContextUser(context);
  if (!user) return jsonResponse({ error: "Não autenticado.", code: "UNAUTHENTICATED" }, 401);
  if (!canReadSuperpowers(user.role)) {
    return jsonResponse({ error: "Acesso restrito a profissionais e operação.", code: "FORBIDDEN" }, 403);
  }
  const id = String(context.params.id ?? "");
  if (!Object.prototype.hasOwnProperty.call(SUPERPOWERS_DOCS, id)) {
    return jsonResponse({ error: "Roteiro não encontrado.", code: "NOT_FOUND" }, 404);
  }
  const doc = SUPERPOWERS_DOCS[id];
  const sha256 = await sha256Hex(doc.html);
  return jsonResponse({ id, title: doc.title, sha256, html: doc.html });
};

/** Digest do HTML entregue, calculado aqui; o código não guarda hash literal (ver scripts/superpowers/build-content.mjs). */
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
