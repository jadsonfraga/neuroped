import { authFetch } from "@/lib/authClient";

/**
 * Abre o histórico local da BoaConsulta (página estática isolada, sem rede).
 * Curadoria de 15/12/2026: na produção a pasta só é servida com o cookie que
 * GET /api/tools/boaconsulta-history-ticket emite para a equipe logada.
 * Instalações locais/offline não têm o servidor; ali a página abre direto.
 */
export const BOACONSULTA_HISTORY_TICKET_API = "/api/tools/boaconsulta-history-ticket";

export function boaconsultaHistoryUrl(): string {
  return `${import.meta.env.BASE_URL}historico-boaconsulta/index.html`;
}

export type OpenHistoryResult = "opened" | "denied";

export async function openBoaConsultaHistory(accessMode: string): Promise<OpenHistoryResult> {
  const url = boaconsultaHistoryUrl();
  if (accessMode === "remote") {
    const response = await authFetch(BOACONSULTA_HISTORY_TICKET_API, { method: "GET", cache: "no-store" });
    if (!response.ok) return "denied";
  }
  // Abre como o link original: aba nova sem opener e sem referer (a página de
  // origem pode conter o paciente). O clique ainda está na janela de ativação.
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.referrerPolicy = "no-referrer";
  document.body.append(link);
  link.click();
  link.remove();
  return "opened";
}
