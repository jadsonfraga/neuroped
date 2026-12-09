import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { SUPERPOWERS_STATUS, SUPERPOWERS_TABS } from "@shared/superpowers/catalog";
import { nextTabIndex } from "./frameProtocol";
import { SuperpowersPanel } from "./SuperpowersPanel";

const tabDomId = (id: string) => `superpowers-tab-${id}`;
const panelDomId = (id: string) => `superpowers-panel-${id}`;

export default function SuperpowersPage() {
  const firstId = SUPERPOWERS_TABS[0].id;
  const [active, setActive] = useState<string>(firstId);
  // Uma aba só monta o roteiro depois da primeira visita; depois fica montada e preserva o rascunho.
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set([firstId]));
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  const select = useCallback((id: string, focus: boolean) => {
    setActive(id);
    setVisited((previous) => (previous.has(id) ? previous : new Set([...previous, id])));
    if (focus) tabRefs.current.get(id)?.focus();
  }, []);

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = nextTabIndex(event.key, index, SUPERPOWERS_TABS.length);
    if (target === null) return;
    event.preventDefault();
    select(SUPERPOWERS_TABS[target].id, true);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-foreground">Superpowers</h1>
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{SUPERPOWERS_STATUS}</p>
      </header>
      <div role="tablist" aria-label="Roteiros Superpowers" className="flex flex-wrap gap-2">
        {SUPERPOWERS_TABS.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                if (node) tabRefs.current.set(tab.id, node);
                else tabRefs.current.delete(tab.id);
              }}
              type="button"
              role="tab"
              id={tabDomId(tab.id)}
              aria-selected={selected}
              aria-controls={panelDomId(tab.id)}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(tab.id, false)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              className={
                "min-w-[10rem] rounded-xl border-2 px-3 py-2 text-left transition " +
                (selected
                  ? "border-primary bg-primary text-primary-foreground shadow-md"
                  : "border-border bg-card text-foreground hover:border-primary/60")
              }
            >
              <span className="block text-[11px] font-semibold uppercase tracking-wide opacity-80">{tab.groupLabel}</span>
              <span className="block text-sm font-bold">{tab.label}</span>
            </button>
          );
        })}
      </div>
      {SUPERPOWERS_TABS.map((tab) => (
        <section
          key={tab.id}
          id={panelDomId(tab.id)}
          role="tabpanel"
          aria-labelledby={tabDomId(tab.id)}
          className={tab.id === active ? "flex flex-col gap-2" : "hidden"}
        >
          {visited.has(tab.id) ? <SuperpowersPanel tab={tab} /> : null}
        </section>
      ))}
    </div>
  );
}
