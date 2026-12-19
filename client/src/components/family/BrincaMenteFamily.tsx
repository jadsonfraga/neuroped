import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { createFamilyBrincaSubmit, readFamilyBrincaCapability, type FamilyBrincaState } from "./brincamente-transport";

const BrincaMente = lazy(() => import("./BrincaMente").then(({ BrincaMente }) => ({ default: BrincaMente })));
const endpoint = "/api/public-brincamente";

/** This component is mounted only after the existing family session has been confirmed. */
export function BrincaMenteFamily({ token }: { token: string }) {
  const [capability, setCapability] = useState<FamilyBrincaState | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(endpoint, {
          cache: "no-store",
          credentials: "omit",
          redirect: "error",
          headers: { Authorization: `Family ${token}` },
          signal: controller.signal,
        });
        const state = await readFamilyBrincaCapability(response);
        if (!controller.signal.aborted) setCapability(state);
      } catch {
        if (!controller.signal.aborted) setCapability(null);
      }
    })();
    return () => controller.abort();
  }, [token]);

  const save = useMemo(() => capability ? createFamilyBrincaSubmit({
    release: capability,
    nextRequestId: () => crypto.randomUUID(),
    deliver: async (payload) => {
      const response = await fetch(endpoint, {
        method: "POST",
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        headers: { Authorization: `Family ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("O registro não foi confirmado.");
      return response.json();
    },
  }) : null, [capability, token]);

  if (!capability || !save) return null;

  return (
    <details className="rounded-2xl border bg-card p-4">
      <summary className="min-h-12 cursor-pointer content-center text-base font-semibold">
        BrincaMente
      </summary>
      <div className="mt-2">
        {capability.ageMonths === null ? (
          <p className="text-sm text-muted-foreground">
            Não há brincadeiras disponíveis no momento. A equipe pode orientar você.
          </p>
        ) : (
          <Suspense fallback={<p role="status">Carregando as brincadeiras…</p>}>
            <BrincaMente
              enabled
              ageMonths={capability.ageMonths}
              releasedIds={capability.released.map((item) => item.activityId)}
              onSave={save}
              freezeUnconfirmed
            />
          </Suspense>
        )}
      </div>
    </details>
  );
}
