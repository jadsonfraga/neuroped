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
      <header className="rounded-3xl bg-primary px-5 py-6 text-primary-foreground sm:px-8">
        <p className="text-sm font-semibold opacity-90">Roteiro observacional</p>
        <h1 className="mt-1 text-3xl font-extrabold leading-tight sm:text-4xl">{tool.name}</h1>
        <p className="text-lg font-bold opacity-95">{tool.subtitle}</p>
        <p className="mt-2 max-w-3xl text-sm opacity-95 sm:text-base">
          Os campos existem só nesta tela. O app não grava o conteúdo nem o associa a paciente.
        </p>
      </header>
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{SUPERPOWERS_STATUS}</p>
      <SuperpowersPanel tab={tab} />
    </div>
  );
}
