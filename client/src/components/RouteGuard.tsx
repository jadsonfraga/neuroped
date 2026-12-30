import type { ReactNode } from "react";
import { Redirect, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import {
  decideRouteAccess,
  isRouteSensitive,
  SENSITIVE_ROUTES,
  VISITOR_HOME,
} from "@/security/routeGuardPolicy";
import {
  hasConfiguredMasterPin,
  isMasterPinUnlocked,
} from "@/lib/masterPin";
import { isKnownRoute } from "@/security/knownRoutes";
import { readStateRouteParam, stashPendingRouteParams, withoutSensitiveParams } from "@/lib/sensitiveRouteParams";
import { isLiveBrowserLocalClinicalRouteDenied } from "@/lib/clinicalBrowserPersistencePolicy";

import { ClinicRouteBoundary } from "@/components/ClinicRouteBoundary";

export { isRouteSensitive, SENSITIVE_ROUTES };

type RouteRole = "admin" | "professional" | "reader" | "operator" | "visitor";

/** Caminho + consulta da navegação atual, para retomar o destino após o login. */
function currentHashTarget(path: string): string {
  if (typeof window === "undefined") return path;
  const raw = window.location.hash.replace(/^#/, "");
  const queryIndex = raw.indexOf("?");
  const hashQuery = queryIndex >= 0 ? raw.slice(queryIndex) : "";
  if (hashQuery) return `${path}${hashQuery}`;
  // O `next` de um login anterior fica na URL enquanto a pessoa navega sem
  // entrar. Reaproveitá-lo aninhava um destino dentro do outro a cada rota.
  const params = new URLSearchParams(window.location.search);
  params.delete("next");
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

/**
 * Destino do `next=` sem o identificador do paciente: o valor fica guardado na
 * aba e volta ao estado do histórico quando a pessoa chega ao destino.
 */
function loginTarget(path: string): string {
  const { target, params } = withoutSensitiveParams(currentHashTarget(path));
  const patientId = params.patientId || readStateRouteParam("patientId");
  if (patientId) stashPendingRouteParams(path, { patientId });
  return target;
}

function operationalRolesForPath(path: string, roles?: RouteRole[]): RouteRole[] | undefined {
  if (!roles || path !== "/agenda" || roles.includes("operator")) return roles;
  // A agenda é a única superfície explicitamente compartilhada com a recepção.
  // O backend ainda exige vínculo operator -> profissional e filtra as ações.
  return [...roles, "operator"];
}

export function RouteGuard({ children, roles }: { children: ReactNode; roles?: RouteRole[] }) {
  const [location] = useLocation();
  const { accessMode, isAuthenticated, isLoading, user } = useAuth();
  // Endereço inexistente: a página 404 não expõe conteúdo algum, então não há
  // o que proteger nem motivo para esperar a verificação de sessão.
  const unknownRoute = !isKnownRoute(location);
  const computedDecision = decideRouteAccess({
    path: location,
    accessMode,
    isAuthenticated,
    isLoading,
    userRole: user?.role,
    userIsAppOwner: user?.isAppOwner,
    allowedRoles: operationalRolesForPath(location, roles),
    localPinConfigured:
      accessMode === "local" && hasConfiguredMasterPin(),
    localPinUnlocked:
      accessMode === "local" && isMasterPinUnlocked(),
  });
  const decision = unknownRoute ? "allow" : computedDecision;

  if (decision === "checking") {
    return (
      <div
        className="flex min-h-[40vh] items-center justify-center p-6 text-center"
        role="status"
        aria-live="polite"
      >
        <div>
          <div
            className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-violet-600"
            aria-hidden="true"
          />
          <p className="font-semibold text-slate-700">Verificando acesso seguro…</p>
          <p className="mt-1 text-xs text-slate-500">
            O conteúdo restrito só será exibido após validar a sessão.
          </p>
        </div>
      </div>
    );
  }

  if (decision === "login") {
    // `location` já vem sem a query (o roteador separa caminho de consulta).
    // O destino pós-login precisa preservá-la: sem isso, um link profundo como
    // `#/prontuario?patientId=abc` voltaria depois do login como um prontuário
    // em branco, sem o paciente que motivou o acesso.
    return <Redirect to={`/login?next=${encodeURIComponent(loginTarget(location))}`} />;
  }

  if (decision === "forbidden" && user?.role === "visitor") {
    // Visitante fora das escalas: volta ao catálogo em vez de ver "não autorizado".
    return <Redirect to={VISITOR_HOME} replace />;
  }

  if (decision === "forbidden") {
    return (
      <section
        className="mx-auto my-10 max-w-lg rounded-2xl border border-destructive/25 bg-card p-6 text-center shadow-sm"
        role="alert"
      >
        <h1 className="text-lg font-bold text-foreground">Acesso não autorizado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Seu perfil não possui permissão para abrir esta área restrita.
        </p>
      </section>
    );
  }

  if (
    !unknownRoute &&
    accessMode !== "checking" &&
    isLiveBrowserLocalClinicalRouteDenied(location, accessMode, isAuthenticated)
  ) {
    return (
      <section
        className="mx-auto my-10 max-w-xl rounded-2xl border border-amber-500/30 bg-card p-6 shadow-sm"
        role="status"
        data-testid="live-browser-local-clinical-route-blocked"
      >
        <h1 className="text-lg font-bold text-foreground">Esta ferramenta não está disponível na sua conta</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Ela guardaria informações clínicas só neste navegador, fora do prontuário da clínica.
          Para proteger os dados, ela não abre, não lê registros antigos e não grava nada aqui.
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Para laudos, receitas e documentos do paciente, use a Central de Documentos.
        </p>
        <a href="#/documentos" className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">Abrir Central de Documentos</a>
      </section>
    );
  }

  return <ClinicRouteBoundary path={location}>{children}</ClinicRouteBoundary>;
}

export { operationalRolesForPath };