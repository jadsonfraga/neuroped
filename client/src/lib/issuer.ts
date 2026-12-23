import { useEffect, useState, useSyncExternalStore } from "react";
import { EMPTY_BRANDING, type ClinicBranding } from "@shared/clinic-branding";
import { authFetch, getAccessToken, getAuthSessionEpoch, isVisitorSession } from "@/lib/authClient";

/**
 * Emissor de documentos clínicos — fonte única de identidade.
 *
 * A identidade que assina laudos/receitas é a do USUÁRIO autenticado
 * (user_profiles); o papel timbrado (endereço/contato/razão social) é da
 * CLÍNICA ativa (clinic_settings). Nenhum template pode mais carregar
 * identidade hardcoded: sem perfil configurado, o documento declara a
 * ausência de registro — credencial profissional nunca é inventada.
 */
export interface DocumentIssuer {
  doctorName: string;
  credentialsLine: string;
  specialty: string;
  documentEmail: string;
  clinicName: string;
  addressLine1: string;
  addressLine2: string;
  phone: string;
  publicEmail: string;
  companyLine: string;
  motto: string;
  /** Marca da clínica ativa (cores, logo, cabeçalho/rodapé). Vazia = padrão NeuroPed. */
  branding: ClinicBranding;
  /** true quando o perfil profissional foi salvo em Configurações → Perfil. */
  profileConfigured: boolean;
}

// UNCONFIGURED_CREDENTIALS_NOTICE mora em ./issuerEmission (módulo sem
// dependências, usado pelos geradores de PDF e de impressão).
import { UNCONFIGURED_CREDENTIALS_NOTICE, setEmissionSessionProbe } from "./issuerEmission";

// A trava de emissão sem registro vale para sessão profissional autenticada
// (visitante não emite documento) cujo perfil o servidor já respondeu. Sem
// resposta do servidor (build estático, mirror, testes de navegador sem API)
// o documento segue declarando a ausência de registro, como antes.
setEmissionSessionProbe(
  () =>
    Boolean(getAccessToken()) &&
    !isVisitorSession() &&
    cachedIssuer?.scope === issuerScope() &&
    cachedIssuer.profileAnswered,
);
export {
  UNCONFIGURED_CREDENTIALS_NOTICE,
  EMISSION_BLOCKED_NO_CREDENTIALS,
  assertIssuerCanEmit,
  issuerEmissionBlockReason,
} from "./issuerEmission";

export function issuerCredentials(issuer: DocumentIssuer): string {
  return issuer.credentialsLine || UNCONFIGURED_CREDENTIALS_NOTICE;
}

