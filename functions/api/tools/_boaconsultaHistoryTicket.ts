/**
 * Bilhete curto que abre o histórico local da BoaConsulta
 * (client/public/historico-boaconsulta) só para quem está logado.
 *
 * A ferramenta é uma página estática isolada (CSP sem rede: os dados da
 * exportação nunca saem da aba). Por isso ela não entra no app: o app logado
 * pede o bilhete (GET /api/tools/boaconsulta-history-ticket, com a sessão
 * Bearer de sempre) e o recebe como cookie HttpOnly restrito ao caminho da
 * ferramenta. O _middleware.ts da pasta confere o cookie antes de servir
 * qualquer arquivo. Curadoria de 15/12/2026.
 *
 * Formato: `v1.<exp>.<sujeito>.<assinatura>`, HMAC-SHA256 com o segredo de
 * autenticação e prefixo de domínio próprio (não serve como token de API).
 */

export const TICKET_COOKIE = "np_boaconsulta_history";
export const TICKET_PATH = "/historico-boaconsulta";
export const TICKET_TTL_SECONDS = 30 * 60;
export const TICKET_ROLES: ReadonlySet<string> = new Set(["admin", "professional", "operator"]);

const DOMAIN = "neuroped:boaconsulta-history-ticket:v1";
const enc = new TextEncoder();

function toB64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toB64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}

async function subjectOf(userId: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(`${DOMAIN}|sub|${userId}`));
  return toB64Url(new Uint8Array(digest)).slice(0, 22);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function usableSecret(secret: string | undefined | null): string | null {
  const value = secret?.trim() ?? "";
  return value.length >= 32 ? value : null;
}

export async function issueTicket(secret: string, userId: string, nowSeconds = Math.floor(Date.now() / 1000)): Promise<string> {
  const exp = nowSeconds + TICKET_TTL_SECONDS;
  const sub = await subjectOf(userId);
  const sig = await hmac(secret, `${DOMAIN}|${exp}|${sub}`);
  return `v1.${exp}.${sub}.${sig}`;
}

export async function verifyTicket(secret: string, ticket: string | null | undefined, nowSeconds = Math.floor(Date.now() / 1000)): Promise<boolean> {
  if (!ticket) return false;
  const parts = ticket.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return false;
  const [, expRaw, sub, sig] = parts;
  if (!/^\d{1,12}$/.test(expRaw) || !/^[A-Za-z0-9_-]{22}$/.test(sub)) return false;
  const exp = Number(expRaw);
  if (exp <= nowSeconds || exp - nowSeconds > TICKET_TTL_SECONDS) return false;
  return constantTimeEqual(sig, await hmac(secret, `${DOMAIN}|${exp}|${sub}`));
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

export function ticketCookie(ticket: string, secure: boolean): string {
  return [
    `${TICKET_COOKIE}=${ticket}`,
    `Path=${TICKET_PATH}`,
    `Max-Age=${TICKET_TTL_SECONDS}`,
    "HttpOnly",
    "SameSite=Strict",
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}
