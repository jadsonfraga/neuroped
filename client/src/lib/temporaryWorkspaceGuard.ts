const beforeChange = "neuroped:before-temporary-workspace-change";
type Transition = "clinic" | "logout";

/** Aviso apenas para ações voluntárias da interface. Expiração e revogação
 * de sessão nunca dependem desta confirmação. Sem dados no evento. */
export function confirmWorkspaceTransition(kind: Transition): boolean {
  return window.dispatchEvent(new CustomEvent<Transition>(beforeChange, { cancelable: true, detail: kind }));
}

export function guardWorkspaceTransition(confirm: (kind: Transition) => boolean): () => void {
  const stopIfCanceled = (event: Event) => {
    if (!confirm((event as CustomEvent<Transition>).detail)) event.preventDefault();
  };
  window.addEventListener(beforeChange, stopIfCanceled);
  return () => window.removeEventListener(beforeChange, stopIfCanceled);
}
