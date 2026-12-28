/**
 * Trava de emissão sem registro profissional (auditoria de 23/12/2026, P0).
 *
 * Módulo sem dependências de propósito: é usado pelos geradores de PDF e de
 * impressão, que não devem importar React nem o cliente de autenticação.
 * Numa sessão profissional autenticada sem CRM/RQE configurado no perfil,
 * nenhum documento clínico é impresso, assinado ou gerado em PDF — a tela
 * continua mostrando o aviso, mas o papel não sai.
 *
 * Sem sessão, ou sem resposta do servidor ao perfil (instalação local de
 * demonstração, build estático dos testes de navegador), não há conta
 * confirmada a quem atribuir o documento: o comportamento anterior continua
 * (o documento declara a ausência de registro). Em produção toda rota
 * clínica exige login e o perfil vem do servidor, então a trava vale lá.
 */

let sessionProbe: () => boolean = () => false;

/** Registrado por issuer.ts: há sessão profissional autenticada agora? */
export function setEmissionSessionProbe(probe: () => boolean): void {
  sessionProbe = probe;
}

function enforced(): boolean {
  try {
    return sessionProbe();
  } catch {
    return false;
  }
}
export const UNCONFIGURED_CREDENTIALS_NOTICE =
  "Registro profissional não configurado — Configurações › Perfil";

export const EMISSION_BLOCKED_NO_CREDENTIALS =
  "Emissão bloqueada: o registro profissional (CRM e RQE) não está configurado nesta conta. Configure em Configurações › Perfil antes de imprimir, assinar ou gerar o PDF.";

/** Motivo do bloqueio, ou null quando a conta tem registro profissional. */
export function issuerEmissionBlockReason(issuer: { credentialsLine: string }): string | null {
  if (!enforced()) return null;
  return issuer.credentialsLine.trim() ? null : EMISSION_BLOCKED_NO_CREDENTIALS;
}

/** Lança quando a conta não tem registro profissional. */
export function assertIssuerCanEmit(issuer: { credentialsLine: string }): void {
  const reason = issuerEmissionBlockReason(issuer);
  if (reason) throw new Error(reason);
}

/** Lança quando o conteúdo a emitir carrega o aviso de registro ausente. */
export function assertNoUnconfiguredCredentials(...contents: string[]): void {
  if (!enforced()) return;
  if (contents.some((content) => content.includes(UNCONFIGURED_CREDENTIALS_NOTICE))) {
    throw new Error(EMISSION_BLOCKED_NO_CREDENTIALS);
  }
}
