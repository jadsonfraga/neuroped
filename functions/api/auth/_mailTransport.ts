/**
 * _mailTransport.ts — o único lugar do backend que fala com um provedor de
 * e-mail transacional.
 *
 * Antes deste módulo, redefinição de senha e verificação de e-mail carregavam
 * cada uma a sua própria chamada `fetch("https://api.resend.com/emails")`.
 * Funcionava, mas fazia duas coisas ruins ao mesmo tempo: amarrava o produto a
 * um fornecedor específico em três pontos diferentes, e tornava o convite de
 * equipe — o terceiro e-mail transacional do funil — um passo MANUAL ("copie o
 * link e envie ao convidado"), porque ninguém queria duplicar o `fetch` uma
 * terceira vez.
 *
 * Contrato:
 *   - `mailTransportConfigured(env)` diz se É POSSÍVEL entregar. Todo fluxo
 *     que depende de e-mail decide fail-closed com base nela.
 *   - `sendTransactionalEmail(env, message)` entrega ou devolve `false`. Nunca
 *     lança para o chamador, nunca loga o destinatário nem o corpo (o corpo
 *     carrega token de uso único).
 *
 * Provedores:
 *   - `resend` (padrão, e o único hoje). A requisição é byte a byte a que já
 *     existia, para que a suíte que interceptava `api.resend.com` continue
 *     válida sem alteração.
 *   - O Cloudflare Email Service foi avaliado como segundo adaptador (removeria
 *     um suboperador da cadeia LGPD). Não entrou: o binding nativo não está
 *     disponível em Pages Functions, e o contrato da REST API não pôde ser
 *     verificado a partir deste ambiente. Um adaptador escrito às cegas contra
 *     uma API em beta seria fonte de bug, não de independência. Quando entrar,
 *     entra AQUI, e nenhum fluxo muda.
 */

export interface MailTransportEnv {
  AUTH_PUBLIC_APP_URL?: string;
  AUTH_RESEND_API_KEY?: string;
  AUTH_EMAIL_FROM?: string;
  /** Reservado para o segundo adaptador. Hoje só `resend` é aceito. */
  AUTH_EMAIL_TRANSPORT?: string;
}

export interface TransactionalEmail {
  to: string;
  subject: string;
  text: string;
}

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const RESEND_DOMAINS_ENDPOINT = "https://api.resend.com/domains";

/**
 * Teto de espera pelo provedor. Agendamento, remarcação e cancelamento públicos
 * esperam o envio dentro da própria requisição (a reserva já foi gravada); sem
 * limite, um provedor lento prendia a família numa tela de carregamento e
 * ocupava a requisição até a plataforma encerrá-la. Estourar o tempo conta como
 * resultado incerto: o servidor pode ter aceitado antes do timeout. Fluxos
 * de autenticação mantêm o retorno booleano; a Agenda distingue a incerteza.
 */
export const MAIL_REQUEST_TIMEOUT_MS = 8_000;

/**
 * Base pública HTTPS do app, normalizada. HTTPS é obrigatório: todo e-mail
 * transacional carrega um link com token de uso único, e um link em http seria
 * interceptável no caminho.
 */
