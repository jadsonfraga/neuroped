import { SUPERPOWERS_STATUS, SUPERPOWERS_TABS, SUPERPOWERS_TOOLS } from "@shared/superpowers/catalog";
import { SuperpowersPanel } from "./SuperpowersPanel";

/**
 * Página de um roteiro Superpowers, com rota própria, como OBSERVA-TEA-2A6. Diferente da
 * trilha TEA, não há gravação no paciente: o app não guarda o conteúdo dos campos.
 */
export default function SuperpowersToolPage({ toolId }: { toolId: string }) {
  const tool = SUPERPOWERS_TOOLS.find((candidate) => candidate.tabId === toolId);
  const tab = SUPERPOWERS_TABS.find((candidate) => candidate.id === toolId);
  if (!tool || !tab) {
    return (
      <p role="alert" className="mx-auto max-w-6xl p-4 text-sm">
        Roteiro não encontrado.
      </p>
    );
  }
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6">
      {/* Compacto de propósito: o roteiro dentro da moldura já traz a própria capa. */}
      <div>
        <h1 className="text-xl font-bold leading-tight text-foreground">{tool.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {tool.subtitle}. Os campos existem só nesta tela. O app não grava o conteúdo nem o associa a paciente.
        </p>
      </div>
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{SUPERPOWERS_STATUS}</p>
      <SuperpowersPanel tab={tab} />
    </div>
  );
}