/** Linha de contato do rodapé institucional (só o que existir). */
export function issuerContactLine(issuer: DocumentIssuer): string {
  return [issuer.addressLine1, issuer.addressLine2, issuer.phone, issuer.publicEmail]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Melhor esforço para "Cidade/UF" do papel timbrado a partir da segunda linha
 * de endereço configurada (ex.: "Petrolina/PE — CEP 56302-470" → "Petrolina/PE").
 * Vazio quando a clínica não configurou endereço — nunca inventado.
 */
export function issuerCityLine(issuer: DocumentIssuer): string {
  return (issuer.addressLine2 || "")
    .split(/CEP/i)[0]
    .replace(/[\s—·,-]+$/, "")
    .trim();
}

export { LEGACY_AUTHOR_SIGNATURE, issuerSignatureLine } from "./issuerSignature";

const EMPTY_ISSUER: DocumentIssuer = {
  doctorName: "",
  credentialsLine: "",
  specialty: "",
  documentEmail: "",
  clinicName: "",
  addressLine1: "",
  addressLine2: "",
  phone: "",
  publicEmail: "",
  companyLine: "",
  motto: "",
  branding: EMPTY_BRANDING,
  profileConfigured: false,
};

interface ProfileResponse {
  displayName: string;
  credentialsLine: string;
  specialty: string;
  documentEmail: string;
  configured: boolean;
  fallbackDisplayName: string;
  accountEmail: string;
}

interface TenantResponse {
  name: string;
  settings?: {
    displayName: string;
    addressLine1: string;
    addressLine2: string;
    phone: string;
    publicEmail: string;
    companyLine: string;
    motto: string;
  };
  branding?: ClinicBranding;
}

let cachedIssuer: { scope: string; issuer: DocumentIssuer; profileAnswered: boolean } | null = null;
let inflight: { scope: string; promise: Promise<DocumentIssuer> } | null = null;
let cacheGeneration = 0;
const listeners = new Set<() => void>();

// Session epoch changes on login/logout, but not on ordinary token refresh.
// This is a cache boundary only; API authorization remains server-side.
function issuerScope(): string {
  return JSON.stringify([getAuthSessionEpoch(), activeClinicId(), Boolean(getAccessToken()), cacheGeneration]);
}

function subscribeIssuer(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function activeClinicId(): string {
  try {
    return sessionStorage.getItem("neuroped:active-clinic-id") ?? "";
  } catch {
    return "";
  }
}

export async function loadIssuer(): Promise<DocumentIssuer> {
  // Sem sessão (mirror estático, preview, auditoria de performance) não há
  // identidade a buscar: devolve o emissor vazio sem tocar a rede — um 401
  // esperado ainda apareceria como erro no console do navegador.
  if (!getAccessToken()) return { ...EMPTY_ISSUER };
  // Visitante (somente escalas) não emite documento nem tem perfil: o servidor
  // recusaria /api/me/profile, então nem pergunta.
  if (isVisitorSession()) return { ...EMPTY_ISSUER };

  const key = activeClinicId();
  const scope = issuerScope();
  const isCurrent = () => issuerScope() === scope;
  if (cachedIssuer?.scope === scope) return cachedIssuer.issuer;
  if (inflight?.scope === scope) return inflight.promise;

  const promise = (async () => {
    let issuer = { ...EMPTY_ISSUER };
    let profileAnswered = false;
    try {
      const profileResponse = await authFetch("/api/me/profile");
      if (!isCurrent()) return { ...EMPTY_ISSUER };
      if (profileResponse.ok) {
        const profile = (await profileResponse.json()) as ProfileResponse;
        if (!isCurrent()) return { ...EMPTY_ISSUER };
        profileAnswered = true;
        issuer = {
          ...issuer,
          doctorName: profile.displayName || profile.fallbackDisplayName,
          credentialsLine: profile.credentialsLine,
          specialty: profile.specialty,
          documentEmail: profile.documentEmail || profile.accountEmail,
          profileConfigured: profile.configured,
        };
      }
    } catch {
      // Sem backend (mirror local): o emissor fica vazio e o template declara.
    }
    if (!isCurrent()) return { ...EMPTY_ISSUER };
    if (key) {
      try {
        const tenantResponse = await authFetch(`/api/tenants/${key}`);
        if (!isCurrent()) return { ...EMPTY_ISSUER };
        if (tenantResponse.ok) {
          const tenant = (await tenantResponse.json()) as TenantResponse;
          if (!isCurrent()) return { ...EMPTY_ISSUER };
          issuer = {
            ...issuer,
            clinicName: tenant.settings?.displayName || tenant.name || "",
            addressLine1: tenant.settings?.addressLine1 ?? "",
            addressLine2: tenant.settings?.addressLine2 ?? "",
            phone: tenant.settings?.phone ?? "",
            publicEmail: tenant.settings?.publicEmail ?? "",
            companyLine: tenant.settings?.companyLine ?? "",
            motto: tenant.settings?.motto ?? "",
            branding: tenant.branding ?? EMPTY_BRANDING,
          };
        }
      } catch {
        // Papel timbrado ausente não impede a emissão: segue só a identidade.
      }
    }
    if (!isCurrent()) return { ...EMPTY_ISSUER };
    cachedIssuer = { scope, issuer, profileAnswered };
    return issuer;
  })().finally(() => {
    // An obsolete request must not clear the newer session's in-flight promise.
    if (inflight?.promise === promise) inflight = null;
  });
  inflight = { scope, promise };
  return promise;
}

/** Invalidate after identity edits and at every account/clinic boundary. */
export function invalidateIssuerCache(): void {
  cacheGeneration += 1;
  cachedIssuer = null;
  inflight = null;
  for (const listener of listeners) listener();
}

export function useIssuer(): { issuer: DocumentIssuer; loading: boolean } {
  const scope = useSyncExternalStore(subscribeIssuer, issuerScope, issuerScope);
  const [loaded, setLoaded] = useState<{ scope: string; issuer: DocumentIssuer } | null>(null);
  const current = loaded?.scope === scope ? loaded : cachedIssuer?.scope === scope ? cachedIssuer : null;

  useEffect(() => {
    let cancelled = false;
    void loadIssuer().then((issuer) => {
      if (!cancelled && issuerScope() === scope) setLoaded({ scope, issuer });
    });
    return () => { cancelled = true; };
  }, [scope]);

  // Never render the old identity, even before the replacement effect runs.
  return { issuer: current?.issuer ?? EMPTY_ISSUER, loading: !current && Boolean(getAccessToken()) };
}