export function publicAppBaseUrl(env: Pick<MailTransportEnv, "AUTH_PUBLIC_APP_URL">): string | null {
  const value = env.AUTH_PUBLIC_APP_URL;
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return null;
    url.pathname = url.pathname.replace(/\/$/, "");
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

function transportName(env: MailTransportEnv): "resend" | null {
  const requested = (env.AUTH_EMAIL_TRANSPORT ?? "resend").trim().toLowerCase();
  return requested === "resend" ? "resend" : null;
}

export function mailTransportConfigured(env: MailTransportEnv): boolean {
  if (!transportName(env)) return false;
  return Boolean(
    publicAppBaseUrl(env) &&
      env.AUTH_RESEND_API_KEY?.trim() &&
      env.AUTH_EMAIL_FROM?.trim(),
  );
}

export const RESEND_CONTRACT_DOES_NOT_PROVE = [
  "ENTREGA_REAL",
  "VERIFICACAO_DE_CONTA",
  "CONVITE_ENTREGUE",
  "EMAIL_VERIFICADO",
] as const;

export interface ResendContractAssessment {
  status: "CONFIGURACAO_PRESENTE" | "BLOCKED_EXTERNAL";
  code: "RESEND_CONTRACT_CONFIGURED" | "BLOCKED_EXTERNAL_RESEND";
  missing: string[];
  doesNotProve: readonly string[];
}

/**
 * Presença de variável não entrega e-mail e não marca conta como verificada.
 * O objeto não carrega valor de segredo.
 */
export function assessResendOperationalContract(env: MailTransportEnv): ResendContractAssessment {
  const missing: string[] = [];
  if (!transportName(env)) missing.push("AUTH_EMAIL_TRANSPORT");
  if (!publicAppBaseUrl(env)) missing.push("AUTH_PUBLIC_APP_URL");
  if (!env.AUTH_RESEND_API_KEY?.trim()) missing.push("AUTH_RESEND_API_KEY");
  if (!env.AUTH_EMAIL_FROM?.trim()) missing.push("AUTH_EMAIL_FROM");
  const ready = mailTransportConfigured(env);
  return {
    status: ready ? "CONFIGURACAO_PRESENTE" : "BLOCKED_EXTERNAL",
    code: ready ? "RESEND_CONTRACT_CONFIGURED" : "BLOCKED_EXTERNAL_RESEND",
    missing,
    doesNotProve: RESEND_CONTRACT_DOES_NOT_PROVE,
  };
}

/**
 * Leitura dos domínios da conta. Não envia mensagem e não marca e-mail verificado.
 * O corpo pode listar endereços; só o status HTTP sai daqui.
 */
export async function probeResendAccount(
  env: MailTransportEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<{ httpStatus: number; code: string }> {
  if (!mailTransportConfigured(env)) {
    return { httpStatus: 0, code: "BLOCKED_EXTERNAL_RESEND" };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetchImpl(RESEND_DOMAINS_ENDPOINT, {
      method: "GET",
      headers: { Authorization: `Bearer ${env.AUTH_RESEND_API_KEY!.trim()}` },
      signal: controller.signal,
    });
    await response.arrayBuffer();
    if (response.status === 200) return { httpStatus: 200, code: "RESEND_ACCOUNT_READ_OK" };
    if (response.status === 401 || response.status === 403) {
      return { httpStatus: response.status, code: "BLOCKED_EXTERNAL_RESEND_CREDENTIAL_REJECTED" };
    }
    return { httpStatus: response.status, code: `BLOCKED_EXTERNAL_RESEND_PROBE_HTTP_${response.status}` };
  } catch {
    return { httpStatus: 0, code: "BLOCKED_EXTERNAL_RESEND_PROBE_UNREACHABLE" };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendTransactionalEmail(
  env: MailTransportEnv,
  message: TransactionalEmail,
  options: { timeoutMs?: number } = {},
): Promise<boolean> {
  return (await sendTransactionalEmailWithOutcome(env, message, options)) === "accepted";
}

export type MailOutcome = "accepted" | "rejected" | "unknown";

export async function sendTransactionalEmailWithOutcome(
  env: MailTransportEnv,
  message: TransactionalEmail,
  options: { timeoutMs?: number } = {},
): Promise<MailOutcome> {
  if (!mailTransportConfigured(env)) return "rejected";
  const apiKey = env.AUTH_RESEND_API_KEY!.trim();
  const from = env.AUTH_EMAIL_FROM!.trim();
  const timeoutMs =
    Number.isFinite(options.timeoutMs) && (options.timeoutMs as number) > 0
      ? (options.timeoutMs as number)
      : MAIL_REQUEST_TIMEOUT_MS;
  // AbortController + timer (e não AbortSignal.timeout) para o mesmo
  // comportamento em qualquer runtime e para limpar o timer ao terminar.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      // Status é o único dado seguro de registrar: o corpo da resposta do
      // provedor pode ecoar o destinatário.
      console.error("[mail] delivery failed", { status: response.status });
    }
    if (response.ok) return "accepted";
    // Só liberar reenvio após recusa inequívoca. Timeout, conflito,
    // falha de servidor e respostas não classificadas não provam recusa.
    return [400, 401, 403, 422, 429].includes(response.status) ? "rejected" : "unknown";
  } catch (error) {
    console.error("[mail] delivery error", error instanceof Error ? error.name : "unknown");
    return "unknown";
  } finally {
    clearTimeout(timer);
  }
}
