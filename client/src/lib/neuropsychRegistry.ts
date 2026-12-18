import { authFetch } from "@/lib/authClient";

/**
 * Catálogo de referência de instrumentos neuropsiquiátricos (pontos de corte,
 * faixas etárias, uso clínico).
 *
 * Curadoria de 15/12/2026: o arquivo saiu de client/public/data, onde qualquer
 * pessoa o baixava sem login. Na produção (build `remote`) ele vem apenas de
 * GET /api/scales/catalog, com a sessão do profissional ou do visitante.
 *
 * Instalações locais/offline e os gates de navegador sem backend (build que não
 * é `remote`) seguem com o catálogo dentro do próprio build. O ramo abaixo é
 * eliminado em tempo de build quando VITE_AUTH_MODE=remote, então o pacote de
 * produção não carrega o JSON (trava: public-curadoria-static).
 */
export const NEUROPSYCH_REGISTRY_API = "/api/scales/catalog";

export interface NeuropsychRegistryPayload<Row = unknown> {
  escalas?: Row[];
}

export async function loadNeuropsychRegistry<Row = unknown>(): Promise<NeuropsychRegistryPayload<Row>> {
  if (import.meta.env.VITE_AUTH_MODE !== "remote") {
    const bundled = await import("../../../data/neuroped_escalas_neuropsiquiatria_infantil_100.json");
    return (bundled.default ?? bundled) as unknown as NeuropsychRegistryPayload<Row>;
  }
  const response = await authFetch(NEUROPSYCH_REGISTRY_API, {
    method: "GET",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Catálogo indisponível: ${response.status}`);
  return (await response.json()) as NeuropsychRegistryPayload<Row>;
}
