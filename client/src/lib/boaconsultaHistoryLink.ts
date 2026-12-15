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

export type OpenHistoryResult = "opened" | "same-tab" | "denied";

export async function openBoaConsultaHistory(accessMode: string): Promise<OpenHistoryResult> {
  const url = boaconsultaHistoryUrl();
  if (accessMode === "remote") {
    const response = await authFetch(BOACONSULTA_HISTORY_TICKET_API, { method: "GET", cache: "no-store" });
    if (!response.ok) return "denied";
  }
  // Dentro da janela de ativação do clique; se o navegador bloquear a aba
  // nova, abre na mesma aba (a página tem o link de volta ao resumo).
  const tab = window.open(url, "_blank");
  if (tab) {
    try {
      tab.opener = null;
    } catch {
      /* navegador já isolou a aba */
    }
    return "opened";
  }
  window.location.assign(url);
  return "same-tab";
}
