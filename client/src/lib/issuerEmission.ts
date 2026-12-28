/**
 * Trava de emissão sem registro profissional (auditoria de 23/12/2026, P0).
 *
 * Módulo sem dependências de propósito: é usado pelos geradores de PDF e de
 * impressão, que não devem importar React nem o cliente de autenticação.
 * Numa sessão profissional autenticada sem CRM/RQE configurado no perfil,
 * nenhum documento clínico é impresso, assinado ou gerado em PDF — a tela
 * continua mostrando o aviso, mas o papel não sai.
 *
 * Sem sessão, ou sem backend de perfil (instalação local de demonstração,
 * build estático dos testes de navegador), não há conta a quem atribuir o
 * documento: o comportamento anterior continua (o documento declara a
 * ausência de registro). Com sessão profissional e backend, a trava fecha
 * enquanto o perfil não confirmar CRM/RQE: carregando, com erro ou vazio.
 */

/**
 * Estado da conta para emitir, informado por issuer.ts:
 * - "not-enforced": sem sessão profissional, ou sem backend de perfil
 *   (build estático, mirror, testes de navegador sem API);
 * - "pending": o perfil desta sessão ainda não foi lido;
 * - "unavailable": o servidor não confirmou o perfil (erro ou rede);
 * - "no-credentials": o perfil veio sem CRM/RQE;
 * - "allowed": o perfil tem registro profissional.
 * Na dúvida, a trava fecha: só "allowed" e "not-enforced" deixam emitir.
 */
export type EmissionState = "not-enforced" | "pending" | "unavailable" | "no-credentials" | "allowed";

let stateProvider: () => EmissionState = () => "not-enforced";
let stateLoader: (() => Promise<unknown>) | null = null;

/** Registrado por issuer.ts: estado atual e como carregar o perfil. */
export function setEmissionStateProvider(provider: () => EmissionState, loader?: () => Promise<unknown>): void {
  stateProvider = provider;
  stateLoader = loader ?? null;
}

function currentState(): EmissionState {
  try {
    return stateProvider();
  } catch {
    return "unavailable";
  }
}

function enforced(): boolean {
  return currentState() !== "not-enforced";
}

export const UNCONFIGURED_CREDENTIALS_NOTICE =
  "Registro profissional não configurado — Configurações › Perfil";

export const EMISSION_BLOCKED_NO_CREDENTIALS =
  "Emissão bloqueada: o registro profissional (CRM e RQE) não está configurado nesta conta. Configure em Configurações › Perfil antes de imprimir, assinar ou gerar o PDF.";

export const EMISSION_BLOCKED_PROFILE_PENDING =
  "O registro profissional desta conta ainda está carregando. Tente de novo em instantes.";

export const EMISSION_BLOCKED_PROFILE_UNAVAILABLE =
  "Emissão bloqueada: não foi possível confirmar o registro profissional (CRM e RQE) desta conta. Verifique a conexão e tente de novo.";

/** Motivo do bloqueio pelo estado da conta, ou null quando pode emitir. */
export function emissionBlockReasonNow(): string | null {
  const state = currentState();
  if (state === "pending") {
    void stateLoader?.().catch(() => undefined);
    return EMISSION_BLOCKED_PROFILE_PENDING;
  }
  if (state === "unavailable") return EMISSION_BLOCKED_PROFILE_UNAVAILABLE;
  if (state === "no-credentials") return EMISSION_BLOCKED_NO_CREDENTIALS;
  return null;
}

/** Carrega o perfil se ainda não foi lido e lança se a conta não pode emitir. */
export async function assertEmissionAllowed(): Promise<void> {
  if (currentState() === "pending" && stateLoader) {
    try {
      await stateLoader();
    } catch {
      // O estado continua "pending" ou vira "unavailable": a trava fecha abaixo.
    }
  }
  const reason = emissionBlockReasonNow();
  if (reason) throw new Error(reason);
}

/** Motivo do bloqueio, ou null quando a conta tem registro profissional. */
export function issuerEmissionBlockReason(issuer: { credentialsLine: string }): string | null {
  const state = currentState();
  if (state === "not-enforced") return null;
  // O que o servidor já confirmou prevalece sobre o emissor que a página tem.
  if (state === "unavailable") return EMISSION_BLOCKED_PROFILE_UNAVAILABLE;
  if (state === "no-credentials") return EMISSION_BLOCKED_NO_CREDENTIALS;
  // Emissor da página com registro (lido do perfil) emite; vazio espera ou trava.
  if ((issuer.credentialsLine ?? "").trim()) return null;
  return state === "pending" ? emissionBlockReasonNow() : EMISSION_BLOCKED_NO_CREDENTIALS;
}

/** Lança quando a conta não tem registro profissional. */
export function assertIssuerCanEmit(issuer: { credentialsLine: string }): void {
  const reason = issuerEmissionBlockReason(issuer);
  if (reason) throw new Error(reason);
}

/**
 * Lança quando a conta não pode emitir agora, ou quando o conteúdo a emitir
 * carrega o aviso de registro ausente. Confere o estado da conta, não só o
 * texto: geradores que montam o próprio cabeçalho também ficam travados.
 */
export function assertNoUnconfiguredCredentials(...contents: string[]): void {
  if (!enforced()) return;
  const reason = emissionBlockReasonNow();
  if (reason) throw new Error(reason);
  if (contents.some((content) => content.includes(UNCONFIGURED_CREDENTIALS_NOTICE))) {
    throw new Error(EMISSION_BLOCKED_NO_CREDENTIALS);
  }
}
