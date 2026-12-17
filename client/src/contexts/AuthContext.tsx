import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  type AuthUser,
  getStoredUser,
  loginRequest,
  verifyMfaRequest,
  signupRequest,
  changePasswordRequest,
  logoutRequest,
  authFetch,
  getAccessToken,
  getRefreshToken,
  getAuthCapability,
} from "@/lib/authClient";
import { invalidateIssuerCache } from "@/lib/issuer";
import { queryClient } from "@/lib/queryClient";
import { secureClearAll } from "@/lib/secureStorage";
import { clearInMemoryScaleDrafts } from "@/hooks/useSecureScaleDraft";

export type AccessMode = "checking" | "remote" | "local";

export type LoginOutcome = { mfaRequired: true; mfaToken: string } | { mfaRequired: false };

/** O que o servidor atesta sobre o envio do link de confirmação logo após o cadastro. */
export interface SignupResult {
  emailVerificationDelivery: "sent" | "failed";
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  accessMode: AccessMode;
  remoteConfigured: boolean;
  /** Com segundo fator ativo, devolve o desafio; a sessão só nasce em completeMfaLogin. */
  login: (email: string, password: string) => Promise<LoginOutcome>;
  completeMfaLogin: (mfaToken: string, code: string) => Promise<void>;
  /** `acceptedLegal`: versões aceitas dos Termos e da Política (shared/legal.ts). */
  signup: (name: string, email: string, password: string, acceptedLegal: Record<string, string>) => Promise<SignupResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Dados do React Query e rascunhos cifrados/efêmeros pertencem à sessão clínica
 * atual. Nunca podem sobreviver a expiração, logout ou troca de conta no mesmo SPA.
 */
async function clearSessionScopedClientState(): Promise<void> {
  invalidateIssuerCache();
  try {
    await queryClient.cancelQueries();
  } catch {
    // A limpeza abaixo continua obrigatória mesmo se algum observer falhar.
  }
  queryClient.clear();
  clearInMemoryScaleDrafts();
  await secureClearAll();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accessMode, setAccessMode] = useState<AccessMode>("checking");
  const [remoteConfigured, setRemoteConfigured] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      const capability = await getAuthCapability();
      if (cancelled) return;
      const nextMode: AccessMode = capability.required ? "remote" : "local";
      setAccessMode(nextMode);
      setRemoteConfigured(capability.configured);

      if (nextMode === "local") {
        setUser(null);
        setIsLoading(false);
        return;
      }

      const stored = getStoredUser();
      const hasSessionCredentials = Boolean(getAccessToken() || getRefreshToken());
      if (!hasSessionCredentials) {
        // Sem credenciais não há sessão a validar. Evita um 401 esperado no
        // console do navegador e mantém o acesso anônimo explicitamente fechado.
        setUser(null);
        setIsLoading(false);
        return;
      }
      if (stored) setUser(stored);
      try {
        let response = await authFetch("/api/auth/me");
        if (response.status === 429) {
          // O limite global pode atingir /me após uma jornada clínica longa.
          // A sessão continua não validada até o prazo informado pelo servidor;
          // um 429 transitório não é prova de logout ou expiração do token.
          const retryAfter = response.headers.get("Retry-After");
          const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : NaN;
          if (Number.isInteger(seconds) && seconds >= 0 && seconds <= 60) {
            await new Promise<void>((resolve) => window.setTimeout(resolve, (seconds + 1) * 1000));
            if (cancelled) return;
            response = await authFetch("/api/auth/me");
          }
        }
        if (response.ok) {
          const fresh = await response.json();
          if (!cancelled) setUser(fresh);
        } else if (!cancelled) {
          setUser(null);
        }
      } catch {
        // A capacidade informou backend clínico: falhar fechado, sem auto-login.
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void bootstrap();

    function handleExpired() {
      setUser(null);
      void clearSessionScopedClientState();
    }
    window.addEventListener("auth:expired", handleExpired as EventListener);
    return () => {
      cancelled = true;
      window.removeEventListener("auth:expired", handleExpired as EventListener);
    };
  }, []);

  // O /me traz o estado do segundo fator (mfaEnabled/mfaEnrollmentRequired),
  // que a resposta do login não carrega.
  const loadFreshUser = useCallback(async (): Promise<void> => {
    try {
      const response = await authFetch("/api/auth/me");
      if (response.ok) setUser(await response.json());
    } catch {
      // Mantém o usuário da resposta do login.
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<LoginOutcome> => {
    const data = await loginRequest(email, password);
    if ("mfaRequired" in data) return { mfaRequired: true, mfaToken: data.mfaToken };
    await clearSessionScopedClientState();
    setUser(data.user);
    void loadFreshUser();
    return { mfaRequired: false };
  }, [loadFreshUser]);

  const completeMfaLogin = useCallback(async (mfaToken: string, code: string): Promise<void> => {
    const data = await verifyMfaRequest(mfaToken, code);
    await clearSessionScopedClientState();
    setUser(data.user);
    void loadFreshUser();
  }, [loadFreshUser]);

  const signup = useCallback(async (name: string, email: string, password: string, acceptedLegal: Record<string, string>): Promise<SignupResult> => {
    const data = await signupRequest(name, email, password, acceptedLegal);
    await clearSessionScopedClientState();
    setUser(data.user);
    // Resposta ausente/incompleta não comprova aceite do provedor.
    return { emailVerificationDelivery: data.emailVerificationDelivery === "sent" ? "sent" : "failed" };
  }, []);

  const changePassword = useCallback(async (
    currentPassword: string,
    newPassword: string,
  ): Promise<void> => {
    const data = await changePasswordRequest(currentPassword, newPassword);
    // A família anterior foi revogada no servidor e os tokens já foram trocados
    // pelo authClient. Nenhum cache clínico pré-rotação pode sobreviver à sessão nova.
    await clearSessionScopedClientState();
    setUser(data.user);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    setUser(null);
    try {
      await logoutRequest();
    } finally {
      await clearSessionScopedClientState();
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<void> => {
    try {
      const response = await authFetch("/api/auth/me");
      if (response.ok) setUser(await response.json());
    } catch {
      // Sessão não validada (offline/sem backend): mantém o estado atual.
    }
  }, []);

  // Identidade estável do value: sem isso, todo render do provider re-renderiza
  // todos os consumidores de useAuth() mesmo sem mudança de estado.
  const contextValue = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      isLoading,
      accessMode,
      remoteConfigured,
      login,
      completeMfaLogin,
      signup,
      changePassword,
      logout,
      refreshUser,
    }),
    [user, isLoading, accessMode, remoteConfigured, login, completeMfaLogin, signup, changePassword, logout, refreshUser],
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
